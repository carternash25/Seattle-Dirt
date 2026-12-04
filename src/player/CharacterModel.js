// Procedural chunky "pixel cartoon" humanoid used for the player and every NPC.
// Joints are animated procedurally (pose functions blended over time), which keeps
// the rig light. Replacement path: load player_male.glb with GLTFLoader and drive
// its skeleton with the same pose names (see README).
import * as THREE from 'three';
import { toon, toonMap } from '../world/materials.js';
import { shirtTex } from '../world/textures.js';
import { clamp, damp, lerp, shade } from '../core/utils.js';

export const DEFAULT_LOOK = {
  body: 'boy', skin: '#e3a27a', hair: '#5a3418', shirt: '#f2f2ee', graphic: 'flame',
  pants: '#2b3a5c', shoes: '#f4f4f4', accent: '#d8282a', cap: '#2a4fa8', capFront: '#f4f4f4', brim: '#d8282a',
  capOn: true, capBack: false, hairStyle: 'curly',
};

const KEYS = ['bodyY', 'bodyZ', 'rootPitch', 'hipsX', 'hipsY', 'hipsZ', 'spineX', 'spineY', 'spineZ', 'neckX', 'lShX', 'lShZ', 'lElX', 'rShX', 'rShZ', 'rElX', 'lHipX', 'lHipZ', 'lKneeX', 'rHipX', 'rHipZ', 'rKneeX', 'lAnkX', 'rAnkX'];

function m(w, h, d, mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

export class CharacterModel {
  constructor(look = {}, { outline = false, lod = false } = {}) {
    this.look = { ...DEFAULT_LOOK, ...look };
    this.outline = outline;
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    this.cur = Object.fromEntries(KEYS.map((k) => [k, 0]));
    this.target = { ...this.cur };
    this.t = Math.random() * 10;
    this.blink = 2 + Math.random() * 3;
    this.expression = 'neutral';
    this.exprTimer = 0;
    this.gaze = { yaw: 0, pitch: 0, eyeX: 0, eyeY: 0 };
    this.gazeTarget = null;
    this.headVisible = true;
    this._build();
  }

  _build() {
    const L = this.look;
    const skin = toon(L.skin), hair = toon(L.hair), pants = toon(L.pants), pantsD = toon(shade(L.pants, -0.25));
    const shirt = toon(L.shirt), shoes = toon(L.shoes), accent = toon(L.accent), black = toon('#1b1b1f');
    const shirtFront = toonMap(shirtTex(L.shirt, L.graphic));
    this.mats = { skin, hair, pants, shirt };
    const girl = L.body === 'girl';
    const R = this.root;
    this.body = new THREE.Group(); R.add(this.body);
    this.hips = new THREE.Group(); this.hips.position.y = 0.92; this.body.add(this.hips);
    this.hips.add(m(0.44, 0.2, 0.27, pants, 0, 0, 0));
    // belt chain
    this.hips.add(m(0.03, 0.03, 0.2, toon('#c9ccd2'), 0.23, -0.06, 0.02));
    this.spine = new THREE.Group(); this.spine.position.y = 0.08; this.hips.add(this.spine);
    const torsoW = girl ? 0.42 : 0.5;
    const torso = m(torsoW, 0.56, 0.28, [shirt, shirt, shirt, shirt, shirtFront, shirt], 0, 0.28, 0);
    this.spine.add(torso);
    this.spine.add(m(0.2, 0.025, 0.02, toon('#c9ccd2'), 0, 0.5, 0.145));
    this.spine.add(m(0.06, 0.08, 0.02, toon('#c9ccd2'), 0, 0.38, 0.15));
    this.neck = new THREE.Group(); this.neck.position.y = 0.58; this.spine.add(this.neck);
    this.neck.add(m(0.14, 0.08, 0.14, skin, 0, 0.02, 0));
    this.head = new THREE.Group(); this.head.position.y = 0.06; this.neck.add(this.head);
    const H = this.head;
    H.add(m(0.44, 0.44, 0.42, skin, 0, 0.23, 0));
    H.add(m(0.05, 0.1, 0.08, skin, 0.235, 0.22, 0)); H.add(m(0.05, 0.1, 0.08, skin, -0.235, 0.22, 0));
    H.add(m(0.06, 0.07, 0.05, toon(shade(L.skin, -0.12)), 0, 0.2, 0.225));
    // eyes
    this.eyes = [];
    const white = toon('#ffffff'), iris = toon('#5a3418'), dark = toon('#1a1010');
    for (const s of [-1, 1]) {
      const eg = new THREE.Group(); eg.position.set(s * 0.1, 0.25, 0.212);
      eg.add(m(0.11, 0.1, 0.02, white, 0, 0, 0));
      const pupil = new THREE.Group();
      pupil.add(m(0.065, 0.075, 0.02, iris, 0, 0, 0.008));
      pupil.add(m(0.035, 0.04, 0.02, dark, 0, -0.005, 0.012));
      pupil.add(m(0.018, 0.018, 0.02, white, 0.015, 0.018, 0.016));
      eg.add(pupil);
      eg.userData.pupil = pupil;
      H.add(eg); this.eyes.push(eg);
    }
    this.brows = [];
    for (const s of [-1, 1]) { const b = m(0.12, 0.035, 0.03, toon(shade(L.hair, -0.3)), s * 0.1, 0.335, 0.215); H.add(b); this.brows.push(b); }
    this.mouth = m(0.13, 0.03, 0.02, toon('#7a2020'), 0, 0.1, 0.213);
    H.add(this.mouth);
    if (girl) { H.add(m(0.035, 0.02, 0.02, toon('#e85a7a'), 0.17, 0.15, 0.212)); H.add(m(0.035, 0.02, 0.02, toon('#e85a7a'), -0.17, 0.15, 0.212)); }
    // hair
    if (L.hairStyle === 'long' || girl) {
      H.add(m(0.48, 0.14, 0.46, hair, 0, 0.47, 0));
      H.add(m(0.48, 0.55, 0.12, hair, 0, 0.18, -0.2));
      H.add(m(0.08, 0.45, 0.4, hair, 0.24, 0.2, -0.02)); H.add(m(0.08, 0.45, 0.4, hair, -0.24, 0.2, -0.02));
      H.add(m(0.46, 0.08, 0.1, hair, 0, 0.4, 0.2));
      if (L.hairStyle === 'puff') for (let i = 0; i < 10; i++) H.add(m(0.16, 0.16, 0.16, hair, Math.cos(i) * 0.24, 0.45 + Math.sin(i * 2.3) * 0.08, Math.sin(i) * 0.24));
    } else {
      H.add(m(0.48, 0.12, 0.46, hair, 0, 0.47, 0));
      H.add(m(0.47, 0.3, 0.1, hair, 0, 0.32, -0.2));
      H.add(m(0.06, 0.2, 0.38, hair, 0.235, 0.37, -0.02)); H.add(m(0.06, 0.2, 0.38, hair, -0.235, 0.37, -0.02));
      if (L.hairStyle === 'curly') {
        const spots = [[-0.14, 0.42, 0.21], [0, 0.41, 0.22], [0.13, 0.43, 0.21], [-0.22, 0.33, 0.12], [0.22, 0.34, 0.1], [0.24, 0.42, -0.12], [-0.24, 0.42, -0.1], [0, 0.55, -0.1], [0.1, 0.56, 0.05]];
        for (const [x, y, z] of spots) H.add(m(0.11, 0.11, 0.11, hair, x, y, z));
      }
    }
    if (L.capOn) {
      const capMat = toon(L.cap), capF = toon(L.capFront);
      const crown = m(0.47, 0.16, 0.45, L.capBack ? [capMat, capMat, capMat, capMat, capMat, capF] : [capMat, capMat, capMat, capMat, capF, capMat], 0, 0.54, 0);
      H.add(crown);
      const brimZ = L.capBack ? -0.3 : 0.3;
      H.add(m(0.42, 0.03, 0.22, toon(L.brim), 0, 0.47, brimZ));
      H.add(m(0.06, 0.04, 0.06, toon(L.brim), 0, 0.63, 0));
    }
    // arms
    const armW = girl ? 0.11 : 0.12;
    const mkArm = (s) => {
      const sh = new THREE.Group(); sh.position.set(s * (torsoW / 2 + 0.07), 0.5, 0); this.spine.add(sh);
      sh.add(m(0.17, 0.2, 0.18, shirt, 0, -0.07, 0));
      sh.add(m(armW, 0.18, armW, skin, 0, -0.22, 0));
      const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
      el.add(m(armW - 0.01, 0.24, armW - 0.01, skin, 0, -0.12, 0));
      el.add(m(0.13, 0.08, 0.13, black, 0, -0.2, 0));
      el.add(m(0.13, 0.025, 0.135, accent, 0, -0.2, 0));
      el.add(m(0.12, 0.12, 0.09, skin, 0, -0.3, 0));
      return { sh, el };
    };
    const la = mkArm(1), ra = mkArm(-1);
    this.lSh = la.sh; this.lEl = la.el; this.rSh = ra.sh; this.rEl = ra.el;
    // legs
    const mkLeg = (s) => {
      const hip = new THREE.Group(); hip.position.set(s * 0.115, -0.06, 0); this.hips.add(hip);
      hip.add(m(0.2, 0.42, 0.22, pants, 0, -0.21, 0));
      hip.add(m(0.06, 0.16, 0.14, pantsD, s * 0.12, -0.25, 0));
      hip.add(m(0.03, 0.18, 0.04, accent, s * 0.13, -0.38, 0.03));
      const knee = new THREE.Group(); knee.position.y = -0.42; hip.add(knee);
      knee.add(m(0.19, 0.36, 0.21, pants, 0, -0.18, 0));
      knee.add(m(0.2, 0.06, 0.22, pantsD, 0, -0.34, 0));
      const ank = new THREE.Group(); ank.position.y = -0.4; knee.add(ank);
      ank.add(m(0.21, 0.14, 0.33, shoes, 0, -0.03, 0.05));
      ank.add(m(0.215, 0.045, 0.335, accent, 0, -0.09, 0.05));
      ank.add(m(0.08, 0.06, 0.2, toon('#2c55b8'), s * 0.07, 0.0, 0.05));
      return { hip, knee, ank };
    };
    const ll = mkLeg(1), rl = mkLeg(-1);
    this.lHip = ll.hip; this.lKnee = ll.knee; this.lAnk = ll.ank; this.rHip = rl.hip; this.rKnee = rl.knee; this.rAnk = rl.ank;
    if (this.outline) this._addOutline();
    this.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }

  _addOutline() {
    const mat = new THREE.MeshBasicMaterial({ color: '#141418', side: THREE.BackSide });
    const list = [];
    this.root.traverse((o) => { if (o.isMesh && o.geometry.parameters && o.geometry.parameters.width > 0.06) list.push(o); });
    for (const o of list) {
      const p = o.geometry.parameters;
      const ol = new THREE.Mesh(o.geometry, mat);
      ol.scale.set(1 + 0.035 / p.width, 1 + 0.035 / p.height, 1 + 0.035 / p.depth);
      ol.castShadow = false;
      o.add(ol);
    }
  }

  setHeadVisible(v) { this.head.visible = v; this.headVisible = v; }
  setExpression(e, dur = 2) { this.expression = e; this.exprTimer = dur; }

  /** Pose library. t = time, p = params. Returns partial target. */
  static pose(name, t, p = {}) {
    const s = Math.sin, c = Math.cos;
    switch (name) {
      case 'idle': return { spineX: 0.02 * s(t * 2), lShZ: 0.08, rShZ: -0.08, lElX: -0.15, rElX: -0.15, bodyY: 0.006 * s(t * 2), neckX: 0.02 * s(t * 1.3) };
      case 'walk': case 'walkBack': {
        const ph = t * (p.cadence || 9) * (name === 'walkBack' ? -1 : 1), a = 0.55 * (p.amt || 1);
        return { lHipX: -a * s(ph), rHipX: a * s(ph), lKneeX: Math.max(0, 0.7 * s(ph - 1.2)) + 0.05, rKneeX: Math.max(0, 0.7 * s(ph + Math.PI - 1.2)) + 0.05, lShX: a * 0.8 * s(ph), rShX: -a * 0.8 * s(ph), lElX: -0.25, rElX: -0.25, lShZ: 0.06, rShZ: -0.06, bodyY: 0.03 * Math.abs(c(ph)), spineX: 0.04, hipsY: 0.08 * s(ph), spineY: -0.1 * s(ph) };
      }
      case 'run': {
        const ph = t * 13, a = 0.95;
        return { lHipX: -a * s(ph) - 0.15, rHipX: a * s(ph) - 0.15, lKneeX: Math.max(0, 1.4 * s(ph - 1.3)) + 0.2, rKneeX: Math.max(0, 1.4 * s(ph + Math.PI - 1.3)) + 0.2, lShX: 0.9 * s(ph), rShX: -0.9 * s(ph), lElX: -1.3, rElX: -1.3, lShZ: 0.1, rShZ: -0.1, bodyY: 0.07 * Math.abs(c(ph)) - 0.03, spineX: 0.22, hipsY: 0.12 * s(ph), spineY: -0.2 * s(ph) };
      }
      case 'jump': {
        const up = p.vy > 0;
        return { lHipX: -0.9, rHipX: up ? -0.2 : -0.5, lKneeX: 1.2, rKneeX: up ? 0.4 : 0.9, lShX: up ? -2.6 : -1.4, rShX: up ? 0.4 : -1.2, lShZ: 0.4, rShZ: -0.6, lElX: -0.4, rElX: -0.5, spineX: up ? -0.05 : 0.1 };
      }
      case 'fallAir': return { lHipX: -0.6, rHipX: 0.3, lKneeX: 0.8, rKneeX: 0.5, lShZ: 2.2, rShZ: -2.2, lElX: -0.3, rElX: -0.3, spineX: -0.2 + 0.2 * s(t * 8) };
      case 'land': return { bodyY: -0.18, lHipX: -0.7, rHipX: -0.7, lKneeX: 1.3, rKneeX: 1.3, lAnkX: -0.5, rAnkX: -0.5, spineX: 0.4, lShX: -0.5, rShX: -0.5, lShZ: 0.4, rShZ: -0.4 };
      case 'turn': { const ph = t * 12; return { lHipX: -0.25 * s(ph), rHipX: 0.25 * s(ph), lKneeX: Math.max(0, 0.4 * s(ph)), rKneeX: Math.max(0, -0.4 * s(ph)), lShZ: 0.1, rShZ: -0.1, lElX: -0.2, rElX: -0.2 }; }
      case 'trick': { // dirt bike air tricks; amt 0..1 = how far out the rider is
        const a = p.amt || 0;
        const base = { bodyY: 0.26, spineX: 0.25, lHipX: -0.85, rHipX: -0.85, lHipZ: 0.28, rHipZ: -0.28, lKneeX: 1.0, rKneeX: 1.0, lAnkX: -0.3, rAnkX: -0.3, lShX: -1.1, rShX: -1.1, lShZ: 0.32, rShZ: -0.32, lElX: -0.55, rElX: -0.55, neckX: -0.4 };
        const mix = (o) => { const r = { ...base }; for (const k in o) r[k] = (base[k] || 0) + (o[k] - (base[k] || 0)) * a; return r; };
        switch (p.trick) {
          case 'superman': return mix({ bodyY: 0.55, rootPitch: 1.15, spineX: 0.1, lHipX: 0.15, rHipX: 0.15, lHipZ: 0.12, rHipZ: -0.12, lKneeX: 0.1, rKneeX: 0.1, lAnkX: 0.4, rAnkX: 0.4, lShX: -0.75, rShX: -0.75, lShZ: 0.2, rShZ: -0.2, lElX: -0.15, rElX: -0.15, neckX: -1.0 });
          case 'cancan': return mix({ bodyY: 0.34, spineX: 0.15, spineZ: -0.2, lHipX: -1.45, lHipZ: -0.75, lKneeX: 0.15, lAnkX: 0.3, rHipX: -0.75, rKneeX: 0.9 });
          case 'backflip': case 'spin': return mix({ bodyY: 0.18, spineX: 0.55, lHipX: -1.4, rHipX: -1.4, lKneeX: 1.8, rKneeX: 1.8, lElX: -0.9, rElX: -0.9, neckX: -0.2 });
          default: return base;
        }
      }
      case 'ride': {
        const lean = p.lean || 0, acc = p.accel || 0, stand = p.stand || 0;
        return {
          bodyY: 0.04 + stand * 0.22, spineX: 0.38 + acc * 0.2 - stand * 0.15, spineZ: -lean * 0.5, hipsZ: 0,
          lHipX: -1.25 + stand * 0.5, rHipX: -1.25 + stand * 0.5, lHipZ: 0.28 + Math.max(0, lean) * 0.4, rHipZ: -0.28 + Math.min(0, lean) * 0.4,
          lKneeX: 1.65 - stand * 0.7, rKneeX: 1.65 - stand * 0.7, lAnkX: -0.3, rAnkX: -0.3,
          lShX: -1.05 - acc * 0.15 + stand * 0.2, rShX: -1.05 - acc * 0.15 + stand * 0.2, lShZ: 0.32, rShZ: -0.32, lElX: -0.55, rElX: -0.55,
          neckX: -0.35 - acc * 0.1,
        };
      }
      case 'mount': {
        const k = p.k || 0, swing = Math.sin(k * Math.PI);
        return { rHipX: -1.0 * k - 0.6 * swing, rHipZ: -1.1 * swing - 0.28 * k, lHipX: -1.25 * k, lHipZ: 0.28 * k, lKneeX: 1.6 * k, rKneeX: 1.6 * k + 0.4 * swing, lShX: -1.05 * k, rShX: -1.05 * k, lShZ: 0.32 * k, rShZ: -0.32 * k, lElX: -0.55 * k, rElX: -0.55 * k, spineX: 0.38 * k + 0.2 * swing, bodyY: 0.1 * swing };
      }
      case 'ragdoll': return { lShZ: 2.4 + 0.4 * s(t * 14), rShZ: -2.4 - 0.4 * s(t * 13), lHipX: -0.8 + 0.6 * s(t * 11), rHipX: 0.4 - 0.6 * s(t * 12), lKneeX: 0.8, rKneeX: 0.6, lElX: -0.5, rElX: -0.5, spineX: -0.3 };
      case 'lying': return { rootPitch: -1.5, bodyY: 0.18, lShZ: 1.4, rShZ: -1.4, lHipZ: 0.2, rHipZ: -0.2, lKneeX: 0.2 };
      case 'getup': { const k = p.k || 0; return { rootPitch: -1.5 * (1 - k), bodyY: 0.18 * (1 - k) - 0.15 * s(k * Math.PI), lHipX: -1.2 * s(k * Math.PI), rHipX: -0.4 * s(k * Math.PI), lKneeX: 1.6 * s(k * Math.PI), rKneeX: 0.8 * s(k * Math.PI), spineX: 0.6 * s(k * Math.PI), lShX: -0.6 * s(k * Math.PI), rShX: -0.6 * s(k * Math.PI) }; }
      case 'talk': return { lShZ: 0.08, rShX: -0.5 + 0.25 * s(t * 3.1), rElX: -1.2 + 0.3 * s(t * 4.3), rShZ: -0.15, lElX: -0.2, neckX: 0.05 * s(t * 2.7), spineY: 0.05 * s(t * 1.7) };
      case 'listen': return { lShZ: 0.08, rShZ: -0.08, lElX: -0.15, rElX: -0.15, neckX: 0.06 + 0.04 * s(t * 1.5) };
      case 'pickup': { const k = p.k !== undefined ? p.k : 1; const d = Math.sin(Math.min(1, k) * Math.PI); return { spineX: 0.9 * d, lHipX: -0.9 * d, rHipX: -0.9 * d, lKneeX: 1.3 * d, rKneeX: 1.3 * d, bodyY: -0.28 * d, lShX: -1.2 * d, rShX: -1.2 * d, lAnkX: -0.4 * d, rAnkX: -0.4 * d }; }
      case 'prep': return { spineX: 0.25, lShX: -0.9 + 0.25 * s(t * 9), rShX: -0.9 - 0.25 * s(t * 9), lElX: -0.7, rElX: -0.7, lShZ: 0.15, rShZ: -0.15, neckX: 0.35 };
      case 'fish': { const r = p.reel ? 0.18 * s(t * 18) : 0; return { lShX: -1.0, rShX: -1.15 + r, lElX: -0.55, rElX: -0.5, lShZ: 0.15, rShZ: -0.15, spineX: p.pull ? -0.18 : 0.06, neckX: 0.1, bodyY: 0.004 * s(t * 2) }; }
      case 'busk': return { lShX: -0.9, rShX: -0.6 + 0.25 * s(t * 14), lElX: -1.4, rElX: -0.9, lShZ: 0.3, rShZ: -0.2, spineX: 0.05, neckX: 0.08 * s(t * 3) };
      case 'sleep': return { rootPitch: -1.5, bodyY: 0.12, lShZ: 0.6, rShZ: -0.6, lElX: -0.6, rElX: -0.6, lHipX: -0.3, rHipX: -0.3, lKneeX: 0.5, rKneeX: 0.5 };
      case 'handover': return { rShX: -1.5, rElX: -0.1, rShZ: -0.1, lShZ: 0.1, spineX: 0.1, lElX: -0.2 };
      case 'celebrate': { const b = Math.abs(s(t * 9)); return { bodyY: 0.12 * b, rShX: -2.9, rElX: -0.4 - 0.3 * b, rShZ: -0.2, lShZ: 0.5, lElX: -1.4, lShX: -0.5, lHipX: -0.3 * b, rHipX: -0.1, lKneeX: 0.6 * b, rKneeX: 0.3 * b, spineX: -0.1 }; }
      case 'wave': return { rShZ: -2.6, rElX: -0.3 + 0.4 * s(t * 10), rShX: -0.2, lShZ: 0.08, lElX: -0.15 };
      case 'sit': return { bodyY: -0.45, lHipX: -1.5, rHipX: -1.5, lKneeX: 1.5, rKneeX: 1.5, spineX: -0.05, lShX: -0.3, rShX: -0.3, lElX: -0.6, rElX: -0.6, lShZ: 0.05, rShZ: -0.05 };
      case 'eat': return { bodyY: -0.45, lHipX: -1.5, rHipX: -1.5, lKneeX: 1.5, rKneeX: 1.5, rShX: -1.4 + 0.3 * s(t * 3), rElX: -1.6, lShX: -0.6, lElX: -0.8, neckX: 0.15 };
      case 'dodge': return { spineZ: p.side * 0.5, lShZ: 1.6, rShZ: -1.6, lHipZ: 0.3, rHipZ: -0.3, lKneeX: 0.5, rKneeX: 0.5, bodyY: -0.08 };
      case 'angry': return { lShZ: 0.4, rShZ: -0.4, lElX: -1.6, rElX: -1.6, lShX: -0.3, rShX: -0.3, spineX: 0.1 + 0.05 * s(t * 12) };
      default: return {};
    }
  }

  /** Set the target pose (blended toward over time). */
  setPose(name, p) { this.target = CharacterModel.pose(name, this.t, p); this.poseName = name; }

  update(dt, { rate = 12, cheap = false } = {}) {
    this.t += dt;
    const tg = this.target;
    for (const k of KEYS) this.cur[k] = damp(this.cur[k], tg[k] || 0, rate, dt);
    const c = this.cur;
    this.body.position.y = c.bodyY;
    this.body.rotation.x = c.rootPitch;
    this.hips.rotation.set(c.hipsX, c.hipsY, c.hipsZ);
    this.spine.rotation.set(c.spineX, c.spineY, c.spineZ);
    this.lSh.rotation.set(c.lShX, 0, c.lShZ); this.rSh.rotation.set(c.rShX, 0, c.rShZ);
    this.lEl.rotation.x = c.lElX; this.rEl.rotation.x = c.rElX;
    this.lHip.rotation.set(c.lHipX, 0, c.lHipZ); this.rHip.rotation.set(c.rHipX, 0, c.rHipZ);
    this.lKnee.rotation.x = c.lKneeX; this.rKnee.rotation.x = c.rKneeX;
    this.lAnk.rotation.x = c.lAnkX; this.rAnk.rotation.x = c.rAnkX;
    if (cheap) { this.neck.rotation.set(c.neckX, 0, 0); return; }
    this._updateGaze(dt);
    this._updateFace(dt);
  }

  /** Point the head + eyes at a world position, within natural limits. */
  lookAt(worldPos) { this.gazeTarget = worldPos; }

  _updateGaze(dt) {
    let yaw = 0, pitch = 0;
    if (this.gazeTarget) {
      const hp = _v1.setFromMatrixPosition(this.neck.matrixWorld);
      const dir = _v2.copy(this.gazeTarget).sub(hp);
      this.spine.getWorldQuaternion(_q).invert();
      dir.applyQuaternion(_q);
      yaw = Math.atan2(dir.x, dir.z);
      pitch = -Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
      if (Math.abs(yaw) > 2.4) yaw = 0; // directly behind: don't snap around
    }
    const hy = clamp(yaw, -1.1, 1.1), hp2 = clamp(pitch, -0.6, 0.55);
    const g = this.gaze;
    g.yaw = damp(g.yaw, hy, 6, dt);
    g.pitch = damp(g.pitch, hp2, 6, dt);
    g.eyeX = damp(g.eyeX, clamp((yaw - g.yaw) * 0.05 + yaw * 0.015, -0.026, 0.026), 14, dt);
    g.eyeY = damp(g.eyeY, clamp(-(pitch - g.pitch) * 0.04 - pitch * 0.01, -0.018, 0.018), 14, dt);
    this.neck.rotation.set(this.cur.neckX + g.pitch * 0.4, g.yaw * 0.35, 0);
    this.head.rotation.set(g.pitch * 0.6, g.yaw * 0.65, 0);
    for (const e of this.eyes) e.userData.pupil.position.set(g.eyeX, g.eyeY, 0);
  }

  _updateFace(dt) {
    this.blink -= dt;
    let eyeScale = 1;
    if (this.blink < 0) { eyeScale = 0.1; if (this.blink < -0.12) this.blink = 2 + Math.random() * 4; }
    if (this.exprTimer > 0) { this.exprTimer -= dt; if (this.exprTimer <= 0) this.expression = 'neutral'; }
    const e = this.expression;
    let browY = 0.335, browRot = 0, mouthW = 0.13, mouthH = 0.03, mouthY = 0.1;
    if (e === 'happy') { mouthW = 0.17; mouthH = 0.06; browY = 0.35; eyeScale *= 0.8; }
    else if (e === 'laugh') { mouthW = 0.16; mouthH = 0.09; browY = 0.355; eyeScale = 0.25; }
    else if (e === 'surprised') { mouthW = 0.07; mouthH = 0.08; browY = 0.365; eyeScale *= 1.15; }
    else if (e === 'angry') { browRot = 0.35; browY = 0.32; mouthW = 0.1; mouthH = 0.025; }
    else if (e === 'sad') { browRot = -0.3; mouthW = 0.09; mouthY = 0.09; }
    else if (e === 'talk') { mouthH = 0.025 + Math.abs(Math.sin(this.t * 16)) * 0.05; mouthW = 0.11; }
    for (const ey of this.eyes) ey.scale.y = damp(ey.scale.y, eyeScale, 30, dt);
    this.brows[0].position.y = this.brows[1].position.y = damp(this.brows[0].position.y, browY, 12, dt);
    this.brows[0].rotation.z = damp(this.brows[0].rotation.z, -browRot, 12, dt);
    this.brows[1].rotation.z = damp(this.brows[1].rotation.z, browRot, 12, dt);
    this.mouth.scale.x = damp(this.mouth.scale.x, mouthW / 0.13, 14, dt);
    this.mouth.scale.y = damp(this.mouth.scale.y, mouthH / 0.03, 14, dt);
    this.mouth.position.y = lerp(this.mouth.position.y, mouthY, 0.2);
  }

  dispose() {
    this.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  }
}
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion();
