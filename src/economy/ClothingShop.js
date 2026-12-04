// Emerald Threads clothing boutique + the wardrobe at home.
// Buy shirts, shirt art, pants, shoes, caps and salon hairstyles; everything you buy
// is yours to swap for free later from the wardrobe at your front door.
import * as THREE from 'three';
import { CharacterModel } from '../player/CharacterModel.js';
import { fmtMoney } from '../core/utils.js';

const COLORS = ['#f2f2ee', '#1d1e22', '#d8282a', '#2a4fa8', '#3fbf3f', '#ffd23f', '#ff7a1a', '#9b4dff', '#3ee0ff', '#ff4fa3', '#2b3a5c', '#6b4a2a', '#0b3d5c', '#19b5a5', '#e8731a', '#c9c9c9'];
const SHOES = ['#f4f4f4', '#1d1e22', '#d8282a', '#2a4fa8', '#ffd23f', '#19b5a5', '#ff4fa3', '#8a5a2a'];
const HAIRS = ['#1b120c', '#5a3418', '#a0622d', '#e2b65a', '#b03a2a', '#ff4fa3', '#3ee0ff', '#e6e6e6', '#3fbf3f', '#9b4dff'];
const SKINS = ['#f6d1b0', '#e3a27a', '#c98a5e', '#9c6440', '#6b4129', '#4a2c1c'];
export const GRAPHICS = [
  { id: 'none', name: 'Plain', price: 0 }, { id: 'flame', name: 'Flame skull', price: 30 }, { id: 'star', name: 'Star', price: 25 },
  { id: 'stripe', name: 'Stripe', price: 20 }, { id: 'heart', name: 'Heart', price: 25 }, { id: 'orca', name: 'Orcas crest', price: 60 },
  { id: 'beaver', name: 'Beavers PB', price: 40 }, { id: 'bolt', name: 'Lightning', price: 35 }, { id: 'needle', name: 'Space Needle', price: 45 },
  { id: 'drop', name: 'Gold raindrop', price: 50 }, { id: 'checker', name: 'Race checkers', price: 40 },
];
/** What each category costs (per colour / per style). Body + skin are always free. */
const PRICE = { shirt: 20, pants: 25, shoes: 30, cap: 15, brim: 10, hair: 15, hairStyle: 15 };
const SECTIONS = [
  { title: 'SHIRT', rows: [['shirt', 'Colour', COLORS], ['graphic', 'Shirt art', GRAPHICS]] },
  { title: 'PANTS & SHOES', rows: [['pants', 'Pants', COLORS], ['shoes', 'Shoes', SHOES]] },
  { title: 'CAP', rows: [['capOn', 'Cap', [true, false]], ['capBack', 'Wear it', [false, true]], ['cap', 'Cap colour', COLORS], ['brim', 'Brim', COLORS]] },
  { title: 'SALON', rows: [['hairStyle', 'Hair style', ['curly', 'short', 'long', 'puff']], ['hair', 'Hair colour', HAIRS]] },
  { title: 'YOU', rows: [['body', 'Body', ['boy', 'girl']], ['skin', 'Skin', SKINS]] },
];
const FREE = new Set(['capOn', 'capBack', 'body', 'skin']);
const itemKey = (k, v) => `${k}:${v}`;

export class ClothingShop {
  constructor(game, info) {
    this.game = game;
    this.info = info;
    this.owned = new Set();
    this._buildUI();
    this._mannequins();
  }
  // ------------------------------------------------------------------ ownership + prices
  price(k, v) {
    if (FREE.has(k) || this.owned.has(itemKey(k, v))) return 0;
    if (k === 'graphic') return (GRAPHICS.find((g) => g.id === v) || { price: 30 }).price;
    return PRICE[k] || 0;
  }
  /** Everything you're currently wearing counts as owned (old saves, new games). */
  ownLook(look) {
    for (const k of Object.keys(PRICE).concat('graphic')) if (look[k] !== undefined) this.owned.add(itemKey(k, look[k]));
    this.owned.add('graphic:none');
  }
  _cart() {
    const cur = this.game.player.look, L = this.look, items = [];
    for (const k of Object.keys(PRICE).concat('graphic')) {
      if (L[k] === undefined || L[k] === cur[k]) continue;
      if ((k === 'cap' || k === 'brim') && !L.capOn) continue;
      const p = this.price(k, L[k]);
      if (p > 0) items.push({ k, v: L[k], p });
    }
    return items;
  }
  serialize() { return [...this.owned]; }
  load(list) { if (Array.isArray(list)) for (const k of list) this.owned.add(k); }

  // ------------------------------------------------------------------ world
  interactables() {
    const g = this.game, d = this.info.door;
    return [{ pos: new THREE.Vector3(d.x, g.player.pos.y, d.z - 0.6), radius: 3, label: 'Emerald Threads: shop for clothes', action: () => this.open('shop') }];
  }
  _mannequins() {
    const outfits = [
      { body: 'boy', skin: '#c98a5e', hair: '#1b1210', hairStyle: 'short', shirt: '#0b3d5c', graphic: 'orca', pants: '#e8f4f2', shoes: '#19b5a5', capOn: true, cap: '#19b5a5', capFront: '#0b3d5c', brim: '#0b3d5c' },
      { body: 'girl', skin: '#f1c7a4', hair: '#ff4fa3', hairStyle: 'long', shirt: '#1d1e22', graphic: 'checker', pants: '#d8282a', shoes: '#f4f4f4', capOn: false },
      { body: 'girl', skin: '#a86b45', hair: '#1b1210', hairStyle: 'puff', shirt: '#3ee0ff', graphic: 'needle', pants: '#2b3a5c', shoes: '#ffd23f', capOn: true, cap: '#ffd23f', brim: '#ffd23f', capBack: true },
      { body: 'boy', skin: '#e3a27a', hair: '#e2b65a', hairStyle: 'curly', shirt: '#3fbf3f', graphic: 'drop', pants: '#6b4a2a', shoes: '#1d1e22', capOn: false },
    ];
    this.dummies = this.info.mannequins.map((p, i) => {
      const m = new CharacterModel(outfits[i], { outline: true });
      m.root.position.set(p.x, this.info.y + 0.25, p.z);
      m.root.rotation.y = Math.PI;
      m.setPose('idle'); m.update(0.5, { cheap: true });
      this.game.scene.add(m.root);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.25, 12), new THREE.MeshToonMaterial({ color: '#e8f4f2' }));
      base.position.set(p.x, this.info.y + 0.12, p.z); this.game.scene.add(base);
      return m;
    });
  }
  update(dt) {
    const pp = this.game.player.pos, d = this.info.door;
    if (Math.hypot(pp.x - d.x, pp.z - d.z) > 60) return;
    this.t = (this.t || 0) + dt;
    this.dummies.forEach((m, i) => { m.root.rotation.y = Math.PI + Math.sin(this.t * 0.5 + i) * 0.6; m.setPose(Math.sin(this.t * 0.3 + i * 2) > 0.9 ? 'wave' : 'idle'); m.update(dt, { cheap: true }); });
  }

  // ------------------------------------------------------------------ UI
  _buildUI() {
    const s = document.createElement('div');
    s.className = 'screen hidden charsel wardrobe';
    s.id = 'wardrobe';
    s.innerHTML = `
      <div class="cs-preview panel"><canvas></canvas><div class="cs-rot"><button class="btn" data-rot="-1">⟲</button><button class="btn" data-rot="1">⟳</button></div></div>
      <div class="cs-panel panel">
        <h2 class="wd-title">EMERALD THREADS</h2>
        <div class="wd-sub dim"></div>
        <div class="cs-opts"></div>
        <div class="wd-cart"></div>
        <div class="cs-btns"><button class="btn" data-act="reset">UNDO CHANGES</button><button class="btn red" data-act="close">LEAVE</button><button class="btn big green" data-act="buy">BUY &amp; WEAR</button></div>
      </div>`;
    this.game.ui.root.appendChild(s);
    this.$ = s;
    s.addEventListener('click', (e) => this._click(e));
  }
  open(kind) {
    const g = this.game;
    if (!g.player.onFoot) { g.ui.toast('Hop off your bike first.', 'warn'); return; }
    this.kind = kind; // 'shop' | 'home'
    this.look = { ...g.player.look };
    this.spin = 0;
    g.ui.hideAllScreens();
    this.$.classList.remove('hidden');
    g.ui.setMode('wardrobe');
    this.$.querySelector('.wd-title').textContent = kind === 'shop' ? 'EMERALD THREADS' : 'MY WARDROBE';
    this.$.querySelector('.wd-sub').innerHTML = kind === 'shop'
      ? 'Pick anything — you only pay for new items. Things you own are marked ✔ and are free to wear.'
      : 'Mix and match everything you own. Buy new clothes at <b style="color:#ff4fa3">Emerald Threads</b> next door.';
    g.audio.sfx('door');
    this._startPreview();
    this._render();
  }
  close() {
    this.$.classList.add('hidden');
    this._run = false;
    this.game.ui.setMode('play');
    this.game.audio.sfx('back');
  }
  _click(e) {
    const g = this.game, t = e.target.closest('button'); if (!t) return;
    const d = t.dataset;
    if (d.k) {
      const v = d.v === 'true' ? true : d.v === 'false' ? false : d.v;
      if (this.kind === 'home' && this.price(d.k, v) > 0) { g.audio.sfx('wrong'); g.ui.toast('You don’t own that yet — buy it at Emerald Threads.', 'warn'); return; }
      this.look[d.k] = v;
      if (d.k === 'cap' && !this.look.capOn) this.look.capOn = true;
      g.audio.sfx('blip');
      this._render(); return;
    }
    if (d.rot) { this.spin += +d.rot * 0.8; return; }
    if (d.act === 'reset') { this.look = { ...g.player.look }; g.audio.sfx('back'); this._render(); return; }
    if (d.act === 'close') { this.close(); return; }
    if (d.act === 'buy') {
      const cart = this._cart(), total = cart.reduce((a, c) => a + c.p, 0);
      if (total > 0 && !g.economy.spend(total, 'Emerald Threads')) { g.audio.sfx('wrong'); return; }
      for (const c of cart) this.owned.add(itemKey(c.k, c.v));
      this.ownLook(this.look);
      this.look.capFront = this.look.capFront || this.look.cap;
      g.player.setLook({ ...this.look });
      g.audio.sfx(total > 0 ? 'purchase' : 'success');
      g.player.model.setExpression('happy', 2.5);
      g.ui.toast(total > 0 ? `Looking fresh! Spent ${fmtMoney(total)}.` : 'New look on!');
      g.save.autosave();
      this.close();
    }
  }
  _render() {
    const L = this.look, home = this.kind === 'home';
    const tag = (k, v) => { const p = this.price(k, v); return p > 0 ? `<em class="pt ${home ? 'lock' : ''}">${home ? '🔒' : '$' + p}</em>` : (FREE.has(k) ? '' : '<em class="pt own">✔</em>'); };
    const row = ([k, label, list]) => {
      if ((k === 'cap' || k === 'brim' || k === 'capBack') && !L.capOn) return '';
      const isColor = typeof list[0] === 'string' && list[0][0] === '#';
      if (isColor) return `<div class="cs-row"><label>${label}</label><div class="swatches">${list.map((c) => `<button class="swatch ${L[k] === c ? 'on' : ''}" style="background:${c}" data-k="${k}" data-v="${c}">${tag(k, c)}</button>`).join('')}</div></div>`;
      const names = { true: k === 'capBack' ? 'Backwards' : 'On', false: k === 'capBack' ? 'Forwards' : 'Off', boy: 'A', girl: 'B' };
      return `<div class="cs-row"><label>${label}</label><div class="chips">${list.map((v) => { const id = typeof v === 'object' ? v.id : v; const nm = typeof v === 'object' ? v.name : names[String(v)] || v; return `<button class="chip ${String(L[k]) === String(id) ? 'on' : ''}" data-k="${k}" data-v="${id}">${nm}${tag(k, id)}</button>`; }).join('')}</div></div>`;
    };
    this.$.querySelector('.cs-opts').innerHTML = SECTIONS.map((s) => `<h3 class="wd-h">${s.title}</h3>` + s.rows.map(row).join('')).join('');
    const cart = this._cart(), total = cart.reduce((a, c) => a + c.p, 0);
    const money = this.game.economy.money;
    this.$.querySelector('.wd-cart').innerHTML = home ? '' : `<div class="wd-total ${total > money ? 'poor' : ''}"><span>${cart.length ? cart.length + ' new item' + (cart.length > 1 ? 's' : '') : 'Nothing new yet'}</span><b>${fmtMoney(total)}</b><small>You have ${fmtMoney(money)}</small></div>`;
    this.$.querySelector('[data-act="buy"]').textContent = home ? 'WEAR IT' : total > 0 ? `BUY & WEAR (${fmtMoney(total)})` : 'WEAR IT';
    // preview model
    const C = this._pv;
    if (C) {
      if (C.model) { C.sc.remove(C.model.root); C.model.dispose(); }
      C.model = new CharacterModel({ ...L, capFront: L.capFront || L.cap }, { outline: true });
      C.sc.add(C.model.root);
    }
  }
  _startPreview() {
    const cv = this.$.querySelector('canvas');
    if (!this._pv) {
      const r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: true });
      r.setPixelRatio(1);
      const sc = new THREE.Scene();
      sc.add(new THREE.HemisphereLight('#ffffff', '#6a6070', 1.6));
      const sun = new THREE.DirectionalLight('#fff4e0', 2.2); sun.position.set(2, 4, 3); sc.add(sun);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.05, 0.12, 24), new THREE.MeshToonMaterial({ color: '#0f5a3c' }));
      pad.position.y = -0.06; sc.add(pad);
      const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
      cam.position.set(0, 1.1, 6.2); cam.lookAt(0, 0.92, 0);
      this._pv = { r, sc, cam, model: null, t: 0 };
    }
    this._run = true;
    let last = performance.now();
    const loop = (now) => {
      if (!this._run) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const C = this._pv, rect = cv.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width / 2)), h = Math.max(1, Math.round(rect.height / 2));
      if (cv.width !== w || cv.height !== h) { C.r.setSize(w, h, false); C.cam.aspect = w / h; C.cam.updateProjectionMatrix(); }
      C.t += dt;
      if (C.model) {
        C.model.root.rotation.y = Math.sin(C.t * 0.6) * 0.5 + this.spin;
        C.model.setPose(Math.sin(C.t * 0.4) > 0.85 ? 'celebrate' : 'idle');
        C.model.lookAt(new THREE.Vector3(0, 1.4, 4.6));
        C.model.update(dt);
      }
      C.r.render(C.sc, C.cam);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
