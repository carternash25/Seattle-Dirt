// Ambient traffic: cars drive the road graph in the right-hand lane, obey traffic
// lights at 3/4-way intersections, slow for obstacles and honk at the player.
import * as THREE from 'three';
import { toon, glow } from './materials.js';
import { landHeight } from './layout.js';
import { mulberry32, pick, dampAngle, wrapAngle } from '../core/utils.js';

const CAR_COLORS = ['#c0392b', '#2c6fbb', '#e8e8e4', '#f0c020', '#2e8b57', '#8e44ad', '#1d1e22', '#ff7a1a', '#3ee0ff'];

function makeCar(color, kind) {
  const g = new THREE.Group();
  const body = toon(color), dark = toon('#1d1e22'), glass = toon('#2a3d55');
  const add = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
  if (kind === 'bus') {
    add(2.5, 2.4, 9, toon('#2c6fbb'), 0, 1.6, 0); add(2.52, 0.8, 8.6, glass, 0, 2.1, 0); add(2.55, 0.3, 9.05, toon('#f0c020'), 0, 1.0, 0);
    for (const z of [-3.2, 3.2]) for (const x of [-1.1, 1.1]) add(0.35, 0.8, 0.8, dark, x, 0.4, z);
    g.userData.len = 9;
  } else if (kind === 'truck') {
    add(2.2, 1.6, 2.4, body, 0, 1.2, 2.2); add(2.22, 0.6, 1.2, glass, 0, 1.6, 2.6); add(2.3, 2.6, 4.6, toon('#e8e8e4'), 0, 1.7, -1.4);
    for (const z of [-2.6, 2.3]) for (const x of [-1, 1]) add(0.35, 0.8, 0.8, dark, x, 0.4, z);
    g.userData.len = 7;
  } else {
    add(1.9, 0.7, 4.2, body, 0, 0.65, 0); add(1.7, 0.6, 2.2, body, 0, 1.25, -0.2); add(1.72, 0.45, 2.0, glass, 0, 1.28, -0.2);
    for (const z of [-1.35, 1.35]) for (const x of [-0.95, 0.95]) add(0.25, 0.6, 0.6, dark, x, 0.3, z);
    add(1.6, 0.15, 0.05, glow('#fff6c8', 1), 0, 0.75, 2.11);
    add(1.6, 0.15, 0.05, glow('#ff3030', 1), 0, 0.75, -2.11);
    if (kind === 'taxi') add(0.6, 0.25, 0.4, glow('#ffd23f', 1), 0, 1.68, -0.2);
    g.userData.len = 4.4;
  }
  return g;
}

export class Traffic {
  constructor(game, graph, signalHeads) {
    this.game = game;
    this.graph = graph;
    this.cars = [];
    this.rng = mulberry32(99);
    this.phase = 0; // 0 NS green, 1 NS yellow, 2 EW green, 3 EW yellow
    this.phaseT = 0;
    this._buildSignals(signalHeads);
    const usable = graph.edges.filter((e) => Math.hypot(graph.nodes[e.a].x - graph.nodes[e.b].x, graph.nodes[e.a].z - graph.nodes[e.b].z) > 20);
    for (let i = 0; i < 26; i++) {
      const e = pick(this.rng, usable);
      const kind = i % 9 === 0 ? 'bus' : i % 7 === 0 ? 'truck' : i % 5 === 0 ? 'taxi' : 'car';
      const mesh = makeCar(kind === 'taxi' ? '#f0c020' : pick(this.rng, CAR_COLORS), kind);
      game.scene.add(mesh);
      const forward = this.rng() < 0.5;
      const car = { mesh, kind, len: mesh.userData.len, from: forward ? e.a : e.b, to: forward ? e.b : e.a, t: this.rng(), speed: 0, max: kind === 'bus' ? 9 : 11 + this.rng() * 4, pos: new THREE.Vector3(), yaw: 0, wp: null, honkT: 0 };
      car.dyn = { x: 0, z: 0, r: kind === 'bus' ? 2.6 : 1.7, kind: 'car', owner: car, active: true, speed: 0 };
      game.col.dynamic.push(car.dyn);
      this._initCar(car);
      this.cars.push(car);
    }
  }
  _buildSignals(heads) {
    this.lights = {};
    const geo = new THREE.BoxGeometry(0.3, 0.3, 0.12);
    const housing = new THREE.BoxGeometry(0.45, 1.2, 0.35);
    const hm = new THREE.InstancedMesh(housing, toon('#2a2c31'), heads.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    heads.forEach((h, i) => {
      const rot = h.axis === 'z' ? (h.face > 0 ? 0 : Math.PI) : (h.face > 0 ? Math.PI / 2 : -Math.PI / 2);
      q.setFromAxisAngle(up, rot);
      m4.compose(new THREE.Vector3(h.x, h.y, h.z), q, s); hm.setMatrixAt(i, m4);
    });
    this.game.scene.add(hm);
    for (const axis of ['z', 'x']) for (const [ci, col, oy] of [[0, '#ff3030', 0.38], [1, '#ffcc22', 0], [2, '#33ff66', -0.38]]) {
      const mat = toon(col, { emissive: new THREE.Color(col), emissiveIntensity: 0.1, unique: true });
      const list = heads.filter((h) => h.axis === axis);
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((h, i) => {
        const rot = h.axis === 'z' ? (h.face > 0 ? 0 : Math.PI) : (h.face > 0 ? Math.PI / 2 : -Math.PI / 2);
        q.setFromAxisAngle(up, rot);
        const off = new THREE.Vector3(0, oy, 0.19).applyQuaternion(q);
        m4.compose(new THREE.Vector3(h.x + off.x, h.y + off.y, h.z + off.z), q, s); im.setMatrixAt(i, m4);
      });
      this.game.scene.add(im);
      this.lights[axis + ci] = mat;
    }
    this._applyLights();
  }
  _applyLights() {
    const nsState = this.phase === 0 ? 2 : this.phase === 1 ? 1 : 0;
    const ewState = this.phase === 2 ? 2 : this.phase === 3 ? 1 : 0;
    for (let c = 0; c < 3; c++) {
      this.lights['z' + c].emissiveIntensity = c === nsState ? 2.2 : 0.05;
      this.lights['x' + c].emissiveIntensity = c === ewState ? 2.2 : 0.05;
      this.lights['z' + c].color.set(c === nsState ? ['#ff3030', '#ffcc22', '#33ff66'][c] : '#333');
      this.lights['x' + c].color.set(c === ewState ? ['#ff3030', '#ffcc22', '#33ff66'][c] : '#333');
    }
  }
  green(axis) { return axis === 'z' ? this.phase === 0 : this.phase === 2; }
  _lane(from, to, t) {
    const A = this.graph.nodes[from], B = this.graph.nodes[to];
    const dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz);
    const fx = dx / L, fz = dz / L, rx = -fz, rz = fx;
    return { x: A.x + dx * t + rx * 3, z: A.z + dz * t + rz * 3, fx, fz, L };
  }
  _initCar(car) {
    const l = this._lane(car.from, car.to, car.t);
    car.pos.set(l.x, landHeight(l.x, l.z), l.z);
    car.yaw = Math.atan2(l.fx, l.fz);
    car.speed = car.max * 0.6;
  }
  _nextEdge(car) {
    const node = this.graph.nodes[car.to];
    const options = node.edges.map((id) => this.graph.edges[id]).map((e) => (e.a === car.to ? e.b : e.a)).filter((n) => n !== car.from);
    const next = options.length ? pick(this.rng, options) : car.from;
    car.from = car.to; car.to = next; car.t = 0;
  }
  update(dt) {
    this.phaseT += dt;
    const dur = this.phase % 2 === 0 ? 9 : 2.2;
    if (this.phaseT > dur) { this.phaseT = 0; this.phase = (this.phase + 1) % 4; this._applyLights(); }
    const player = this.game.player.pos;
    // stream far-away cars back near the player (the map now spans Seattle -> Tacoma)
    this.streamT = (this.streamT || 0) + dt;
    if (this.streamT > 2) {
      this.streamT = 0;
      const near = this.graph.edges.filter((e) => { const A = this.graph.nodes[e.a], B = this.graph.nodes[e.b]; const d = Math.hypot((A.x + B.x) / 2 - player.x, (A.z + B.z) / 2 - player.z); return d > 70 && d < 230 && Math.hypot(A.x - B.x, A.z - B.z) > 20; });
      if (near.length) for (const car of this.cars) {
        if (car.pos.distanceToSquared(player) < 330 * 330) continue;
        const e = pick(this.rng, near), fwd = this.rng() < 0.5;
        car.from = fwd ? e.a : e.b; car.to = fwd ? e.b : e.a; car.t = this.rng() * 0.6;
        this._initCar(car);
      }
    }
    for (const car of this.cars) {
      const A = this.graph.nodes[car.from], B = this.graph.nodes[car.to];
      const l = this._lane(car.from, car.to, 0);
      const axis = Math.abs(l.fx) > Math.abs(l.fz) ? 'x' : 'z';
      // distance along the edge to the stop line
      const along = (car.pos.x - A.x) * l.fx + (car.pos.z - A.z) * l.fz;
      const toEnd = l.L - along;
      const freeway = A.x === 250 && B.x === 250 && Math.max(A.z, B.z) > 268;
      let want = freeway ? car.max * 1.7 : car.max;
      if (B.lights && !this.green(axis) && toEnd > 7 && toEnd < 16) want = Math.min(want, (toEnd - 8) * 1.2);
      if (toEnd < 12) want = Math.min(want, 7);
      // obstacles ahead (other cars, player, npcs)
      const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
      const check = (ox, oz, r) => { const dx = ox - car.pos.x, dz = oz - car.pos.z; const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); return ahead > 0 && ahead < 11 + car.len / 2 && side < 1.6 + r ? ahead : Infinity; };
      let blockD = check(player.x, player.z, 0.4);
      const near = blockD < 9 && car.speed > 3;
      for (const o of this.cars) if (o !== car) blockD = Math.min(blockD, check(o.pos.x, o.pos.z, 1) + 2 - o.len / 2);
      for (const n of this.game.npcs.peds) if (n.pos.distanceToSquared(car.pos) < 200) blockD = Math.min(blockD, check(n.pos.x, n.pos.z, 0.3));
      if (blockD < Infinity) want = Math.min(want, Math.max(0, (blockD - car.len / 2 - 2.5) * 1.4));
      car.honkT -= dt;
      if (near && car.honkT < 0 && player.distanceTo(car.pos) < 12) { car.honkT = 4; this.game.audio.sfx('honk'); }
      car.speed += Math.sign(want - car.speed) * Math.min(Math.abs(want - car.speed), (want < car.speed ? 14 : 4) * dt);
      // steer toward lane target slightly ahead
      let tAhead = Math.min(1, (along + 4 + car.speed * 0.3) / l.L);
      if (along + 4 > l.L - 4) { this._nextEdge(car); continue; }
      const tg = this._lane(car.from, car.to, tAhead);
      const wantYaw = Math.atan2(tg.x - car.pos.x, tg.z - car.pos.z);
      car.yaw = dampAngle(car.yaw, wantYaw, 4, dt);
      car.pos.x += Math.sin(car.yaw) * car.speed * dt;
      car.pos.z += Math.cos(car.yaw) * car.speed * dt;
      car.pos.y = landHeight(car.pos.x, car.pos.z);
      // safety: if a car drifts far off its lane (e.g. after a U-turn), snap it back
      const lane = this._lane(car.from, car.to, Math.max(0, Math.min(1, along / l.L)));
      if (Math.hypot(lane.x - car.pos.x, lane.z - car.pos.z) > 12) { car.t = Math.max(0, Math.min(1, along / l.L)); this._initCar(car); }
      car.mesh.position.copy(car.pos);
      car.mesh.rotation.y = car.yaw;
      car.dyn.x = car.pos.x; car.dyn.z = car.pos.z; car.dyn.speed = car.speed;
      car.mesh.visible = car.pos.distanceToSquared(player) < 260 * 260;
      void wrapAngle;
    }
  }
}
