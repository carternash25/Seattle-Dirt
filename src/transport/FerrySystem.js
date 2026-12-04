// Washington State Ferries: real moving vessels on scheduled routes between the
// Seattle (Colman Dock), Tacoma (Ruston Way) and North Shore (Shilshole) terminals.
// Walk or ride onto the pier end when a boat is in, press E to buy a ticket, and you
// (and your bike) sail across. Hold SPACE to speed up the crossing. If the boat is
// away you can wait on the dock (E) and the next sailing comes straight in.
import * as THREE from 'three';
import { toon, boxMesh } from '../world/materials.js';
import { signTex } from '../world/textures.js';
import { fmtMoney, clamp } from '../core/utils.js';

const WATER = -1.2;
const DECK_Y = 2.0; // car-deck height above the hull origin
const SPEED = 20; // m/s cruising
const DOCK_TIME = 28; // seconds alongside
const FARE = 8, BIKE_FARE = 6;

function ferryModel(name) {
  const g = new THREE.Group();
  const W = (c) => toon(c);
  g.add(boxMesh(10, 3, 34, W('#f4f4f0'), 0, 0.5, 0)); // hull
  g.add(boxMesh(10.2, 1, 34.2, W('#0f6b4a'), 0, -0.6, 0)); // green waterline
  g.add(boxMesh(9.6, 0.1, 33.6, W('#5c6068'), 0, DECK_Y + 0.02, 0)); // car deck
  g.add(boxMesh(8.5, 2.6, 22, W('#f4f4f0'), 0, 3.3 + 0.9, 0)); // passenger cabin (raised over the car deck)
  g.add(boxMesh(8.6, 0.8, 22.1, W('#2a3d55'), 0, 3.6 + 0.9, 0)); // windows
  g.add(boxMesh(7, 2, 9, W('#f4f4f0'), 0, 6.5, 0)); // wheelhouse
  g.add(boxMesh(1.6, 3, 1.6, W('#0f6b4a'), 0, 8.9, 0)); // stack
  for (const x of [-4.4, 4.4]) for (const z of [-7, 7]) g.add(boxMesh(0.4, 2.2, 0.4, W('#f4f4f0'), x, 3.1, z)); // cabin posts
  for (const sx of [-1, 1]) g.add(boxMesh(0.12, 1, 33, W('#1d1e22'), sx * 4.95, DECK_Y + 0.5, 0)); // side rails
  const nameplate = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.9), new THREE.MeshBasicMaterial({ map: signTex(name.toUpperCase(), { bg: '#f4f4f0', fg: '#0f6b4a', border: '#0f6b4a', w: 320, h: 48, font: 'bold 22px "Press Start 2P", monospace' }), side: THREE.DoubleSide }));
  nameplate.position.set(5.12, 1.2, 0); nameplate.rotation.y = Math.PI / 2; g.add(nameplate);
  const n2 = nameplate.clone(); n2.position.x = -5.12; n2.rotation.y = -Math.PI / 2; g.add(n2);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export class FerrySystem {
  constructor(game, terminals) {
    this.game = game;
    this.T = terminals;
    this.trip = null;
    this.trips = 0;
    const lane = -300;
    this.routes = [
      { id: 'sound', vessel: 'MV Tacoma', a: 'seattle', b: 'tacoma', berthA: -6, berthB: 0, lane, phase: 0 },
      { id: 'north', vessel: 'MV Kitsap', a: 'seattle', b: 'north', berthA: 7, berthB: 0, lane: lane - 14, phase: 0.5 },
    ];
    for (const R of this.routes) this._initRoute(R);
  }
  _berth(key, off) { const t = this.T[key]; return new THREE.Vector3(t.end - 18, WATER, t.z + off); }
  _initRoute(R) {
    const A = this._berth(R.a, R.berthA), B = this._berth(R.b, R.berthB);
    const mk = (P, Q, lane) => {
      const pts = [P, new THREE.Vector3(P.x - 26, WATER, P.z), new THREE.Vector3(lane, WATER, P.z + Math.sign(Q.z - P.z) * 30), new THREE.Vector3(lane, WATER, Q.z - Math.sign(Q.z - P.z) * 30), new THREE.Vector3(Q.x - 26, WATER, Q.z), Q];
      const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
      return { curve: c, len: c.getLength() };
    };
    R.paths = { ab: mk(A, B, R.lane), ba: mk(B, A, R.lane - 8) };
    R.boat = ferryModel(R.vessel);
    this.game.scene.add(R.boat);
    // schedule: start docked at one end, staggered
    R.at = R.phase > 0.3 ? 'b' : 'a';
    R.state = 'docked'; R.t = DOCK_TIME * (0.4 + R.phase);
    R.s = 0; R.dir = null;
    this._placeDocked(R);
  }
  _placeDocked(R) {
    const P = R.at === 'a' ? this._berth(R.a, R.berthA) : this._berth(R.b, R.berthB);
    R.boat.position.copy(P);
    R.boat.rotation.set(0, -Math.PI / 2, 0); // double-ended ferry, lies east-west at the slip
  }
  terminalOf(R, end) { return end === 'a' ? R.a : R.b; }
  eta(R, key) {
    // seconds until R is docked at terminal `key`
    const here = this.terminalOf(R, R.at) === key;
    if (R.state === 'docked') return here ? 0 : R.t + R.paths.ab.len / SPEED;
    const P = R.dir === 'ab' ? R.paths.ab : R.paths.ba;
    const dest = R.dir === 'ab' ? R.b : R.a;
    const left = (P.len - R.s) / SPEED;
    return dest === key ? left : left + DOCK_TIME + P.len / SPEED;
  }

  // ------------------------------------------------------------------ interactions
  interactables() {
    const g = this.game, p = g.player, out = [];
    if (this.trip) return out;
    for (const R of this.routes) {
      for (const end of ['a', 'b']) {
        const key = this.terminalOf(R, end), t = this.T[key];
        const other = this.T[this.terminalOf(R, end === 'a' ? 'b' : 'a')];
        const off = end === 'a' ? R.berthA : R.berthB;
        const pos = new THREE.Vector3(t.end + 3, p.pos.y, t.z + off);
        if (Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) > 9) continue;
        const docked = R.state === 'docked' && R.at === end;
        const bike = p.riding && p.bike && !p.bike.test;
        const fare = FARE + (bike ? BIKE_FARE : 0);
        if (docked) out.push({ pos, radius: 8, allowBike: true, label: `Board ${R.vessel} to ${other.name.split(' (')[0]} — ${fmtMoney(fare)}${bike ? ' (with bike)' : ''}`, action: () => this.board(R, end) });
        else out.push({ pos, radius: 8, allowBike: true, label: `${R.vessel} to ${other.name.split(' (')[0]} arrives in ${Math.ceil(this.eta(R, key))}s — wait for it`, action: () => this.waitFor(R, end) });
      }
    }
    return out;
  }
  /** Wait on the dock: time passes and the vessel comes straight in. */
  waitFor(R, end) {
    const g = this.game, key = this.terminalOf(R, end);
    const s = this.eta(R, key);
    g.clock && g.clock.advance(s * (g.clock.rate || 1));
    R.at = end; R.state = 'docked'; R.t = DOCK_TIME; R.dir = null;
    this._placeDocked(R);
    g.audio.sfx('honk');
    g.ui.toast(`You wait on the dock… ${R.vessel} pulls in. All aboard!`);
  }
  board(R, end) {
    const g = this.game, p = g.player;
    if (R.state !== 'docked' || R.at !== end) return;
    if (g.race && g.race.active) { g.ui.toast('Finish your race first!', 'warn'); return; }
    let bike = null;
    if (p.riding && p.bike && !p.bike.test) bike = p.bike;
    const fare = FARE + (bike ? BIKE_FARE : 0);
    if (!g.economy.spend(fare, `Ferry ticket (${R.vessel})`)) return;
    const destEnd = end === 'a' ? 'b' : 'a';
    if (bike) { p.teleport(p.pos.x, p.pos.z, p.yaw); bike.frozen = true; bike.ctrl.state.speed = 0; }
    p.mode = 'carried'; p.carriedPose = 'idle';
    this.trip = { R, bike, wasRiding: !!bike, dest: this.terminalOf(R, destEnd), from: this.terminalOf(R, end) };
    R.t = Math.min(R.t, 2.5);
    g.ui.setMode('ferry');
    g.audio.sfx('honk');
    g.ui.banner('ALL ABOARD', `${R.vessel} → ${this.T[this.trip.dest].name}`, '#7dff6b', 2.5);
    g.ui.toast('Sit back and enjoy Puget Sound. Hold SPACE to speed up the crossing.');
    this.trips++;
  }
  _arrive() {
    const g = this.game, p = g.player, trip = this.trip, t = this.T[trip.dest];
    const off = trip.R.a === trip.dest ? trip.R.berthA : trip.R.berthB;
    const lx = t.end + 5, lz = t.z + off;
    if (trip.bike) {
      trip.bike.frozen = false;
      trip.bike.ctrl.place(lx + 2, lz, t.landYaw);
      trip.bike.model.apply(trip.bike.ctrl.state);
    }
    p.mode = 'foot';
    p.teleport(lx, lz + (trip.bike ? 1.5 : 0), t.landYaw);
    if (trip.bike && trip.wasRiding) p.mount(trip.bike);
    this.trip = null;
    g.camera.clearFixed();
    g.camera.snapBehind(t.landYaw);
    g.ui.setMode('play');
    g.audio.sfx('honk');
    g.ui.banner('ARRIVED', t.name, '#3ee0ff', 2.5);
    g.save.autosave();
  }
  /** When saving mid-crossing, store the player (and bike) at the destination dock. */
  fixSave(s) {
    if (!this.trip) return;
    const t = this.T[this.trip.dest];
    s.pos = { x: t.end + 5, y: 0.5, z: t.z, yaw: t.landYaw };
    if (this.trip.bike) for (const b of s.bikes || []) if (b.uid === this.trip.bike.uid) { b.x = t.end + 7; b.z = t.z; b.yaw = t.landYaw; }
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game, I = g.input;
    const fast = this.trip && I.down('Space') ? 5 : 1;
    for (const R of this.routes) {
      const k = this.trip && this.trip.R === R ? fast : 1;
      const step = dt * k;
      if (R.state === 'docked') {
        R.t -= step;
        R.boat.position.y = WATER + Math.sin(g.time * 1.1 + R.phase * 5) * 0.06;
        if (R.t <= 0) { R.state = 'sailing'; R.dir = R.at === 'a' ? 'ab' : 'ba'; R.s = 0; if (R.boat.position.distanceToSquared(g.player.pos) < 120 * 120) g.audio.sfx('honk'); }
      } else {
        const P = R.paths[R.dir];
        const ease = clamp(Math.min(R.s, P.len - R.s) / 45, 0.18, 1);
        R.s = Math.min(P.len, R.s + SPEED * ease * step);
        const u = R.s / P.len;
        const pos = P.curve.getPointAt(u), tan = P.curve.getTangentAt(Math.min(u, 0.999));
        R.boat.position.set(pos.x, WATER + Math.sin(g.time * 1.3 + R.phase * 5) * 0.1, pos.z);
        // double-ended: the hull just swings to the course (no U-turn needed at the slips)
        const want = Math.atan2(tan.x, tan.z);
        let yaw = R.boat.rotation.y, d = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
        if (Math.abs(d) > Math.PI / 2) d = Math.atan2(Math.sin(want + Math.PI - yaw), Math.cos(want + Math.PI - yaw));
        R.boat.rotation.y = yaw + d * Math.min(1, step * 1.5);
        R.boat.rotation.z = Math.sin(g.time * 0.9 + R.phase) * 0.012;
        if (R.s >= P.len) {
          R.at = R.dir === 'ab' ? 'b' : 'a'; R.state = 'docked'; R.t = DOCK_TIME; R.dir = null;
          this._placeDocked(R);
          if (this.trip && this.trip.R === R && this.terminalOf(R, R.at) === this.trip.dest) this._arrive();
        }
      }
      R.boat.visible = R.boat.position.distanceToSquared(g.player.pos) < 700 * 700;
    }
    if (this.trip) this._carry(dt);
  }
  _carry() {
    const g = this.game, p = g.player, B = this.trip.R.boat;
    B.updateMatrixWorld(true);
    const at = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(B.matrixWorld);
    const pp = at(2.6, DECK_Y + 0.05, 12.5);
    p.pos.copy(pp);
    p.yaw = B.rotation.y + Math.PI / 2;
    if (this.trip.bike) {
      const st = this.trip.bike.ctrl.state;
      st.pos.copy(at(-1.5, DECK_Y + 0.05, 12));
      st.yaw = B.rotation.y; st.speed = 0; st.lean = 0.1; st.pitch = 0;
    }
    // cinematic camera off the stern quarter
    g.camera.setFixed(at(-16, 9, 34), at(0, 3, 4));
  }
}
