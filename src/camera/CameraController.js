// Third-person orbit camera with collision, speed-based framing, auto-recentre while
// riding, landing shake, an optional first-person mode, and fixed "cinematic" shots
// used by the restaurant and dealership.
import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp } from '../core/utils.js';

export class CameraController {
  constructor(camera, game) {
    this.cam = camera;
    this.game = game;
    this.yaw = Math.PI;
    this.pitch = 0.32;
    this.dist = 5.5;
    this.curDist = 5.5;
    this.pivot = new THREE.Vector3();
    this.firstPerson = false;
    this.fixed = null; // {pos, look}
    this.shake = 0;
    this.idleLook = 0;
    this.baseFov = 68;
    this.zoom = 0;
  }
  /** Horizontal forward vector the camera is looking along. */
  get forward() { return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
  get right() { return new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); }
  lookDir(out = new THREE.Vector3()) {
    const cp = Math.cos(this.pitch);
    return out.set(-Math.sin(this.yaw) * cp, -Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
  }
  setFixed(pos, look) { this.fixed = { pos: pos.clone(), look: look.clone() }; }
  clearFixed() { this.fixed = null; }
  addShake(a) { this.shake = Math.min(1, this.shake + a); }
  snapBehind(heading) { this.yaw = heading + Math.PI; }

  update(dt, input, target) {
    const s = this.game.settings;
    if (this.fixed) {
      this.cam.position.lerp(this.fixed.pos, 1 - Math.exp(-5 * dt));
      _look.copy(this.fixed.look);
      this.cam.lookAt(_look);
      this.cam.fov = damp(this.cam.fov, 55, 4, dt);
      this.cam.updateProjectionMatrix();
      return;
    }
    // Always face forward: the camera swings to sit behind wherever the character
    // (or bike) is heading. There is no mouse / trackpad / stick camera control.
    if (input.wheel) this.zoom = clamp(this.zoom + input.wheel * 0.8, -2.5, 6);
    const wantYaw = target.heading + Math.PI;
    const follow = target.riding ? 5 : 6;
    this.yaw = dampAngle(this.yaw, wantYaw, follow, dt);
    const wantPitch = this.firstPerson ? 0.08 : target.riding ? (target.airborne ? 0.36 : 0.24) : 0.3;
    this.pitch = damp(this.pitch, wantPitch, 3, dt);
    this.idleLook = 99;

    // pivot follows the target (y lags a bit for jumps)
    const p = target.pos;
    const ph = target.riding ? 1.75 : 1.5;
    this.pivot.x = damp(this.pivot.x, p.x, 18, dt);
    this.pivot.z = damp(this.pivot.z, p.z, 18, dt);
    this.pivot.y = damp(this.pivot.y, p.y + ph, target.airborne ? 5 : 12, dt);
    if (this.pivot.distanceToSquared(p) > 400) this.pivot.set(p.x, p.y + ph, p.z);

    const speedK = target.riding ? clamp(Math.abs(target.speed) / 35, 0, 1) : 0;
    const fov = this.baseFov + (s.fov ? s.fov - 68 : 0) + speedK * 12 + (target.boosting ? 6 : 0);
    this.cam.fov = damp(this.cam.fov, this.firstPerson ? fov + 6 : fov, 4, dt);
    this.cam.updateProjectionMatrix();

    if (this.firstPerson) {
      const head = target.headPos || _look.copy(p).setY(p.y + 1.62);
      this.cam.position.copy(head);
      if (target.riding) this.cam.position.addScaledVector(new THREE.Vector3(Math.sin(target.heading), 0, Math.cos(target.heading)), 0.15);
      this.cam.lookAt(_look.copy(this.cam.position).add(this.lookDir()));
      this._applyShake(dt);
      return;
    }

    // small rooms with a hidden roof (your house + garage): high "dollhouse" cutaway view
    if (target.cozy) {
      const cp = 1.36, cd = 10 + this.zoom * 0.5;
      const d = _dir.set(Math.sin(this.yaw) * Math.cos(cp), Math.sin(cp), Math.cos(this.yaw) * Math.cos(cp));
      this.curDist = damp(this.curDist, cd, 4, dt);
      this.cam.position.copy(this.pivot).addScaledVector(d, this.curDist);
      this.cam.lookAt(_look.copy(this.pivot));
      if (target.model) target.model.root.visible = true;
      this._applyShake(dt);
      return;
    }
    let want = (target.riding ? 6.2 + speedK * 2.6 : 5.0) + this.zoom;
    if (target.inside) want = Math.min(want, 4.2);
    this.dist = want;
    const dir = _dir.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    const lookAhead = target.riding ? _la.set(Math.sin(target.heading), 0, Math.cos(target.heading)).multiplyScalar(clamp(target.speed * 0.06, -1, 2)) : _la.set(0, 0, 0);
    const piv = _piv.copy(this.pivot).add(lookAhead);
    const hit = this.game.col.raycast(piv.x, piv.y, piv.z, dir.x, dir.y, dir.z, this.dist + 0.4);
    const allowed = Math.max(0.9, hit - 0.4);
    this.curDist = allowed < this.curDist ? allowed : damp(this.curDist, Math.min(allowed, this.dist), 3, dt);
    this.cam.position.copy(piv).addScaledVector(dir, this.curDist);
    // keep above the ground
    const gy = this.game.col.surfaceAt(this.cam.position.x, this.cam.position.z, this.cam.position.y, 0.5);
    if (this.cam.position.y < gy + 0.4) this.cam.position.y = gy + 0.4;
    this.cam.lookAt(_look.copy(piv).add(_up.set(0, 0.2, 0)));
    // roll slightly into sharp turns on the bike
    if (target.riding) this.cam.rotateZ(-(target.lean || 0) * 0.15);
    this._applyShake(dt);
    // character visibility when the camera gets really close
    if (target.model) target.model.root.visible = this.curDist > 0.75 || target.riding;
  }
  _applyShake(dt) {
    if (this.shake > 0.001) {
      const a = this.shake * 0.12;
      this.cam.position.x += (Math.random() - 0.5) * a;
      this.cam.position.y += (Math.random() - 0.5) * a;
      this.shake = lerp(this.shake, 0, 1 - Math.exp(-6 * dt));
    }
  }
}
const _look = new THREE.Vector3(), _dir = new THREE.Vector3(), _la = new THREE.Vector3(), _piv = new THREE.Vector3(), _up = new THREE.Vector3();
