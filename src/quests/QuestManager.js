// Quest runtime: accepting, step logic, timers, objectives for HUD/map, pick-ups,
// checkpoint rings, the seagull chase, landmark/district discovery and the
// Golden Raindrop collectibles (exploration rewards).
import * as THREE from 'three';
import { QUESTS, COURIER_DESTS, DIRT_RINGS, BACKPACK_SPOTS, CRATE_SPOTS, GULL_PERCHES, COLLECTIBLES } from './questData.js';
import { POIS, DISTRICTS, districtAt, landHeight } from '../world/layout.js';
import { toon, glow } from '../world/materials.js';
import { mulberry32, pick, fmtMoney } from '../core/utils.js';

export class QuestManager {
  constructor(game) {
    this.game = game;
    this.completed = new Set();
    this.counts = {};
    this.best = {};
    this.active = null;
    this.discovered = new Set();
    this.districts = new Set();
    this.collected = new Set();
    this.rng = mulberry32(Date.now() & 0xffff);
    this.world = new THREE.Group();
    game.scene.add(this.world);
    this.discoverT = 0;
    game.events.on('shiftComplete', () => this._onEvent('shift'));
  }
  def(id) { return QUESTS[id]; }
  isDone(id) { return this.completed.has(id); }
  canStart(id) {
    const d = QUESTS[id];
    if (this.active) return false;
    if (d.requires && !this.completed.has(d.requires)) return false;
    return d.repeatable || !this.completed.has(id);
  }
  /** Quests a giver can offer right now (first non-repeatable ones get priority). */
  offers(giverId) { return Object.keys(QUESTS).filter((id) => QUESTS[id].giver === giverId && this.canStart(id)); }
  giverHasNew(giverId) {
    if (this.active) return this._step() && this._step().npc === giverId;
    return this.offers(giverId).some((id) => !this.completed.has(id));
  }

  // ---------------- lifecycle ----------------
  start(id, extra = {}) {
    const d = QUESTS[id];
    if (!this.canStart(id)) return false;
    this.active = { id, step: 0, time: d.timeLimit || extra.timeLimit || 0, timed: !!(d.timeLimit || extra.timeLimit), started: false, data: { ...extra } };
    this._enterStep();
    this.game.audio.sfx('quest');
    this.game.ui.banner('NEW MISSION', d.title, '#ffd23f');
    this.game.player.model.setExpression('happy', 1.5);
    this.game.save.autosave();
    return true;
  }
  abandon() {
    if (!this.active) return;
    this._cleanup();
    this._clearQuestItems();
    this.game.ui.toast('Mission abandoned.', 'warn');
    this.active = null;
  }
  fail(msg) {
    const d = QUESTS[this.active.id];
    this._cleanup();
    this._clearQuestItems();
    this.active = null;
    this.game.audio.sfx('fail');
    this.game.ui.banner('MISSION FAILED', msg || d.title, '#ff4d6d');
    this.game.player.model.setExpression('sad', 2);
  }
  complete() {
    const a = this.active, d = QUESTS[a.id];
    const first = !this.completed.has(a.id);
    let reward = first ? (d.reward || 0) : (d.repeatReward || d.reward || 0);
    if (a.data.reward) reward = a.data.reward;
    if (a.data.bonus) reward += a.data.bonus;
    this._cleanup();
    this._clearQuestItems();
    this.completed.add(a.id);
    this.counts[a.id] = (this.counts[a.id] || 0) + 1;
    this.active = null;
    const g = this.game;
    g.economy.add(reward, d.title);
    g.ui.missionComplete(d.title, reward, a.data.extraLine);
    g.audio.sfx('success');
    g.player.playOnce('celebrate', 1.6);
    g.player.model.setExpression('laugh', 2);
    g.particles.burst('confetti', g.player.pos.clone().setY(g.player.pos.y + 2), 80);
    g.events.emit('questComplete', a.id);
    g.save.autosave();
  }
  _clearQuestItems() { for (const k of ["package", "backpack", "hat", "crate", "burrito"]) this.game.inventory.remove(k, 99); this.game.player.setCarry(null); }
  _step() { return this.active ? QUESTS[this.active.id].steps[this.active.step] : null; }
  _next() {
    this._cleanup();
    this.active.step++;
    if (this.active.step >= QUESTS[this.active.id].steps.length) this.complete();
    else { this._enterStep(); this.game.audio.sfx('checkpoint'); }
  }
  _cleanup() {
    while (this.world.children.length) this.world.remove(this.world.children[0]);
    this.rings = null; this.items = null; this.gull = null;
    if (this.active && this._step() && this._step().item) this.game.inventory.remove(this._step().item, 99);
    this.game.player.setCarry(null);
  }
  _onEvent(type) {
    const s = this._step();
    if (s && s.type === type) this._next();
  }

  _enterStep() {
    const a = this.active, s = this._step(), g = this.game;
    if (s.item && s.type !== 'search' && s.type !== 'collect' && s.type !== 'chase') { g.inventory.add(s.item, 1); g.player.setCarry(s.item); }
    switch (s.type) {
      case 'goto': {
        const dest = a.data.dest;
        const dist = Math.hypot(dest.x - g.player.pos.x, dest.z - g.player.pos.z);
        a.time = Math.round(dist / 6.5 + 25); a.timed = true;
        this._beacon(dest.x, dest.z, '#ffd23f');
        break;
      }
      case 'search': {
        const spot = pick(this.rng, BACKPACK_SPOTS);
        a.data.spot = spot;
        a.data.center = { x: spot.x + (this.rng() - 0.5) * 30, z: spot.z + (this.rng() - 0.5) * 30 };
        this.items = [this._item('backpack', spot.x, spot.z)];
        g.ui.toast(`Jayden thinks he left it around ${spot.area}.`);
        break;
      }
      case 'rings': {
        this.rings = DIRT_RINGS.map(([x, z, h], i) => {
          const y = g.col.surfaceAt(x, z, 500, 0) + h;
          const m = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.28, 6, 20), glow(i === DIRT_RINGS.length - 1 ? '#7dff6b' : '#ffd23f', 1.3));
          m.position.set(x, y, z);
          const nx = i < DIRT_RINGS.length - 1 ? DIRT_RINGS[i + 1] : DIRT_RINGS[i - 1];
          m.rotation.y = Math.atan2(nx[0] - x, nx[1] - z) * (i < DIRT_RINGS.length - 1 ? 1 : -1);
          this.world.add(m);
          return m;
        });
        a.data.ring = 0;
        a.started = false;
        g.ui.toast('Timer starts at the first checkpoint. Use ramps and SPACE to jump!');
        break;
      }
      case 'multiDeliver': {
        const R = g.restaurant.info;
        const doors = g.world.houseDoors.filter((d) => { const dd = Math.hypot(d.x - R.ox, d.z - R.oz); return dd > 60 && dd < 230; });
        const picks = [];
        while (picks.length < s.count && doors.length) picks.push(doors.splice(Math.floor(this.rng() * doors.length), 1)[0]);
        a.data.targets = picks.map((d) => ({ x: d.x, z: d.z, done: false }));
        for (const t of a.data.targets) t.beacon = this._beacon(t.x, t.z, '#ff7a1a');
        break;
      }
      case 'chase': {
        this._spawnGull();
        g.ui.toast('Get close while the gull is perched (on foot or bike)!');
        break;
      }
      case 'collect': {
        this.items = CRATE_SPOTS.map(([x, z]) => this._item('crate', x, z));
        a.data.got = 0;
        break;
      }
      default: break;
    }
  }
  _beacon(x, z, color) {
    const y = this.game.col.surfaceAt(x, z, 500, 0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 60, 10, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(x, y + 30, z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.12, 4, 24), new THREE.MeshBasicMaterial({ color }));
    ring.rotation.x = Math.PI / 2; ring.position.set(x, y + 0.2, z);
    this.world.add(m, ring);
    return m;
  }
  _item(kind, x, z) {
    const g = new THREE.Group();
    const y = this.game.col.surfaceAt(x, z, 500, 0);
    g.position.set(x, y, z);
    if (kind === 'backpack') {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.3), toon('#2e8b57')));
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 0.08), toon('#ffd23f')); p.position.set(0, -0.1, 0.18); g.add(p);
      g.children[0].position.y = 0.3; p.position.y = 0.25;
    } else if (kind === 'crate') {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.6), toon('#b07a40')); c.position.y = 0.3; g.add(c);
      const cols = ['#e74c3c', '#f39c12', '#27ae60'];
      for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), toon(cols[i])); f.position.set(-0.22 + i * 0.22, 0.68, 0); g.add(f); }
    }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.userData.kind = kind;
    this.world.add(g);
    return g;
  }
  _spawnGull() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 0.6), toon('#f4f4f4')); g.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.25), toon('#f4f4f4')); head.position.set(0, 0.2, 0.35); g.add(head);
    const beak = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.2), toon('#ffb21a')); beak.position.set(0, 0.18, 0.55); g.add(beak);
    const hat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.3), toon('#f4f4f4')); hat.position.set(0, 0.36, 0.35); g.add(hat);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.2), toon('#1d1e22')); brim.position.set(0, 0.31, 0.5); g.add(brim);
    const wl = new THREE.Group(), wr = new THREE.Group();
    const wing = (s) => { const w = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.35), toon('#9aa0aa')); w.position.x = s * 0.38; return w; };
    wl.add(wing(1)); wr.add(wing(-1)); wl.position.x = 0.15; wr.position.x = -0.15; g.add(wl, wr);
    g.scale.setScalar(1.6);
    this.world.add(g);
    const start = GULL_PERCHES[0];
    this.gull = { obj: g, wl, wr, idx: 0, state: 'perch', t: 3, pos: new THREE.Vector3(start[0], 0, start[1]), from: new THREE.Vector3(), to: new THREE.Vector3(), k: 0 };
    this.gull.pos.y = landHeight(start[0], start[1]) + 1.3;
  }

  // ---------------- per-frame ----------------
  update(dt) {
    const g = this.game;
    this._discovery(dt);
    this._collectibles(dt);
    if (!this.active) return;
    const a = this.active, s = this._step(), p = g.player.pos;
    if (a.timed && (a.started || s.type !== 'rings')) {
      a.time -= dt;
      if (a.time <= 0) { this.fail('Out of time!'); return; }
    }
    for (const it of this.items || []) { it.rotation.y += dt * 1.5; if (it.visible && this.rng() < dt * 3) g.particles.emit('sparkle', it.position.clone().setY(it.position.y + 0.8), 1); }
    switch (s.type) {
      case 'goto': if (Math.hypot(p.x - a.data.dest.x, p.z - a.data.dest.z) < (s.radius || 5)) { g.ui.toast('Package delivered!'); this._next(); } break;
      case 'rings': {
        if (s.requireBike && !g.player.riding && a.started) g.ui.hint('Get back on your bike!');
        const i = a.data.ring, r = this.rings[i];
        this.rings.forEach((m, k) => { m.visible = k >= i && k < i + 3; m.scale.setScalar(k === i ? 1 + Math.sin(performance.now() / 150) * 0.06 : 0.8); m.material.opacity = k === i ? 1 : 0.5; });
        const head = g.player.riding ? p.clone().setY(p.y + 1.2) : p.clone().setY(p.y + 1);
        if (head.distanceTo(r.position) < 3.6 && (g.player.riding || !s.requireBike)) {
          g.audio.sfx('checkpoint');
          g.particles.burst('sparkle', r.position, 25);
          if (i === 0) { a.started = true; g.ui.toast('GO GO GO!'); }
          a.data.ring++;
          if (a.data.ring >= this.rings.length) {
            const used = QUESTS[a.id].timeLimit - a.time;
            const prev = this.best[a.id];
            a.data.extraLine = `Time ${used.toFixed(1)}s` + (prev === undefined || used < prev ? '  NEW BEST!' : `  (best ${prev.toFixed(1)}s)`);
            if (prev === undefined || used < prev) this.best[a.id] = used;
            this._next();
          }
        }
        break;
      }
      case 'multiDeliver': {
        const left = a.data.targets.filter((t) => !t.done).length;
        if (left === 0) { a.data.bonus = a.time > 30 ? 60 : 0; a.data.extraLine = a.data.bonus ? 'Speedy service bonus +$60' : ''; this._next(); }
        break;
      }
      case 'chase': this._updateGull(dt); break;
      case 'landmarks': if (this.discovered.size >= s.count) this._next(); break;
      default: break;
    }
  }
  _updateGull(dt) {
    const G = this.gull, g = this.game, p = g.player.pos;
    G.t -= dt;
    const flap = G.state === 'fly' ? Math.sin(performance.now() / 60) * 0.7 : 0.1;
    G.wl.rotation.z = flap; G.wr.rotation.z = -flap;
    if (G.state === 'perch') {
      const d = Math.hypot(p.x - G.pos.x, p.z - G.pos.z);
      if (d < 3.6 && Math.abs(p.y + 1 - G.pos.y) < 3) {
        g.audio.sfx('pickup');
        g.particles.burst('sparkle', G.pos, 30);
        g.ui.toast('You snatched the hat back!');
        g.inventory.add('hat', 1); g.player.setCarry('hat');
        this.world.remove(G.obj);
        this.active.step++;
        this.gull = null;
        this._enterStep();
        return;
      }
      if (G.t < 0 || d < 9) {
        if (d < 9 && G.t > 0) g.ui.bubble({ pos: G.pos, name: 'gull', model: null }, 'SQUAWK!', 1);
        G.state = 'fly';
        G.from.copy(G.pos);
        G.idx = (G.idx + 1 + (this.rng() < 0.3 ? 1 : 0)) % GULL_PERCHES.length;
        const n = GULL_PERCHES[G.idx];
        G.to.set(n[0], landHeight(n[0], n[1]) + 1.3, n[1]);
        G.k = 0; G.dur = G.from.distanceTo(G.to) / 7.5;
        g.audio.sfx('whoosh');
      }
    } else {
      G.k += dt / Math.max(0.5, G.dur);
      const k = Math.min(1, G.k);
      G.pos.lerpVectors(G.from, G.to, k);
      G.pos.y += Math.sin(k * Math.PI) * 9;
      G.obj.rotation.y = Math.atan2(G.to.x - G.from.x, G.to.z - G.from.z);
      if (k >= 1) { G.state = 'perch'; G.t = 3.5 + this.rng() * 2; }
    }
    G.obj.position.copy(G.pos);
  }

  /** Interaction points the player can press E on. */
  interactables() {
    const out = [];
    if (!this.active) return out;
    const a = this.active, s = this._step();
    if (s.type === 'search' && this.items) {
      const it = this.items[0];
      out.push({ pos: it.position, radius: 2.4, label: 'Pick up backpack', action: () => {
        this.game.player.playOnce('pickup', 0.8); this.game.audio.sfx('pickup');
        this.game.inventory.add('backpack', 1); this.game.player.setCarry('backpack');
        this.world.remove(it); this.items = null;
        this.active.step++; this._enterStep(); this.game.ui.toast('Found it! Take it back to Jayden.');
      } });
    }
    if (s.type === 'collect' && this.items) {
      for (const it of this.items) if (it.visible) out.push({ pos: it.position, radius: 2.4, label: 'Pick up fruit crate', action: () => {
        this.game.player.playOnce('pickup', 0.8); this.game.audio.sfx('pickup');
        it.visible = false; a.data.got++; this.game.inventory.add('crate', 1);
        this.game.ui.toast(`Fruit crate ${a.data.got}/4`);
        if (a.data.got >= 4) { this.game.player.setCarry('crate'); this.items = null; this.active.step++; this._enterStep(); }
      } });
    }
    if (s.type === 'multiDeliver') {
      for (const t of a.data.targets) if (!t.done) out.push({ pos: new THREE.Vector3(t.x, landHeight(t.x, t.z), t.z), radius: 3.5, label: 'Deliver burrito', allowBike: true, action: () => {
        t.done = true; t.beacon.visible = false;
        this.game.inventory.remove('burrito', 1);
        this.game.audio.sfx('burrito');
        this.game.economy.add(40, 'Burrito delivery');
        this.game.ui.toast('"Mmm, still warm! Thanks!"');
        if (a.data.targets.every((x) => x.done)) this.game.player.setCarry(null);
      } });
    }
    return out;
  }
  /** Called by dialogue when the player talks to a quest NPC. Returns true if it advanced a step. */
  onTalk(npcId) {
    const s = this._step();
    if (s && (s.type === 'talk' || s.type === 'deliverNpc') && s.npc === npcId) {
      if (s.item) this.game.inventory.remove(s.item, 99);
      this._next();
      return true;
    }
    return false;
  }
  isTalkTarget(npcId) { const s = this._step(); return !!(s && (s.type === 'talk' || s.type === 'deliverNpc') && s.npc === npcId); }

  /** Current objective for HUD + map + 3D waypoint. */
  objective() {
    const race = (this.game.race && this.game.race.objective()) || (this.game.mx && this.game.mx.objective()); // race checkpoints take priority
    if (race) return race;
    if (!this.active) return null;
    const a = this.active, s = this._step(), g = this.game, p = g.player.pos;
    const base = { label: s.label, timer: a.timed ? a.time : null, title: QUESTS[a.id].title };
    switch (s.type) {
      case 'shift': return { ...base, x: g.restaurant.info.station.x, z: g.restaurant.info.station.z };
      case 'talk': case 'deliverNpc': { const n = g.npcs.giver(s.npc); return { ...base, x: n.pos.x, z: n.pos.z }; }
      case 'goto': return { ...base, label: s.label.replace('{dest}', a.data.dest.name), x: a.data.dest.x, z: a.data.dest.z };
      case 'search': return { ...base, x: a.data.center.x, z: a.data.center.z, radius: 26 };
      case 'rings': { const r = this.rings[a.data.ring]; return { ...base, label: `${s.label} (${a.data.ring}/${this.rings.length})`, x: r.position.x, z: r.position.z, y: r.position.y, timer: a.started ? a.time : null }; }
      case 'multiDeliver': {
        const left = a.data.targets.filter((t) => !t.done);
        let best = left[0], bd = Infinity;
        for (const t of left) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < bd) { bd = d; best = t; } }
        return { ...base, label: s.label.replace('{n}', left.length), x: best ? best.x : p.x, z: best ? best.z : p.z, multi: left };
      }
      case 'chase': return { ...base, x: this.gull.pos.x, z: this.gull.pos.z, moving: true };
      case 'collect': {
        const left = (this.items || []).filter((i) => i.visible);
        let best = left[0], bd = Infinity;
        for (const t of left) { const d = t.position.distanceTo(p); if (d < bd) { bd = d; best = t; } }
        return { ...base, label: s.label.replace('{n}', a.data.got), x: best ? best.position.x : p.x, z: best ? best.position.z : p.z, multi: left.map((i) => ({ x: i.position.x, z: i.position.z })) };
      }
      case 'landmarks': {
        const und = Object.entries(POIS).filter(([k, v]) => v.landmark && !this.discovered.has(k));
        let best = null, bd = Infinity;
        for (const [, v] of und) { const d = Math.hypot(v.x - p.x, v.z - p.z); if (d < bd) { bd = d; best = v; } }
        return { ...base, label: s.label.replace('{n}', Math.min(this.discovered.size, s.count)), x: best ? best.x : p.x, z: best ? best.z : p.z, hint: true };
      }
      default: return base;
    }
  }

  // ---------------- discovery + collectibles ----------------
  _discovery(dt) {
    this.discoverT -= dt;
    if (this.discoverT > 0) return;
    this.discoverT = 0.5;
    const g = this.game, p = g.player.pos;
    for (const [id, poi] of Object.entries(POIS)) {
      if (!poi.landmark || this.discovered.has(id)) continue;
      if (Math.hypot(p.x - poi.x, p.z - poi.z) < 32) {
        this.discovered.add(id);
        g.economy.add(50, 'Landmark discovered');
        g.ui.banner('LANDMARK DISCOVERED', poi.name, '#3ee0ff');
        g.audio.sfx('discover');
        g.save.autosave();
      }
    }
    const d = districtAt(p.x, p.z);
    if (!this.districts.has(d)) {
      this.districts.add(d);
      if (this.districts.size > 1) { g.economy.add(25, 'New district'); g.audio.sfx('discover'); }
      g.ui.banner('ENTERING', DISTRICTS[d].name, DISTRICTS[d].color);
    } else if (d !== this.lastDistrict && this.lastDistrict) g.ui.banner('', DISTRICTS[d].name, DISTRICTS[d].color, 1.6);
    this.lastDistrict = d;
  }
  buildCollectibles() {
    const g = this.game, wb = g.world;
    this.drops = [];
    const mat = glow('#ffcc22', 0.9);
    const geo = new THREE.OctahedronGeometry(0.45, 0);
    COLLECTIBLES.forEach(([x, z, yy], i) => {
      let y;
      if (yy === 'needleDeck') y = wb.needleDeckY + 1.1;
      else if (yy === 'garageTop') y = wb.garageTop + 1.1;
      else if (yy === 'mesa') y = wb.mesaTop.y + 1.1;
      else if (typeof yy === 'number') y = yy;
      else y = g.col.surfaceAt(x, z, 500, 0) + 1.1;
      const m = new THREE.Mesh(geo, mat);
      m.scale.set(1, 1.5, 1);
      m.position.set(x, y, z);
      m.castShadow = true;
      g.scene.add(m);
      m.visible = !this.collected.has(i);
      this.drops.push({ i, mesh: m, base: y });
    });
  }
  _collectibles(dt) {
    if (!this.drops) return;
    const g = this.game, p = g.player.pos, t = performance.now() / 1000;
    for (const d of this.drops) {
      if (!d.mesh.visible) continue;
      d.mesh.rotation.y += dt * 2;
      d.mesh.position.y = d.base + Math.sin(t * 2 + d.i) * 0.2;
      const dx = p.x - d.mesh.position.x, dz = p.z - d.mesh.position.z, dy = p.y + 1 - d.mesh.position.y;
      if (dx * dx + dz * dz < 2.6 && Math.abs(dy) < 2.2) {
        d.mesh.visible = false;
        this.collected.add(d.i);
        g.economy.add(25, 'Golden Raindrop');
        g.particles.burst('sparkle', d.mesh.position, 30);
        g.audio.sfx('coin');
        const n = this.collected.size;
        g.ui.toast(`Golden Raindrop ${n}/${COLLECTIBLES.length}`);
        if (n === COLLECTIBLES.length) { g.economy.add(500, 'All Golden Raindrops!'); g.ui.missionComplete('RAINDROP HUNTER', 500, 'Every Golden Raindrop found!'); g.audio.sfx('success'); }
        g.save.autosave();
      }
    }
  }
  // courier jobs are generated when offered
  courierOffer() {
    const p = this.game.player.pos;
    const opts = COURIER_DESTS.filter((d) => Math.hypot(d.x - p.x, d.z - p.z) > 80);
    const dest = pick(this.rng, opts.length ? opts : COURIER_DESTS);
    const dist = Math.hypot(dest.x - p.x, dest.z - p.z);
    return { dest, reward: Math.round(40 + dist * 0.35) };
  }
  serialize() {
    return { completed: [...this.completed], counts: this.counts, best: this.best, discovered: [...this.discovered], districts: [...this.districts], collected: [...this.collected] };
  }
  load(s) {
    if (!s) return;
    this.completed = new Set(s.completed || []);
    this.counts = s.counts || {};
    this.best = s.best || {};
    this.discovered = new Set(s.discovered || []);
    this.districts = new Set(s.districts || []);
    this.collected = new Set(s.collected || []);
    if (this.drops) for (const d of this.drops) d.mesh.visible = !this.collected.has(d.i);
  }
}
export { fmtMoney };
