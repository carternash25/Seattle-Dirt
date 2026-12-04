// Tony's Burritos job. Customers walk in, queue at the counter and order out loud.
// The player moves along the prep line choosing a base, scooping ingredients,
// wrapping and serving. Pay depends on accuracy + speed (tips), difficulty rises
// with level (more ingredients, bowls, drinks, less patience, several customers).
import * as THREE from 'three';
import { CharacterModel } from '../player/CharacterModel.js';
import { randomLook } from '../npcs/NPCManager.js';
import { INGREDIENTS } from '../world/Interiors.js';
import { toon } from '../world/materials.js';
import { mulberry32, pick, clamp, damp, dampAngle, fmtMoney, ASSET } from '../core/utils.js';

const NAMES = ['Ava', 'Ben', 'Chloe', 'Dev', 'Eli', 'Fatima', 'Gabe', 'Hana', 'Ivan', 'Jade', 'Kai', 'Luis', 'Mina', 'Noah', 'Omar', 'Pia', 'Quentin', 'Rae', 'Sol', 'Tess', 'Uma', 'Vic', 'Wren', 'Yuki', 'Zed'];
const ING = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));
const SHORT = { rice: 'rice', blackbeans: 'black beans', pintobeans: 'pinto beans', chicken: 'chicken', beef: 'beef', cheese: 'cheese', lettuce: 'lettuce', pico: 'pico', salsa: 'hot salsa', verde: 'salsa verde', sourcream: 'sour cream', guac: 'guac' };

export class RestaurantManager {
  constructor(game, info) {
    this.game = game;
    this.info = info;
    this.rng = mulberry32(4242);
    this.stats = { shifts: 0, level: 1, earned: 0, best: 0, perfect: 0, served: 0 };
    this.shift = null;
    this.customers = [];
    this._buildUI();
    this.burritoGroup = new THREE.Group();
    game.scene.add(this.burritoGroup);
  }
  get level() { return this.stats.level; }

  // ---------------- UI ----------------
  _buildUI() {
    const el = document.createElement('div');
    el.id = 'kitchen';
    el.className = 'hidden';
    const icon = (id) => `<img src="${ASSET('food/' + id + '.png')}" alt="">`;
    el.innerHTML = `
      <div class="k-top"><div class="k-tickets"></div><div class="k-stats"></div></div>
      <div class="k-build"><div class="k-build-title">YOUR ORDER</div><div class="k-plate"></div><div class="k-status"></div></div>
      <div class="k-bar">
        <div class="k-row">
          <button data-act="tortilla" class="k-btn base">${icon('tortilla')}<span>Tortilla</span><kbd>T</kbd></button>
          <button data-act="bowl" class="k-btn base">${icon('bowl')}<span>Bowl</span><kbd>B</kbd></button>
          ${INGREDIENTS.map((i) => `<button data-ing="${i.id}" class="k-btn">${icon(i.id === 'pintobeans' ? 'pintobeans' : i.id)}<span>${i.name}</span><kbd>${i.key}</kbd></button>`).join('')}
          <button data-act="drink" class="k-btn base">${icon('drink')}<span>Soda</span><kbd>F</kbd></button>
        </div>
        <div class="k-row k-actions">
          <button data-act="trash" class="k-act red">TRASH <kbd>⌫</kbd></button>
          <button data-act="wrap" class="k-act">WRAP <kbd>SPACE</kbd></button>
          <button data-act="serve" class="k-act green">SERVE <kbd>ENTER</kbd></button>
          <button data-act="end" class="k-act dark">END SHIFT <kbd>ESC</kbd></button>
        </div>
      </div>`;
    this.game.ui.root.appendChild(el);
    this.el = el;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.ing) this.add(b.dataset.ing);
      else if (b.dataset.act) this.act(b.dataset.act);
      else if (b.dataset.ticket !== undefined) this.select(+b.dataset.ticket);
    });
    el.querySelector('.k-tickets').addEventListener('click', (e) => {
      const t = e.target.closest('[data-ticket]');
      if (t) this.select(+t.dataset.ticket);
    });
  }

  // ---------------- shift lifecycle ----------------
  canWork() { return this.game.quests.isDone('restaurant_intro') || (this.game.quests.active && this.game.quests.active.id === 'restaurant_intro'); }
  startShift() {
    const g = this.game;
    if (this.shift) return;
    if (!this.canWork()) { g.ui.toast('Talk to Taco Tony about a job first!', 'warn'); return; }
    if (g.player.riding) return;
    const L = this.level;
    this.shift = {
      total: Math.min(10, 4 + L), spawned: 0, done: 0, earned: 0, tips: 0, perfect: 0, sat: 0, maxAt: Math.min(3, 1 + Math.floor((L - 1) / 2)),
      spawnT: 1.5, sel: 0, plate: { base: null, items: [], wrapped: false, drink: false }, workX: this.info.station.x, poseT: 0, pose: 'idle',
    };
    const p = g.player;
    p.mode = 'working';
    p.pos.set(this.info.station.x, this.info.y, this.info.workZ);
    p.yaw = 0;
    p.model.root.rotation.set(0, 0, 0);
    const tony = g.npcs.giver('tony');
    tony.pos.set(this.info.ox + 8, this.info.y, this.info.z0 + 3); tony.homeYaw = 0;
    tony.model.root.position.copy(tony.pos);
    this.el.classList.remove('hidden');
    g.ui.setMode('shift');
    g.audio.sfx('quest');
    g.ui.banner("TONY'S BURRITOS", `Shift start — Level ${L}`, '#ffd23f');
    this._renderPlate();
  }
  endShift(early = false) {
    const g = this.game, s = this.shift;
    if (!s) return;
    for (const c of [...this.customers]) this._despawn(c);
    this.customers = [];
    this.shift = null;
    this.el.classList.add('hidden');
    this._clearBurrito();
    g.camera.clearFixed();
    const p = g.player;
    p.mode = 'foot';
    p.pos.set(this.info.ox - 2, this.info.y, this.info.counterZ + 3.2);
    p.yaw = 0;
    const tony = g.npcs.giver('tony');
    tony.pos.set(tony.x, this.info.y, tony.z); tony.homeYaw = tony.yaw;
    g.ui.setMode('play');
    if (s.done === 0) { g.ui.toast('Shift ended.'); return; }
    this.stats.shifts++;
    this.stats.earned += s.earned + s.tips;
    this.stats.best = Math.max(this.stats.best, s.earned + s.tips);
    this.stats.perfect += s.perfect;
    const avg = s.sat / Math.max(1, s.done);
    const stars = avg > 0.85 ? 3 : avg > 0.6 ? 2 : 1;
    let lvlUp = false;
    if (!early && stars >= 2 && this.stats.level < 6 && this.stats.shifts >= this.stats.level) { this.stats.level++; lvlUp = true; }
    g.ui.shiftSummary({ served: s.done, total: s.total, earned: s.earned, tips: s.tips, perfect: s.perfect, stars, level: this.stats.level, lvlUp });
    g.audio.sfx(stars >= 2 ? 'success' : 'coin');
    if (!early) g.events.emit('shiftComplete');
    g.save.autosave();
  }

  // ---------------- order generation ----------------
  _makeOrder() {
    const r = this.rng, L = this.level;
    const bowl = L >= 2 && r() < 0.3;
    const items = [pick(r, ['chicken', 'beef', 'chicken'])];
    if (r() < 0.85) items.push(r() < 0.8 ? 'rice' : null);
    items.push(pick(r, ['blackbeans', 'pintobeans']));
    const tops = ['cheese', 'lettuce', 'pico', 'salsa', 'verde', 'sourcream', 'guac'];
    const nTop = clamp(1 + Math.floor(L / 2) + (r() < 0.4 ? 1 : 0), 1, 5);
    while (items.filter(Boolean).length < 2 + nTop + (items.includes('rice') ? 1 : 0)) {
      const t = pick(r, tops);
      if (!items.includes(t)) items.push(t);
      if (items.length > 9) break;
    }
    const req = [...new Set(items.filter(Boolean))];
    const drink = L >= 3 && r() < 0.35;
    const prot = req.find((i) => i === 'chicken' || i === 'beef');
    const rest = req.filter((i) => i !== prot).map((i) => SHORT[i]);
    const list = rest.length > 1 ? rest.slice(0, -1).join(', ') + ', and ' + rest[rest.length - 1] : rest[0];
    const open = pick(r, ['Can I get', "I'll have", "Hi! I'd like", 'Lemme get', 'Could I please get']);
    const text = `${open} a ${prot} ${bowl ? 'bowl' : 'burrito'} with ${list}${drink ? ', and a soda' : ''}?`;
    return { base: bowl ? 'bowl' : 'tortilla', req, drink, text };
  }
  _spawnCustomer() {
    const g = this.game, I = this.info;
    const slot = [0, 1, 2].find((i) => !this.customers.some((c) => c.slot === i && c.state !== 'eat' && c.state !== 'leave'));
    if (slot === undefined) return;
    const model = new CharacterModel(randomLook(this.rng));
    g.scene.add(model.root);
    const order = this._makeOrder();
    const patience = Math.max(32, 62 - this.level * 5) + order.req.length * 3;
    const c = { name: pick(this.rng, NAMES), model, pos: new THREE.Vector3(I.door.x, I.y, I.door.z + 2), yaw: Math.PI, slot, state: 'enter', path: [{ x: I.doorInside.x, z: I.doorInside.z }, I.queue[slot]], order, patience, maxPatience: patience, voice: 0.8 + this.rng() * 0.6 };
    this.customers.push(c);
    this.shift.spawned++;
  }
  _despawn(c) {
    this.game.scene.remove(c.model.root);
    c.model.dispose();
    if (c.seat) c.seat.taken = false;
    this.customers = this.customers.filter((x) => x !== c);
  }
  get waiting() { return this.customers.filter((c) => c.state === 'wait'); }

  // ---------------- assembly ----------------
  select(i) { if (this.shift) { this.shift.sel = i; this.game.audio.sfx('blip'); this._renderTickets(); } }
  _moveTo(x, pose = 'prep') { const s = this.shift; s.workX = x; s.pose = pose; s.poseT = 0.6; }
  add(id) {
    const s = this.shift; if (!s) return;
    const pl = s.plate, g = this.game;
    if (!pl.base) { g.ui.toast('Grab a tortilla (T) or a bowl (B) first!', 'warn'); g.audio.sfx('wrong'); return; }
    if (pl.wrapped) { g.ui.toast("It's already wrapped!", 'warn'); return; }
    if (pl.items.includes(id)) { g.audio.sfx('blip'); return; }
    pl.items.push(id);
    const pan = this.info.pans.find((p) => p.id === id);
    this._moveTo(pan.x);
    g.audio.sfx(['rice', 'blackbeans', 'pintobeans', 'salsa', 'verde', 'sourcream', 'guac'].includes(id) ? 'scoop' : 'chop');
    this._renderPlate();
  }
  act(a) {
    const s = this.shift; if (!s) return;
    const pl = s.plate, g = this.game;
    switch (a) {
      case 'tortilla': case 'bowl':
        if (pl.base) { g.ui.toast('Trash this one first (Backspace) to start over.', 'warn'); return; }
        pl.base = a; this._moveTo(a === 'tortilla' ? this.info.tortillaX : this.info.tortillaX + 0.6); g.audio.sfx('blip'); break;
      case 'drink': pl.drink = !pl.drink; this._moveTo(this.info.drinkX, 'handover'); g.audio.sfx('scoop'); break;
      case 'wrap':
        if (pl.base !== 'tortilla' || !pl.items.length) { g.ui.toast(pl.base === 'bowl' ? 'Bowls don\'t get wrapped!' : 'Add some fillings first!', 'warn'); return; }
        pl.wrapped = true; this._moveTo(this.info.wrapX); g.audio.sfx('wrap'); break;
      case 'trash': s.plate = { base: null, items: [], wrapped: false, drink: false }; g.audio.sfx('wrong'); break;
      case 'serve': this.serve(); break;
      case 'end': this.endShift(true); return;
      default: break;
    }
    this._renderPlate();
  }
  serve() {
    const s = this.shift, g = this.game;
    const waiting = this.waiting;
    if (!waiting.length) { g.ui.toast('No one is waiting yet!', 'warn'); return; }
    const c = waiting[Math.min(s.sel, waiting.length - 1)];
    const pl = s.plate;
    if (!pl.base) { g.ui.toast('Make something first!', 'warn'); return; }
    const o = c.order;
    const R = new Set(o.req), Gv = new Set(pl.items);
    let correct = 0, wrong = 0;
    for (const i of Gv) if (R.has(i)) correct++; else wrong++;
    const missing = R.size - correct;
    const baseWrong = pl.base !== o.base;
    const unwrapped = pl.base === 'tortilla' && !pl.wrapped;
    const drinkWrong = pl.drink !== o.drink;
    const acc = clamp((correct - wrong * 0.7 - (baseWrong ? 1.2 : 0) - (unwrapped ? 0.6 : 0) - (drinkWrong ? 0.6 : 0)) / R.size, 0, 1);
    const pf = c.patience / c.maxPatience;
    const price = 7 + R.size + (o.drink ? 2 : 0) + this.level;
    const pay = Math.max(2, Math.round(price * (0.3 + 0.7 * acc)));
    const perfect = acc >= 0.999;
    const tip = acc >= 0.85 ? Math.round(price * 0.6 * pf + (perfect ? 3 : 0)) : 0;
    s.earned += pay; s.tips += tip; s.done++; s.sat += acc * 0.7 + pf * 0.3;
    if (perfect) s.perfect++;
    this.stats.served++;
    g.economy.add(pay + tip, tip ? `Order + $${tip} tip` : 'Order');
    const happy = acc > 0.85, meh = acc > 0.5;
    c.model.setExpression(happy ? 'laugh' : meh ? 'neutral' : 'angry', 3);
    const line = perfect ? pick(this.rng, ['PERFECT! You nailed it!', 'Exactly what I wanted!', 'This is art!']) : happy ? pick(this.rng, ['Looks great, thanks!', 'Yum!']) : meh ? pick(this.rng, ['Hmm... close enough.', 'Not quite what I asked for...']) : pick(this.rng, ['That is NOT my order!', 'What is this?!']);
    let detail = '';
    if (missing) detail += ` (missing ${missing})`;
    if (wrong) detail += ` (+${wrong} wrong)`;
    if (unwrapped) detail += ' (not wrapped!)';
    g.ui.bubble(c, line, 2.5);
    g.ui.floatText(`+${fmtMoney(pay + tip)}${detail}`, happy ? '#7dff6b' : meh ? '#ffd23f' : '#ff4d6d');
    g.audio.sfx(happy ? 'burrito' : 'wrong');
    this._moveTo(this.info.registerX - 0.8, 'handover');
    g.player.playOnce('handover', 0.7);
    g.player.model.setExpression(happy ? 'happy' : 'sad', 1.5);
    // customer goes to sit and eat (or storms out)
    const seat = happy || meh ? this.info.seats.find((x) => !x.taken) : null;
    if (seat) { seat.taken = true; c.seat = seat; c.state = 'toSeat'; c.path = [{ x: c.pos.x, z: c.pos.z + 2.5 }, { x: seat.x, z: seat.z }]; c.eatT = 8 + this.rng() * 6; }
    else this._leave(c);
    s.plate = { base: null, items: [], wrapped: false, drink: false };
    s.sel = 0;
    this._renderPlate();
  }
  _leave(c) {
    const I = this.info;
    c.state = 'leave';
    c.path = [{ x: c.pos.x, z: Math.max(c.pos.z, I.counterZ + 3) }, { x: I.doorInside.x, z: I.doorInside.z }, { x: I.door.x, z: I.door.z + 3 }];
  }

  // ---------------- per-frame ----------------
  interactables() {
    if (this.shift) return [];
    return [{ pos: new THREE.Vector3(this.info.station.x, this.info.y, this.info.station.z), radius: 2.2, label: this.canWork() ? 'Start burrito shift' : 'Prep station (ask Tony for a job)', action: () => this.startShift() }];
  }
  handleInput(input) {
    const s = this.shift; if (!s) return;
    for (const ing of INGREDIENTS) {
      const code = ing.key === '-' ? 'Minus' : ing.key === '=' ? 'Equal' : 'Digit' + ing.key;
      if (input.consume(code)) this.add(ing.id);
    }
    if (input.consume('KeyT')) this.act('tortilla');
    if (input.consume('KeyB')) this.act('bowl');
    if (input.consume('KeyF')) this.act('drink');
    if (input.consume('Space')) this.act('wrap');
    if (input.consume('Enter')) this.act('serve');
    if (input.consume('Backspace')) this.act('trash');
    if (input.consume('KeyZ')) this.select(0);
    if (input.consume('KeyX')) this.select(1);
    if (input.consume('KeyC')) this.select(2);
    if (input.consume('Escape')) this.endShift(true);
  }
  update(dt) {
    const g = this.game, I = this.info;
    // hide the roof while the player is inside (cutaway)
    const inside = I.inside(g.player.pos.x, g.player.pos.z);
    I.roof.visible = !inside;
    if (!this.shift) return;
    const s = this.shift;
    // spawn
    s.spawnT -= dt;
    const present = this.customers.filter((c) => c.state === 'enter' || c.state === 'wait').length;
    if (s.spawnT < 0 && s.spawned < s.total && present < s.maxAt) { this._spawnCustomer(); s.spawnT = Math.max(4, 11 - this.level) + this.rng() * 4; }
    // customers
    for (const c of [...this.customers]) this._updateCustomer(c, dt);
    // finish
    if (s.spawned >= s.total && !this.customers.some((c) => c.state === 'enter' || c.state === 'wait')) { s.finishT = (s.finishT || 0) + dt; if (s.finishT > 1.5) { this.endShift(false); return; } }
    // player at the line
    const p = g.player;
    p.pos.x = damp(p.pos.x, s.workX, 8, dt);
    p.yaw = 0;
    s.poseT -= dt;
    if (!p.oneShot) p.model.setPose(s.poseT > 0 ? s.pose : 'idle');
    const w = this.waiting[Math.min(s.sel, this.waiting.length - 1)];
    p.lookTarget = s.poseT > 0 ? new THREE.Vector3(s.workX, I.y + 1.1, I.counterZ) : w ? w.pos.clone().setY(I.y + 1.6) : null;
    // kitchen camera
    const cx = p.pos.x * 0.5 + I.queue[1].x * 0.5;
    g.camera.setFixed(new THREE.Vector3(cx, I.y + 5.4, I.counterZ - 7.4), new THREE.Vector3(cx, I.y + 0.6, I.counterZ + 3.2));
    this._renderTickets();
    this._updateBurrito();
  }
  _updateCustomer(c, dt) {
    const M = c.model, s = this.shift, g = this.game;
    const walk = (speed) => {
      const t = c.path[0];
      if (!t) return true;
      const dx = t.x - c.pos.x, dz = t.z - c.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.2) { c.path.shift(); return c.path.length === 0; }
      const st = Math.min(d, speed * dt);
      c.pos.x += (dx / d) * st; c.pos.z += (dz / d) * st;
      c.yaw = dampAngle(c.yaw, Math.atan2(dx, dz), 10, dt);
      M.setPose('walk', { cadence: 7, amt: 0.6 });
      return false;
    };
    switch (c.state) {
      case 'enter':
        if (walk(1.6)) {
          c.state = 'wait';
          c.yaw = Math.PI;
          g.audio.sfx('order');
          g.ui.bubble(c, c.order.text, 5);
          for (let i = 0; i < 14; i++) setTimeout(() => g.audio.sfx('talk', { pitch: c.voice }), i * 70);
        }
        break;
      case 'wait': {
        c.patience -= dt;
        c.yaw = dampAngle(c.yaw, Math.PI, 8, dt);
        const pf = c.patience / c.maxPatience;
        M.setPose(pf < 0.3 ? 'angry' : 'idle');
        if (pf < 0.3) M.setExpression('angry', 0.3);
        M.lookAt(g.player.pos.clone().setY(this.info.y + 1.6));
        if (c.patience <= 0) {
          g.ui.bubble(c, pick(this.rng, ['Forget it! I\'m outta here.', 'Too slow!', 'I\'ll go somewhere else...']), 2.5);
          g.audio.sfx('fail');
          s.done++; s.sat += 0;
          this._leave(c);
        }
        break;
      }
      case 'toSeat': if (walk(1.5)) { c.state = 'eat'; c.yaw = c.seat.rot; } break;
      case 'eat': c.eatT -= dt; M.setPose('eat'); c.pos.y = this.info.y + 0.05; if (c.eatT < 0) { c.seat.taken = false; c.seat = null; this._leave(c); } break;
      case 'leave': if (walk(1.8)) this._despawn(c); break;
      default: break;
    }
    M.root.position.copy(c.pos);
    M.root.rotation.y = c.yaw;
    M.update(dt);
  }

  // ---------------- 3D burrito on the counter ----------------
  _clearBurrito() { while (this.burritoGroup.children.length) this.burritoGroup.remove(this.burritoGroup.children[0]); this._sig = ''; }
  _updateBurrito() {
    const s = this.shift, pl = s.plate, I = this.info;
    const sig = JSON.stringify(pl);
    this.burritoGroup.position.set(this.game.player.pos.x, I.y + 1.13, I.counterZ - 0.1);
    if (sig === this._sig) return;
    this._sig = sig;
    this._clearBurrito(); this._sig = sig;
    if (!pl.base) return;
    const G = this.burritoGroup;
    if (pl.wrapped) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.42, 8), toon('#c9ccd2'));
      b.rotation.z = Math.PI / 2; b.position.y = 0.11; G.add(b);
      const end = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8), toon('#e6c88a'));
      end.rotation.z = Math.PI / 2; end.position.set(0.22, 0.11, 0); G.add(end);
    } else {
      const base = pl.base === 'bowl' ? new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.12, 10), toon('#f1e3c8')) : new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 12), toon('#ecd39a'));
      base.position.y = pl.base === 'bowl' ? 0.06 : 0.01; G.add(base);
      pl.items.forEach((id, i) => {
        for (let k = 0; k < 4; k++) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.06), toon(ING[id].color));
          const a = k * 1.6 + i;
          m.position.set(Math.cos(a) * 0.1 * (k % 2 + 0.4), 0.04 + i * 0.012 + (pl.base === 'bowl' ? 0.07 : 0), Math.sin(a) * 0.08);
          G.add(m);
        }
      });
    }
    if (pl.drink) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.2, 8), toon('#d8282a')); d.position.set(0.38, 0.1, 0); G.add(d); }
  }

  _renderPlate() {
    const s = this.shift; if (!s) return;
    const pl = s.plate;
    const img = (id) => `<img src="${ASSET('food/' + id + '.png')}" title="${ING[id] ? ING[id].name : id}">`;
    this.el.querySelector('.k-plate').innerHTML = pl.base ? img(pl.base === 'bowl' ? 'bowl' : 'tortilla') + pl.items.map(img).join('') + (pl.drink ? img('drink') : '') : '<div class="k-empty">Press T for tortilla or B for bowl</div>';
    this.el.querySelector('.k-status').textContent = pl.wrapped ? '🌯 WRAPPED — press ENTER to serve' : pl.base === 'tortilla' && pl.items.length ? 'Press SPACE to wrap' : pl.base === 'bowl' && pl.items.length ? 'Bowl ready? Press ENTER' : '';
    this.el.querySelectorAll('[data-ing]').forEach((b) => b.classList.toggle('on', pl.items.includes(b.dataset.ing)));
    this.el.querySelectorAll('[data-act="drink"]').forEach((b) => b.classList.toggle('on', pl.drink));
  }
  _renderTickets() {
    const s = this.shift;
    const w = this.waiting;
    const img = (id) => `<img src="${ASSET('food/' + id + '.png')}" title="${ING[id] ? ING[id].name : id}">`;
    const html = w.map((c, i) => {
      const pf = clamp(c.patience / c.maxPatience, 0, 1);
      return `<div class="ticket ${i === Math.min(s.sel, w.length - 1) ? 'sel' : ''}" data-ticket="${i}">
        <div class="t-head"><b>${c.name}</b><kbd>${'ZXC'[i]}</kbd></div>
        <div class="t-text">“${c.order.text}”</div>
        <div class="t-icons">${img(c.order.base)}${c.order.req.map(img).join('')}${c.order.drink ? img('drink') : ''}</div>
        <div class="t-bar"><i style="width:${pf * 100}%;background:${pf > 0.5 ? '#7dff6b' : pf > 0.25 ? '#ffd23f' : '#ff4d6d'}"></i></div></div>`;
    }).join('') || '<div class="ticket empty">Waiting for customers…</div>';
    const key = html.replace(/width:[\d.]+%/g, '');
    const tk = this.el.querySelector('.k-tickets');
    if (key !== this._tkKey) { tk.innerHTML = html; this._tkKey = key; }
    else tk.querySelectorAll('.t-bar i').forEach((bar, i) => { const c = w[i]; const pf = clamp(c.patience / c.maxPatience, 0, 1); bar.style.width = pf * 100 + '%'; bar.style.background = pf > 0.5 ? '#7dff6b' : pf > 0.25 ? '#ffd23f' : '#ff4d6d'; });
    this.el.querySelector('.k-stats').innerHTML = `<div>LEVEL <b>${this.level}</b></div><div>SERVED <b>${s.done}/${s.total}</b></div><div>EARNED <b>${fmtMoney(s.earned)}</b></div><div>TIPS <b>${fmtMoney(s.tips)}</b></div>`;
  }
  serialize() { return { ...this.stats }; }
  load(s) { if (s) this.stats = { ...this.stats, ...s }; }
}
