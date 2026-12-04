// Puget Sound MX Park (off I-5, exit 142): a full motocross track — dirt ribbon with
// tabletops, a step-up, whoops and rhythm rollers, banked hay-bale corners, a starting
// gate with drop bars, grandstands full of fans, a race office and a live leaderboard.
// Race classes against five AI riders with lap timing, or run a solo hot lap.
// The track is open for free riding whenever no race is on.
import * as THREE from 'three';
import { BikeModel } from '../vehicles/BikeModel.js';
import { bikeById } from '../vehicles/bikeData.js';
import { CharacterModel } from '../player/CharacterModel.js';
import { randomLook } from '../npcs/NPCManager.js';
import { MX_PARK, landHeight } from '../world/layout.js';
import { toon, toonMap, glow, boxMesh } from '../world/materials.js';
import * as T from '../world/textures.js';
import { clamp, dampAngle, fmtMoney, rand, mulberry32 } from '../core/utils.js';

export const MX_CLASSES = [
  { id: 'novice', name: 'Novice 125', fee: 40, prizes: [220, 90, 40], pace: 11.5, laps: 2 },
  { id: 'inter', name: 'Intermediate 250', fee: 120, prizes: [650, 260, 110], pace: 14.5, laps: 3 },
  { id: 'pro', name: 'Pro 450 Main Event', fee: 300, prizes: [1600, 650, 260], pace: 17.5, laps: 4 },
];
const RIDERS = [
  { name: 'Kai "Sendit" Moana', bike: 'rainier', primary: '#ff7a1a', secondary: '#1d1e22', num: 7 },
  { name: 'Lena Vance', bike: 'sound', primary: '#2a63d8', secondary: '#f4f4f4', num: 22 },
  { name: 'Dusty Ruiz', bike: 'cascade', primary: '#3fbf3f', secondary: '#151515', num: 14 },
  { name: 'Hops Halvorsen', bike: 'raincity', primary: '#d8282a', secondary: '#ffd23f', num: 41 },
  { name: 'Wren Okafor', bike: 'phantom', primary: '#1b1b22', secondary: '#25e07a', num: 3 },
];
// default leaderboard entries so the board isn't empty
const SEED_TIMES = { novice: [['Hops Halvorsen', 128.4], ['Dusty Ruiz', 131.9], ['Lena Vance', 136.2]], inter: [['Lena Vance', 152.0], ['Dusty Ruiz', 155.7], ['Kai Moana', 158.3]], pro: [['Wren Okafor', 170.9], ['Kai Moana', 173.4], ['Lena Vance', 178.0]], lap: [['Wren Okafor', 40.6], ['Kai Moana', 42.1], ['Lena Vance', 43.9]] };
// closed loop (x, z); runs counter-clockwise starting on the east straight heading north
const LOOP = [[175, 472], [175, 400], [172, 364], [152, 349], [100, 347], [58, 353], [41, 376], [38, 420], [42, 470], [60, 500], [95, 505], [126, 496], [136, 466], [112, 441], [96, 416], [114, 394], [146, 408], [154, 446], [160, 488], [168, 504], [175, 492]];
const HALF = 4.6; // half track width
const GATE_Z = 478, GATE_X = [171.25, 172.75, 174.25, 175.75, 177.25, 178.75];
const OFFICE = { x: 194, z: 432 };

export class Motocross {
  constructor(game) {
    this.game = game;
    this.state = 'idle';
    this.records = { bestLap: null, wins: {}, best: {}, board: JSON.parse(JSON.stringify(SEED_TIMES)), podiums: 0 };
    this.solo = false;
    const pts = LOOP.map(([x, z]) => new THREE.Vector3(x, 0, z));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
    this.L = this.curve.getLength();
    this.gates = [];
    const n = Math.round(this.L / 24);
    for (let i = 0; i < n; i++) { const u = i / n, p = this.curve.getPointAt(u); this.gates.push({ u, s: u * this.L, x: p.x, z: p.z }); }
    // the start/finish line sits at the gate; re-base arc length so s=0 is the line
    this.s0 = this._project(175, GATE_Z - 2);
    this._build();
  }
  get active() { return this.state !== 'idle'; }
  trophyCount() { return Object.values(this.records.wins).reduce((a, n) => a + n, 0); }

  // ------------------------------------------------------------------ track geometry
  _project(x, z) {
    let best = 0, bd = Infinity;
    for (let i = 0; i <= 600; i++) { const p = this.curve.getPointAt(i / 600); const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = i / 600; } }
    return best * this.L;
  }
  at(s) { const u = (((s + this.s0) % this.L) + this.L) % this.L / this.L; return { p: this.curve.getPointAt(u), t: this.curve.getTangentAt(u) }; }
  _build() {
    const g = this.game, M = g.world.M, scene = g.scene;
    const grp = new THREE.Group();
    // dirt ribbon following the terrain
    const N = 520, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, p = this.curve.getPointAt(u % 1), t = this.curve.getTangentAt(u % 1);
      const nx = t.z, nz = -t.x, w = HALF + (Math.abs(p.x - 175) < 2 && p.z > 440 ? 1.2 : 0);
      for (const side of [-1, 1]) { const x = p.x + nx * w * side, z = p.z + nz * w * side; pos.push(x, landHeight(x, z) + 0.07, z); uv.push(side > 0 ? 2 : 0, u * this.L / 4); }
      if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const dirtMat = toonMap(T.dirtTex(), '#d9b080');
    grp.add(new THREE.Mesh(geo, dirtMat));
    // obstacles: tabletops, step-up, whoops, rhythm rollers, start roller
    const ramp = toon('#b98a50');
    const vol = (minX, maxX, minZ, maxZ, h0, h1, axis, base) => this._ramp(grp, ramp, minX, maxX, minZ, maxZ, h0, h1, axis, base);
    const zAt = (x, zGuess) => { const s = this._projectNear(x, zGuess); return this.curve.getPointAt(s).z; };
    const xAt = (z, xGuess) => { const s = this._projectNear(xGuess, z); return this.curve.getPointAt(s).x; };
    { // north straight (heading west): tabletop
      const zc = zAt(125, 347), b = landHeight(125, zc);
      vol(131, 138, zc - HALF, zc + HALF, 2.4, 0, 'x', b);
      this._deck(grp, ramp, 119, 131, zc - HALF, zc + HALF, b + 2.4);
      vol(112, 119, zc - HALF, zc + HALF, 0, 2.4, 'x', b);
    }
    { // south straight (heading east): big step-up tabletop
      const zc = zAt(97, 504), b = landHeight(97, zc);
      vol(82, 89, zc - HALF, zc + HALF, 0, 3, 'x', b);
      this._deck(grp, ramp, 89, 103, zc - HALF, zc + HALF, b + 3);
      vol(103, 110, zc - HALF, zc + HALF, 3, 0, 'x', b);
    }
    { // west side (heading south): whoops
      const xc = xAt(418, 38);
      for (let i = 0; i < 6; i++) { const z = 398 + i * 6, b = landHeight(xc, z + 3); vol(xc - HALF, xc + HALF, z, z + 3, 0, 0.75, 'z', b); vol(xc - HALF, xc + HALF, z + 3, z + 6, 0.75, 0, 'z', b); }
    }
    { // rhythm rollers on the back stretch (heading south)
      for (let i = 0; i < 3; i++) { const z = 452 + i * 9, xc = xAt(z + 4, 155), b = landHeight(xc, z + 4); vol(xc - HALF, xc + HALF, z, z + 4, 0, 1.1, 'z', b); vol(xc - HALF, xc + HALF, z + 4, z + 8, 1.1, 0, 'z', b); }
    }
    { // start straight roller (heading north)
      const b = landHeight(175, 430);
      vol(175 - HALF, 175 + HALF, 430, 436, 1.3, 0, 'z', b); vol(175 - HALF, 175 + HALF, 424, 430, 0, 1.3, 'z', b);
    }
    // corner berms (banked hay-bale walls on the outside of tight turns) + edge stakes
    const hay = toon('#d9b860'), tire = toon('#1d1e22'), flagM = [toon('#d8282a'), toon('#f4f4f4')];
    for (let i = 0; i < 260; i++) {
      const u = i / 260, p = this.curve.getPointAt(u), t = this.curve.getTangentAt(u), t2 = this.curve.getTangentAt((u + 0.012) % 1);
      const turn = t.x * t2.z - t.z * t2.x; // >0 left turn
      const nx = t.z, nz = -t.x;
      if (Math.abs(turn) > 0.045 && i % 2 === 0) {
        const side = turn > 0 ? -1 : 1; // outside of the corner
        const x = p.x + nx * (HALF + 0.9) * side, z = p.z + nz * (HALF + 0.9) * side, y = landHeight(x, z);
        const m = boxMesh(1.2, 0.8, 0.7, hay, x, y + 0.4, z); m.rotation.y = Math.atan2(t.x, t.z) + Math.PI / 2; grp.add(m);
        const bx = p.x + nx * (HALF + 0.1) * side, bz = p.z + nz * (HALF + 0.1) * side;
        const berm = boxMesh(1.4, 0.5, 1.6, ramp, bx, landHeight(bx, bz) + 0.05, bz); berm.rotation.set(0, Math.atan2(t.x, t.z), side * 0.32, 'YXZ'); grp.add(berm);
        g.col.boxC(x, z, 0.9, 0.9, y + 0.8);
      } else if (i % 5 === 0) {
        for (const side of [-1, 1]) { const x = p.x + nx * (HALF + 0.5) * side, z = p.z + nz * (HALF + 0.5) * side, y = landHeight(x, z); grp.add(boxMesh(0.06, 1.1, 0.06, tire, x, y + 0.55, z)); grp.add(boxMesh(0.02, 0.25, 0.35, flagM[(i / 5) % 2 | 0], x, y + 1.0, z + 0.18)); }
      }
    }
    // starting gate: base + 6 drop bars
    const gy = landHeight(175, GATE_Z);
    grp.add(boxMesh(9.6, 0.25, 1.2, toon('#5a5a5a'), 175, gy + 0.12, GATE_Z - 1.4));
    this.bars = GATE_X.map((x) => {
      const piv = new THREE.Group(); piv.position.set(x, gy + 0.25, GATE_Z - 2);
      const bar = boxMesh(1.3, 0.55, 0.08, toon('#ffd23f'), 0, 0.28, 0); piv.add(bar);
      piv.add(boxMesh(0.15, 0.06, 0.06, toon('#1d1e22'), 0, 0.5, 0.04));
      grp.add(piv); return piv;
    });
    this.gateCol = g.col.box(170, 180, GATE_Z - 2.15, GATE_Z - 1.85, gy + 0.8);
    g.col.remove(this.gateCol); // only solid while a race is staging
    const fin = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 1.2), new THREE.MeshBasicMaterial({ map: checkerTex(), side: THREE.DoubleSide }));
    fin.position.set(175, gy + 5.2, GATE_Z - 3); grp.add(fin);
    for (const x of [169.3, 180.7]) grp.add(boxMesh(0.3, 5.8, 0.3, toon('#1d1e22'), x, gy + 2.9, GATE_Z - 3));
    // grandstands + fans along the start straight and on the north turn
    this.fans = [];
    this._stand(grp, 187.5, 458, 34, 10, -Math.PI / 2);
    this._stand(grp, 120, 334.5, 34, 8, 0);
    // race office, sign-up board and leaderboard by the entrance road
    this._office(grp);
    // entrance sign over the road
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.2), new THREE.MeshBasicMaterial({ map: T.signTex('PUGET SOUND MX', { bg: '#1d1e22', border: '#ff7a1a', fg: '#ff7a1a', w: 448, h: 80, font: 'bold 30px "Press Start 2P", monospace' }), side: THREE.DoubleSide }));
    sign.rotation.y = Math.PI / 2; sign.position.set(201, landHeight(201, 425) + 5.6, 425); grp.add(sign);
    for (const z of [419, 431]) { grp.add(boxMesh(0.4, 6.5, 0.4, toon('#5a3a22'), 201, landHeight(201, z) + 3.25, z)); g.col.boxC(201, z, 0.4, 0.4, landHeight(201, z) + 6.5); }
    scene.add(grp);
    this.group = grp;
  }
  _projectNear(x, z) {
    let best = 0, bd = Infinity;
    for (let i = 0; i <= 800; i++) { const p = this.curve.getPointAt(i / 800); const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = i / 800; } }
    return best;
  }
  _ramp(grp, mat, minX, maxX, minZ, maxZ, h0, h1, axis, base) {
    const b = base !== undefined ? base : landHeight((minX + maxX) / 2, (minZ + maxZ) / 2);
    const w = maxX - minX, d = maxZ - minZ;
    const geo = new THREE.BoxGeometry(w, 1, d);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const lx = p.getX(i), ly = p.getY(i), lz = p.getZ(i); const t = axis === 'x' ? (lx + w / 2) / w : (lz + d / 2) / d; p.setY(i, ly > 0 ? b + h0 + (h1 - h0) * t : b - 1.5); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2); grp.add(m);
    this.game.col.ramp(minX, maxX, minZ, maxZ, b, h0, h1, axis);
  }
  _deck(grp, mat, x0, x1, z0, z1, top) {
    const b = Math.min(landHeight(x0, z0), landHeight(x1, z1)) - 1;
    grp.add(boxMesh(x1 - x0, top - b, z1 - z0, mat, (x0 + x1) / 2, (top + b) / 2, (z0 + z1) / 2));
    this.game.col.box(x0, x1, z0, z1, top);
  }
  /** Bleachers: `len` along the rows, `depth` front-to-back, fans face `yaw`. */
  _stand(grp, cx, cz, len, depth, yaw) {
    const g = this.game, y = landHeight(cx, cz);
    const fx = Math.sin(yaw), fz = Math.cos(yaw), px = fz, pz = -fx; // facing + along-row vectors
    const rows = 5, metal = toon('#9a9aa0'), seat = toon('#2a63a8');
    const rowMesh = (w, h, d, mat, x, yy, z) => { const m = boxMesh(w, h, d, mat, x, yy, z); m.rotation.y = yaw; grp.add(m); };
    for (let r = 0; r < rows; r++) {
      const k = depth / 2 - 0.8 - r * 1.3, h = 0.5 + r * 0.6;
      const rx = cx + fx * k, rz = cz + fz * k;
      rowMesh(len, 0.2, 1.2, seat, rx, y + h, rz);
      rowMesh(len, h, 0.2, metal, rx - fx * 0.5, y + h / 2, rz - fz * 0.5);
      const n = Math.round(len / 3.4);
      for (let i = 0; i < n && this.fans.length < 36; i++) {
        const t = (-0.5 + (i + 0.5) / n) * (len - 1.5);
        const m = new CharacterModel(randomLook(mulberry32(this.fans.length * 31 + 7)), { lod: true });
        m.root.position.set(rx + px * t, y + h + 0.1, rz + pz * t); m.root.rotation.y = yaw;
        m.setPose('sit'); g.scene.add(m.root);
        this.fans.push({ m, ph: Math.random() * 6 });
      }
    }
    const hw = Math.abs(px) * len / 2 + Math.abs(fx) * depth / 2, hd = Math.abs(pz) * len / 2 + Math.abs(fz) * depth / 2;
    g.col.box(cx - hw, cx + hw, cz - hd, cz + hd, y + rows * 0.6 + 0.6);
  }
  _office(grp) {
    const g = this.game, { x, z } = OFFICE, y = landHeight(x, z);
    grp.add(boxMesh(5, 3, 4, toon('#f4f4f0'), x + 2.5, y + 1.5, z + 6));
    grp.add(boxMesh(5.6, 0.3, 4.6, toon('#ff7a1a'), x + 2.5, y + 3.15, z + 6));
    g.col.box(x, x + 5, z + 4, z + 8, y + 3.3);
    const off = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.8), new THREE.MeshBasicMaterial({ map: T.signTex('RACE OFFICE', { bg: '#ff7a1a', fg: '#1d1e22', border: '#1d1e22', w: 320, h: 64, font: 'bold 24px "Press Start 2P", monospace' }), side: THREE.DoubleSide }));
    off.position.set(x + 2.5, y + 2.6, z + 3.98); off.rotation.y = Math.PI; grp.add(off);
    // leaderboard (canvas texture, redrawn after every race)
    this.boardC = T.makeCanvas(256, 256);
    this.boardTex = T.canvasTexture(this.boardC, { repeat: false });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: this.boardTex, side: THREE.DoubleSide }));
    board.position.set(x - 2.5, y + 3.2, z + 2); board.rotation.y = Math.PI / 2 + 0.6; grp.add(board);
    for (const dz of [-1.6, 1.6]) grp.add(boxMesh(0.2, 1.6, 0.2, toon('#1d1e22'), x - 2.5 + dz * 0.56, y + 0.8, z + 2 - dz * 0.83));
    this._drawBoard();
  }
  _drawBoard() {
    const c = this.boardC.getContext('2d'), R = this.records;
    c.fillStyle = '#14161c'; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#ff7a1a'; c.lineWidth = 6; c.strokeRect(3, 3, 250, 250);
    c.fillStyle = '#ff7a1a'; c.font = 'bold 16px monospace'; c.fillText('MX LEADERBOARD', 46, 26);
    let y = 48;
    const sec = (title, list) => {
      c.fillStyle = '#ffd23f'; c.font = 'bold 12px monospace'; c.fillText(title, 14, y); y += 15;
      c.font = '11px monospace';
      list.slice(0, 3).forEach(([n, t], i) => { c.fillStyle = n === 'YOU' ? '#7dff6b' : '#f4f4f4'; c.fillText(`${i + 1}. ${n.slice(0, 16).padEnd(16)} ${ft(t)}`, 16, y); y += 13; });
      y += 5;
    };
    sec('FASTEST LAP', R.board.lap);
    for (const C of MX_CLASSES) sec(C.name.toUpperCase(), R.board[C.id]);
    this.boardTex.needsUpdate = true;
  }
  _record(key, time) {
    const b = this.records.board[key] || (this.records.board[key] = []);
    const mine = b.find((e) => e[0] === 'YOU');
    if (mine && mine[1] <= time) return false;
    if (mine) mine[1] = time; else b.push(['YOU', time]);
    b.sort((a, c) => a[1] - c[1]);
    return b[0][0] === 'YOU';
  }

  // ------------------------------------------------------------------ sign-up
  interactables() {
    if (this.state !== 'idle') return [];
    const g = this.game, y = g.player.pos.y;
    return [{ pos: new THREE.Vector3(OFFICE.x + 2.5, y, OFFICE.z + 2.6), radius: 4.5, allowBike: true, label: 'MX Race Office: sign up', action: () => this.openSignup() }];
  }
  openSignup() {
    const g = this.game, R = this.records;
    g.panel.open(() => ({
      title: 'Puget Sound MX — Race Office', color: '#ff7a1a',
      sub: `Line up at the gate against five riders. Prizes for the top 3; winners take home a trophy for the shelf at home.${R.bestLap ? ` Your best lap: <b>${ft(R.bestLap)}</b>.` : ''}`,
      sections: [
        { title: 'RACES', items: MX_CLASSES.map((C) => ({ icon: '🏁', name: C.name, note: R.wins[C.id] ? `${R.wins[C.id]} WIN${R.wins[C.id] > 1 ? 'S' : ''} 🏆` : '', desc: `${C.laps} laps · prizes ${C.prizes.map(fmtMoney).join(' / ')}${R.best[C.id] ? ` · your best ${ft(R.best[C.id])}` : ''}`, btn: `ENTER ${fmtMoney(C.fee)}`, action: () => { this.start(C); return 'close'; } })) },
        { title: 'PRACTICE', items: [{ icon: '⏱️', name: 'Hot Lap (time trial)', desc: 'Free. One flying lap against the clock — chase the fastest lap on the board.', btn: 'RIDE', action: () => { this.start(null); return 'close'; } }] },
      ],
    }));
  }

  // ------------------------------------------------------------------ race flow
  start(C) {
    const g = this.game, P = g.player;
    if (this.state !== 'idle') return;
    if (g.race && g.race.active) { g.ui.toast('Finish your dirt park race first.', 'warn'); return; }
    const bike = P.riding ? P.bike : g.vehicles.lastRidden;
    if (!bike || bike.test) { g.ui.toast('You need one of your own bikes to race!', 'warn'); return; }
    if (bike.ctrl.state.pos.distanceTo(P.pos) > 40 && !P.riding) { g.ui.toast('Bring your bike to the track first (ride it here or summon it).', 'warn'); return; }
    if (C && !g.economy.spend(C.fee, `${C.name} entry`)) return;
    this.cls = C; this.solo = !C; this.bike = bike;
    this.laps = C ? C.laps : 1;
    this.slot = this.solo ? 2 : 0;
    if (!P.riding) { if (bike.ctrl.state.fallen > 0 && bike.ctrl.standUp) bike.ctrl.standUp(); P.teleport(GATE_X[this.slot] + 1, GATE_Z, Math.PI); }
    this._grid();
    if (!P.riding) P.mount(bike);
    g.camera.snapBehind(Math.PI);
    this.gateCol.disabled = false;
    for (const b of this.bars) b.rotation.x = 0;
    this.riders = this.solo ? [] : this._spawn(C);
    this.state = 'countdown'; this.t = 4; this._lastCount = 5;
    this.target = 0; this.raceTime = 0; this.lapStart = 0; this.lapTimes = []; this.finishOrder = [];
    this._hud(true);
    g.ui.banner(C ? C.name.toUpperCase() : 'HOT LAP', C ? `${C.laps} laps · gate drops on GO` : 'Start on the gate. One flying lap.', '#ff7a1a', 3);
  }
  _grid() {
    const st = this.bike.ctrl.state;
    this.bike.ctrl.place(GATE_X[this.slot], GATE_Z, Math.PI);
    st.boost = 1; this.bike.ctrl.condition = Math.max(this.bike.ctrl.condition, 60);
    this.bike.model.apply(st);
  }
  _spawn(C) {
    const g = this.game, r = mulberry32((Date.now() & 0xffff) + 5);
    return RIDERS.map((R, i) => {
      const model = new BikeModel(bikeById(R.bike), { primary: R.primary, secondary: R.secondary });
      const look = randomLook(mulberry32(R.num * 13)); look.shirt = R.primary; look.pants = '#1d1e22'; look.capOn = true; look.cap = R.secondary; look.brim = R.primary;
      const rider = new CharacterModel(look, { outline: true });
      model.riderAnchor.add(rider.root);
      g.scene.add(model.root);
      const x = GATE_X[i + 1];
      const st = { pos: new THREE.Vector3(x, landHeight(x, GATE_Z), GATE_Z), yaw: Math.PI, pitch: 0, lean: 0, wheelie: 0, wheelRot: 0, steer: 0, compress: 0, ridden: true };
      model.apply(st);
      const skill = [1.04, 1.0, 0.97, 0.93, 1.06][i] * rand(r, 0.97, 1.03);
      const lane = (x - 175) / HALF;
      return { ...R, model, rider, st, s: -2, lane, lane0: lane, pace: C.pace * skill, speed: 0, vy: 0, air: false, done: false, lap: 0, crashT: 0 };
    });
  }

  update(dt) {
    const g = this.game;
    // fans bob and cheer
    const near = g.player.pos.x > MX_PARK.x0 - 80 && g.player.pos.x < MX_PARK.x1 + 80 && g.player.pos.z > MX_PARK.z0 - 80 && g.player.pos.z < MX_PARK.z1 + 80;
    if (near) for (const f of this.fans) { f.m.root.visible = true; const hype = this.state === 'racing' || this.state === 'finished'; f.m.setPose(hype && Math.sin(g.time * 3 + f.ph) > 0.3 ? 'celebrate' : 'sit'); f.m.update(dt, { cheap: true }); }
    else if (this.fans[0] && this.fans[0].m.root.visible) for (const f of this.fans) f.m.root.visible = false;
    if (this.state === 'idle') return;
    const P = g.player;
    g.audio.setCrowd(this.state === 'racing' ? 0.55 : 0.3, dt);
    if (this.state === 'countdown') {
      this.t -= dt;
      if (P.riding && P.bike === this.bike) { const st = this.bike.ctrl.state; st.pos.x = GATE_X[this.slot]; st.pos.z = GATE_Z; st.speed = 0; st.yaw = Math.PI; this.bike.model.apply(st); }
      const n = Math.ceil(this.t);
      if (n !== this._lastCount && n > 0 && n <= 3) { this._lastCount = n; g.audio.sfx('countdown'); g.ui.banner(String(n), n === 3 ? 'Riders ready…' : n === 2 ? 'Gate is up…' : 'Hold it…', '#ffd23f', 0.8); }
      for (const R of this.riders) this._pose(R, dt);
      if (this.t <= 0) { this.state = 'racing'; this.gateCol.disabled = true; g.audio.sfx('go'); g.ui.banner('GO!', '', '#7dff6b', 1); this.dropT = 0; }
      this._hud();
      return;
    }
    this.raceTime += dt;
    if (this.dropT !== undefined && this.dropT < 1) { this.dropT += dt * 4; for (const b of this.bars) b.rotation.x = -Math.min(1, this.dropT) * 1.5; }
    for (const R of this.riders) this._drive(R, dt);
    if (this.state === 'racing') {
      const pp = P.riding ? P.bike.ctrl.state.pos : P.pos;
      const nG = this.gates.length;
      const gi = this._gateIdx(this.target);
      const G = this.gates[gi];
      if (Math.hypot(pp.x - G.x, pp.z - G.z) < HALF + 3.5) {
        this.target++;
        if (this.target % nG === 0) {
          const lt = this.raceTime - this.lapStart; this.lapStart = this.raceTime; this.lapTimes.push(lt);
          const isBest = !this.records.bestLap || lt < this.records.bestLap;
          if (isBest) this.records.bestLap = lt;
          const top = this._record('lap', lt);
          g.audio.sfx('lap');
          const lapNo = this.target / nG;
          if (lapNo < this.laps) g.ui.banner(`LAP ${lapNo + 1}/${this.laps}`, `${ft(lt)}${isBest ? ' · PERSONAL BEST' : ''}${top ? ' · TRACK RECORD!' : ''}`, '#3ee0ff', 1.6);
          else this._finish(false);
        } else if (this.target % 3 === 0) g.audio.sfx('checkpoint');
      }
      if (pp.x < MX_PARK.x0 - 40 || pp.x > MX_PARK.x1 + 40 || pp.z < MX_PARK.z0 - 40 || pp.z > MX_PARK.z1 + 40) this._finish(true, 'You left the MX park — race forfeited.');
      else if (this.finishOrder.length === this.riders.length && this.riders.length && this.raceTime - this.finishOrder[this.finishOrder.length - 1].time > 45) this._finish(true, 'Everyone else finished ages ago — DNF.');
    } else if (this.state === 'finished') {
      this.t -= dt;
      if (this.t <= 0) this._cleanup();
    }
    this._hud();
  }
  _gateIdx(k) {
    // the first gate to hit is the one just after the start line
    const first = this.gates.findIndex((G) => ((G.s - this.s0 + this.L) % this.L) > 6);
    return (first + k) % this.gates.length;
  }
  _drive(R, dt) {
    const g = this.game, st = R.st;
    if (!R.done) {
      const ahead = this.at(R.s + 10);
      const here = this.at(R.s);
      const bend = 1 - Math.max(0, here.t.dot(ahead.t));
      let want = R.pace * (1 - bend * 0.6);
      want *= clamp(1 - (R.s - this.playerS()) / 500, 0.9, 1.08); // keep it close
      // simple passing: drift to the other line if someone is right ahead
      const blocker = this.riders.find((o) => o !== R && !o.done && o.s > R.s && o.s - R.s < 4 && Math.abs(o.lane - R.lane) < 0.45);
      if (blocker) { want = Math.min(want, blocker.speed + 0.5); R.lane += (R.lane > 0 ? -1 : 1) * dt * 0.8; }
      else R.lane += (R.lane0 * 0.4 - R.lane) * dt * 0.3;
      R.lane = clamp(R.lane, -0.8, 0.8);
      if (R.air) want = R.speed;
      R.speed += clamp(want - R.speed, -14 * dt, 7 * dt);
      R.s += R.speed * dt;
      if (R.s >= this.laps * this.L) { R.done = true; this.finishOrder.push({ name: R.name, time: this.raceTime }); if (this.state === 'racing') g.ui.toast(`#${R.num} ${R.name} takes the checkered flag — ${['1st', '2nd', '3rd', '4th', '5th', '6th'][this.finishOrder.length - 1]}`); }
      const { p, t } = this.at(R.s);
      const nx = p.x + t.z * R.lane * HALF, nz = p.z - t.x * R.lane * HALF;
      const yaw = Math.atan2(t.x, t.z);
      st.lean = clamp(dampAngle(st.yaw, yaw, 1, 1) - st.yaw, -1, 1) * -0.7;
      st.yaw = dampAngle(st.yaw, yaw, 8, dt);
      st.steer = clamp((yaw - st.yaw) * 2, -0.5, 0.5);
      const ground = g.col.surfaceAt(nx, nz, st.pos.y + 1.4, 1.4);
      if (!R.air) {
        const climb = (ground - st.pos.y) / Math.max(dt, 1e-3);
        if (ground < st.pos.y - 0.3 && R.vy > 1.5) R.air = true;
        else { R.vy = clamp(climb, -2, 14); st.pos.y = ground; }
      }
      if (R.air) { R.vy -= 22 * dt; st.pos.y += R.vy * dt; if (st.pos.y <= ground) { st.pos.y = ground; R.air = false; R.vy = 0; st.compress = 0.6; } }
      st.pos.x = nx; st.pos.z = nz;
      st.pitch = clamp(-R.vy * (R.air ? 0.03 : 0.05), -0.4, 0.4);
      st.wheelRot += (R.speed * dt) / 0.37;
      st.compress *= Math.exp(-6 * dt);
      if (Math.random() < R.speed / 30 && !R.air) g.particles.emit('dust', st.pos);
    } else {
      R.speed *= Math.exp(-1.5 * dt);
      R.s += R.speed * dt;
      const { p, t } = this.at(R.s);
      st.pos.set(p.x + t.z * R.lane * HALF, g.col.surfaceAt(p.x, p.z, st.pos.y + 1, 1.4), p.z - t.x * R.lane * HALF);
      st.yaw = Math.atan2(t.x, t.z);
    }
    R.model.apply(st);
    this._pose(R, dt);
  }
  _pose(R, dt) {
    R.rider.setPose(R.done && R.speed < 3 ? 'celebrate' : 'ride', { lean: R.st.lean, accel: 0.6, stand: R.air || R.speed > 10 ? 1 : 0 });
    R.rider.update(dt, { cheap: true });
  }
  /** arc distance covered by the player (for positions) */
  playerS() {
    if (this.state === 'countdown') return 0;
    const nG = this.gates.length, G = this.gates[this._gateIdx(this.target)];
    const P = this.game.player, pp = P.riding ? P.bike.ctrl.state.pos : P.pos;
    const gs = ((G.s - this.s0 + this.L) % this.L) + Math.floor(this.target / nG) * this.L;
    return gs - Math.hypot(pp.x - G.x, pp.z - G.z);
  }
  position() {
    if (this.solo) return 1;
    const ps = this.playerS();
    return this.riders.filter((R) => R.done || R.s > ps).length + 1;
  }
  _finish(dnf, msg) {
    const g = this.game, C = this.cls;
    this.state = 'finished'; this.t = 5;
    if (dnf) { g.ui.banner('RACE OVER', msg, '#ff6b6b', 3); g.audio.sfx('fail'); this._drawBoard(); return; }
    const time = this.raceTime, best = Math.min(...this.lapTimes);
    if (this.solo) {
      g.ui.banner('HOT LAP', `${ft(time)}${best <= this.records.bestLap ? ' · personal best!' : ''}`, '#3ee0ff', 3.5);
      g.audio.sfx('success');
    } else {
      const place = this.finishOrder.length + 1, prize = C.prizes[place - 1] || 0;
      if (place <= 3) this.records.podiums++;
      if (place === 1) { this.records.wins[C.id] = (this.records.wins[C.id] || 0) + 1; g.stats.mxWins = (g.stats.mxWins || 0) + 1; }
      if (!this.records.best[C.id] || time < this.records.best[C.id]) this.records.best[C.id] = time;
      this._record(C.id, time);
      if (prize) g.economy.add(prize, `${C.name}: ${['1st', '2nd', '3rd'][place - 1]} place`);
      g.audio.sfx(place === 1 ? 'success' : prize ? 'cash' : 'fail');
      if (place <= 3) g.audio.sfx('cheer');
      const ord = ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH'][place - 1];
      g.ui.banner(place === 1 ? 'WINNER! 🏆' : `${ord} PLACE`, `${ft(time)} · best lap ${ft(best)} · ${prize ? '+' + fmtMoney(prize) : 'no prize'}${place === 1 ? ' · trophy added to your home shelf' : ''}`, place === 1 ? '#7dff6b' : prize ? '#ffd23f' : '#ff6b6b', 4.5);
      if (place === 1) { g.player.model.setExpression('happy', 4); g.particles.burst('confetti', g.player.pos, 40); }
      if (MX_CLASSES.every((k) => this.records.wins[k.id]) && !this.records.champ) { this.records.champ = true; g.economy.add(2500, 'MX Champion bonus'); setTimeout(() => g.ui.banner('MX CHAMPION', 'You won every class! +$2,500 bonus', '#ffd23f', 4), 4800); }
    }
    this._drawBoard();
    g.save.autosave();
  }
  _cleanup() {
    const g = this.game;
    for (const R of this.riders || []) g.scene.remove(R.model.root);
    this.riders = []; this.state = 'idle'; this.gateCol.disabled = true;
    for (const b of this.bars) b.rotation.x = 0;
    g.audio.setCrowd(0);
    this._hud(false);
  }
  objective() {
    if (this.state !== 'racing' && this.state !== 'countdown') return null;
    const G = this.gates[this._gateIdx(this.target)];
    return { label: `${this.cls ? this.cls.name : 'Hot lap'}: follow the track`, x: G.x, z: G.z, y: landHeight(G.x, G.z) + 1, title: 'Motocross' };
  }
  _hud(show) {
    if (!this.$hud) { this.$hud = document.createElement('div'); this.$hud.id = 'mx-hud'; this.$hud.className = 'hidden'; this.game.ui.hud.appendChild(this.$hud); }
    if (show !== undefined) this.$hud.classList.toggle('hidden', !show);
    if (this.state === 'idle') return;
    const nG = this.gates.length, lap = Math.min(this.laps, Math.floor(this.target / nG) + 1);
    const pos = this.state === 'finished' && !this.solo ? this.finishOrder.length + 1 : this.position();
    const cur = this.state === 'racing' ? this.raceTime - this.lapStart : 0;
    this.$hud.innerHTML = `<b>${this.cls ? this.cls.name.toUpperCase() : 'HOT LAP'}</b>${this.solo ? '' : `<div class="rh-row"><span>POS</span><i>${Math.min(6, pos)}<small>/6</small></i></div>`}<div class="rh-row"><span>LAP</span><i>${lap}<small>/${this.laps}</small></i></div><div class="rh-row"><span>TIME</span><i>${ft(this.raceTime)}</i></div><div class="rh-row"><span>THIS LAP</span><i>${ft(cur)}</i></div>${this.lapTimes.length ? `<div class="rh-row"><span>BEST</span><i>${ft(Math.min(...this.lapTimes))}</i></div>` : ''}`;
  }
  serialize() { return this.records; }
  load(s) {
    if (!s) return;
    this.records = { ...this.records, ...s, board: { ...JSON.parse(JSON.stringify(SEED_TIMES)), ...(s.board || {}) } };
    this._drawBoard();
  }
}

let _checker = null;
function checkerTex() {
  if (_checker) return _checker;
  const c = document.createElement('canvas'); c.width = 10; c.height = 2;
  const x = c.getContext('2d');
  for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#111418' : '#f4f4f4'; x.fillRect(i, j, 1, 1); }
  _checker = new THREE.CanvasTexture(c); _checker.magFilter = THREE.NearestFilter; _checker.colorSpace = THREE.SRGBColorSpace;
  return _checker;
}
/** m:ss.t race clock */
function ft(s) { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r < 10 ? '0' : ''}${r.toFixed(1)}`; }
