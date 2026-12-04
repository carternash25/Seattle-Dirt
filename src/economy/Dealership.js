// Rain City Moto: browse bikes on turntable podiums, compare stats, buy,
// take a 60-second test ride, customise paint/accessories and pick your ride.
import * as THREE from 'three';
import { BIKES, bikeById, statPct, PAINTS, PAINT_COST, ACCESSORIES } from '../vehicles/bikeData.js';
import { BikeModel } from '../vehicles/BikeModel.js';
import { fmtMoney, fmtTime } from '../core/utils.js';

const STAT_NAMES = { speed: 'Top speed', accel: 'Acceleration', handling: 'Handling', jump: 'Jump', brake: 'Braking' };
const TEST_TIME = 60;

export class Dealership {
  constructor(game, info) {
    this.game = game;
    this.info = info;
    this.sel = 0;
    this.tab = 'info';
    this.isOpen = false;
    this.test = null;
    this.displays = BIKES.map((def, i) => {
      const pod = info.podiums[i];
      const m = new BikeModel(def, {});
      m.apply({ pos: new THREE.Vector3(pod.x, pod.y, pod.z), yaw: i * 0.9, pitch: 0, lean: 0.12, wheelie: 0, wheelRot: 0, steer: 0.25, compress: 0, ridden: false });
      game.scene.add(m.root);
      return { def, model: m, pod, yaw: i * 0.9 };
    });
    this._buildUI();
    this._buildTestHud();
  }

  // ------------------------------------------------------------------ UI
  _buildUI() {
    const el = document.createElement('div');
    el.id = 'dealer'; el.className = 'hidden';
    el.innerHTML = `
      <div class="dl-left panel"><h2>RAIN CITY MOTO</h2><div class="dl-money"></div><div class="dl-list"></div></div>
      <div class="dl-right panel">
        <div class="dl-tabs"><button data-tab="info" class="tab">BIKE</button><button data-tab="custom" class="tab">CUSTOMIZE</button></div>
        <div class="dl-body"></div>
        <div class="dl-actions"></div>
      </div>
      <div class="dl-nav"><button class="btn" data-nav="-1">◀ PREV <kbd>A</kbd></button><button class="btn" data-nav="1">NEXT <kbd>D</kbd> ▶</button></div>`;
    this.game.ui.root.appendChild(el);
    this.el = el;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.nav) this.select(this.sel + +d.nav);
      else if (d.pick !== undefined) this.select(+d.pick);
      else if (d.tab) { this.tab = d.tab; this.game.audio.sfx('blip'); this.render(); }
      else if (d.act) this.action(d.act, d);
    });
  }
  _buildTestHud() {
    const el = document.createElement('div');
    el.id = 'testride'; el.className = 'hidden';
    el.innerHTML = '<b>TEST RIDE</b> <span class="tr-time"></span> <small>Press <kbd>Q</kbd> to return</small>';
    this.game.ui.hud.appendChild(el);
    this.testEl = el;
  }
  owned(def) { return this.game.vehicles.byDef(def.id); }
  select(i) {
    this.sel = (i + BIKES.length) % BIKES.length;
    this.game.audio.sfx('blip');
    if (this.tab === 'custom' && !this.owned(BIKES[this.sel])) this.tab = 'info';
    this.render();
  }
  open(i) {
    const g = this.game;
    if (this.isOpen || this.test) return;
    if (g.player.riding) { g.ui.toast('Park your bike first!', 'warn'); return; }
    if (g.dialogue.open) g.dialogue.close();
    this.isOpen = true;
    if (i !== undefined) this.sel = i;
    this.el.classList.remove('hidden');
    g.player.lock(true);
    g.ui.setMode('dealer');
    g.audio.sfx('select');
    this.render();
  }
  close() {
    if (!this.isOpen) return;
    const g = this.game;
    this.isOpen = false;
    this.el.classList.add('hidden');
    g.camera.clearFixed();
    g.player.lock(false);
    g.ui.setMode('play');
    g.audio.sfx('back');
  }
  render() {
    const g = this.game, def = BIKES[this.sel], own = this.owned(def);
    const cur = g.vehicles.lastRidden ? g.vehicles.lastRidden.def : bikeById('puddle');
    this.el.querySelector('.dl-money').innerHTML = `CASH <b>${fmtMoney(g.economy.money)}</b>`;
    this.el.querySelector('.dl-list').innerHTML = BIKES.map((b, i) => `
      <button class="dl-item ${i === this.sel ? 'sel' : ''}" data-pick="${i}">
        <i style="background:linear-gradient(135deg, ${b.primary} 60%, ${b.secondary} 60%)"></i>
        <span>${b.name}</span><em>${this.owned(b) ? 'OWNED' : b.price ? fmtMoney(b.price) : 'FREE'}</em></button>`).join('');
    this.el.querySelectorAll('.tab').forEach((t) => { t.classList.toggle('on', t.dataset.tab === this.tab); t.disabled = t.dataset.tab === 'custom' && !own; });
    const body = this.el.querySelector('.dl-body');
    const acts = [];
    if (this.tab === 'info') {
      body.innerHTML = `<h2>${def.name}</h2><p class="dim">${def.desc}</p>
        <div class="stats">${Object.keys(STAT_NAMES).map((k) => {
          const v = statPct(k, def.stats[k]), c = statPct(k, cur.stats[k]);
          return `<div class="stat"><label>${STAT_NAMES[k]}</label><div class="bar"><i style="width:${v}%"></i><u style="left:${c}%" title="Your current bike"></u></div><b class="${v > c ? 'up' : v < c ? 'down' : ''}">${v > c ? '▲' : v < c ? '▼' : '='}</b></div>`;
        }).join('')}</div>
        <p class="dim small">White tick = your current bike (${cur.name}).</p>
        <h3 class="price">${own ? 'OWNED' : fmtMoney(def.price)}</h3>`;
      if (!own) acts.push(`<button class="btn green" data-act="buy" ${g.economy.money < def.price ? 'disabled' : ''}>BUY ${fmtMoney(def.price)}</button>`);
      acts.push(`<button class="btn" data-act="test">TEST RIDE (60s)</button>`);
      if (own) acts.push(`<button class="btn" data-act="ride">${g.vehicles.lastRidden === own ? 'RIDE IT' : 'SET AS MY RIDE'}</button>`);
    } else {
      const bike = own;
      const sw = (slot) => PAINTS.map((c) => `<button class="swatch ${bike.custom[slot] === c ? 'on' : ''}" style="background:${c}" data-act="paint" data-slot="${slot}" data-col="${c}"></button>`).join('');
      body.innerHTML = `<h2>${def.name}</h2>
        <h3>Main paint <small>${fmtMoney(PAINT_COST)}</small></h3><div class="swatches">${sw('primary')}</div>
        <h3>Trim paint <small>${fmtMoney(PAINT_COST)}</small></h3><div class="swatches">${sw('secondary')}</div>
        <h3>Accessories</h3><div class="accs">${ACCESSORIES.map((a) => {
          const has = (bike.custom.owned || bike.custom.accessories || []).includes(a.id);
          const on = (bike.custom.accessories || []).includes(a.id);
          return `<button class="acc ${on ? 'on' : ''}" data-act="acc" data-id="${a.id}">${a.name}<em>${has ? (on ? 'ON' : 'OFF') : fmtMoney(a.price)}</em></button>`;
        }).join('')}</div>
        <p class="dim small">Bought accessories can be switched on/off for free.</p>`;
      acts.push(`<button class="btn" data-act="ride">${g.vehicles.lastRidden === own ? 'RIDE IT' : 'SET AS MY RIDE'}</button>`);
    }
    acts.push('<button class="btn red" data-act="close">LEAVE <kbd>ESC</kbd></button>');
    this.el.querySelector('.dl-actions').innerHTML = acts.join('');
  }
  action(a, d) {
    const g = this.game, def = BIKES[this.sel];
    switch (a) {
      case 'close': this.close(); break;
      case 'buy': {
        if (this.owned(def)) return;
        if (!g.economy.spend(def.price, `Bought ${def.name}`)) return;
        const s = this.info.spawn;
        const bike = g.vehicles.create(def.id, {}, { x: s.x, z: s.z, yaw: s.yaw });
        g.vehicles.lastRidden = bike;
        g.stats.bikesBought = (g.stats.bikesBought || 0) + 1;
        g.ui.banner('NEW BIKE!', def.name, '#ff6a1a');
        g.particles.burst('confetti', new THREE.Vector3(def && this.displays[this.sel].pod.x, this.displays[this.sel].pod.y + 1.5, this.displays[this.sel].pod.z), 60);
        g.ui.toast('It\'s parked outside the front door.');
        g.save.autosave();
        this.render();
        break;
      }
      case 'test': this.startTest(def); break;
      case 'ride': {
        const bike = this.owned(def); if (!bike) return;
        g.vehicles.lastRidden = bike;
        const s = this.info.spawn;
        g.vehicles.summon(bike, new THREE.Vector3(s.x, 0, s.z), s.yaw);
        g.ui.toast(`${def.name} is waiting outside!`);
        g.audio.sfx('success');
        this.close();
        break;
      }
      case 'paint': {
        const bike = this.owned(def); if (!bike || bike.custom[d.slot] === d.col) return;
        if (!g.economy.spend(PAINT_COST, 'Paint job')) return;
        bike.model.setCustom({ [d.slot]: d.col }); bike.custom = bike.model.custom;
        this.displays[this.sel].model.setCustom({ [d.slot]: d.col });
        g.audio.sfx('success');
        this.render();
        break;
      }
      case 'acc': {
        const bike = this.owned(def); if (!bike) return;
        const c = bike.custom;
        c.owned = c.owned || [...(c.accessories || [])];
        const acc = ACCESSORIES.find((x) => x.id === d.id);
        if (!c.owned.includes(acc.id)) {
          if (!g.economy.spend(acc.price, acc.name)) return;
          c.owned.push(acc.id);
        }
        const list = new Set(c.accessories || []);
        if (list.has(acc.id)) list.delete(acc.id); else list.add(acc.id);
        bike.model.setCustom({ accessories: [...list], owned: c.owned }); bike.custom = bike.model.custom;
        this.displays[this.sel].model.setCustom({ accessories: [...list] });
        g.audio.sfx(list.has(acc.id) ? 'success' : 'blip');
        this.render();
        break;
      }
      default: break;
    }
  }

  // ------------------------------------------------------------------ test ride
  startTest(def) {
    const g = this.game, s = this.info.spawn;
    this.close();
    const bike = g.vehicles.create(def.id, this.owned(def) ? this.owned(def).custom : {}, { x: s.x, z: s.z - 2.5, yaw: s.yaw, owned: false, test: true });
    this.test = { bike, t: TEST_TIME, def };
    g.player.teleport(s.x + 1.5, s.z - 2.5, s.yaw);
    g.player.mount(bike);
    this.testEl.classList.remove('hidden');
    g.ui.banner('TEST RIDE', def.name, '#3ee0ff');
  }
  endTest(reason) {
    const g = this.game, T = this.test;
    if (!T) return;
    this.test = null;
    this.testEl.classList.add('hidden');
    const d = this.info.door;
    if (g.player.riding) g.player.teleport(d.x, d.z - 1.5, Math.PI);
    if (g.player.bike === T.bike) g.player.bike = null;
    g.vehicles.active = null;
    g.audio.engineOn(false);
    g.vehicles.remove(T.bike);
    g.player.teleport(d.x, d.z - 1.5, Math.PI);
    g.camera.snapBehind(Math.PI);
    g.ui.toast(reason || 'Test ride over! Come back in and buy it?');
    g.audio.sfx('back');
  }

  // ------------------------------------------------------------------ per frame
  interactables() {
    if (this.isOpen || this.test) return [];
    return this.displays.map((d, i) => ({ pos: new THREE.Vector3(d.pod.x, d.pod.y, d.pod.z), radius: 3.3, label: `Check out ${d.def.name}${this.owned(d.def) ? ' (owned)' : ' — ' + fmtMoney(d.def.price)}`, action: () => this.open(i) }));
  }
  handleInput(input) {
    if (this.isOpen) {
      if (input.consume('KeyA') || input.consume('ArrowLeft')) this.select(this.sel - 1);
      if (input.consume('KeyD') || input.consume('ArrowRight')) this.select(this.sel + 1);
      if (input.consume('Escape')) this.close();
    }
    if (this.test && input.consume('KeyQ')) this.endTest('Test ride ended.');
  }
  update(dt) {
    const g = this.game;
    // the roof hides while the player is inside
    this.info.roof.visible = !this.info.inside(g.player.pos.x, g.player.pos.z);
    const near = g.player.pos.distanceToSquared(new THREE.Vector3(this.info.ox, this.info.y, this.info.oz)) < 90 * 90;
    for (const [i, d] of this.displays.entries()) {
      d.model.root.visible = near;
      if (!near) continue;
      d.yaw += dt * (this.isOpen && i === this.sel ? 0.6 : 0.25);
      d.model.root.rotation.y = d.yaw;
      d.pod.mesh.rotation.y = d.yaw;
    }
    if (this.isOpen) {
      const p = this.displays[this.sel].pod;
      const camZ = p.z < this.info.oz ? p.z + 5.4 : p.z - 5.4;
      g.camera.setFixed(new THREE.Vector3(p.x + 1.6, p.y + 1.7, camZ), new THREE.Vector3(p.x, p.y + 0.75, p.z));
      g.player.lookTarget = new THREE.Vector3(p.x, p.y + 0.8, p.z);
    }
    if (this.test) {
      const T = this.test;
      T.t -= dt;
      this.testEl.querySelector('.tr-time').textContent = fmtTime(Math.max(0, T.t));
      this.testEl.classList.toggle('low', T.t < 10);
      if (T.t <= 0) this.endTest();
      else if (g.player.bike !== T.bike && g.player.mode === 'foot') this.endTest('You hopped off — test ride over.');
    }
  }
}
