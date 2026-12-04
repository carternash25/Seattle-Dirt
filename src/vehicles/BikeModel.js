// Procedural chunky dirt bike modelled on the starter-bike reference sheet:
// knobby tyres, spoked rims, gold fork, coloured shrouds, white side plates,
// copper header pipe and a silver muffler. Faces +z. Replacement path: dirt_bike_*.glb.
import * as THREE from 'three';
import { toon, glow, beamMesh } from '../world/materials.js';
import { tireTex, signTex } from '../world/textures.js';
import { shade } from '../core/utils.js';

const WHEEL_R = 0.37;
export const BIKE_DIMS = { wheelR: WHEEL_R, rearZ: -0.72, frontZ: 0.73 };

function box(w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  return m;
}

function makeWheel(rimMat, discMat) {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshToonMaterial({ map: tireTex(), color: '#ffffff' });
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.17, 16), tireMat);
  tire.rotation.z = Math.PI / 2; tire.castShadow = true; g.add(tire);
  const knob = toon('#1c1c1f');
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.add(box(0.19, 0.06, 0.07, knob, 0, Math.sin(a) * (WHEEL_R + 0.01), Math.cos(a) * (WHEEL_R + 0.01), -a));
  }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R - 0.09, 0.025, 4, 16), rimMat);
  rim.rotation.y = Math.PI / 2; g.add(rim);
  const spokeMat = toon('#c9ccd2');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.add(box(0.02, (WHEEL_R - 0.1) * 2, 0.02, spokeMat, 0, 0, 0, a));
  }
  g.add(box(0.14, 0.09, 0.09, toon('#9aa0aa'), 0, 0, 0));
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.015, 12), discMat);
  disc.rotation.z = Math.PI / 2; disc.position.x = 0.1; g.add(disc);
  g.userData.rim = rim;
  return g;
}

export class BikeModel {
  constructor(def, custom = {}) {
    this.def = def;
    this.custom = { primary: def.primary, secondary: def.secondary, accessories: [], ...custom };
    this.root = new THREE.Group(); // positioned at ground between wheels; yaw only
    this.root.rotation.order = 'YXZ';
    this.tilt = new THREE.Group(); // pitch (slopes / air) + lean
    this.tilt.rotation.order = 'YXZ';
    this.root.add(this.tilt);
    this.wheeliePivot = new THREE.Group(); this.wheeliePivot.position.z = BIKE_DIMS.rearZ;
    this.tilt.add(this.wheeliePivot);
    this.body = new THREE.Group(); this.body.position.z = -BIKE_DIMS.rearZ;
    this.wheeliePivot.add(this.body);
    this.build();
  }

  build() {
    const B = this.body;
    while (B.children.length) B.remove(B.children[0]);
    const c = this.custom, acc = new Set(c.accessories || []);
    const P = toon(c.primary, { unique: true }), S = toon(c.secondary, { unique: true });
    const forkMat = toon(this.def.fork, { unique: true });
    const black = toon('#1d1d21'), silver = toon('#b8bcc4'), dark = toon('#3a3c42'), white = toon('#f1efe8'), copper = toon('#c27a3a');
    const rimMat = acc.has('goldRims') ? toon('#f2c230') : toon('#2a2c33');
    this.mats = { P, S };
    // wheels
    this.rearWheel = makeWheel(rimMat, silver); this.rearWheel.position.set(0, WHEEL_R, BIKE_DIMS.rearZ);
    B.add(this.rearWheel);
    // frame + engine
    B.add(beamMesh(new THREE.Vector3(0, 1.02, 0.48), new THREE.Vector3(0, 0.5, 0.05), 0.045, dark, 4));
    B.add(beamMesh(new THREE.Vector3(0, 1.02, 0.48), new THREE.Vector3(0, 0.98, -0.25), 0.04, dark, 4));
    B.add(beamMesh(new THREE.Vector3(0, 0.98, -0.25), new THREE.Vector3(0, 0.5, -0.12), 0.04, dark, 4));
    B.add(box(0.28, 0.34, 0.42, silver, 0, 0.58, 0.08));
    B.add(box(0.24, 0.22, 0.26, dark, 0, 0.8, 0.12));
    B.add(box(0.3, 0.12, 0.12, silver, 0, 0.82, 0.12));
    B.add(box(0.26, 0.08, 0.5, silver, 0, 0.38, 0.08)); // skid plate
    // exhaust: copper header + muffler on the right (-x)
    B.add(beamMesh(new THREE.Vector3(-0.1, 0.78, 0.28), new THREE.Vector3(-0.17, 0.52, 0.36), 0.04, copper, 6));
    B.add(beamMesh(new THREE.Vector3(-0.17, 0.52, 0.36), new THREE.Vector3(-0.19, 0.6, -0.1), 0.04, copper, 6));
    B.add(beamMesh(new THREE.Vector3(-0.19, 0.6, -0.1), new THREE.Vector3(-0.2, 0.86, -0.42), 0.045, copper, 6));
    B.add(box(0.15, 0.17, 0.48, white, -0.2, 0.94, -0.62, -0.3));
    B.add(box(0.12, 0.13, 0.04, dark, -0.2, 0.99, -0.86, -0.3));
    this.exhaustTip = new THREE.Object3D(); this.exhaustTip.position.set(-0.2, 1.0, -0.9); B.add(this.exhaustTip);
    // swingarm, chain, shock
    for (const s of [-1, 1]) B.add(beamMesh(new THREE.Vector3(s * 0.1, 0.5, -0.08), new THREE.Vector3(s * 0.1, WHEEL_R, BIKE_DIMS.rearZ), 0.035, silver, 4));
    B.add(beamMesh(new THREE.Vector3(0.13, 0.48, 0.0), new THREE.Vector3(0.13, WHEEL_R, BIKE_DIMS.rearZ), 0.015, toon('#e0b020'), 4));
    B.add(beamMesh(new THREE.Vector3(0, 0.52, -0.22), new THREE.Vector3(0, 0.95, -0.3), 0.05, toon('#f5c518'), 6));
    // bodywork: tank, shrouds, seat, rear fender, side plates
    B.add(box(0.34, 0.24, 0.48, P, 0, 1.03, 0.26));
    for (const s of [-1, 1]) {
      B.add(box(0.05, 0.3, 0.46, P, s * 0.2, 0.92, 0.32, 0, 0, s * 0.15));
      B.add(box(0.055, 0.08, 0.3, S, s * 0.215, 0.95, 0.32, 0, 0, s * 0.15));
      B.add(box(0.04, 0.24, 0.42, white, s * 0.15, 0.88, -0.5));
      if (acc.has('tallSeat')) {
        const num = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.18), new THREE.MeshBasicMaterial({ map: signTex(String(this.def.id.length * 7 + 3), { bg: '#f1efe8', fg: '#111', border: null, w: 64, h: 40, font: 'bold 26px monospace' }) }));
        num.position.set(s * 0.175, 0.88, -0.5); num.rotation.y = s * Math.PI / 2; B.add(num);
      }
    }
    B.add(box(0.27, 0.11, 0.9, black, 0, 1.12, -0.22));
    B.add(box(0.24, 0.06, 0.62, P, 0, 1.08, -0.82, -0.18));
    B.add(box(0.14, 0.05, 0.06, glow('#ff3a2a', 1.5), 0, 1.13, -1.12));
    if (acc.has('flames')) {
      const fl = glow('#ff7a1a', 0.9), fy = glow('#ffd23f', 0.9);
      for (const s of [-1, 1]) { B.add(box(0.02, 0.07, 0.3, fl, s * 0.175, 1.04, 0.3)); B.add(box(0.02, 0.05, 0.18, fy, s * 0.178, 1.07, 0.36)); }
    }
    if (acc.has('glow')) {
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.9), new THREE.MeshBasicMaterial({ color: c.secondary === '#1d1d1d' ? '#3ee0ff' : c.secondary, transparent: true, opacity: 0.55, depthWrite: false }));
      gl.rotation.x = -Math.PI / 2; gl.position.set(0, 0.05, 0); B.add(gl);
      this.glowPlate = gl;
    }
    // footpegs
    for (const s of [-1, 1]) B.add(box(0.14, 0.03, 0.05, silver, s * 0.2, 0.48, -0.06));
    // front end: fork pivots at the steering head, raked toward the front axle
    const H = new THREE.Vector3(0, 1.08, 0.5), A = new THREE.Vector3(0, WHEEL_R, BIKE_DIMS.frontZ);
    const rake = Math.atan2(A.z - H.z, H.y - A.y);
    const forkLen = H.distanceTo(A);
    this.forkPivot = new THREE.Group(); this.forkPivot.position.copy(H); this.forkPivot.rotation.x = -rake;
    B.add(this.forkPivot);
    this.steer = new THREE.Group(); this.forkPivot.add(this.steer);
    for (const s of [-1, 1]) {
      this.steer.add(box(0.06, forkLen * 0.55, 0.06, forkMat, s * 0.1, -forkLen * 0.27, 0));
    }
    this.forkLower = new THREE.Group(); this.steer.add(this.forkLower);
    for (const s of [-1, 1]) this.forkLower.add(box(0.065, forkLen * 0.45, 0.065, black, s * 0.1, -forkLen * 0.72, 0));
    this.frontWheel = makeWheel(rimMat, silver);
    this.frontWheel.position.set(0, -forkLen, 0);
    this.frontWheel.rotation.x = rake; // cancel rake so the wheel stays upright
    this.forkLower.add(this.frontWheel);
    this.steer.add(box(0.26, 0.05, 0.12, silver, 0, -0.02, 0));
    const fender = box(0.18, 0.04, 0.6, P, 0, -forkLen + WHEEL_R + 0.12, 0.06);
    fender.rotation.x = rake - 0.1; this.forkLower.add(fender);
    // number plate + headlight
    const plate = box(0.34, 0.32, 0.06, S === P ? white : P, 0, 0.02, 0.12, 0.25);
    this.steer.add(plate);
    this.steer.add(box(0.16, 0.1, 0.05, glow('#fff6c8', 1.8), 0, 0.02, 0.16, 0.25));
    // handlebars
    const bars = new THREE.Group(); bars.position.set(0, 0.16, -0.05); bars.rotation.x = rake;
    bars.add(box(0.76, 0.035, 0.035, black, 0, 0, 0));
    for (const s of [-1, 1]) {
      bars.add(box(0.12, 0.06, 0.06, toon('#2a2a2e'), s * 0.34, 0, 0));
      bars.add(box(0.12, 0.05, 0.14, P, s * 0.34, 0, 0.08));
    }
    bars.add(box(0.05, 0.12, 0.05, black, 0, -0.06, 0));
    this.steer.add(bars);
    // kickstand
    this.kickstand = box(0.03, 0.4, 0.03, dark, 0.16, 0.28, -0.12, 0.4, 0, 0.5);
    B.add(this.kickstand);
    // rider anchor (seat)
    this.riderAnchor = new THREE.Object3D(); this.riderAnchor.position.set(0, 0.25, -0.18);
    B.add(this.riderAnchor);
    this.forkLen = forkLen;
  }

  setCustom(custom) {
    this.custom = { ...this.custom, ...custom };
    const anchorChildren = this.riderAnchor ? [...this.riderAnchor.children] : [];
    this.build();
    for (const ch of anchorChildren) this.riderAnchor.add(ch);
  }

  /** Visual update from controller state. */
  apply(state) {
    this.root.position.copy(state.pos);
    this.root.rotation.y = state.yaw;
    this.tilt.rotation.x = -state.pitch;
    this.tilt.rotation.z = state.lean;
    this.wheeliePivot.rotation.x = -state.wheelie;
    this.rearWheel.rotation.x = state.wheelRot;
    this.frontWheel.children.length && (this.frontWheel.rotation.x = Math.atan2(BIKE_DIMS.frontZ - 0.5, 1.08 - WHEEL_R) + state.wheelRot);
    this.steer.rotation.y = state.steer * 0.45;
    this.forkLower.position.y = state.compress * 0.12;
    this.body.position.y = -state.compress * 0.06;
    this.kickstand.visible = !state.ridden;
  }
}
export { shade };
