// Player state machine: on foot (walk/run/jump/aim), mounting, riding, dismounting,
// ragdoll after crashes, getting up, and "locked" modes driven by other systems
// (dialogue, restaurant shifts, dealership).
import * as THREE from 'three';
import { CharacterModel } from './CharacterModel.js';
import { clamp, damp, dampAngle, wrapAngle } from '../core/utils.js';
import { isWater, WATER_Y } from '../world/layout.js';

const WALK = 3.6, RUN = 7.6, JUMP = 7.2, G = 22, STEP = 0.55, R = 0.35;

export class PlayerController {
  constructor(game, look) {
    this.game = game;
    this.pos = new THREE.Vector3(94, 8, 186);
    this.vel = new THREE.Vector3();
    this.vy = 0;
    this.grounded = true;
    this.yaw = Math.PI;
    this.mode = 'foot';
    this.bike = null;
    this.modeT = 0;
    this.landT = 0;
    this.pickupT = 0;
    this.oneShot = null; // {pose, time}
    this.lastSafe = this.pos.clone();
    this.safeTimer = 0;
    this.lookTarget = null;
    this.setLook(look);
  }
  setLook(look) {
    if (this.model) { this.model.root.parent && this.model.root.parent.remove(this.model.root); this.model.dispose(); }
    this.look = look;
    this.model = new CharacterModel(look, { outline: true });
    this.game.scene.add(this.model.root);
    if (this.mode === 'riding' && this.bike) this._attachToBike();
  }
  /** Sit down at a stadium seat (feet at x,y,z) facing yaw. */
  sitAt(x, y, z, yaw) {
    if (this.riding) return false;
    this.mode = 'watching'; this.modeT = 0;
    this.pos.set(x, y, z); this.yaw = yaw; this.vy = 0; this.vel.set(0, 0, 0);
    this.cheerT = 0;
    return true;
  }
  standUp(x, z, yaw) {
    if (this.mode !== 'watching') return;
    this.mode = 'foot';
    this.teleport(x, z, yaw);
  }
  get riding() { return this.mode === 'riding'; }
  get onFoot() { return this.mode === 'foot'; }
  headPos(out = new THREE.Vector3()) {
    this.model.head.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(this.model.head.matrixWorld).add(_tmp.set(0, 0.25, 0));
  }
  teleport(x, z, yaw, yHint) {
    if (this.riding) this._detachFromBike(true);
    this.mode = 'foot';
    this.pos.set(x, this.game.col.surfaceAt(x, z, yHint !== undefined ? yHint + 1.2 : 500, yHint !== undefined ? 0.6 : 0), z);
    if (yaw !== undefined) this.yaw = yaw;
    this.vy = 0; this.vel.set(0, 0, 0);
    this.lastSafe.copy(this.pos);
    this.model.root.position.copy(this.pos);
    this.game.camera.pivot.set(this.pos.x, this.pos.y + 1.5, this.pos.z);
  }
  playOnce(pose, time) { this.oneShot = { pose, time, t: 0 }; }
  /** Show a carried quest item on the character's back. */
  setCarry(kind) {
    if (this.carryMesh) { this.carryMesh.parent && this.carryMesh.parent.remove(this.carryMesh); this.carryMesh = null; }
    if (!kind) return;
    const cols = { package: '#b07a40', backpack: '#2e8b57', hat: '#f4f4f4', crate: '#b07a40', burrito: '#d8282a' };
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.26), new THREE.MeshToonMaterial({ color: cols[kind] || '#888' }));
    g.add(box);
    if (kind === 'package') { const tape = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.28), new THREE.MeshToonMaterial({ color: '#e8d8a0' })); g.add(tape); }
    if (kind === 'burrito') { const lbl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.02), new THREE.MeshToonMaterial({ color: '#ffd23f' })); lbl.position.z = -0.14; g.add(lbl); }
    g.position.set(0, 0.3, -0.28);
    this.model.spine.add(g);
    this.carryMesh = g;
  }
  lock(on) {
    if (on && this.mode === 'foot') { this.mode = 'locked'; this.vel.set(0, 0, 0); }
    else if (!on && this.mode === 'locked') this.mode = 'foot';
  }

  // ---------------- mounting ----------------
  mount(bike) {
    if (!this.onFoot || bike.ctrl.state.fallen > 0) {
      if (bike.ctrl.state.fallen > 0) { bike.ctrl.standUp(); this.game.audio.sfx('thud'); }
      if (!this.onFoot) return;
    }
    this.bike = bike;
    this.mode = 'mounting';
    this.modeT = 0;
    this.mountFrom = this.pos.clone();
    this.game.vehicles.active = bike;
    bike.ctrl.state.ridden = true;
    this.game.audio.sfx('start');
    this.game.audio.engineOn(true);
    this.game.events.emit('mounted', bike);
  }
  _attachToBike() {
    const a = this.bike.model.riderAnchor;
    a.add(this.model.root);
    this.model.root.position.set(0, 0, 0);
    this.model.root.rotation.set(0, 0, 0);
  }
  _detachFromBike(instant) {
    const root = this.model.root;
    const wp = new THREE.Vector3();
    root.getWorldPosition(wp);
    this.game.scene.add(root);
    root.position.copy(wp);
    root.rotation.set(0, this.bike ? this.bike.ctrl.state.yaw : this.yaw, 0);
    if (this.bike) { this.bike.ctrl.state.ridden = false; this.yaw = this.bike.ctrl.state.yaw; }
    if (instant) {
      this.game.vehicles.active = null;
      this.game.audio.engineOn(false);
      this.bike = null;
    }
  }
  canDismount() { return this.riding && Math.abs(this.bike.ctrl.state.speed) < 5 && this.bike.ctrl.state.grounded; }
  dismount() {
    if (!this.canDismount()) return false;
    const st = this.bike.ctrl.state;
    st.speed = 0;
    this._detachFromBike(false);
    this.mode = 'dismounting';
    this.modeT = 0;
    const side = new THREE.Vector3(Math.cos(st.yaw), 0, -Math.sin(st.yaw)).multiplyScalar(0.85);
    let tx = st.pos.x + side.x, tz = st.pos.z + side.z;
    if (this.game.col.blocked(tx, tz, R, st.pos.y, STEP)) { tx = st.pos.x - side.x; tz = st.pos.z - side.z; }
    this.dismountFrom = this.model.root.position.clone();
    this.dismountTo = new THREE.Vector3(tx, this.game.col.surfaceAt(tx, tz, st.pos.y + 0.5, STEP), tz);
    this.game.audio.engineOn(false);
    this.game.events.emit('dismounted', this.bike);
    return true;
  }
  eject() {
    // thrown off after a crash
    const st = this.bike.ctrl.state;
    this._detachFromBike(true);
    this.mode = 'ragdoll';
    this.modeT = 0;
    this.pos.copy(this.model.root.position);
    const f = new THREE.Vector3(Math.sin(st.yaw), 0, Math.cos(st.yaw));
    this.vel.copy(f).multiplyScalar(Math.max(4, Math.abs(st.speed) * 0.55));
    this.vy = 5;
    this.model.setExpression('surprised', 3);
    this.game.camera.addShake(0.8);
  }

  // ---------------- update ----------------
  update(dt, input) {
    const g = this.game;
    this.modeT += dt;
    const M = this.model;
    switch (this.mode) {
      case 'foot': this._updateFoot(dt, input); break;
      case 'locked': this._updateLocked(dt); break;
      case 'carried': // standing on a moving ferry deck / in a cutscene: position is set by the owner system
        this.vel.set(0, 0, 0); this.vy = 0;
        M.root.position.copy(this.pos);
        M.root.rotation.y = this.yaw;
        M.setPose(this.carriedPose || 'idle', this.carriedParams || {});
        break;
      case 'mounting': {
        const k = Math.min(1, this.modeT / 0.5);
        const anchor = new THREE.Vector3();
        this.bike.model.root.updateMatrixWorld(true);
        this.bike.model.riderAnchor.getWorldPosition(anchor);
        M.root.position.lerpVectors(this.mountFrom, anchor, k * k * (3 - 2 * k));
        M.root.rotation.y = dampAngle(M.root.rotation.y, this.bike.ctrl.state.yaw, 14, dt);
        M.setPose('mount', { k });
        this.pos.copy(this.bike.ctrl.state.pos);
        if (k >= 1) { this._attachToBike(); this.mode = 'riding'; g.camera.snapBehind(this.bike.ctrl.state.yaw); }
        break;
      }
      case 'riding': this._updateRiding(dt, input); break;
      case 'dismounting': {
        const k = Math.min(1, this.modeT / 0.45);
        M.root.position.lerpVectors(this.dismountFrom, this.dismountTo, k);
        M.root.position.y += Math.sin(k * Math.PI) * 0.25;
        M.setPose('mount', { k: 1 - k });
        if (k >= 1) {
          this.pos.copy(this.dismountTo);
          this.mode = 'foot';
          this.game.vehicles.active = null;
          this.bike = null;
        }
        break;
      }
      case 'ragdoll': {
        this.vy -= G * dt;
        const col = g.col;
        col.move(this.pos, this.vel.x * dt, this.vel.z * dt, R, 0.3, 1.8);
        this.pos.y += this.vy * dt;
        const gy = col.surfaceAt(this.pos.x, this.pos.z, this.pos.y + 0.3, STEP);
        if (this.pos.y <= gy) {
          this.pos.y = gy;
          if (this.vy < -3) { this.vy = -this.vy * 0.3; g.audio.sfx('thud'); g.particles.burst('dust', this.pos, 10); }
          else this.vy = 0;
          this.vel.multiplyScalar(Math.exp(-4 * dt));
        }
        M.root.position.copy(this.pos);
        M.root.rotation.x += dt * 9 * Math.min(1, this.vel.length() / 6);
        M.setPose('ragdoll');
        if (this.modeT > 1.3 && this.vel.length() < 0.8) { this.mode = 'lying'; this.modeT = 0; M.root.rotation.x = 0; }
        if (isWater(this.pos.x, this.pos.z) && this.pos.y < WATER_Y) this._splash();
        break;
      }
      case 'lying': M.setPose('lying'); M.root.position.copy(this.pos); if (this.modeT > 0.9) { this.mode = 'getup'; this.modeT = 0; } break;
      case 'getup': {
        const k = Math.min(1, this.modeT / 0.8);
        M.setPose('getup', { k });
        if (k >= 1) { this.mode = 'foot'; M.setExpression('sad', 1.5); }
        break;
      }
      case 'working': M.root.position.copy(this.pos); M.root.rotation.y = dampAngle(M.root.rotation.y, this.yaw, 10, dt); break;
      case 'watching': // sitting in the Lumen Field stands
        M.root.position.copy(this.pos); M.root.rotation.y = dampAngle(M.root.rotation.y, this.yaw, 10, dt);
        M.setPose(this.cheerT > 0 ? 'celebrate' : 'sit');
        this.cheerT = Math.max(0, (this.cheerT || 0) - dt);
        break;
      default: break;
    }
    // one-shot overrides (pickup, celebrate, handover, prep)
    if (this.oneShot) {
      this.oneShot.t += dt;
      const k = this.oneShot.t / this.oneShot.time;
      if (k >= 1) this.oneShot = null;
      else if (this.mode !== 'riding') M.setPose(this.oneShot.pose, { k });
    }
    // gaze
    M.lookAt(this._gazeTarget());
    M.update(dt);
  }

  _gazeTarget() {
    const g = this.game;
    if (this.lookTarget) return this.lookTarget;
    const head = this.headPos(_head);
    if (this.riding && !g.camera.firstPerson) {
      // look where we're going, or toward where the camera aims (limited by the neck)
      const st = this.bike.ctrl.state;
      const f = _gz.set(Math.sin(st.yaw), 0, Math.cos(st.yaw));
      const cam = g.camera.lookDir(_cd);
      f.lerp(cam.setY(cam.y * 0.4), g.camera.idleLook < 1 ? 0.6 : 0.15);
      return f.multiplyScalar(12).add(head);
    }
    // interesting things nearby (NPCs / interactables) beat the camera direction
    const near = g.interact.focus;
    if (near && near.pos) return _gz.set(near.pos.x, (near.pos.y || this.pos.y) + (near.headY || 1.55), near.pos.z);
    const npc = g.npcs ? g.npcs.nearestTo(this.pos, 5.5) : null;
    if (npc) {
      const d = _gz.copy(npc.pos).sub(this.pos);
      const facing = Math.cos(Math.atan2(d.x, d.z) - this.yaw);
      if (facing > 0.1) return _gz.set(npc.pos.x, npc.pos.y + 1.55, npc.pos.z);
    }
    return g.camera.lookDir(_cd).multiplyScalar(10).add(head);
  }

  _updateLocked(dt) {
    const M = this.model;
    this.vel.set(0, 0, 0);
    M.root.position.copy(this.pos);
    if (this.faceTarget) {
      const want = Math.atan2(this.faceTarget.x - this.pos.x, this.faceTarget.z - this.pos.z);
      this.yaw = dampAngle(this.yaw, want, 8, dt);
    }
    M.root.rotation.y = this.yaw;
    if (!this.oneShot) M.setPose(this.talking ? 'talk' : 'listen');
  }

  _updateFoot(dt, input) {
    const g = this.game, col = g.col, M = this.model;
    const cam = g.camera;
    // Character-relative ("tank") controls: A/D turn, W walks forward, S backs up.
    // The camera always sits behind the character, so forward is always "into the screen".
    void cam;
    const mx = input.moveX, my = input.moveY;
    const running = (input.down('ShiftLeft') || input.down('ShiftRight')) && my > 0;
    const turnRate = (running ? 2.4 : 2.9) * (my < -0.1 ? 0.7 : 1);
    this.yaw = wrapAngle(this.yaw - mx * turnRate * dt);
    const turnDelta = Math.abs(mx) > 0.1 && Math.abs(my) < 0.1 ? 1 : 0;
    const fwd = _w.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const speed = my > 0 ? (running ? RUN : WALK) * my : my * WALK * 0.55;
    const accel = this.grounded ? 14 : 4;
    this.vel.x = damp(this.vel.x, fwd.x * speed, accel, dt);
    this.vel.z = damp(this.vel.z, fwd.z * speed, accel, dt);
    // move with collision + NPC/car pushes
    const res = col.move(this.pos, this.vel.x * dt, this.vel.z * dt, R, this.grounded ? STEP : 0.2, 1.8);
    void res;
    for (const d of col.dynamicNear(this.pos.x, this.pos.z, R)) {
      const dx = this.pos.x - d.x, dz = this.pos.z - d.z, dist = Math.hypot(dx, dz) || 0.01, push = d.r + R - dist;
      if (push > 0) {
        const nx = this.pos.x + (dx / dist) * push, nz = this.pos.z + (dz / dist) * push;
        if (!col.blocked(nx, nz, R, this.pos.y, STEP)) { this.pos.x = nx; this.pos.z = nz; }
        if (d.kind === 'car' && d.speed > 4) { this.vy = 4; this.grounded = false; this.vel.set(dx / dist * 6, 0, dz / dist * 6); g.audio.sfx('honk'); M.setExpression('surprised', 1.5); }
      }
    }
    // vertical
    const gy = col.surfaceAt(this.pos.x, this.pos.z, this.pos.y, STEP);
    if (this.grounded) {
      if (gy < this.pos.y - 0.4) { this.grounded = false; this.vy = 0; }
      else this.pos.y = damp(this.pos.y, gy, 25, dt);
      if (input.consume('Space')) { this.vy = JUMP; this.grounded = false; g.audio.sfx('hop'); }
    }
    if (!this.grounded) {
      this.vy -= G * dt;
      this.pos.y += this.vy * dt;
      const g2 = col.surfaceAt(this.pos.x, this.pos.z, this.pos.y + 0.1, STEP);
      if (this.pos.y <= g2 && this.vy <= 0) {
        if (this.vy < -9) { this.landT = 0.3; g.audio.sfx('land'); g.particles.burst('dust', this.pos, 8); g.camera.addShake(Math.min(0.6, -this.vy / 40)); }
        if (this.vy < -24) M.setExpression('surprised', 1.2);
        this.pos.y = g2; this.vy = 0; this.grounded = true;
      }
    }
    if (isWater(this.pos.x, this.pos.z) && this.pos.y < WATER_Y + 0.1) { this._splash(); return; }
    if (this.grounded && !isWater(this.pos.x, this.pos.z)) {
      this.safeTimer += dt;
      if (this.safeTimer > 0.6) { this.safeTimer = 0; this.lastSafe.copy(this.pos); }
    }
    // animation
    this.landT -= dt;
    const hs = Math.hypot(this.vel.x, this.vel.z);
    const localF = Math.cos(Math.atan2(this.vel.x, this.vel.z) - this.yaw);
    if (!this.grounded) M.setPose(this.vy < -14 ? 'fallAir' : 'jump', { vy: this.vy });
    else if (this.landT > 0) M.setPose('land');
    else if (hs > 5.2) M.setPose('run');
    else if (hs > 0.4) M.setPose(localF < -0.3 ? 'walkBack' : 'walk', { cadence: 4 + hs * 1.6, amt: clamp(hs / 3.6, 0.4, 1) });
    else if (turnDelta > 0.5) M.setPose('turn');
    else M.setPose('idle');
    M.root.position.copy(this.pos);
    M.root.rotation.set(0, this.yaw, 0);
  }

  _updateRiding(dt, input) {
    const g = this.game, b = this.bike, st = b.ctrl.state, M = this.model;
    const steer = input.moveX;
    const ctrlIn = {
      throttle: input.throttle, brake: input.brake, steer,
      jump: input.consume('Space'), wheelie: input.down('KeyQ') || input.down('ControlLeft'),
      boost: input.down('ShiftLeft') || input.down('ShiftRight'),
    };
    if (g.tricks) g.tricks.handleInput(input, b);
    b.ctrl.update(dt, ctrlIn);
    this.pos.copy(st.pos);
    this.yaw = st.yaw;
    for (const e of b.ctrl.events) g.onBikeEvent(e, b);
    if (this.mode !== 'riding') return; // crashed / splashed during event handling
    const accel = clamp((input.throttle - input.brake * 0.7) * Math.min(1, Math.abs(st.speed) / 4), -1, 1);
    const tp = g.tricks && g.tricks.riderPose();
    if (tp) M.setPose(tp.pose, tp.params);
    else M.setPose('ride', { lean: st.lean, accel, stand: st.grounded ? (st.wheelie > 0.2 ? 0.15 : 0) : 1 });
    if (st.wheelie > 0.3) M.setExpression('happy', 0.3);
  }

  _splash() {
    const g = this.game;
    g.particles.burst('splash', this.pos, 30);
    g.audio.sfx('splash');
    g.ui.toast('SPLASH! Back to dry land.', 'warn');
    const s = this.lastSafe;
    this.teleport(s.x, s.z, undefined, s.y);
  }
}
const _tmp = new THREE.Vector3(), _head = new THREE.Vector3(), _gz = new THREE.Vector3(), _cd = new THREE.Vector3(), _w = new THREE.Vector3();
