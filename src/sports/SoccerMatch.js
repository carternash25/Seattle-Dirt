// Live soccer at Lumen Field: Seattle Orcas vs Portland Beavers.
// Five-a-side arcade match with simple team AI, a bouncing ball, keepers that can
// save shots, a referee, a match clock + scoreboard and a packed crowd that
// stands up and roars when its team scores. The match only simulates while the
// player is near the stadium so it costs nothing elsewhere in the city.
import * as THREE from 'three';
import { CharacterModel } from '../player/CharacterModel.js';
import { landHeight } from '../world/layout.js';
import { toon } from '../world/materials.js';
import { clamp, damp, dampAngle, mulberry32, pick, rand } from '../core/utils.js';

export const TEAMS = {
  O: { name: 'SEATTLE ORCAS', short: 'ORCAS', color: '#19b5a5', shirt: '#0b3d5c', graphic: 'orca', pants: '#e8f4f2', keeper: '#9b4dff', accuracy: 1.7, save: 0.52 },
  B: { name: 'PORTLAND BEAVERS', short: 'BEAVERS', color: '#e8731a', shirt: '#e8731a', graphic: 'beaver', pants: '#1d1e22', keeper: '#3fbf3f', accuracy: 2.5, save: 0.42 },
};
const SKINS = ['#f1c7a4', '#e3a27a', '#c98a5e', '#a86b45', '#7a4a2e', '#5a3622'];
const HAIRS = ['#1b1210', '#3a2418', '#5a3418', '#8a5a2a', '#d8b060', '#b03a2a'];
const MATCH_SECONDS = 360; // a 90-minute match lasts 6 real minutes
const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();

export class SoccerMatch {
  constructor(game, info) {
    this.game = game;
    this.S = info;
    const F = info.field;
    this.F = F;
    this.cz = (F.z0 + F.z1) / 2;
    this.cx = (F.x0 + F.x1) / 2;
    this.rng = mulberry32(2026);
    this.group = new THREE.Group();
    game.scene.add(this.group);
    this.score = { O: 0, B: 0 };
    this.clock = 0; // seconds of real time into the match
    this.phase = 'kickoff'; // kickoff | play | goal | half | full
    this.phaseT = 2;
    this.half = 1;
    this.cheer = { team: null, t: 0 };
    this.active = false;
    this.playerInside = false;
    this._buildPlayers();
    this._buildBall();
    this._buildCrowd();
    this._kickoff('O');
    this._drawBoard();
  }

  // ------------------------------------------------------------------ setup
  _buildPlayers() {
    const r = this.rng, F = this.F;
    const L = F.x1 - F.x0;
    // formation as fractions of the pitch length from the team's own goal, z offsets in metres
    const SHAPE = [{ role: 'gk', fx: 0.02, z: 0 }, { role: 'def', fx: 0.27, z: -5 }, { role: 'def', fx: 0.27, z: 5 }, { role: 'fwd', fx: 0.6, z: -3.5 }, { role: 'fwd', fx: 0.66, z: 3.5 }];
    this.players = [];
    for (const team of ['O', 'B']) {
      const T = TEAMS[team], dir = team === 'O' ? 1 : -1; // Orcas attack east (+x)
      SHAPE.forEach((s, i) => {
        const gk = s.role === 'gk';
        const look = {
          body: r() < 0.35 ? 'girl' : 'boy', skin: pick(r, SKINS), hair: pick(r, HAIRS), hairStyle: pick(r, ['short', 'curly', 'short', 'puff']),
          shirt: gk ? T.keeper : T.shirt, graphic: gk ? 'none' : T.graphic, pants: T.pants, shoes: team === 'O' ? '#19b5a5' : '#1d1e22', capOn: false,
        };
        const model = new CharacterModel(look, { outline: true });
        this.group.add(model.root);
        const homeX = dir > 0 ? F.x0 + s.fx * L : F.x1 - s.fx * L;
        const koX = dir > 0 ? Math.min(homeX, this.cx - 1.5) : Math.max(homeX, this.cx + 1.5);
        const p = { team, dir, role: s.role, num: i + 1, model, x: koX, z: this.cz + s.z, homeX, koX, homeZ: this.cz + s.z, vx: 0, vz: 0, yaw: dir > 0 ? Math.PI / 2 : -Math.PI / 2, kickCd: 0, saveCd: 0, speed: gk ? 4.6 : rand(r, 5.2, 6.0) };
        this.players.push(p);
      });
    }
    // referee
    const ref = new CharacterModel({ skin: '#e3a27a', hair: '#1b1210', hairStyle: 'short', shirt: '#1d1e22', graphic: 'ref', pants: '#1d1e22', shoes: '#1d1e22', capOn: false }, { outline: true });
    this.group.add(ref.root);
    this.ref = { model: ref, x: this.cx, z: this.cz + 7, yaw: 0 };
  }
  _buildBall() {
    const c = document.createElement('canvas'); c.width = 16; c.height = 8;
    const x = c.getContext('2d'); x.fillStyle = '#f4f4f4'; x.fillRect(0, 0, 16, 8); x.fillStyle = '#111418';
    for (const [a, b] of [[1, 1], [6, 4], [11, 1], [3, 5], [13, 5], [8, 0]]) x.fillRect(a, b, 2, 2);
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
    this.ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshToonMaterial({ map: t }));
    this.ballMesh.castShadow = true;
    this.group.add(this.ballMesh);
    this.ball = { x: this.cx, z: this.cz, y: 0, vx: 0, vz: 0, vy: 0, spin: 0 };
  }
  /** Instanced spectators on every stand row: body, head and (when cheering) raised arms. */
  _buildCrowd() {
    const r = this.rng, S = this.S;
    const spots = [];
    for (const row of S.rows) {
      const len = row.a1 - row.a0, n = Math.floor(len / 0.72);
      for (let i = 0; i < n; i++) {
        if (r() < 0.1) continue; // a few empty seats
        const a = row.a0 + (i + 0.5) * (len / n) + rand(r, -0.08, 0.08);
        let x, z, yaw;
        if (row.side === 'S') { x = a; z = row.z; yaw = Math.PI; }
        else if (row.side === 'N') { x = a; z = row.z; yaw = 0; }
        else if (row.side === 'W') { x = row.x; z = a; yaw = Math.PI / 2; }
        else { x = row.x; z = a; yaw = -Math.PI / 2; }
        // fans: mostly Orcas, an away end in the north-west corner
        const away = (row.side === 'N' && a < S.cx) || (row.side === 'W' && a < S.cz - 3);
        const k = r();
        const team = away ? (k < 0.75 ? 'B' : 'O') : (k < 0.88 ? 'O' : k < 0.95 ? 'B' : 'N');
        spots.push({ x, y: row.top, z, yaw, team, ph: r() * 10, hop: rand(r, 0.8, 1.2) });
      }
    }
    this.fans = spots;
    const N = spots.length;
    const mat = toon('#ffffff');
    this.crowdBody = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.62, 0.32), mat, N);
    this.crowdHead = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), mat, N);
    this.crowdArms = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.5, 0.12), mat, N);
    const col = new THREE.Color();
    const SHIRT = { O: ['#0b3d5c', '#19b5a5', '#19b5a5', '#e8f4f2', '#0b3d5c'], B: ['#e8731a', '#e8731a', '#5a3a1e'], N: ['#ffd23f', '#d8282a', '#9b4dff', '#3fbf3f', '#ff4fa3'] };
    spots.forEach((f, i) => {
      f.shirt = pick(r, SHIRT[f.team]);
      this.crowdBody.setColorAt(i, col.set(f.shirt));
      this.crowdArms.setColorAt(i, col.set(f.shirt));
      this.crowdHead.setColorAt(i, col.set(pick(r, SKINS)));
    });
    for (const m of [this.crowdBody, this.crowdHead, this.crowdArms]) { m.instanceColor.needsUpdate = true; m.frustumCulled = false; this.group.add(m); }
    this._layoutCrowd(0);
  }

  // ------------------------------------------------------------------ match flow
  _kickoff(team) {
    const B = this.ball;
    B.x = this.cx; B.z = this.cz; B.y = 0; B.vx = B.vz = B.vy = 0;
    for (const p of this.players) { p.x = p.koX; p.z = p.homeZ; p.vx = p.vz = 0; p.kickCd = 0.3; }
    // the kicking team's striker stands on the ball
    const k = this.players.find((p) => p.team === team && p.role === 'fwd');
    k.x = this.cx - k.dir * 0.6; k.z = this.cz;
    this.kickTeam = team;
    this.phase = 'kickoff'; this.phaseT = 2.2;
  }
  _whistle(long) { if (this._near(70)) this.game.audio.sfx('whistle', { long }); }
  _near(d) { const p = this.game.player.pos; return Math.hypot(p.x - this.S.cx, p.z - this.S.cz) < d; }
  get minute() { return Math.min(90, Math.floor((this.clock / MATCH_SECONDS) * 90)); }

  _goal(team) {
    this.score[team]++;
    this.phase = 'goal'; this.phaseT = 5;
    this.cheer = { team, t: 5 };
    const g = this.game, T = TEAMS[team];
    const inside = this.playerInside;
    if (this._near(110)) {
      g.audio.sfx(team === 'O' ? 'cheer' : 'groan');
      if (team === 'O') g.camera.addShake(0.25);
    }
    if (inside) {
      g.ui.banner('GOAL!', `${T.name}  ·  ORCAS ${this.score.O} - ${this.score.B} BEAVERS`, T.color, 3.5);
      if (team === 'O' && g.player.mode === 'watching') g.player.cheerT = 3.5;
      if (team === 'O') g.player.model.setExpression('happy', 3); else g.player.model.setExpression('sad', 2);
    } else if (this._near(160)) g.ui.toast(`${team === 'O' ? '📣 The crowd roars at Lumen Field' : 'Groans from Lumen Field'} — ${T.short} score! ${this.score.O}-${this.score.B}`);
    this._drawBoard();
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game, pp = g.player.pos, S = this.S;
    const dist = Math.hypot(pp.x - S.cx, pp.z - S.cz);
    this.playerInside = pp.x > S.x0 && pp.x < S.x1 && pp.z > S.z0 && pp.z < S.z1 && pp.y < S.y + 30;
    this.active = dist < 150;
    this.group.visible = dist < 260;
    // crowd murmur while you're inside or near the gate
    g.audio.setCrowd(this.playerInside ? (this.cheer.t > 0 ? 1.6 : 0.9) : dist < 60 ? 0.3 : 0, dt);
    if (!this.active) return;
    this.cheer.t = Math.max(0, this.cheer.t - dt);
    this.phaseT -= dt;
    switch (this.phase) {
      case 'kickoff':
        this._formation(dt, 0.4);
        if (this.phaseT <= 0) { this.phase = 'play'; this._whistle(false); const k = this.players.find((p) => p.team === this.kickTeam && p.role === 'fwd'); this._kick(k, k.x + k.dir * -6, this.cz + rand(this.rng, -4, 4), 6); }
        break;
      case 'play': {
        const before = this.clock;
        this.clock += dt;
        if (before < MATCH_SECONDS / 2 && this.clock >= MATCH_SECONDS / 2) { this.phase = 'half'; this.phaseT = 10; this._whistle(true); if (this.playerInside) g.ui.banner('HALF TIME', `ORCAS ${this.score.O} - ${this.score.B} BEAVERS`, '#e8f4f2'); break; }
        if (this.clock >= MATCH_SECONDS) { this._fullTime(); break; }
        this._play(dt);
        break;
      }
      case 'goal':
        this._formation(dt, 0.15);
        this._ballPhysics(dt);
        if (this.phaseT <= 0) this._kickoff(this.cheer.team === 'O' ? 'B' : 'O');
        break;
      case 'half':
        this._formation(dt, 0.2);
        if (this.phaseT <= 0) this._kickoff('B');
        break;
      case 'full':
        this._formation(dt, 0.2);
        if (this.phaseT <= 0) { this.score = { O: 0, B: 0 }; this.clock = 0; this.half = 1; this._kickoff('O'); if (this.playerInside) g.ui.toast('A new match is kicking off at Lumen Field!'); }
        break;
      default: break;
    }
    this._playerTouch();
    this._animate(dt);
    if (Math.floor(this.clock / 4) !== this._boardMin) { this._boardMin = Math.floor(this.clock / 4); this._drawBoard(); }
  }
  _fullTime() {
    const g = this.game, s = this.score;
    this.phase = 'full'; this.phaseT = 20;
    this._whistle(true);
    const win = s.O > s.B ? 'O' : s.B > s.O ? 'B' : null;
    if (win === 'O') { this.cheer = { team: 'O', t: 6 }; if (this._near(110)) g.audio.sfx('cheer', { dur: 6 }); }
    if (this.playerInside) g.ui.banner('FULL TIME', `ORCAS ${s.O} - ${s.B} BEAVERS${win ? '  ·  ' + TEAMS[win].short + ' WIN!' : '  ·  DRAW'}`, win ? TEAMS[win].color : '#ffffff', 4);
    this._drawBoard();
  }

  /** Walk everyone back towards their formation spots (between plays). */
  _formation(dt, k) {
    for (const p of this.players) this._moveTo(p, p.koX, p.homeZ, dt, p.speed * 0.6);
    void k;
  }
  _moveTo(p, tx, tz, dt, speed) {
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    const want = d > 0.15 ? Math.min(speed, d * 3) : 0;
    const wx = d > 0.01 ? (dx / d) * want : 0, wz = d > 0.01 ? (dz / d) * want : 0;
    p.vx = damp(p.vx, wx, 8, dt); p.vz = damp(p.vz, wz, 8, dt);
    p.x += p.vx * dt; p.z += p.vz * dt;
  }
  _play(dt) {
    const B = this.ball, F = this.F, r = this.rng;
    // who chases the ball: the nearest outfield player of each team
    const chaser = {};
    for (const team of ['O', 'B']) {
      let best = null, bd = Infinity;
      for (const p of this.players) if (p.team === team && p.role !== 'gk') { const d = Math.hypot(p.x - B.x, p.z - B.z); if (d < bd) { bd = d; best = p; } }
      chaser[team] = best;
    }
    for (const p of this.players) {
      p.kickCd -= dt; p.saveCd -= dt;
      if (p.role === 'gk') { this._keeper(p, dt); continue; }
      if (p === chaser[p.team]) {
        // run at the ball, aiming to arrive slightly behind it relative to goal
        const gx = p.dir > 0 ? F.x1 : F.x0;
        const ax = B.x - Math.sign(gx - B.x) * 0.45, az = B.z;
        this._moveTo(p, ax + B.vx * 0.15, az + B.vz * 0.15, dt, p.speed * 1.1);
        if (Math.hypot(p.x - B.x, p.z - B.z) < 0.85 && p.kickCd <= 0 && B.y < 0.6) this._decide(p);
      } else {
        // hold shape, shifted towards the ball
        const tx = clamp(p.homeX + (B.x - this.cx) * 0.55, F.x0 + 1, F.x1 - 1);
        const tz = clamp(p.homeZ * 0.7 + B.z * 0.3, F.z0 + 1, F.z1 - 1);
        this._moveTo(p, tx, tz, dt, p.speed * 0.75);
      }
    }
    this._ballPhysics(dt);
    // referee trails the play
    const R = this.ref;
    const rx = clamp(B.x, F.x0 + 3, F.x1 - 3), rz = clamp(B.z + (B.z > this.cz ? -6 : 6), F.z0 + 1, F.z1 - 1);
    R.vx = R.vx || 0; R.vz = R.vz || 0;
    this._moveTo(R, rx, rz, dt, 4);
    void r;
  }
  /** On the ball: shoot, pass or dribble. */
  _decide(p) {
    const F = this.F, r = this.rng, T = TEAMS[p.team];
    const gx = p.dir > 0 ? F.x1 : F.x0;
    const toGoal = Math.abs(gx - p.x);
    if (toGoal < 10.5 && r() < 0.75) {
      // shoot! (Orcas are a bit more accurate)
      const aimZ = this.cz + rand(r, -T.accuracy, T.accuracy);
      this._kick(p, gx + p.dir * 2, aimZ, rand(r, 13, 17), rand(r, 1.5, 3.5));
      p.kickCd = 0.8;
      return;
    }
    const mates = this.players.filter((m) => m.team === p.team && m !== p && m.role !== 'gk' && (m.x - p.x) * p.dir > 1);
    if (mates.length && r() < 0.45) {
      const m = pick(r, mates);
      const lx = m.x + p.dir * 2, lz = m.z;
      this._kick(p, lx, lz, clamp(Math.hypot(lx - p.x, lz - p.z) * 1.2 + 3, 6, 13), 0.5);
      p.kickCd = 0.6;
      return;
    }
    // dribble: little touches towards goal
    this._kick(p, p.x + p.dir * 5, p.z + (this.cz - p.z) * 0.3 + rand(r, -2, 2), rand(r, 5, 7), 0);
    p.kickCd = 0.35;
  }
  _kick(p, tx, tz, speed, lift = 0) {
    const B = this.ball, dx = tx - B.x, dz = tz - B.z, d = Math.hypot(dx, dz) || 1;
    B.vx = (dx / d) * speed; B.vz = (dz / d) * speed; B.vy = lift;
    this.lastTouch = p ? p.team : null;
    if (p) p.kickT = 0.25;
    if (this._near(45) && speed > 8) this.game.audio.sfx('kick');
  }
  _keeper(p, dt) {
    const B = this.ball, F = this.F, r = this.rng;
    const lineX = p.dir > 0 ? F.x0 + 0.7 : F.x1 - 0.7;
    const tz = clamp(B.z, this.cz - this.S.goalHalf + 0.3, this.cz + this.S.goalHalf - 0.3);
    const comeOut = Math.abs(B.x - lineX) < 6 ? 1.5 : 0;
    this._moveTo(p, lineX + p.dir * comeOut, tz, dt, p.speed);
    const d = Math.hypot(p.x - B.x, p.z - B.z);
    if (d < 1.3 && p.saveCd <= 0 && B.y < 2.2) {
      p.saveCd = 1.2;
      const incoming = (B.vx * -p.dir) > 2;
      const spd = Math.hypot(B.vx, B.vz);
      const chance = incoming ? clamp(TEAMS[p.team].save + 0.25 - spd * 0.018, 0.15, 0.85) : 1;
      if (r() < chance) {
        // save + clear upfield
        p.saveT = 0.6;
        this._kick(p, this.cx + p.dir * rand(r, 2, 8), this.cz + rand(r, -7, 7), rand(r, 11, 15), 2.5);
        if (incoming && this.playerInside && spd > 10) this.game.ui.floatText(`${TEAMS[p.team].short} KEEPER SAVES!`, TEAMS[p.team].color);
      }
    }
  }
  _ballPhysics(dt) {
    const B = this.ball, F = this.F, S = this.S;
    B.x += B.vx * dt; B.z += B.vz * dt;
    B.vy -= 18 * dt; B.y += B.vy * dt;
    if (B.y < 0) { B.y = 0; B.vy = Math.abs(B.vy) > 2 ? -B.vy * 0.45 : 0; }
    const fr = Math.exp(-(B.y > 0.05 ? 0.15 : 0.85) * dt);
    B.vx *= fr; B.vz *= fr;
    B.spin += Math.hypot(B.vx, B.vz) * dt / 0.22;
    // side boards
    if (B.z < F.z0 - 0.8) { B.z = F.z0 - 0.8; B.vz = Math.abs(B.vz) * 0.6; }
    if (B.z > F.z1 + 0.8) { B.z = F.z1 + 0.8; B.vz = -Math.abs(B.vz) * 0.6; }
    // end lines: goal or rebound
    for (const [lx, side] of [[F.x0, -1], [F.x1, 1]]) {
      if ((B.x - lx) * side > 0) {
        const inMouth = Math.abs(B.z - this.cz) < S.goalHalf - 0.15 && B.y < S.goalH - 0.1;
        if (inMouth && this.phase === 'play') { this._goal(side > 0 ? 'O' : 'B'); B.x = lx + side * 0.8; B.vx *= 0.1; B.vz *= 0.1; return; }
        if (inMouth) { if ((B.x - lx) * side > 1) { B.x = lx + side; B.vx = 0; B.vz = 0; } continue; }
        B.x = lx - side * 0.05; B.vx = -B.vx * 0.5;
      }
    }
  }
  /** The real player can join in: walk or ride into the ball to kick it. */
  _playerTouch() {
    const g = this.game, P = g.player, B = this.ball;
    if (!this.playerInside || P.mode === 'watching') return;
    const st = P.riding ? P.bike.ctrl.state : null;
    const px = st ? st.pos.x : P.pos.x, pz = st ? st.pos.z : P.pos.z;
    const d = Math.hypot(px - B.x, pz - B.z);
    if (d < (st ? 1.1 : 0.75) && B.y < 0.8) {
      const yaw = st ? st.yaw : P.yaw, spd = st ? Math.abs(st.speed) : Math.hypot(P.vel.x, P.vel.z);
      if (spd < 0.5) return;
      this._kick(null, B.x + Math.sin(yaw) * 5, B.z + Math.cos(yaw) * 5, clamp(spd * 1.6 + 3, 5, 20), spd > 6 ? 2 : 0.5);
      B.x = px + Math.sin(yaw) * (st ? 1.2 : 0.8); B.z = pz + Math.cos(yaw) * (st ? 1.2 : 0.8);
    }
  }

  // ------------------------------------------------------------------ visuals
  _animate(dt) {
    const near = this._near(90);
    const B = this.ball;
    const by = landHeight(B.x, B.z) + 0.08;
    this.ballMesh.position.set(B.x, by + 0.22 + B.y, B.z);
    this.ballMesh.rotation.x = B.spin;
    _v.set(B.x, by + 0.3, B.z);
    const celebrating = this.phase === 'goal' ? this.cheer.team : this.phase === 'full' && this.score.O !== this.score.B ? (this.score.O > this.score.B ? 'O' : 'B') : null;
    const all = [...this.players, this.ref];
    for (const p of all) {
      const M = p.model, spd = Math.hypot(p.vx || 0, p.vz || 0);
      if (spd > 0.3) p.yaw = dampAngle(p.yaw, Math.atan2(p.vx, p.vz), 10, dt);
      else if (this.phase === 'play' || this.phase === 'kickoff') p.yaw = dampAngle(p.yaw, Math.atan2(B.x - p.x, B.z - p.z), 4, dt);
      M.root.position.set(p.x, landHeight(p.x, p.z) + 0.08, p.z);
      M.root.rotation.y = p.yaw;
      if (p.kickT > 0) { p.kickT -= dt; M.setPose('land'); }
      else if (p.saveT > 0) { p.saveT -= dt; M.setPose('jump', { vy: 1 }); }
      else if (celebrating && p.team === celebrating) M.setPose('celebrate');
      else if (celebrating && p.team && p.team !== celebrating && this.phase === 'goal') M.setPose('angry');
      else if (spd > 3.2) M.setPose('run');
      else if (spd > 0.4) M.setPose('walk', { cadence: 4 + spd * 1.8, amt: clamp(spd / 3.6, 0.4, 1) });
      else M.setPose('idle');
      M.lookAt(_v);
      if (near) M.update(dt, { cheap: !this.playerInside });
    }
    if (near) this._layoutCrowd(dt);
  }
  _layoutCrowd(dt) {
    this._ct = (this._ct || 0) + dt;
    const t = this._ct, ch = this.cheer.t > 0 ? this.cheer.team : null;
    const B = this.ball;
    this.fans.forEach((f, i) => {
      const happy = ch && (f.team === ch || (f.team === 'N' && ch === 'O'));
      const sad = ch && !happy;
      let lift = 0.0, arms = false;
      if (happy) { lift = 0.35 + Math.abs(Math.sin(t * 9 * f.hop + f.ph)) * 0.35; arms = true; }
      else lift = 0.02 * Math.sin(t * 2 + f.ph);
      // heads follow the ball a little
      const look = Math.atan2(B.x - f.x, B.z - f.z);
      const yaw = sad ? f.yaw : f.yaw + clamp(((look - f.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, -0.6, 0.6);
      const by = f.y + 0.31 + lift - (sad ? 0.1 : 0) - (happy ? 0 : 0.18);
      _q.setFromEuler(_e.set(sad ? 0.35 : 0, f.yaw, 0));
      this.crowdBody.setMatrixAt(i, _m.compose(_v.set(f.x, by, f.z), _q, _s.set(1, 1, 1)));
      _q.setFromEuler(_e.set(sad ? 0.5 : 0, yaw, 0));
      this.crowdHead.setMatrixAt(i, _m.compose(_v.set(f.x, by + 0.48, f.z), _q, _s.set(1, 1, 1)));
      _q.setFromEuler(_e.set(0, f.yaw, 0));
      this.crowdArms.setMatrixAt(i, _m.compose(_v.set(f.x, by + 0.62, f.z), _q, arms ? _s.set(1, 1, 1) : _s.set(0.001, 0.001, 0.001)));
    });
    this.crowdBody.instanceMatrix.needsUpdate = true;
    this.crowdHead.instanceMatrix.needsUpdate = true;
    this.crowdArms.instanceMatrix.needsUpdate = true;
  }
  _drawBoard() {
    const { canvas, tex } = this.S.board, x = canvas.getContext('2d');
    x.fillStyle = '#0b0f16'; x.fillRect(0, 0, 256, 96);
    x.strokeStyle = '#19b5a5'; x.lineWidth = 4; x.strokeRect(2, 2, 252, 92);
    x.font = 'bold 13px "Press Start 2P", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#19b5a5'; x.fillText('ORCAS', 60, 22);
    x.fillStyle = '#e8731a'; x.fillText('BEAVERS', 196, 22);
    x.font = 'bold 34px "Press Start 2P", monospace';
    x.fillStyle = '#ffffff'; x.fillText(String(this.score.O), 60, 58); x.fillText(String(this.score.B), 196, 58);
    x.font = 'bold 12px "Press Start 2P", monospace'; x.fillStyle = '#ffd23f';
    const label = this.phase === 'full' ? 'FT' : this.phase === 'half' ? 'HT' : `${this.minute}'`;
    x.fillText(label, 128, 58);
    x.fillStyle = '#e8f4f2'; x.font = 'bold 9px "Press Start 2P", monospace'; x.fillText('LUMEN FIELD', 128, 84);
    tex.needsUpdate = true;
  }

  // ------------------------------------------------------------------ spectating
  /** Best free seat near the middle of the south stand's top row. */
  seat() {
    const S = this.S;
    const back = S.rows.filter((r) => r.side === 'S').sort((a, b) => b.top - a.top || Math.abs(a.x - S.cx) - Math.abs(b.x - S.cx))[0];
    return { x: S.cx + 0.4, y: back.top, z: back.z, yaw: Math.PI };
  }
  /** Broadcast-style camera from behind the seat, following the ball. */
  watchCamera(cam) {
    const s = this.seat(), B = this.ball;
    const tx = clamp(B.x, this.F.x0 + 4, this.F.x1 - 4);
    cam.setFixed(_v.set(tx * 0.35 + s.x * 0.65, s.y + 4.2, s.z + 2.2), new THREE.Vector3(B.x, landHeight(B.x, B.z) + 0.5, B.z - 1.5));
  }
  scoreText() { return `ORCAS ${this.score.O} - ${this.score.B} BEAVERS · ${this.phase === 'full' ? 'FT' : this.phase === 'half' ? 'HT' : this.minute + "'"}`; }
}
