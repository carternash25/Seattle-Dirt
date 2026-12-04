// Cascade Dirt Park races: sign up at the board by the gate, pay the entry fee,
// line up against three AI riders and race two laps through the checkpoints for
// cash. Taking part is optional — the park stays a free-ride playground.
import * as THREE from 'three';
import { BikeModel } from '../vehicles/BikeModel.js';
import { bikeById } from '../vehicles/bikeData.js';
import { CharacterModel } from '../player/CharacterModel.js';
import { DIRT_RINGS } from '../quests/questData.js';
import { DIRT_PARK } from '../world/layout.js';
import { glow, toon } from '../world/materials.js';
import { signTex } from '../world/textures.js';
import { clamp, dampAngle, fmtMoney, rand, mulberry32 } from '../core/utils.js';

export const RACE_TIERS = [
  { id: 'rookie', name: 'Rookie Cup', fee: 25, prizes: [120, 50, 25], pace: 10.5, laps: 2 },
  { id: 'pro', name: 'Pro Series', fee: 75, prizes: [350, 150, 60], pace: 13.5, laps: 2 },
  { id: 'champ', name: "Champion's Run", fee: 200, prizes: [900, 350, 120], pace: 16.5, laps: 3 },
];
const RIVALS = [
  { name: 'Mudslide Mia', bike: 'raincity', primary: '#ff4fa3', secondary: '#1d1e22', look: { body: 'girl', skin: '#c98a5e', hair: '#1b1210', hairStyle: 'puff', shirt: '#ff4fa3', graphic: 'checker', pants: '#1d1e22', capOn: true, cap: '#1d1e22', brim: '#ff4fa3' } },
  { name: 'Turbo Theo', bike: 'sound', primary: '#3ee0ff', secondary: '#f4f4f4', look: { skin: '#f1c7a4', hair: '#d8b060', hairStyle: 'short', shirt: '#2a63d8', graphic: 'bolt', pants: '#2b3a5c', capOn: true, cap: '#3ee0ff', brim: '#2a63d8' } },
  { name: 'Rex the Racer', bike: 'cascade', primary: '#1d1e22', secondary: '#ffd23f', look: { skin: '#e3a27a', hair: '#c9c9c9', hairStyle: 'short', shirt: '#1d1e22', graphic: 'flame', pants: '#1d1e22', capOn: false } },
];
const GRID = [[229.5, -131], [234.5, -131], [229.5, -127.5], [234.5, -127.5]]; // player takes slot 0
const BOARD = { x: 241, z: -133 };
const _v = new THREE.Vector3();

export class DirtRace {
  constructor(game) {
    this.game = game;
    this.state = 'idle'; // idle | countdown | racing | finished
    this.wins = 0;
    this._buildBoard();
  }
  get active() { return this.state !== 'idle'; }

  _buildBoard() {
    const g = this.game, y = g.col.surfaceAt(BOARD.x, BOARD.z, 500, 0);
    const grp = new THREE.Group();
    const wood = toon('#7a5028');
    for (const dx of [-1.3, 1.3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.6, 0.25), wood); p.position.set(dx, 1.3, 0); grp.add(p); }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.6), new THREE.MeshBasicMaterial({ map: signTex('RACES $$$', { bg: '#1d1e22', border: '#ffd23f', fg: '#ffd23f', w: 256, h: 128, font: 'bold 30px "Press Start 2P", monospace' }), side: THREE.DoubleSide }));
    face.position.set(0, 2, 0.14); grp.add(face);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshBasicMaterial({ map: checkerTex(), side: THREE.DoubleSide }));
    flag.position.set(1.75, 2.6, 0.1); grp.add(flag);
    grp.position.set(BOARD.x, y, BOARD.z);
    grp.rotation.y = Math.PI; // faces the road / park gate
    g.scene.add(grp);
    g.col.boxC(BOARD.x, BOARD.z, 3, 0.4, y + 2.6);
  }

  /** E-prompt near the sign-up board (works on foot or on a bike). */
  interactables() {
    if (this.state !== 'idle') return [];
    const g = this.game, y = g.player.pos.y;
    return [{ pos: new THREE.Vector3(BOARD.x, y, BOARD.z + 1.6), radius: 4, allowBike: true, label: 'Dirt track races: sign up', action: () => this.openSignup() }];
  }
  openSignup() {
    const g = this.game;
    const opts = RACE_TIERS.map((t) => ({ label: `${t.name} — entry ${fmtMoney(t.fee)} · win ${fmtMoney(t.prizes[0])}${t.laps > 2 ? ` · ${t.laps} laps` : ''}`, action: () => this.start(t) }));
    opts.push({ label: "Not today — I'll just ride." });
    g.dialogue.start({ name: 'Race Marshal', pos: new THREE.Vector3(BOARD.x, g.player.pos.y, BOARD.z), voice: 0.9 }, {
      text: `Welcome to the Cascade Dirt Park races! ${this.wins ? `You've won ${this.wins} so far. ` : ''}Pay the entry, beat three rivals over the jumps and take home the cash. 1st, 2nd and 3rd all get paid. Want in?`,
      options: opts,
    });
  }

  // ------------------------------------------------------------------ race setup
  start(tier) {
    const g = this.game, P = g.player;
    if (this.state !== 'idle') return;
    const bike = P.riding ? P.bike : g.vehicles.lastRidden;
    if (!bike || bike.test) { g.ui.toast('You need one of your own bikes to race!', 'warn'); return; }
    if (g.quests.active && g.quests.active.id === 'dirt_challenge') { g.ui.toast("Finish Rex's checkpoint challenge first (or abandon it in the Journal).", 'warn'); return; }
    if (!g.economy.spend(tier.fee, `${tier.name} entry`)) return;
    this.tier = tier;
    this.bike = bike;
    // line up on the grid, already on the bike
    if (!P.riding) { if (bike.ctrl.state.fallen > 0 && bike.ctrl.standUp) bike.ctrl.standUp(); P.teleport(GRID[0][0] + 1, GRID[0][1], Math.PI); }
    this._place(bike);
    if (!P.riding) P.mount(bike);
    g.camera.snapBehind(Math.PI);
    this._buildCourse(tier.laps);
    this._spawnRivals(tier);
    this.state = 'countdown'; this.t = 3.6; this._lastCount = 4;
    this.target = 0; this.raceTime = 0; this.finishOrder = [];
    this._hud(true);
    g.ui.banner(tier.name.toUpperCase(), `${tier.laps} laps · ${RACE_TIERS.indexOf(tier) === 2 ? 'Rex is here. Good luck!' : 'Hit SPACE at the ramp lips for big air'}`, '#ffd23f', 3);
  }
  _place(bike) {
    const st = bike.ctrl.state;
    bike.ctrl.place(GRID[0][0], GRID[0][1], Math.PI);
    st.boost = 1;
    bike.ctrl.condition = Math.max(bike.ctrl.condition, 60);
    bike.model.apply(st);
  }
  /** Checkpoint list (rings × laps) + a smooth spline the AI riders follow. */
  _buildCourse(laps) {
    const g = this.game;
    const ringPts = DIRT_RINGS.map(([x, z, h]) => ({ x, z, y: g.col.surfaceAt(x, z, 500, 0) + h, h }));
    this.checkpoints = [];
    for (let l = 0; l < laps; l++) ringPts.forEach((p, i) => this.checkpoints.push({ ...p, lap: l, i, last: i === ringPts.length - 1 }));
    // ring meshes (one per physical ring, re-used each lap)
    this.ringMeshes = ringPts.map((p, i) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.28, 6, 20), glow(i === ringPts.length - 1 ? '#ffffff' : '#ff4fa3', 1.3));
      m.material = m.material.clone(); m.material.transparent = true;
      m.position.set(p.x, p.y, p.z);
      const n = ringPts[(i + 1) % ringPts.length];
      m.rotation.y = Math.atan2(n.x - p.x, n.z - p.z);
      if (i === ringPts.length - 1) { m.add(new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1), new THREE.MeshBasicMaterial({ map: checkerTex(), side: THREE.DoubleSide, transparent: true, opacity: 0.9 }))); m.children[0].position.y = 3.6; }
      g.scene.add(m);
      return m;
    });
    // AI path: grid -> rings for every lap
    const pts = [new THREE.Vector3(232, 0, -131)];
    for (const c of this.checkpoints) pts.push(new THREE.Vector3(c.x, 0, c.z));
    this.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    this.curveLen = this.curve.getLength();
    // arc length at each checkpoint (for race positions)
    const lens = this.curve.getLengths(pts.length * 40);
    this.cpS = this.checkpoints.map((c, k) => lens[Math.round(((k + 1) / (pts.length - 1)) * (lens.length - 1))]);
  }
  _spawnRivals(tier) {
    const g = this.game, r = mulberry32(Date.now() & 0xffff);
    this.rivals = RIVALS.map((R, i) => {
      const model = new BikeModel(bikeById(R.bike), { primary: R.primary, secondary: R.secondary });
      const rider = new CharacterModel(R.look, { outline: true });
      model.riderAnchor.add(rider.root);
      g.scene.add(model.root);
      const [x, z] = GRID[i + 1];
      const st = { pos: new THREE.Vector3(x, g.col.surfaceAt(x, z, 500, 0), z), yaw: Math.PI, pitch: 0, lean: 0, wheelie: 0, wheelRot: 0, steer: 0, compress: 0, ridden: true };
      model.apply(st);
      // the fastest rival is the tier's pace; the others a little slower
      const pace = tier.pace * (i === 2 ? 1.04 : i === 1 ? 0.97 : 0.92) * rand(r, 0.97, 1.03);
      return { ...R, model, rider, st, s: 0, offset: (i % 2 ? 1 : -1) * 1.2, pace, speed: 0, vy: 0, air: false, done: false, lane: rand(r, -1, 1) };
    });
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    if (this.state === 'idle') return;
    const g = this.game, P = g.player;
    this._animateRings();
    if (this.state === 'countdown') {
      this.t -= dt;
      if (P.riding && P.bike === this.bike) this._holdOnGrid();
      const n = Math.ceil(this.t);
      if (n !== this._lastCount && n > 0 && n <= 3) { this._lastCount = n; g.audio.sfx('countdown'); g.ui.banner(String(n), 'Get ready…', '#ffd23f', 0.8); }
      for (const R of this.rivals) this._rivalPose(R, dt);
      if (this.t <= 0) { this.state = 'racing'; g.audio.sfx('go'); g.ui.banner('GO!', '', '#7dff6b', 1); }
      this._hud();
      return;
    }
    this.raceTime += dt;
    for (const R of this.rivals) this._driveRival(R, dt);
    if (this.state === 'racing') {
      // player checkpoints
      const c = this.checkpoints[this.target];
      const pp = P.riding ? P.bike.ctrl.state.pos : P.pos;
      if (Math.hypot(pp.x - c.x, pp.z - c.z) < 4.3 && Math.abs(pp.y + 1 - c.y) < 7) {
        this.target++;
        g.particles.burst('sparkle', _v.set(c.x, c.y, c.z), 22);
        if (c.last && this.target < this.checkpoints.length) { g.audio.sfx('lap'); g.ui.banner(`LAP ${c.lap + 2}/${this.tier.laps}`, this.tier.laps - c.lap - 1 === 1 ? 'Final lap!' : '', '#3ee0ff', 1.4); }
        else g.audio.sfx('checkpoint');
        if (this.target >= this.checkpoints.length) this._finish(false);
      }
      // left the park? forfeit
      const D = DIRT_PARK;
      if (pp.x < D.x0 - 45 || pp.x > D.x1 + 45 || pp.z < D.z0 - 45 || pp.z > D.z1 + 45) this._finish(true, 'You left the dirt park — race forfeited.');
      // way too slow after everyone else finished
      else if (this.finishOrder.length === this.rivals.length && this.raceTime - this.finishOrder[this.finishOrder.length - 1].time > 40) this._finish(true, 'Everyone else crossed the line ages ago — DNF.');
    } else if (this.state === 'finished') {
      this.t -= dt;
      if (this.t <= 0) this._cleanup();
    }
    this._hud();
  }
  _holdOnGrid() {
    const st = this.bike.ctrl.state;
    st.pos.x = GRID[0][0]; st.pos.z = GRID[0][1]; st.speed = 0; st.yaw = Math.PI;
    this.bike.model.apply(st);
  }
  /** AI riders follow the spline, slow for corners, and launch off ramps. */
  _driveRival(R, dt) {
    const g = this.game, st = R.st;
    if (!R.done) {
      const u = clamp(R.s / this.curveLen, 0, 1);
      // corner speed: compare the heading now and ~10 m ahead
      const t0 = this.curve.getTangentAt(u), t1 = this.curve.getTangentAt(clamp((R.s + 10) / this.curveLen, 0, 1));
      const bend = 1 - Math.max(0, t0.dot(t1));
      let want = R.pace * (1 - bend * 0.55);
      // light rubber-banding keeps the race close
      const lead = R.s - this.playerS();
      want *= clamp(1 - lead / 400, 0.88, 1.1);
      if (R.air) want = R.speed;
      R.speed += clamp(want - R.speed, -14 * dt, 7 * dt);
      R.s += R.speed * dt;
      if (R.s >= this.curveLen) { R.done = true; R.s = this.curveLen; this.finishOrder.push({ name: R.name, time: this.raceTime }); if (this.state === 'racing') g.ui.toast(`${R.name} crossed the line ${['1st', '2nd', '3rd', '4th'][this.finishOrder.length - 1]}!`); }
      const p = this.curve.getPointAt(clamp(R.s / this.curveLen, 0, 1));
      const tan = this.curve.getTangentAt(clamp(R.s / this.curveLen, 0, 0.999));
      // keep a little lane offset so riders don't stack
      const ox = tan.z * R.lane, oz = -tan.x * R.lane;
      const nx = p.x + ox, nz = p.z + oz;
      const yaw = Math.atan2(tan.x, tan.z);
      st.lean = clamp(dampAngle(st.yaw, yaw, 1, 1) - st.yaw, -1, 1) * -0.6;
      st.yaw = dampAngle(st.yaw, yaw, 8, dt);
      st.steer = clamp((yaw - st.yaw) * 2, -0.5, 0.5);
      // vertical: follow the ground, carry momentum off ramp lips
      const ground = g.col.surfaceAt(nx, nz, st.pos.y + 1.1, 1.1);
      if (!R.air) {
        const climb = (ground - st.pos.y) / Math.max(dt, 1e-3);
        if (ground < st.pos.y - 0.35 && R.vy > 1.5) { R.air = true; }
        else { R.vy = clamp(climb, -2, 14); st.pos.y = ground; }
      }
      if (R.air) {
        R.vy -= 22 * dt; st.pos.y += R.vy * dt;
        if (st.pos.y <= ground) { st.pos.y = ground; R.air = false; R.vy = 0; st.compress = 0.6; }
      }
      st.pos.x = nx; st.pos.z = nz;
      st.pitch = R.air ? clamp(-R.vy * 0.03, -0.4, 0.4) : clamp(-R.vy * 0.05, -0.35, 0.35);
      st.wheelRot += (R.speed * dt) / 0.37;
      st.compress *= Math.exp(-6 * dt);
      if (Math.random() < R.speed / 40 && !R.air) g.particles.emit('dust', st.pos);
    } else {
      // coast to a stop past the line
      R.speed *= Math.exp(-2 * dt);
      st.pos.x += Math.sin(st.yaw) * R.speed * dt; st.pos.z += Math.cos(st.yaw) * R.speed * dt;
      st.pos.y = g.col.surfaceAt(st.pos.x, st.pos.z, st.pos.y + 1, 1);
    }
    R.model.apply(st);
    this._rivalPose(R, dt);
  }
  _rivalPose(R, dt) {
    R.rider.setPose(R.done && R.speed < 3 ? 'celebrate' : 'ride', { lean: R.st.lean, accel: 0.5, stand: R.air ? 1 : 0 });
    R.rider.update(dt, { cheap: true });
  }
  /** Distance along the course the player has covered (for positions). */
  playerS() {
    if (this.state === 'countdown') return 0;
    const k = Math.min(this.target, this.checkpoints.length - 1);
    const c = this.checkpoints[k];
    const P = this.game.player, pp = P.riding ? P.bike.ctrl.state.pos : P.pos;
    return this.target >= this.checkpoints.length ? this.curveLen + 1 : this.cpS[k] - Math.hypot(pp.x - c.x, pp.z - c.z);
  }
  position() {
    const ps = this.playerS();
    const ahead = this.rivals.filter((R) => (R.done && this.target < this.checkpoints.length) || R.s > ps).length;
    return ahead + 1;
  }
  _finish(dnf, msg) {
    const g = this.game, tier = this.tier;
    this.state = 'finished'; this.t = 4.5;
    if (dnf) { g.ui.banner('RACE OVER', msg, '#ff6b6b', 3); g.audio.sfx('fail'); return; }
    const place = this.finishOrder.length + 1;
    const prize = tier.prizes[place - 1] || 0;
    const time = this.raceTime;
    if (place === 1) { this.wins++; g.stats.raceWins = (g.stats.raceWins || 0) + 1; }
    g.stats.bestRace = Math.min(g.stats.bestRace || 9999, time);
    if (prize) g.economy.add(prize, `${tier.name}: ${['1st', '2nd', '3rd'][place - 1]} place`);
    g.audio.sfx(place === 1 ? 'success' : prize ? 'cash' : 'fail');
    g.ui.banner(place === 1 ? 'YOU WIN!' : `${['1ST', '2ND', '3RD', '4TH'][place - 1]} PLACE`, `${time.toFixed(1)}s · ${prize ? '+' + fmtMoney(prize) : 'no prize this time'}`, place === 1 ? '#7dff6b' : prize ? '#ffd23f' : '#ff6b6b', 4);
    if (place === 1) g.player.model.setExpression('happy', 4);
    g.save.autosave();
  }
  _cleanup() {
    const g = this.game;
    for (const m of this.ringMeshes || []) g.scene.remove(m);
    for (const R of this.rivals || []) { g.scene.remove(R.model.root); R.rider.dispose && R.rider.dispose(); }
    this.ringMeshes = null; this.rivals = null;
    this.state = 'idle';
    this._hud(false);
  }
  _animateRings() {
    const now = performance.now() / 150;
    const next = this.checkpoints[Math.min(this.target, this.checkpoints.length - 1)];
    this.ringMeshes.forEach((m, i) => {
      const isNext = this.state !== 'finished' && next && next.i === i;
      const after = this.state !== 'finished' && this.checkpoints[this.target + 1] && this.checkpoints[this.target + 1].i === i;
      m.visible = isNext || after;
      m.scale.setScalar(isNext ? 1 + Math.sin(now) * 0.06 : 0.8);
      m.material.opacity = isNext ? 1 : 0.45;
    });
  }
  /** Objective for the minimap / beacon arrow. */
  objective() {
    if (this.state !== 'racing' && this.state !== 'countdown') return null;
    const c = this.checkpoints[Math.min(this.target, this.checkpoints.length - 1)];
    return { label: `${this.tier.name}: checkpoint ${this.target + 1}/${this.checkpoints.length}`, x: c.x, z: c.z, y: c.y, title: this.tier.name };
  }
  _hud(show) {
    const ui = this.game.ui;
    if (!this.$hud) {
      this.$hud = document.createElement('div');
      this.$hud.id = 'race-hud';
      ui.hud.appendChild(this.$hud);
    }
    if (show !== undefined) this.$hud.classList.toggle('hidden', !show);
    if (this.state === 'idle') return;
    const lap = Math.min(this.tier.laps, Math.floor(this.target / DIRT_RINGS.length) + 1);
    const pos = this.state === 'finished' ? this.finishOrder.length + 1 : this.position();
    this.$hud.innerHTML = `<b>${this.tier.name.toUpperCase()}</b><div class="rh-row"><span>POS</span><i>${Math.min(4, pos)}<small>/4</small></i></div><div class="rh-row"><span>LAP</span><i>${lap}<small>/${this.tier.laps}</small></i></div><div class="rh-row"><span>TIME</span><i>${this.raceTime.toFixed(1)}</i></div>`;
  }
}

let _checker = null;
function checkerTex() {
  if (_checker) return _checker;
  const c = document.createElement('canvas'); c.width = 8; c.height = 4;
  const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#111418' : '#f4f4f4'; x.fillRect(i, j, 1, 1); }
  _checker = new THREE.CanvasTexture(c); _checker.magFilter = THREE.NearestFilter; _checker.colorSpace = THREE.SRGBColorSpace;
  return _checker;
}
