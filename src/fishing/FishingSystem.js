// Pier fishing. Buy a rod + bait at a bait & tackle shop, walk to a fishing spot on the
// Elliott Bay Fishing Pier (Seattle) or the Ruston Fishing Pier (Tacoma) and press E.
//   1-4  pick bait     SPACE (hold/release)  cast — longer casts reach bigger fish
//   SPACE when the bobber dives  set the hook
//   hold SPACE to reel, let go to ease off — keep the line tension out of the red
//   E / Esc  stop fishing
// Catches go into the inventory as fish items and sell at Pike Place Market.
import * as THREE from 'three';
import { FISH, BAIT, RODS, TACKLE, fishingItems } from './fishData.js';
import { registerItems } from '../inventory/Inventory.js';
import { toon, boxMesh } from '../world/materials.js';
import { signTex } from '../world/textures.js';
import { SHORE_X, landHeight } from '../world/layout.js';
import { clamp, fmtMoney, rand } from '../core/utils.js';

const WATER = -1.2;
const BAIT_KEYS = Object.keys(BAIT);

export class FishingSystem {
  constructor(game) {
    this.game = game;
    registerItems(fishingItems());
    this.log = {}; // id -> { n, best }
    this.total = 0;
    this.luck = 1; // tips from friends can raise this
    this.state = null;
    this.spots = [];
    this.shops = [];
    const wb = game.world;
    const sp = (wb.piers || []).find((p) => p.kind === 'fishing');
    if (sp) this._setupPier({ x0: SHORE_X - sp.len, x1: SHORE_X, z0: sp.z - sp.w / 2, z1: sp.z + sp.w / 2 }, 'seattle', 'Elliott Bay Fishing Pier', 'SALTY DOG BAIT & TACKLE');
    if (wb.tacomaFishPier) this._setupPier(wb.tacomaFishPier, 'tacoma', 'Ruston Fishing Pier', 'RUSTON BAIT SHACK');
    this._buildUI();
    this._buildGear();
  }

  // ------------------------------------------------------------------ world
  _setupPier(P, where, name, shopName) {
    const g = this.game, zc = (P.z0 + P.z1) / 2;
    const add = (x, z, yaw) => this.spots.push({ x, z, yaw, where, name });
    add(P.x0 + 1.3, zc - 2.5, -Math.PI / 2); add(P.x0 + 1.3, zc + 2.5, -Math.PI / 2);
    for (const dx of [9, 20]) { add(P.x0 + dx, P.z0 + 1.1, Math.PI); add(P.x0 + dx, P.z1 - 1.1, 0); }
    // a rod holder + bucket at each spot
    const post = toon('#5a3a22'), bucket = toon('#d8282a');
    for (const s of this.spots.filter((q) => q.where === where)) {
      const bx = s.x + Math.cos(s.yaw) * 0.8, bz = s.z - Math.sin(s.yaw) * 0.8;
      const m = boxMesh(0.12, 1.1, 0.12, post, bx, 0.4 + 0.55, bz); g.scene.add(m);
      const b = boxMesh(0.35, 0.35, 0.35, bucket, bx + 0.3, 0.4 + 0.18, bz + 0.3); g.scene.add(b);
    }
    // bait & tackle hut near the shore end of the pier (south half, leaves a walkway)
    const hx0 = P.x1 - 9, hx1 = P.x1 - 3, hz0 = zc + 0.8, hz1 = P.z1 - 0.6;
    const hut = new THREE.Group();
    hut.add(boxMesh(hx1 - hx0, 3, hz1 - hz0, toon('#2e6f8e'), (hx0 + hx1) / 2, 0.4 + 1.5, (hz0 + hz1) / 2));
    hut.add(boxMesh(hx1 - hx0 + 0.6, 0.3, hz1 - hz0 + 0.6, toon('#f4f4f0'), (hx0 + hx1) / 2, 0.4 + 3.15, (hz0 + hz1) / 2));
    hut.add(boxMesh(hx1 - hx0 - 1.5, 1.1, 0.1, toon('#1d1e22'), (hx0 + hx1) / 2, 0.4 + 1.7, hz0 - 0.02)); // service window
    hut.add(boxMesh(hx1 - hx0 - 1.2, 0.12, 0.5, toon('#a0683a'), (hx0 + hx1) / 2, 0.4 + 1.1, hz0 - 0.25)); // counter
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(hx1 - hx0 + 1.2, 0.9), new THREE.MeshBasicMaterial({ map: signTex(shopName, { bg: '#ffd23f', fg: '#1d1e22', border: '#1d1e22', w: 448, h: 64, font: 'bold 18px "Press Start 2P", monospace' }), side: THREE.DoubleSide }));
    sign.position.set((hx0 + hx1) / 2, 0.4 + 3.7, hz0 - 0.05); hut.add(sign);
    g.scene.add(hut);
    g.col.box(hx0, hx1, hz0, hz1, 0.4 + 3.3);
    this.shops.push({ x: (hx0 + hx1) / 2, z: hz0 - 1.2, name: shopName, where });
  }
  _buildGear() {
    const g = this.game;
    // rod (child of the player's spine while fishing)
    const rod = new THREE.Group();
    const blank = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 2.4, 6), toon('#d9b060'));
    blank.position.y = 1.2; rod.add(blank);
    const reel = boxMesh(0.09, 0.09, 0.12, toon('#c9ccd2'), 0, 0.25, 0.05); rod.add(reel);
    rod.rotation.x = 0.95; rod.position.set(0.12, 0.12, 0.32);
    rod.visible = false;
    this.rod = rod; this.rodBlank = blank;
    this.tip = new THREE.Object3D(); this.tip.position.y = 2.4; rod.add(this.tip);
    // bobber + line
    const bob = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), toon('#d8282a'));
    const bot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), toon('#f4f4f0'));
    bob.add(top, bot); bob.visible = false; g.scene.add(bob);
    this.bobber = bob;
    this.lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.line = new THREE.Line(this.lineGeo, new THREE.LineBasicMaterial({ color: '#e8e8e8' }));
    this.line.frustumCulled = false; this.line.visible = false; g.scene.add(this.line);
  }
  rodTier() { const inv = this.game.inventory; return inv.has('rod_pro') ? 3 : inv.has('rod_graphite') ? 2 : inv.has('rod_basic') ? 1 : 0; }
  rodDef() { return [null, RODS.rod_basic, RODS.rod_graphite, RODS.rod_pro][this.rodTier()]; }

  interactables() {
    const g = this.game, p = g.player, out = [];
    if (!p.onFoot) return out;
    for (const s of this.shops) out.push({ pos: new THREE.Vector3(s.x, p.pos.y, s.z), radius: 2.6, label: `${titleCase(s.name)}: shop`, action: () => this.openShop(s) });
    let best = null, bd = 2.2;
    for (const s of this.spots) { const d = Math.hypot(p.pos.x - s.x, p.pos.z - s.z); if (d < bd) { bd = d; best = s; } }
    if (best) out.push({ pos: new THREE.Vector3(best.x, p.pos.y, best.z), radius: 2.2, label: `Fish here — ${best.name}`, action: () => this.start(best) });
    return out;
  }

  // ------------------------------------------------------------------ shop
  openShop(s) {
    const g = this.game, inv = g.inventory;
    g.panel.open(() => {
      const rods = Object.entries(RODS).map(([id, r]) => ({
        icon: r.icon, name: r.name, desc: r.desc, note: inv.has(id) ? 'OWNED' : '',
        btn: inv.has(id) ? 'OWNED' : null, disabled: inv.has(id), price: r.price,
        action: () => { if (!inv.has(id) && g.economy.spend(r.price, r.name)) { inv.add(id); g.ui.toast(`Bought the ${r.name}!`); } },
      })).map((it) => ({ ...it, btn: it.disabled ? 'OWNED' : fmtMoney(it.price) }));
      const tackle = Object.entries(TACKLE).map(([id, t]) => ({ icon: t.icon, name: t.name, desc: t.desc, disabled: inv.has(id), btn: inv.has(id) ? 'OWNED' : fmtMoney(t.price), action: () => { if (!inv.has(id) && g.economy.spend(t.price, t.name)) { inv.add(id); g.ui.toast(`Bought ${t.name}.`); } } }));
      const bait = Object.entries(BAIT).map(([id, b]) => ({ icon: b.icon, name: `${b.name} ×${b.pack}`, desc: `${b.desc} You have ${inv.items['bait_' + id] || 0}.`, btn: fmtMoney(b.price), action: () => { if (g.economy.spend(b.price, b.name)) inv.add('bait_' + id, b.pack); } }));
      const log = Object.entries(FISH).filter(([id]) => this.log[id]).map(([id, f]) => ({ icon: f.icon, name: f.name, desc: `Caught ${this.log[id].n} · biggest ${this.log[id].best.toFixed(1)} kg`, btn: null }));
      return {
        title: titleCase(s.name), color: '#ffd23f',
        sub: `Rods, tackle and fresh bait. ${this.rodTier() ? 'Your rod: ' + this.rodDef().name + '.' : '<b>You need a rod to fish.</b>'} Sell your catch to the fishmonger at <b>Pike Place Market</b>.`,
        sections: [{ title: 'RODS', items: rods }, { title: 'TACKLE', items: tackle }, { title: 'BAIT', items: bait }, { title: `FISHING LOG (${this.total} caught)`, items: log, empty: 'Nothing caught yet. Get out on the pier!' }],
      };
    });
  }

  // ------------------------------------------------------------------ minigame
  start(spot) {
    const g = this.game, p = g.player;
    if (!this.rodTier()) { g.ui.toast('You need a fishing rod — the bait & tackle shop is at the shore end of this pier.', 'warn'); return; }
    if (!BAIT_KEYS.some((b) => g.inventory.has('bait_' + b))) { g.ui.toast('No bait! Grab some at the bait & tackle shop on this pier.', 'warn'); return; }
    p.teleport(spot.x, spot.z, spot.yaw, 0.4);
    p.mode = 'carried'; p.carriedPose = 'fish'; p.carriedParams = {};
    p.model.spine.add(this.rod); // (re)attach: the character model is rebuilt when the outfit changes
    this.rod.visible = true;
    this.spot = spot;
    this.bait = BAIT_KEYS.find((b) => g.inventory.has('bait_' + b));
    this._set('ready');
    this.$.classList.remove('hidden');
    g.ui.setMode('fishing');
    g.ui.toast(`Fishing at the ${spot.name}. Hold SPACE to cast.`);
    this.update(0); g.camera.cam.position.copy(g.camera.fixed.pos); // start on the fishing view
  }
  stop() {
    const g = this.game, p = g.player;
    if (!this.state) return;
    this.state = null;
    this.rod.visible = false; this.bobber.visible = false; this.line.visible = false;
    this.$.classList.add('hidden');
    p.mode = 'foot'; p.carriedPose = null;
    g.camera.clearFixed(); g.camera.snapBehind(p.yaw);
    g.ui.setMode('play');
    g.save.autosave();
  }
  _set(s, t = 0) { this.state = s; this.t = 0; if (s === 'result') this.after = t; else this.msg = ''; }
  handleInput(I) {
    const g = this.game, inv = g.inventory;
    if (I.consume('Escape') || I.consume('KeyE')) { this.stop(); return; }
    if (this.state === 'ready') {
      BAIT_KEYS.forEach((b, i) => { if (I.consume('Digit' + (i + 1)) && inv.has('bait_' + b)) { this.bait = b; g.audio.sfx('blip'); } });
      if (!inv.has('bait_' + this.bait)) this.bait = BAIT_KEYS.find((b) => inv.has('bait_' + b));
      const tap = I.consume('Space');
      if ((tap || I.down('Space')) && this.bait) { this._set('charge'); this.power = tap && !I.down('Space') ? 0.35 : 0; this.pdir = 1; }
    } else if (this.state === 'charge') {
      if (!I.down('Space')) this._cast();
    } else if (this.state === 'wait') {
      if (I.consume('Space')) { this.msg = 'Reeled in early — the bait is gone.'; this._reset(1.2); }
    } else if (this.state === 'bite') {
      if (I.consume('Space')) this._hook();
    }
    this.holding = I.down('Space');
  }
  _cast() {
    const g = this.game, s = this.spot;
    if (!g.inventory.remove('bait_' + this.bait)) { this._set('ready'); return; }
    const dist = 4 + this.power * 16;
    this.target = new THREE.Vector3(s.x + Math.sin(s.yaw) * dist, WATER + 0.05, s.z + Math.cos(s.yaw) * dist);
    this.castFrom = this._tipPos();
    this.castPower = this.power;
    this.bobber.visible = true; this.line.visible = true;
    this._set('flying');
    g.audio.sfx('whoosh');
  }
  _bitesIn() { return rand(Math.random, 3, 10) * (this.game.inventory.has('tackle_box') ? 0.7 : 1); }
  _pickFish() {
    const g = this.game, period = g.clock ? g.clock.period() : 'day', tier = this.rodTier();
    const cands = [];
    for (const [id, f] of Object.entries(FISH)) {
      if (f.where !== 'both' && f.where !== this.spot.where) continue;
      if (!f.bait.includes(this.bait)) continue;
      if (f.only && !(f.time || []).includes(period)) continue;
      if (f.rod && tier < f.rod) continue;
      let w = f.weight;
      if (f.time && !f.only) w *= f.time.includes(period) ? 2.4 : 0.55;
      if (f.price >= 40) w *= (0.6 + this.castPower * 0.8) * this.luck;
      cands.push([id, w]);
    }
    let r = Math.random() * cands.reduce((a, c) => a + c[1], 0);
    for (const [id, w] of cands) { r -= w; if (r <= 0) return id; }
    return cands.length ? cands[0][0] : 'boot';
  }
  _hook() {
    const id = this._pickFish(), f = FISH[id];
    this.fish = { id, f, kg: f.kg[0] + (f.kg[1] - f.kg[0]) * Math.pow(Math.random(), 1.6 - this.castPower * 0.8) };
    this.tension = 0.25; this.progress = 0.25; this.surge = 0; this.surgeIn = rand(Math.random, 1, 2.5); this.slack = 0;
    this._set('fight');
    this.game.audio.sfx('hop');
  }
  _reset(after = 1.6) { this.bobber.visible = this.state === 'fight' ? false : this.bobber.visible; this._set('result', after); }
  _land() {
    const g = this.game, { id, f, kg } = this.fish;
    g.inventory.add('fish_' + id);
    const L = this.log[id] || (this.log[id] = { n: 0, best: 0 });
    const record = kg > L.best;
    L.n++; L.best = Math.max(L.best, kg);
    this.total++;
    g.stats.fishCaught = (g.stats.fishCaught || 0) + 1;
    g.audio.sfx(f.price >= 100 ? 'success' : 'pickup');
    g.player.model.setExpression('happy', 3);
    g.ui.banner(id === 'boot' ? 'UH… A BOOT' : 'FISH ON!', `${f.icon} ${f.name} · ${kg.toFixed(1)} kg${record && L.n > 1 ? ' · NEW RECORD!' : ''}`, f.price >= 100 ? '#ffd23f' : '#3ee0ff', 2.6);
    this.msg = `Caught a ${f.name} (${kg.toFixed(1)} kg). Worth ~${fmtMoney(f.price)} at Pike Place.`;
    if (id === 'ghost') g.ui.toast('A LEGEND! The Ghost Chinook is real!');
    this.bobber.visible = false; this.line.visible = false;
    this._set('result', 2.4);
  }
  _tipPos() { this.tip.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(this.tip.matrixWorld); }

  update(dt) {
    if (!this.state) return;
    const g = this.game, p = g.player;
    this.t += dt;
    const tip = this._tipPos();
    const bob = this.bobber;
    const tm = g.time;
    p.carriedParams = { reel: this.state === 'fight' && this.holding, pull: this.state === 'fight' && this.surge > 0 };
    switch (this.state) {
      case 'charge': this.power += this.pdir * dt * 1.1; if (this.power > 1) { this.power = 1; this.pdir = -1; } if (this.power < 0) { this.power = 0; this.pdir = 1; } break;
      case 'flying': {
        const k = Math.min(1, this.t / 0.7);
        bob.position.lerpVectors(this.castFrom, this.target, k);
        bob.position.y += Math.sin(k * Math.PI) * (2 + this.castPower * 4);
        if (k >= 1) { this._set('wait'); this.biteAt = this._bitesIn(); this.nibbleAt = this.biteAt * rand(Math.random, 0.3, 0.7); g.audio.sfx('splash', {}); g.particles.burst('splash', bob.position, 6); }
        break;
      }
      case 'wait':
        bob.position.copy(this.target); bob.position.y += Math.sin(tm * 3) * 0.03;
        if (this.nibbleAt && this.t > this.nibbleAt && this.t < this.nibbleAt + 0.35) bob.position.y -= 0.08; // a nibble…
        if (this.t >= this.biteAt) { this._set('bite'); g.audio.sfx('checkpoint'); g.particles.burst('splash', bob.position, 10); this.window = 0.75 + this.rodTier() * 0.15; }
        break;
      case 'bite':
        bob.position.copy(this.target); bob.position.y -= 0.22 + Math.sin(tm * 30) * 0.05;
        if (this.t > this.window) { this.msg = 'Too slow — something stole your bait!'; this._set('result', 1.4); }
        break;
      case 'fight': {
        const f = this.fish.f, rod = this.rodDef();
        const braid = g.inventory.has('line_braid') ? 0.75 : 1;
        this.surgeIn -= dt;
        if (this.surgeIn <= 0) { this.surge = rand(Math.random, 0.5, 1.1); this.surgeIn = rand(Math.random, 1.4, 3.2) * (1.2 - f.fight * 0.5); }
        const pull = this.surge > 0 ? 1.9 : 1;
        this.surge = Math.max(0, this.surge - dt);
        if (this.holding) {
          this.progress += 0.2 * rod.reel * (1.2 - f.fight * 0.65) * dt * (this.surge > 0 ? 0.35 : 1);
          this.tension += (0.32 + f.fight * 0.5) * pull * braid * dt;
        } else {
          this.tension -= 0.65 * dt;
          this.progress -= (0.03 + f.fight * 0.09) * pull * dt;
        }
        this.tension = Math.max(0, this.tension);
        // the fish runs around under the bobber
        bob.position.set(this.target.x + Math.sin(tm * 2.3) * 1.5, WATER - 0.1, this.target.z + Math.cos(tm * 1.7) * 1.5);
        bob.position.lerp(tip.clone().setY(WATER), clamp(this.progress, 0, 1) * 0.8);
        if (this.surge > 0 && Math.random() < 0.2) g.particles.emit('splash', bob.position);
        this.rodBlank.rotation.x = -0.3 * clamp(this.tension, 0, 1);
        if (this.tension >= 1) { this.msg = `SNAP! The line broke — the ${f.name} got away.`; g.audio.sfx('wrong'); this.bobber.visible = false; this.line.visible = false; this._set('result', 1.8); }
        else if (this.progress <= 0) { this.msg = `The ${f.name} threw the hook and escaped.`; g.audio.sfx('fail'); this.bobber.visible = false; this.line.visible = false; this._set('result', 1.8); }
        else if (this.progress >= 1) this._land();
        break;
      }
      case 'result':
        this.rodBlank.rotation.x *= 0.9;
        if (this.t >= (this.after || 0) && this.t > 1.2) { this.bobber.visible = false; this.line.visible = false; this._set('ready'); if (!BAIT_KEYS.some((b) => g.inventory.has('bait_' + b))) { g.ui.toast('Out of bait!', 'warn'); this.stop(); return; } }
        break;
      default: break;
    }
    // fishing line from the rod tip to the bobber
    if (this.line.visible) { const a = this.lineGeo.attributes.position; a.setXYZ(0, tip.x, tip.y, tip.z); a.setXYZ(1, bob.position.x, bob.position.y + 0.1, bob.position.z); a.needsUpdate = true; }
    // camera over the shoulder, looking out at the water
    const s = this.spot, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    const look = this.state === 'ready' || this.state === 'charge' ? new THREE.Vector3(s.x + fx * 10, WATER, s.z + fz * 10) : bob.position.clone();
    g.camera.setFixed(new THREE.Vector3(s.x - fx * 4 + fz * 1.6, p.pos.y + 2.8, s.z - fz * 4 - fx * 1.6), look);
    this._render();
  }

  // ------------------------------------------------------------------ HUD
  _buildUI() {
    const d = document.createElement('div');
    d.id = 'fishing'; d.className = 'hidden';
    d.innerHTML = '<div class="fi-title"></div><div class="fi-baits"></div><div class="fi-bar fi-power"><i></i><span>CAST</span></div><div class="fi-bar fi-tension"><b></b><i></i><span>TENSION</span></div><div class="fi-bar fi-progress"><i></i><span>REEL</span></div><div class="fi-msg"></div><div class="fi-help"></div>';
    this.game.ui.hud.appendChild(d);
    this.$ = d;
  }
  _render() {
    const $ = this.$, inv = this.game.inventory, s = this.state;
    const rod = this.rodDef();
    $.querySelector('.fi-title').textContent = `${this.spot.name} · ${rod ? rod.name : ''}`;
    $.querySelector('.fi-baits').innerHTML = BAIT_KEYS.map((b, i) => `<span class="${b === this.bait ? 'on' : ''} ${inv.has('bait_' + b) ? '' : 'off'}">${i + 1} ${BAIT[b].icon} ${inv.items['bait_' + b] || 0}</span>`).join('');
    const show = (sel, on) => $.querySelector(sel).classList.toggle('hidden', !on);
    show('.fi-power', s === 'ready' || s === 'charge');
    show('.fi-tension', s === 'fight'); show('.fi-progress', s === 'fight');
    $.querySelector('.fi-power i').style.width = `${(s === 'charge' ? this.power : 0) * 100}%`;
    if (s === 'fight') {
      $.querySelector('.fi-tension i').style.width = `${clamp(this.tension, 0, 1) * 100}%`;
      $.querySelector('.fi-tension').classList.toggle('danger', this.tension > 0.8);
      $.querySelector('.fi-progress i').style.width = `${clamp(this.progress, 0, 1) * 100}%`;
    }
    const help = { ready: 'Hold SPACE to cast · 1-4 change bait · E to stop', charge: 'Release SPACE to cast!', flying: '', wait: 'Wait for a bite… (SPACE reels in)', bite: '!!! PRESS SPACE TO HOOK IT !!!', fight: 'Hold SPACE to reel · let go when the tension gets high', result: '' }[s] || '';
    $.querySelector('.fi-help').textContent = help;
    $.querySelector('.fi-help').classList.toggle('alert', s === 'bite');
    $.querySelector('.fi-msg').textContent = this.msg || '';
  }
  serialize() { return { log: this.log, total: this.total, luck: this.luck }; }
  load(s) { if (!s) return; this.log = s.log || {}; this.total = s.total || 0; this.luck = s.luck || 1; }
}

function titleCase(s) { return s.toLowerCase().replace(/(^|\s|&)\S/g, (m) => m.toUpperCase()); }
void landHeight;
