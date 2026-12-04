// Pike Place Market interior: vendor stalls inside the main arcade (see marketHall in
// world/Landmarks.js), shoppers browsing the aisle, a fishmonger that buys your catch at
// daily market prices (and throws it across the counter), and a rentable stall where you
// sell fish straight to shoppers — take their offer, haggle, or pass.
import * as THREE from 'three';
import { CharacterModel } from '../player/CharacterModel.js';
import { randomLook } from '../npcs/NPCManager.js';
import { registerItems, ITEM_INFO } from '../inventory/Inventory.js';
import { FISH } from '../fishing/fishData.js';
import { toon, boxMesh } from '../world/materials.js';
import { signTex } from '../world/textures.js';
import { landHeight } from '../world/layout.js';
import { fmtMoney, mulberry32, pick, rand, dampAngle } from '../core/utils.js';

export const MARKET_ITEMS = {
  apple: { name: 'Honeycrisp Apple', icon: '🍎', price: 3, food: 0.15, desc: 'Crisp, sweet, local. Eat for +15% boost.' },
  cherries: { name: 'Rainier Cherries', icon: '🍒', price: 6, food: 0.25, desc: 'A paper bag of summer. +25% boost.' },
  peach: { name: 'Yakima Peach', icon: '🍑', price: 4, food: 0.2, desc: 'Juicy. +20% boost.' },
  croissant: { name: 'Butter Croissant', icon: '🥐', price: 5, food: 0.3, desc: 'Flaky. +30% boost.' },
  piroshky: { name: 'Beef Piroshky', icon: '🥟', price: 7, food: 0.45, desc: 'Hot and hearty. +45% boost.' },
  chowder: { name: 'Clam Chowder', icon: '🍲', price: 9, food: 0.6, desc: 'In a bread bowl. +60% boost.' },
  tea: { name: 'Spiced Tea', icon: '🍵', price: 4, food: 0.2, desc: 'Warms you up. +20% boost.' },
  coffee: { name: 'Market Coffee', icon: '☕', price: 5, food: 0.35, desc: 'Strong. +35% boost.' },
  bouquet: { name: 'Tulip Bouquet', icon: '💐', price: 15, decor: true, desc: 'Home decor — place it in your house.' },
  sunflowers: { name: 'Sunflowers', icon: '🌻', price: 12, decor: true, desc: 'Home decor — place it in your house.' },
  glassfloat: { name: 'Glass Fishing Float', icon: '🔮', price: 45, decor: true, desc: 'Hand-blown. Home decor.' },
  poster: { name: 'Market Poster', icon: '🖼️', price: 25, decor: true, desc: 'Vintage market print. Home decor.' },
  pig: { name: 'Bronze Piggy Bank', icon: '🐷', price: 60, decor: true, desc: 'For luck. Home decor.' },
  totem: { name: 'Carved Cedar Orca', icon: '🐋', price: 120, decor: true, desc: 'Local artist. Home decor.' },
};

const STALL_RENT = 20;
const WX = { counter: -93.6, vendor: -94.9, front: -92.3, yaw: Math.PI / 2 };
const EX = { counter: -84.4, vendor: -83.1, front: -85.7, yaw: -Math.PI / 2 };

const STALLS = [
  { id: 'tea', side: 'W', za: -110, zb: -105.9, name: 'RAINIER TEA & COFFEE', bg: '#6a2e7e', goods: ['tea', 'coffee'], vendor: 'Priya', hello: ['Something warm?', 'Fresh pot just brewed!'] },
  { id: 'flowers', side: 'W', za: -102.4, zb: -95.6, name: 'CASCADE FLOWERS', bg: '#d0458a', goods: ['bouquet', 'sunflowers'], vendor: 'Mai', hello: ['Tulips are gorgeous today!', 'Brighten up your place?'] },
  { id: 'produce', side: 'W', za: -92.4, zb: -85.6, name: 'SKAGIT VALLEY PRODUCE', bg: '#2e8b3e', goods: ['apple', 'cherries', 'peach'], vendor: 'Hank', hello: ['Try a cherry, they\'re perfect!', 'Picked yesterday!'] },
  { id: 'bakery', side: 'W', za: -82.4, zb: -74, name: 'MARKET BAKERY', bg: '#b0702a', goods: ['croissant', 'piroshky', 'chowder'], vendor: 'Olga', hello: ['Hot out of the oven!', 'Chowder in a bread bowl!'] },
  { id: 'crafts', side: 'E', za: -110, zb: -101, name: 'SOUND CRAFTS', bg: '#2a63a8', goods: ['glassfloat', 'poster', 'pig', 'totem'], vendor: 'Joe', hello: ['All made right here in Seattle.', 'Every piece is one of a kind.'] },
  { id: 'mystall', side: 'E', za: -99, zb: -89, name: 'STALL FOR RENT', bg: '#1d1e22', goods: [], vendor: null },
  { id: 'fish', side: 'E', za: -86, zb: -73.5, name: 'PIKE FISH CO.', bg: '#1f5fa8', goods: [], vendor: 'Big Mike', hello: ['FRESH FISH! What\'d you catch?', 'Bring us your catch, we pay fair!'] },
];

export class PikeMarket {
  constructor(game) {
    this.game = game;
    const items = {};
    for (const [id, it] of Object.entries(MARKET_ITEMS)) items[id] = { name: it.name, icon: it.icon, desc: it.desc, food: it.food, decor: it.decor };
    registerItems(items);
    this.hall = game.world.pikeHall;
    this.vendors = [];
    this.shoppers = [];
    this.tosses = [];
    this.rentDay = 0;
    this.sold = 0; this.earned = 0;
    this.session = null;
    this.rng = mulberry32(4242);
    for (const s of STALLS) this._buildStall(s);
    this._buildCatcher();
    for (let i = 0; i < 12; i++) this._spawnShopper();
    this._buildUI();
  }
  get inside() { const p = this.game.player.pos; return this.hall.inside(p.x, p.z); }
  y(x, z) { return landHeight(x, z); }

  // ------------------------------------------------------------------ build
  _buildStall(s) {
    const g = this.game, S = s.side === 'W' ? WX : EX;
    const zc = (s.za + s.zb) / 2, len = s.zb - s.za, y = this.y(S.counter, zc);
    const grp = new THREE.Group();
    const wood = toon('#8a5a32');
    grp.add(boxMesh(1.0, 1.0, len, wood, S.counter, y + 0.5, zc));
    grp.add(boxMesh(1.15, 0.08, len + 0.1, toon('#d9c7a0'), S.counter, y + 1.04, zc));
    // goods on display
    const colors = { tea: ['#7a3a2a', '#c9a060'], flowers: ['#ff4fa3', '#ffd23f', '#d8282a', '#b46bff'], produce: ['#d8282a', '#ffd23f', '#ff8c1a', '#7dbf3f'], bakery: ['#d9a35a', '#b0702a', '#f1dca0'], crafts: ['#3ee0ff', '#8a5a32', '#ffd23f', '#2a63a8'], mystall: ['#dff4ff'], fish: ['#dff4ff'] }[s.id];
    for (let z = s.za + 0.5, i = 0; z < s.zb - 0.4; z += 0.7, i++) {
      const c = colors[i % colors.length];
      if (s.id === 'fish' || s.id === 'mystall') { grp.add(boxMesh(0.9, 0.12, 0.66, toon('#e8f6ff'), S.counter, y + 1.14, z)); if (s.id === 'fish') grp.add(fishMesh(i % 3 === 0 ? '#c25a4a' : '#a8b4c0', S.counter, y + 1.27, z, 0.8)); }
      else grp.add(boxMesh(0.36, 0.22, 0.36, toon(c), S.counter + (i % 2 ? 0.2 : -0.2), y + 1.18, z));
    }
    // back shelf + posts + canopy + sign facing the aisle
    grp.add(boxMesh(0.4, 1.8, len, wood, S.vendor + (s.side === 'W' ? -0.45 : 0.45), y + 0.9, zc));
    for (const z of [s.za + 0.1, s.zb - 0.1]) grp.add(boxMesh(0.12, 3, 0.12, toon('#2e7d4f'), S.counter + (s.side === 'W' ? 0.45 : -0.45), y + 1.5, z));
    grp.add(boxMesh(2.6, 0.12, len + 0.2, toon(s.bg), (S.counter + S.vendor) / 2, y + 3.0, zc));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(len - 0.3, 6), 0.75), new THREE.MeshBasicMaterial({ map: signTex(s.name, { bg: s.bg, fg: '#ffffff', border: '#ffd23f', w: 448, h: 56, font: 'bold 18px "Press Start 2P", monospace' }), side: THREE.DoubleSide }));
    sign.position.set(S.counter + (s.side === 'W' ? 0.6 : -0.6), y + 2.55, zc); sign.rotation.y = S.yaw;
    grp.add(sign);
    g.scene.add(grp);
    g.col.box(S.counter - 0.5, S.counter + 0.5, s.za, s.zb, y + 1.1);
    g.col.box(Math.min(S.vendor, S.counter) - 0.8, Math.max(S.vendor, S.counter) + 0.8, s.za - 0.15, s.za + 0.05, y + 3); // stall side panels keep you out
    g.col.box(Math.min(S.vendor, S.counter) - 0.8, Math.max(S.vendor, S.counter) + 0.8, s.zb - 0.05, s.zb + 0.15, y + 3);
    s.y = y; s.S = S; s.zc = zc; s.sign = sign;
    if (s.vendor) {
      const r = mulberry32(s.id.length * 97 + s.za * -3);
      const look = randomLook(r);
      if (s.id === 'fish') { look.shirt = '#f4f4f0'; look.accent = '#e8a020'; look.capOn = true; look.cap = '#1f5fa8'; }
      const model = new CharacterModel(look, { outline: true });
      const v = { stall: s, name: s.vendor, model, pos: new THREE.Vector3(S.vendor, y, s.id === 'fish' ? zc + 2 : zc), yaw: S.yaw, voice: rand(r, 0.8, 1.3), giver: true, t: rand(r, 0, 9) };
      model.root.position.copy(v.pos); model.root.rotation.y = v.yaw;
      g.scene.add(model.root);
      this.vendors.push(v);
      s.v = v;
    }
  }
  _buildCatcher() {
    // the fish thrower stands in the aisle in front of the fish counter
    const g = this.game, s = STALLS.find((q) => q.id === 'fish');
    const look = randomLook(mulberry32(77)); look.shirt = '#f4f4f0'; look.accent = '#e8a020';
    const model = new CharacterModel(look, { outline: true });
    const pos = new THREE.Vector3(-87.1, this.y(-87.1, s.zc - 2), s.zc - 2);
    model.root.position.copy(pos); model.root.rotation.y = Math.PI / 2;
    g.scene.add(model.root);
    this.thrower = { name: 'Dante', model, pos, yaw: Math.PI / 2, giver: true, voice: 1.1, t: 0 };
    this.vendors.push(this.thrower);
    g.col.dynamic.push({ x: pos.x, z: pos.z, r: 0.4, kind: 'npc', owner: this.thrower, active: true });
    s.v.yaw = -Math.PI / 2;
  }
  _spawnShopper() {
    const g = this.game, r = this.rng;
    const model = new CharacterModel(randomLook(r));
    g.scene.add(model.root);
    const p = { model, name: 'Shopper', pos: new THREE.Vector3(rand(r, -91.5, -86.5), 0, rand(r, -109, -73)), yaw: 0, speed: rand(r, 0.9, 1.3), state: 'walk', t: 0, target: null, voice: rand(r, 0.8, 1.4) };
    p.pos.y = this.y(p.pos.x, p.pos.z);
    p.dyn = { x: p.pos.x, z: p.pos.z, r: 0.33, kind: 'npc', owner: p, active: true, onHit: () => { if (!p.bumpT || g.time - p.bumpT > 3) { p.bumpT = g.time; g.ui.bubble(p, pick(Math.random, ['Excuse me!', 'Oof!', 'Careful!']), 1.4); } } };
    g.col.dynamic.push(p.dyn);
    this._pickTarget(p);
    this.shoppers.push(p);
  }
  _pickTarget(p) {
    const r = this.rng;
    if (r() < 0.55) { const s = pick(r, STALLS.filter((q) => q.id !== 'mystall')); p.target = { x: s.S.front + (s.side === 'W' ? 0.3 : -0.3) * r(), z: rand(r, s.za + 0.6, s.zb - 0.6), browse: s }; }
    else p.target = { x: rand(r, -91.2, -86.8), z: rand(r, -109.5, -72.5) };
  }

  // ------------------------------------------------------------------ economy
  dayMult() {
    const day = this.game.clock ? this.game.clock.day : 1;
    if (this._multDay === day) return this._mult;
    const r = mulberry32(day * 977 + 13), m = {};
    for (const id of Object.keys(FISH)) m[id] = 0.75 + r() * 0.6;
    const hot = pick(r, Object.keys(FISH).filter((k) => k !== 'boot' && k !== 'ghost'));
    m[hot] = 1.6; this.hot = hot;
    this._multDay = day; this._mult = m;
    return m;
  }
  fishPrice(id) { return Math.max(1, Math.round(FISH[id].price * this.dayMult()[id])); }
  myFish() { return Object.keys(FISH).filter((id) => this.game.inventory.has('fish_' + id)); }

  interactables() {
    const g = this.game, p = g.player, out = [];
    if (!p.onFoot) return out;
    if (Math.abs(p.pos.x + 89) > 12 || Math.abs(p.pos.z + 91) > 26) return out;
    for (const s of STALLS) {
      const pos = new THREE.Vector3(s.S.front, p.pos.y, s.id === 'fish' ? s.zc + 2 : s.zc);
      if (s.id === 'fish') out.push({ pos, radius: 2.6, label: 'Pike Fish Co.: sell your catch', action: () => this.openFishmonger() });
      else if (s.id === 'mystall') out.push({ pos, radius: 2.6, label: this.rentDay === g.clock.day ? 'Your stall: start selling' : `Rent this stall (${fmtMoney(STALL_RENT)}/day)`, action: () => this.useStall(s) });
      else out.push({ pos, radius: 2.4, label: `${s.vendor} — ${titleCase(s.name)}`, action: () => this.openVendor(s) });
    }
    return out;
  }
  openVendor(s) {
    const g = this.game, inv = g.inventory;
    g.ui.bubble(s.v, pick(Math.random, s.hello), 2.4);
    s.v.model.setPose('wave');
    g.panel.open(() => ({
      title: titleCase(s.name), color: s.bg === '#1d1e22' ? '#ffd23f' : '#ffd23f',
      sub: `${s.vendor}: "${s.hello[0]}"`,
      sections: [{ title: 'FOR SALE', items: s.goods.map((id) => { const it = MARKET_ITEMS[id]; return { icon: it.icon, name: it.name, desc: `${it.desc} You have ${inv.items[id] || 0}.`, btn: fmtMoney(it.price), action: () => { if (g.economy.spend(it.price, it.name)) { inv.add(id); g.audio.sfx('purchase'); } } }; }) }],
    }));
  }
  openFishmonger() {
    const g = this.game, inv = g.inventory, s = STALLS.find((q) => q.id === 'fish');
    this.dayMult();
    g.ui.bubble(s.v, pick(Math.random, s.hello), 2.4);
    g.panel.open(() => {
      const mine = this.myFish();
      const total = mine.reduce((a, id) => a + this.fishPrice(id) * inv.items['fish_' + id], 0);
      const items = mine.map((id) => {
        const n = inv.items['fish_' + id], pr = this.fishPrice(id);
        return { icon: FISH[id].icon, name: `${FISH[id].name} ×${n}`, note: id === this.hot ? 'CATCH OF THE DAY' : '', desc: `${fmtMoney(pr)} each today (usually ~${fmtMoney(FISH[id].price)}).`, btn: `SELL ${fmtMoney(pr * n)}`, action: () => this._sellToMonger(id, n) };
      });
      if (mine.length > 1) items.unshift({ icon: '💰', name: 'Sell everything', desc: `All ${mine.reduce((a, id) => a + inv.items['fish_' + id], 0)} fish.`, btn: `SELL ${fmtMoney(total)}`, action: () => { for (const id of mine) this._sellToMonger(id, inv.items['fish_' + id]); } });
      const board = Object.keys(FISH).filter((id) => id !== 'ghost').map((id) => `<span class="${id === this.hot ? 'hot' : ''}">${FISH[id].icon} ${FISH[id].name.split(' (')[0]} <b>${fmtMoney(this.fishPrice(id))}</b></span>`).join('');
      return {
        title: 'Pike Fish Co.', color: '#3ee0ff',
        sub: `Big Mike: "We buy everything that swims! Prices change every day."${this.sold ? ` You've sold ${this.sold} fish here for ${fmtMoney(this.earned)}.` : ''}`,
        sections: [{ title: `TODAY'S PRICES · DAY ${g.clock.day}`, html: `<div class="gp-board">${board}</div>` }, { title: 'YOUR CATCH', items, empty: 'No fish to sell. Rods & bait at the bait shops on the Elliott Bay and Ruston fishing piers.' }],
      };
    });
  }
  _sellToMonger(id, n) {
    const g = this.game;
    if (!n || !g.inventory.remove('fish_' + id, n)) return;
    const pay = this.fishPrice(id) * n;
    g.economy.add(pay, `Sold ${FISH[id].name}`);
    this.sold += n; this.earned += pay;
    g.stats.fishSold = (g.stats.fishSold || 0) + n;
    g.audio.sfx('cash');
    const s = STALLS.find((q) => q.id === 'fish');
    g.ui.bubble(this.thrower, pick(Math.random, [`ONE ${FISH[id].name.toUpperCase()} FLYING!`, 'HEADS UP!', 'FISH ON THE FLY!']), 2.2);
    g.ui.bubble(s.v, pick(Math.random, ['GOT IT!', 'NICE ONE!']), 2);
    for (let i = 0; i < Math.min(n, 4); i++) this._toss(this.thrower.pos, s.v.pos, i * 0.55);
    g.save.autosave();
  }
  _toss(from, to, delay) {
    const m = fishMesh('#a8b4c0', 0, 0, 0, 1);
    m.visible = false;
    this.game.scene.add(m);
    this.tosses.push({ m, t: -delay, a: from.clone().setY(from.y + 1.6), b: to.clone().setY(to.y + 1.5) });
  }

  // ------------------------------------------------------------------ player stall
  useStall(s) {
    const g = this.game;
    if (this.rentDay !== g.clock.day) {
      if (!g.economy.spend(STALL_RENT, 'Stall rent')) return;
      this.rentDay = g.clock.day;
      s.sign.material.map = signTex('YOUR STALL', { bg: '#2e8b3e', fg: '#fff', border: '#ffd23f', w: 448, h: 56, font: 'bold 18px "Press Start 2P", monospace' });
      g.ui.toast(`Stall rented for today (Day ${g.clock.day}). Press E again to start selling.`);
      return;
    }
    if (!this.myFish().length) { g.ui.toast('You have no fish to sell. Go fishing first!', 'warn'); return; }
    const p = g.player;
    p.teleport(s.S.vendor, s.zc, s.S.yaw, s.y);
    p.mode = 'carried'; p.carriedPose = 'idle'; p.carriedParams = {};
    this.session = { s, t: 2, customer: null, sold: 0, made: 0 };
    this.$.classList.remove('hidden');
    g.ui.setMode('stall');
    g.camera.setFixed(new THREE.Vector3(s.S.front - 5.5, s.y + 3.4, s.zc + 2.5), new THREE.Vector3(s.S.counter, s.y + 1.2, s.zc));
    g.ui.toast('Shoppers will come to your stall. 1 = sell, 2 = haggle, 3 = pass, E = close up.');
  }
  endStall() {
    const g = this.game, S = this.session;
    if (!S) return;
    if (S.customer) this._release(S.customer);
    this.session = null;
    this.$.classList.add('hidden');
    const p = g.player;
    p.mode = 'foot'; p.carriedPose = null;
    p.teleport(S.s.S.front, S.s.zc, -S.s.S.yaw, S.s.y);
    g.camera.clearFixed(); g.camera.snapBehind(p.yaw);
    g.ui.setMode('play');
    if (S.sold) g.ui.banner('STALL CLOSED', `Sold ${S.sold} fish for ${fmtMoney(S.made)}`, '#7dff6b', 2.6);
    g.save.autosave();
  }
  _release(c) { c.state = 'walk'; c.offer = null; this._pickTarget(c); }
  handleInput(I) {
    const S = this.session; if (!S) return;
    if (I.consume('Escape') || I.consume('KeyE')) { this.endStall(); return; }
    const c = S.customer;
    if (!c || c.state !== 'offering') return;
    const g = this.game, o = c.offer;
    if (I.consume('Digit1')) {
      if (!g.inventory.remove('fish_' + o.id)) return;
      g.economy.add(o.price, `Stall sale: ${FISH[o.id].name}`);
      S.sold++; S.made += o.price; this.sold++; this.earned += o.price;
      g.stats.fishSold = (g.stats.fishSold || 0) + 1;
      g.audio.sfx('cash'); g.player.model.setExpression('happy', 2);
      g.ui.bubble(c, pick(Math.random, ['Thank you!', 'Dinner is sorted!', 'Beautiful fish!']), 2);
      this._release(c); S.customer = null; S.t = rand(Math.random, 2, 5);
      if (!this.myFish().length) { g.ui.toast('Sold out!'); this.endStall(); }
    } else if (I.consume('Digit2')) {
      const chance = 0.6 - o.haggles * 0.25 + (o.price / FISH[o.id].price < 1.25 ? 0.15 : 0);
      o.haggles++;
      if (Math.random() < chance) { o.price = Math.round(o.price * rand(Math.random, 1.1, 1.25)); g.ui.bubble(c, pick(Math.random, [`Fine… ${fmtMoney(o.price)}.`, `OK, ${fmtMoney(o.price)}, final offer!`]), 2.6); g.audio.sfx('coin'); }
      else { g.ui.bubble(c, pick(Math.random, ['Nah, too pricey.', 'Forget it.', "I'll go to Big Mike."]), 2); g.audio.sfx('fail'); this._release(c); S.customer = null; S.t = rand(Math.random, 2, 5); }
    } else if (I.consume('Digit3')) {
      g.ui.bubble(c, 'Oh well!', 1.5); this._release(c); S.customer = null; S.t = rand(Math.random, 1.5, 4);
    }
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game, pp = g.player.pos;
    const near = Math.abs(pp.x + 89) < 90 && Math.abs(pp.z + 91) < 90;
    const ins = this.inside;
    this.hall.roof.visible = !ins;
    for (const t of [...this.tosses]) {
      t.t += dt;
      if (t.t < 0) continue;
      const k = t.t / 0.75;
      t.m.visible = true;
      t.m.position.lerpVectors(t.a, t.b, Math.min(1, k)); t.m.position.y += Math.sin(Math.min(1, k) * Math.PI) * 1.6;
      t.m.rotation.z += dt * 14;
      if (k >= 1) { g.scene.remove(t.m); this.tosses = this.tosses.filter((q) => q !== t); g.audio.sfx('pickup'); }
    }
    if (!near) { for (const v of this.vendors) v.model.root.visible = false; for (const p of this.shoppers) { p.model.root.visible = false; p.dyn.active = false; } return; }
    for (const v of this.vendors) {
      v.model.root.visible = true; v.t += dt;
      const d = Math.hypot(pp.x - v.pos.x, pp.z - v.pos.z);
      v.model.lookAt(d < 6 ? new THREE.Vector3(pp.x, pp.y + 1.5, pp.z) : null);
      const tossing = this.tosses.length && (v === this.thrower || v === STALLS[6].v);
      v.model.setPose(tossing ? 'celebrate' : g.dialogue.npc === v ? 'talk' : Math.sin(v.t * 0.6) > 0.9 ? 'wave' : 'idle');
      v.model.root.rotation.y = v.yaw;
      v.model.update(dt, { cheap: d > 40 });
    }
    // stall session: customers come to your counter
    const S = this.session;
    if (S) {
      S.t -= dt;
      if (!S.customer && S.t <= 0) {
        const c = this.shoppers.filter((p) => p.state === 'walk').sort((a, b) => Math.hypot(a.pos.x - S.s.S.front, a.pos.z - S.s.zc) - Math.hypot(b.pos.x - S.s.S.front, b.pos.z - S.s.zc))[0];
        if (c) {
          const mine = this.myFish(); const id = pick(Math.random, mine);
          c.state = 'toStall'; c.target = { x: S.s.S.front - 0.2, z: S.s.zc + rand(Math.random, -1, 1) };
          c.offer = { id, price: Math.round(this.fishPrice(id) * rand(Math.random, 1.1, 1.45)), haggles: 0 };
          S.customer = c;
        }
      }
    }
    for (const p of this.shoppers) this._updateShopper(p, dt, pp);
    this._render();
  }
  _updateShopper(p, dt, pp) {
    const M = p.model;
    M.root.visible = true; p.dyn.active = true;
    p.t -= dt;
    if (p.state === 'walk' || p.state === 'toStall') {
      const t = p.target, dx = t.x - p.pos.x, dz = t.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.3) {
        if (p.state === 'toStall') { p.state = 'offering'; p.yaw = Math.PI / 2; const o = p.offer; this.game.ui.bubble(p, `Is that ${FISH[o.id].name}? I'll give you ${fmtMoney(o.price)}!`, 30); }
        else if (t.browse) { p.state = 'browse'; p.t = rand(this.rng, 3, 8); p.yaw = t.browse.side === 'W' ? -Math.PI / 2 : Math.PI / 2; }
        else this._pickTarget(p);
      } else {
        // simple separation from the player so nobody walks through you
        let ax = dx / d, az = dz / d;
        const px = p.pos.x - pp.x, pz = p.pos.z - pp.z, pd = Math.hypot(px, pz);
        if (pd < 1.2 && pd > 0.01) { ax += (px / pd) * 1.2; az += (pz / pd) * 1.2; }
        const k = Math.min(d, p.speed * dt) / Math.hypot(ax, az);
        p.pos.x += ax * k; p.pos.z += az * k;
        p.pos.x = Math.max(-92, Math.min(-86, p.pos.x)); p.pos.z = Math.max(-110, Math.min(-72, p.pos.z));
        p.yaw = dampAngle(p.yaw, Math.atan2(dx, dz), 8, dt);
        M.setPose('walk', { cadence: 4 + p.speed * 2, amt: 0.55 });
      }
    } else if (p.state === 'browse') {
      M.setPose(Math.sin(p.t * 2) > 0.6 ? 'talk' : 'listen');
      if (p.t <= 0) { p.state = 'walk'; this._pickTarget(p); }
    } else if (p.state === 'offering') {
      M.setPose('talk');
      if (!this.session || this.session.customer !== p) this._release(p);
    }
    p.pos.y = this.y(p.pos.x, p.pos.z);
    p.dyn.x = p.pos.x; p.dyn.z = p.pos.z;
    M.root.position.copy(p.pos); M.root.rotation.y = p.yaw;
    M.update(dt, { cheap: p.pos.distanceToSquared(pp) > 900 });
  }

  // ------------------------------------------------------------------ HUD
  _buildUI() {
    const d = document.createElement('div');
    d.id = 'stall'; d.className = 'hidden';
    this.game.ui.hud.appendChild(d);
    this.$ = d;
  }
  _render() {
    const S = this.session; if (!S) return;
    const c = S.customer, inv = this.game.inventory;
    const stock = this.myFish().map((id) => `${FISH[id].icon}×${inv.items['fish_' + id]}`).join(' ');
    let body;
    if (c && c.state === 'offering') {
      const o = c.offer, base = this.fishPrice(o.id);
      body = `<div class="st-offer">A shopper wants your <b>${FISH[o.id].name}</b> for <b class="money">${fmtMoney(o.price)}</b> <small>(Big Mike pays ${fmtMoney(base)})</small></div><div class="st-keys"><span>1 SELL</span><span>2 HAGGLE${o.haggles ? ' (risky!)' : ''}</span><span>3 PASS</span></div>`;
    } else body = `<div class="st-offer dim">${c ? 'A shopper is coming over…' : 'Waiting for shoppers…'}</div>`;
    const html = `<div class="fi-title">YOUR STALL · sold ${S.sold} · ${fmtMoney(S.made)}</div>${body}<div class="fi-help">Stock: ${stock || '—'} · E to close up</div>`;
    if (html !== this._html) { this._html = html; this.$.innerHTML = html; }
  }
  /** a save taken while selling puts you in front of the stall, not behind the counter */
  fixSave(s) { const S = this.session; if (S && s.pos) s.pos = { x: S.s.S.front, y: S.s.y, z: S.s.zc, yaw: -S.s.S.yaw }; }
  serialize() { return { rentDay: this.rentDay, sold: this.sold, earned: this.earned }; }
  load(s) { if (!s) return; this.rentDay = s.rentDay || 0; this.sold = s.sold || 0; this.earned = s.earned || 0; }
}

function fishMesh(color, x, y, z, s = 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), toon(color));
  body.scale.set(0.55, 0.6, 2.2); g.add(body);
  const tail = boxMesh(0.04, 0.22, 0.14, toon(color), 0, 0, -0.38); g.add(tail);
  g.position.set(x, y, z); g.scale.setScalar(s);
  return g;
}
function titleCase(s) { return s.toLowerCase().replace(/(^|\s|&)\S/g, (m) => m.toUpperCase()); }
void ITEM_INFO;
