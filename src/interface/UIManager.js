// All DOM UI: HUD, prompts, toasts, banners, speech bubbles, dialogue box,
// title / character select / loading / pause / settings / controls screens and
// the tabbed Inventory · Garage · Journal menu. Game systems call into here; the
// UI never mutates game state except through their public methods.
import * as THREE from 'three';
import { CharacterModel, DEFAULT_LOOK } from '../player/CharacterModel.js';
import { fmtMoney, fmtTime, ASSET, clamp } from '../core/utils.js';
import { QUESTS } from '../quests/questData.js';
import { COLLECTIBLES } from '../quests/questData.js';
import { POIS, DISTRICTS } from '../world/layout.js';
import { statPct } from '../vehicles/bikeData.js';

export const PRESETS = {
  jax: { name: 'Jax', look: { ...DEFAULT_LOOK } },
  rio: { name: 'Rio', look: { ...DEFAULT_LOOK, body: 'girl', skin: '#c98a5e', hair: '#2a1a12', hairStyle: 'puff', shirt: '#3ee0ff', graphic: 'star', pants: '#1d1e22', cap: '#d8282a', capFront: '#1d1e22', brim: '#1d1e22', capOn: false } },
};
const SKINS = ['#f6d1b0', '#e3a27a', '#c98a5e', '#9c6440', '#6b4129', '#4a2c1c'];
const HAIRS = ['#1b120c', '#5a3418', '#a0622d', '#e2b65a', '#b03a2a', '#ff4fa3', '#3ee0ff', '#e6e6e6'];
const CLOTHES = ['#f2f2ee', '#1d1e22', '#d8282a', '#2a4fa8', '#3fbf3f', '#ffd23f', '#ff7a1a', '#9b4dff', '#3ee0ff', '#ff4fa3', '#2b3a5c', '#6b4a2a'];
const STYLES = ['curly', 'short', 'long', 'puff'];
const GRAPHICS = ['flame', 'star', 'stripe', 'heart', 'none'];

const CONTROLS = [
  ['On foot', [['W / S', 'Walk forward / back up'], ['A / D', 'Turn'], ['Shift', 'Sprint'], ['Space', 'Jump'], ['E', 'Interact / talk / ride'], ['V', 'First-person camera']]],
  ['On a bike', [['W / S', 'Throttle / brake & reverse'], ['A / D', 'Steer'], ['Space', 'Hop / jump (time it at a ramp lip)'], ['Shift', 'Boost (uses boost meter)'], ['Ctrl / Q', 'Wheelie (hold)'], ['Z / 1', 'Superman (in the air)'], ['X / 2', 'Can-Can (in the air)'], ['R / 3', 'Backflip (in the air)'], ['F / 4', '360 spin (in the air)'], ['E', 'Get off (when slow)'], ['H', 'Horn']]],
  ['Out & about', [['E at Lumen Field gate', 'Sit and watch the soccer match (E / Esc to stand)'], ['E at RACES $$$ board', 'Enter a dirt bike race (or decline)'], ['E at Emerald Threads', 'Buy clothes'], ['E beside your front door', 'Wardrobe (free outfit swaps)']]],
  ['Expansion', [['E at a ferry dock', 'Board the ferry, with or without your bike. Hold Space to speed up'], ['E on a fishing pier spot', 'Fish: hold+release Space to cast, Space to hook, hold Space to reel, 1-4 bait, E to stop'], ['E at Pike Fish Co.', 'Sell your catch at today\'s prices'], ['E at the rental stall', 'Sell to shoppers: 1 sell · 2 haggle · 3 pass · E close'], ['E inside your house', 'Decorate, sleep, fridge, decor shelf'], ['Ride into your garage + E', 'Park a bike in a bay'], ['E at the MX race office', 'Motocross races and hot laps']]],
  ['Menus', [['M', 'Map'], ['Tab / I', 'Inventory'], ['G', 'Garage'], ['J', 'Journal'], ['C', 'Call your bike'], ['Esc', 'Pause'], ['1-4', 'Choose dialogue options']]],
  ["Tony's kitchen", [['T / B', 'Tortilla / bowl'], ['1-0, -, =', 'Ingredients'], ['F', 'Soda'], ['Space', 'Wrap'], ['Enter', 'Serve'], ['Backspace', 'Trash it'], ['Z / X / C', 'Pick the customer'], ['Esc', 'End shift']]],
  ['Gamepad', [['Left stick', 'Move / turn / steer'], ['RT / LT', 'Throttle / brake'], ['A', 'Jump'], ['X', 'Interact'], ['LB / RB', 'Boost / sprint'], ['B', 'Wheelie'], ['D-pad up / down', 'Superman / Can-Can'], ['R3 / D-pad right', 'Backflip / 360'], ['Y', 'Call bike'], ['Start', 'Pause'], ['Back', 'Map']]],
];

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

export class UIManager {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('ui');
    this.mode = 'title';
    this.hud = el('div', '', ''); this.hud.id = 'hud';
    this.root.appendChild(this.hud);
    this._buildHud();
    this._buildDialogue();
    this._buildScreens();
    this.bubbles = [];
    this.toasts = [];
    this._v = new THREE.Vector3();
    this.menuTab = 'inventory';
  }

  // =====================================================================  HUD
  _buildHud() {
    const H = this.hud;
    H.innerHTML = `
      <div id="hud-tl">
        <div class="money"><span class="coin">$</span><b id="money">0</b></div>
        <div class="loc"><b id="district"></b><span id="street"></span></div>
        <div id="objective" class="hidden"><div class="ob-title"></div><div class="ob-label"></div><div class="ob-timer"></div></div>
      </div>
      <div id="speedo" class="hidden">
        <div class="sp-name"></div>
        <div class="sp-row"><div class="sp-mph"><b>0</b><small>MPH</small></div><div class="sp-gear">N</div></div>
        <div class="sp-bar boost"><i></i><label>BOOST</label></div>
        <div class="sp-bar cond"><i></i><label>BIKE</label></div>
      </div>
      <div id="prompt" class="hidden"><kbd>E</kbd><span></span></div>
      <div id="hint" class="hidden"></div>
      <div id="toasts"></div>
      <div id="banner" class="hidden"><small></small><b></b></div>
      <div id="bubbles"></div>
      <div id="floats"></div>
      <div id="moneypops"></div>
      <div id="saveicon" class="hidden">💾 SAVED</div>
      <div id="fps" class="hidden"></div>
      <div id="crosshair" class="hidden"></div>
      <div id="helpline">M map · TAB inventory · J journal · C call bike · ESC pause</div>`;
    const $ = (s) => H.querySelector(s);
    this.$money = $('#money'); this.$district = $('#district'); this.$street = $('#street');
    this.$obj = $('#objective'); this.$speedo = $('#speedo'); this.$prompt = $('#prompt'); this.$hint = $('#hint');
    this.$toasts = $('#toasts'); this.$banner = $('#banner'); this.$bubbles = $('#bubbles'); this.$floats = $('#floats');
    this.$pops = $('#moneypops'); this.$save = $('#saveicon'); this.$fps = $('#fps'); this.$cross = $('#crosshair');
    this.$prompt.addEventListener('click', () => { const f = this.game.interact.focus; if (f) f.action(); });
  }
  toast(text, kind = '') {
    const t = el('div', 'toast ' + kind, text);
    this.$toasts.appendChild(t);
    while (this.$toasts.children.length > 4) this.$toasts.firstChild.remove();
    setTimeout(() => t.classList.add('out'), 3200);
    setTimeout(() => t.remove(), 3700);
  }
  hint(text) { this.$hint.textContent = text; this.$hint.classList.remove('hidden'); this._hintT = 0.3; }
  banner(title, sub, color = '#ffd23f', dur = 2.6) {
    const b = this.$banner;
    b.querySelector('small').textContent = title || '';
    b.querySelector('b').textContent = sub || '';
    b.style.setProperty('--c', color);
    b.classList.remove('hidden', 'anim'); void b.offsetWidth; b.classList.add('anim');
    clearTimeout(this._bannerTO);
    this._bannerTO = setTimeout(() => b.classList.add('hidden'), dur * 1000);
  }
  missionComplete(title, reward, extra) {
    const m = this.screens.complete;
    m.querySelector('.mc-title').textContent = title;
    m.querySelector('.mc-reward').textContent = reward ? '+' + fmtMoney(reward) : '';
    m.querySelector('.mc-extra').textContent = extra || '';
    m.classList.remove('hidden', 'anim'); void m.offsetWidth; m.classList.add('anim');
    clearTimeout(this._mcTO);
    this._mcTO = setTimeout(() => m.classList.add('hidden'), 4200);
  }
  moneyPop(amount, reason) {
    const p = el('div', 'pop ' + (amount > 0 ? 'plus' : 'minus'), `${amount > 0 ? '+' : '−'}${fmtMoney(Math.abs(amount))} <small>${reason || ''}</small>`);
    this.$pops.appendChild(p);
    setTimeout(() => p.remove(), 2200);
    this.$money.parentElement.classList.remove('bump'); void this.$money.offsetWidth; this.$money.parentElement.classList.add('bump');
  }
  floatText(text, color = '#fff') {
    const f = el('div', 'float', text); f.style.color = color;
    this.$floats.appendChild(f);
    setTimeout(() => f.remove(), 1800);
  }
  saveIcon() { this.$save.classList.remove('hidden'); clearTimeout(this._saveTO); this._saveTO = setTimeout(() => this.$save.classList.add('hidden'), 1500); }
  /** Speech bubble above an NPC/customer/gull ({pos}) */
  bubble(who, text, dur = 2.6) {
    let b = this.bubbles.find((x) => x.who === who);
    if (!b) { b = { who, el: el('div', 'bubble') }; this.$bubbles.appendChild(b.el); this.bubbles.push(b); }
    b.el.textContent = text;
    b.t = dur;
  }
  _updateBubbles(dt) {
    const cam = this.game.camera.cam, W = innerWidth, H = innerHeight;
    for (const b of [...this.bubbles]) {
      b.t -= dt;
      if (b.t <= 0) { b.el.remove(); this.bubbles = this.bubbles.filter((x) => x !== b); continue; }
      const p = b.who.pos;
      this._v.set(p.x, p.y + (b.who.model ? 2.25 : 0.8), p.z).project(cam);
      const vis = this._v.z < 1 && Math.abs(this._v.x) < 1.1 && Math.abs(this._v.y) < 1.1 && p.distanceTo(this.game.player.pos) < 40;
      b.el.style.display = vis ? 'block' : 'none';
      if (vis) b.el.style.transform = `translate(${(this._v.x * 0.5 + 0.5) * W}px, ${(-this._v.y * 0.5 + 0.5) * H}px) translate(-50%, -100%)`;
    }
  }
  setPrompt(text) {
    if (!text) { this.$prompt.classList.add('hidden'); this._prompt = ''; return; }
    if (text !== this._prompt) { this.$prompt.querySelector('span').textContent = text; this._prompt = text; }
    this.$prompt.classList.remove('hidden');
  }
  updateHud(dt) {
    const g = this.game, p = g.player.pos;
    this.$money.textContent = fmtMoney(g.economy.money).slice(1);
    const d = g.districtNow;
    if (d && d !== this._d) { this.$district.textContent = DISTRICTS[d].name; this.$district.style.color = DISTRICTS[d].color; this._d = d; }
    if (g.streetNow !== this.streetLabel) { this.streetLabel = g.streetNow; this.$street.textContent = g.streetNow || ''; }
    // objective
    const o = g.quests.objective();
    if (o) {
      this.$obj.classList.remove('hidden');
      this.$obj.querySelector('.ob-title').textContent = o.title;
      this.$obj.querySelector('.ob-label').textContent = o.label;
      const t = this.$obj.querySelector('.ob-timer');
      t.textContent = o.timer !== null && o.timer !== undefined ? '⏱ ' + fmtTime(Math.max(0, o.timer)) : '';
      t.classList.toggle('low', o.timer !== null && o.timer < 15);
    } else if (g.map.waypoint) {
      this.$obj.classList.remove('hidden');
      this.$obj.querySelector('.ob-title').textContent = 'WAYPOINT';
      this.$obj.querySelector('.ob-label').textContent = g.map.waypoint.name;
      this.$obj.querySelector('.ob-timer').textContent = '';
    } else this.$obj.classList.add('hidden');
    // speedometer
    const bike = g.player.riding ? g.player.bike : null;
    this.$speedo.classList.toggle('hidden', !bike);
    if (bike) {
      const c = bike.ctrl, st = c.state;
      this.$speedo.querySelector('.sp-name').textContent = bike.def.name + (bike.test ? ' (TEST)' : '');
      this.$speedo.querySelector('.sp-mph b').textContent = Math.round(c.mph || Math.abs(st.speed) * 2.237);
      this.$speedo.querySelector('.sp-gear').textContent = st.speed < -0.3 ? 'R' : c.gear || 'N';
      this.$speedo.querySelector('.boost i').style.width = st.boost * 100 + '%';
      const cond = this.$speedo.querySelector('.cond i');
      cond.style.width = c.condition + '%';
      cond.style.background = c.condition > 50 ? '#7dff6b' : c.condition > 20 ? '#ffd23f' : '#ff4d6d';
    }
    if (this._hintT !== undefined) { this._hintT -= dt; if (this._hintT <= 0) { this.$hint.classList.add('hidden'); this._hintT = undefined; } }
    this.$cross.classList.toggle('hidden', !g.camera.firstPerson || g.player.riding);
    this._updateBubbles(dt);
    // fps
    if (g.settings.showFps) {
      this._fpsN = (this._fpsN || 0) + 1; this._fpsT = (this._fpsT || 0) + dt;
      if (this._fpsT > 0.5) { this.$fps.textContent = Math.round(this._fpsN / this._fpsT) + ' FPS'; this._fpsN = 0; this._fpsT = 0; }
    }
    this.$fps.classList.toggle('hidden', !g.settings.showFps);
  }

  // =====================================================================  dialogue
  _buildDialogue() {
    const d = el('div', 'hidden', `<div class="dl-name"></div><div class="dl-text"></div><div class="dl-opts"></div><div class="dl-more">▼</div>`);
    d.id = 'dialogue';
    this.root.appendChild(d);
    this.dialogueEl = d;
    d.querySelector('.dl-opts').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (b && this._dlCb) this._dlCb(+b.dataset.i);
    });
    d.addEventListener('click', (e) => { if (!e.target.closest('button') && this.game.dialogue.speaking) this.game.dialogue.shown = 1e9; });
  }
  showDialogue(name, text, labels, cb) {
    const d = this.dialogueEl;
    d.classList.remove('hidden');
    if (this.mode === 'play') this.setMode('dialogue');
    if (name !== this._dlName) { d.querySelector('.dl-name').textContent = name; this._dlName = name; }
    if (text !== this._dlText) { d.querySelector('.dl-text').textContent = text; this._dlText = text; }
    const key = labels.join('|');
    if (key !== this._dlKey) {
      d.querySelector('.dl-opts').innerHTML = labels.map((l, i) => `<button data-i="${i}"><kbd>${i + 1}</kbd> ${l}</button>`).join('');
      this._dlKey = key;
    }
    d.querySelector('.dl-more').style.display = labels.length ? 'none' : 'block';
    this._dlCb = cb;
  }
  hideDialogue() {
    this.dialogueEl.classList.add('hidden');
    this._dlName = this._dlText = this._dlKey = null;
    if (this.mode === 'dialogue') this.setMode('play');
  }

  // =====================================================================  screens
  _buildScreens() {
    const S = this.screens = {};
    const add = (id, cls, html) => { const s = el('div', 'screen hidden ' + cls, html); s.id = id; this.root.appendChild(s); S[id] = s; return s; };

    // ---- title
    add('title', 'title', `
      <div class="title-bg" style="background-image:url(${ASSET('ui/title-bg.jpg')})"></div>
      <div class="title-inner">
        <h1 class="logo"><span>SEATTLE</span><b>DIRT LIFE</b></h1>
        <div class="tagline">Ride. Work. Explore the Emerald City.</div>
        <div class="menu-col">
          <button class="btn big" data-act="continue">CONTINUE</button>
          <button class="btn big green" data-act="new">NEW GAME</button>
          <button class="btn" data-act="settings">SETTINGS</button>
          <button class="btn" data-act="controls">CONTROLS</button>
          <button class="btn" data-act="credits">CREDITS</button>
        </div>
        <div class="save-info dim"></div>
      </div>
      <div class="press">Best with headphones · Chrome / Edge / Firefox / Safari</div>`);
    S.title.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      this.game.audio.init(); this.game.audio.sfx('select');
      const act = a.dataset.act;
      if (act === 'continue') this.game.continueGame();
      if (act === 'new') { if (this.game.hasSave() && !confirm('Start a new game? Your current save will be replaced when you next save.')) return; this.openCharSelect(); }
      if (act === 'settings') this.openSettings('title');
      if (act === 'controls') this.openControls('title');
      if (act === 'credits') this.openCredits();
    });

    // ---- character select
    add('charsel', 'charsel', `
      <div class="cs-preview panel"><canvas></canvas><div class="cs-rot"><button class="btn" data-rot="-1">⟲</button><button class="btn" data-rot="1">⟳</button></div></div>
      <div class="cs-panel panel">
        <h2>CHOOSE YOUR RIDER</h2>
        <div class="cs-presets"><button class="preset" data-preset="jax"><img src="${ASSET('ui/portrait.png')}"><b>JAX</b></button><button class="preset" data-preset="rio"><span class="rio-face">☺</span><b>RIO</b></button></div>
        <label class="cs-name">NAME <input maxlength="12" value="Jax"></label>
        <div class="cs-opts"></div>
        <div class="cs-btns"><button class="btn" data-act="random">🎲 RANDOM</button><button class="btn red" data-act="back">BACK</button><button class="btn big green" data-act="start">START ▶</button></div>
      </div>`);
    this._csLook = { ...PRESETS.jax.look };
    S.charsel.addEventListener('click', (e) => {
      const t = e.target.closest('button'); if (!t) return;
      const d = t.dataset;
      this.game.audio.sfx('blip');
      if (d.preset) { this._csLook = { ...PRESETS[d.preset].look }; S.charsel.querySelector('.cs-name input').value = PRESETS[d.preset].name; this._csRender(); }
      if (d.k) { this._csLook[d.k] = d.v === 'true' ? true : d.v === 'false' ? false : d.v; this._csRender(); }
      if (d.rot) this._csSpin += +d.rot * 0.8;
      if (d.act === 'random') { const r = (a) => a[Math.floor(Math.random() * a.length)]; this._csLook = { ...this._csLook, body: r(['boy', 'girl']), skin: r(SKINS), hair: r(HAIRS), hairStyle: r(STYLES), shirt: r(CLOTHES), graphic: r(GRAPHICS), pants: r(CLOTHES), capOn: Math.random() < 0.5, cap: r(CLOTHES) }; this._csRender(); }
      if (d.act === 'back') { this._csStop(); this.show('title'); this.setMode('title'); }
      if (d.act === 'start') {
        const name = S.charsel.querySelector('.cs-name input').value.trim() || 'Rider';
        this._csStop();
        this.game.newGame(name, { ...this._csLook });
      }
    });

    // ---- loading
    add('loading', 'loading', `<div class="ld-inner"><h1 class="logo small"><span>SEATTLE</span><b>DIRT LIFE</b></h1><div class="ld-bar"><i></i></div><div class="ld-text">Loading…</div><div class="ld-tip dim"></div></div>`);

    // ---- pause
    add('pause', 'pause', `<div class="panel menu-col narrow"><h2>PAUSED</h2>
      <button class="btn big" data-act="resume">RESUME</button>
      <button class="btn" data-act="map">MAP</button>
      <button class="btn" data-act="inventory">INVENTORY · GARAGE · JOURNAL</button>
      <button class="btn" data-act="settings">SETTINGS</button>
      <button class="btn" data-act="controls">CONTROLS</button>
      <button class="btn green" data-act="save">SAVE GAME</button>
      <button class="btn red" data-act="quit">SAVE &amp; QUIT TO TITLE</button></div>`);
    S.pause.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      const g = this.game; g.audio.sfx('select');
      switch (a.dataset.act) {
        case 'resume': this.resume(); break;
        case 'map': this.hide('pause'); this.setMode('play'); g.map.open(); break;
        case 'inventory': this.hide('pause'); this.setMode('play'); this.openMenu('inventory'); break;
        case 'settings': this.openSettings('pause'); break;
        case 'controls': this.openControls('pause'); break;
        case 'save': g.save.save(true); break;
        case 'quit': g.save.save(false); location.reload(); break;
        default: break;
      }
    });

    // ---- settings
    add('settings', 'settings', `<div class="panel wide"><h2>SETTINGS</h2><div class="set-grid"></div><div class="row-btns"><button class="btn red" data-act="reset">RESET SAVE DATA</button><button class="btn" data-act="defaults">DEFAULTS</button><button class="btn big green" data-act="back">DONE</button></div></div>`);
    S.settings.addEventListener('input', (e) => this._settingInput(e));
    S.settings.addEventListener('change', (e) => this._settingInput(e));
    S.settings.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      const g = this.game; g.audio.sfx('select');
      if (a.dataset.act === 'back') this._back();
      if (a.dataset.act === 'defaults') { g.resetSettings(); this._renderSettings(); }
      if (a.dataset.act === 'reset' && confirm('Delete your saved game? This cannot be undone.')) { g.wipeSave(); this.toast('Save data deleted.'); if (!g.started) this._titleState(); }
    });

    // ---- controls
    add('controls', 'controls', `<div class="panel wide"><h2>CONTROLS</h2><div class="ctl-grid">${CONTROLS.map(([h, rows]) => `<div><h3>${h}</h3>${rows.map(([k, v]) => `<div class="ctl"><kbd>${k}</kbd><span>${v}</span></div>`).join('')}</div>`).join('')}</div><div class="row-btns"><button class="btn big green" data-act="back">BACK</button></div></div>`);
    S.controls.addEventListener('click', (e) => { if (e.target.closest('[data-act="back"]')) { this.game.audio.sfx('back'); this._back(); } });

    // ---- credits
    add('credits', 'credits', `<div class="panel wide"><h2>CREDITS</h2>
      <p><b>SEATTLE DIRT LIFE</b> — an open-world dirt bike adventure.</p>
      <p>Built with three.js. All 3D models, animations, music and sound effects are generated procedurally in code.</p>
      <p>Reference art, food sprites, title art and the portrait come from the project's concept images in <code>public/references</code> and <code>public/assets</code>.</p>
      <p class="dim">The city is a playful, miniature take on Seattle — not a 1:1 map.</p>
      <div class="row-btns"><button class="btn big green" data-act="back">BACK</button></div></div>`);
    S.credits.addEventListener('click', (e) => { if (e.target.closest('[data-act="back"]')) { this.game.audio.sfx('back'); this._back(); } });

    // ---- menu (inventory / garage / journal)
    add('menu', 'menu', `<div class="panel wide tall">
      <div class="menu-tabs"><button data-tab="inventory">INVENTORY <kbd>I</kbd></button><button data-tab="garage">GARAGE <kbd>G</kbd></button><button data-tab="journal">JOURNAL <kbd>J</kbd></button><button data-tab="stats">STATS</button><button class="close" data-act="close">✕</button></div>
      <div class="menu-body"></div></div>`);
    S.menu.addEventListener('click', (e) => this._menuClick(e));

    // ---- mission complete + shift summary
    add('complete', 'complete', `<div class="mc-box"><small>MISSION COMPLETE</small><div class="mc-title"></div><div class="mc-reward"></div><div class="mc-extra"></div></div>`);
    S.complete.classList.add('passive');
    add('summary', 'summary', `<div class="panel"><h2>SHIFT COMPLETE!</h2><div class="sum-stars"></div><div class="sum-body"></div><div class="row-btns"><button class="btn" data-act="again">ANOTHER SHIFT</button><button class="btn big green" data-act="ok">CONTINUE</button></div></div>`);
    S.summary.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      this.hide('summary'); this.setMode('play');
      if (a.dataset.act === 'again') setTimeout(() => this.game.restaurant.startShift(), 50);
    });
  }
  show(id) { this.screens[id].classList.remove('hidden'); }
  hide(id) { this.screens[id].classList.add('hidden'); }
  hideAllScreens() { for (const s of Object.values(this.screens)) s.classList.add('hidden'); }

  /** mode controls pausing + cursor. */
  setMode(m) {
    this.mode = m;
    document.body.dataset.mode = m;
    const cursorModes = ['title', 'charsel', 'loading', 'pause', 'settings', 'controls', 'credits', 'menu', 'map', 'dialogue', 'shift', 'dealer', 'summary', 'wardrobe', 'panel'];
    if (cursorModes.includes(m)) this.game.input.releaseLock();
    this.hud.classList.toggle('hidden', ['title', 'charsel', 'loading'].includes(m));
  }
  get paused() { return ['title', 'charsel', 'loading', 'pause', 'settings', 'controls', 'credits', 'menu', 'map', 'summary', 'wardrobe', 'panel'].includes(this.mode); }
  canOpenMenu() { return this.mode === 'play'; }
  pause() {
    if (this.mode !== 'play') return;
    this._pausedAt = performance.now();
    this.show('pause'); this.setMode('pause');
    this.game.audio.sfx('back');
  }
  resume() {
    this.hide('pause'); this.setMode('play');
    this.game.audio.sfx('select');
  }
  _back() {
    // return from settings/controls/credits to wherever we came from
    for (const id of ['settings', 'controls', 'credits']) this.hide(id);
    const from = this._from || 'title';
    if (from === 'title') { this.show('title'); this.setMode('title'); this._titleState(); }
    else { this.show('pause'); this.setMode('pause'); }
  }
  openSettings(from) { this._from = from; this.hide('title'); this.hide('pause'); this._renderSettings(); this.show('settings'); this.setMode('settings'); }
  openControls(from) { this._from = from; this.hide('title'); this.hide('pause'); this.show('controls'); this.setMode('controls'); }
  openCredits() { this._from = 'title'; this.hide('title'); this.show('credits'); this.setMode('credits'); }

  // ---- title
  showTitle() {
    this.hideAllScreens();
    this.show('title'); this.setMode('title');
    this._titleState();
  }
  _titleState() {
    const s = this.game.peekSave();
    const c = this.screens.title.querySelector('[data-act="continue"]');
    c.style.display = s ? '' : 'none';
    this.screens.title.querySelector('.save-info').textContent = s ? `Save: ${s.name} · ${fmtMoney(s.economy ? s.economy.money : 0)} · ${new Date(s.t).toLocaleString()}` : '';
  }

  // ---- loading
  showLoading() { this.hideAllScreens(); this.show('loading'); this.setMode('loading'); const tips = ['Tip: Perfect burritos earn the biggest tips.', 'Tip: Press C to call your bike to you.', 'Tip: Hit SPACE at the lip of a ramp for bigger air.', 'Tip: Golden Raindrops are hidden on rooftops and piers.', 'Tip: Talk to people with a ! above their head for missions.', 'Tip: Right-click the full map to drop your own markers.']; this.screens.loading.querySelector('.ld-tip').textContent = tips[Math.floor(Math.random() * tips.length)]; }
  loadingProgress(k, text) {
    this.screens.loading.querySelector('.ld-bar i').style.width = Math.round(k * 100) + '%';
    if (text) this.screens.loading.querySelector('.ld-text').textContent = text;
  }

  // ---- character select (own mini renderer)
  openCharSelect() {
    this.hideAllScreens(); this.show('charsel'); this.setMode('charsel');
    const cv = this.screens.charsel.querySelector('canvas');
    if (!this._cs) {
      const r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: true });
      r.setPixelRatio(1);
      const sc = new THREE.Scene();
      sc.add(new THREE.HemisphereLight('#ffffff', '#6a6070', 1.6));
      const sun = new THREE.DirectionalLight('#fff4e0', 2.2); sun.position.set(2, 4, 3); sc.add(sun);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.05, 0.12, 24), new THREE.MeshToonMaterial({ color: '#2c2e33' }));
      pad.position.y = -0.06; sc.add(pad);
      const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
      cam.position.set(0, 1.25, 4.6); cam.lookAt(0, 0.95, 0);
      this._cs = { r, sc, cam, model: null, t: 0 };
      this._csSpin = 0;
    }
    this._csRender();
    this._csRun = true;
    let last = performance.now();
    const loop = (now) => {
      if (!this._csRun) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const C = this._cs, rect = cv.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width / 2)), h = Math.max(1, Math.round(rect.height / 2));
      if (cv.width !== w || cv.height !== h) { C.r.setSize(w, h, false); C.cam.aspect = w / h; C.cam.updateProjectionMatrix(); }
      C.t += dt;
      if (C.model) {
        C.model.root.rotation.y = Math.sin(C.t * 0.6) * 0.5 + this._csSpin;
        C.model.setPose(Math.sin(C.t * 0.4) > 0.85 ? 'wave' : 'idle', { k: (C.t % 2) / 2 });
        C.model.lookAt(new THREE.Vector3(0, 1.4, 4.6));
        C.model.update(dt);
      }
      C.r.render(C.sc, C.cam);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  _csStop() { this._csRun = false; }
  _csRender() {
    const C = this._cs, L = this._csLook;
    if (C) {
      if (C.model) { C.sc.remove(C.model.root); C.model.dispose(); }
      C.model = new CharacterModel(L, { outline: true });
      C.sc.add(C.model.root);
    }
    const sw = (k, list) => `<div class="cs-row"><label>${k === 'shirt' ? 'Shirt' : k === 'pants' ? 'Pants' : k === 'cap' ? 'Cap' : k === 'skin' ? 'Skin' : 'Hair color'}</label><div class="swatches">${list.map((c) => `<button class="swatch ${L[k] === c ? 'on' : ''}" style="background:${c}" data-k="${k}" data-v="${c}"></button>`).join('')}</div></div>`;
    const opt = (k, label, list, names) => `<div class="cs-row"><label>${label}</label><div class="chips">${list.map((v, i) => `<button class="chip ${String(L[k]) === String(v) ? 'on' : ''}" data-k="${k}" data-v="${v}">${names ? names[i] : v}</button>`).join('')}</div></div>`;
    this.screens.charsel.querySelector('.cs-opts').innerHTML =
      opt('body', 'Body', ['boy', 'girl'], ['A', 'B']) + sw('skin', SKINS) + opt('hairStyle', 'Hair style', STYLES) + sw('hair', HAIRS) +
      sw('shirt', CLOTHES) + opt('graphic', 'Shirt art', GRAPHICS) + sw('pants', CLOTHES) + opt('capOn', 'Cap', [true, false], ['On', 'Off']) + (L.capOn ? sw('cap', CLOTHES) : '');
  }

  // ---- settings
  _renderSettings() {
    const s = this.game.settings;
    const slider = (k, label, min, max, step) => `<label class="set"><span>${label}</span><input type="range" data-s="${k}" min="${min}" max="${max}" step="${step}" value="${s[k]}"><em>${k.includes('Vol') ? Math.round(s[k] * 100) + '%' : s[k]}</em></label>`;
    const tog = (k, label) => `<label class="set tog"><span>${label}</span><input type="checkbox" data-s="${k}" ${s[k] ? 'checked' : ''}><i></i></label>`;
    const sel = (k, label, opts) => `<label class="set"><span>${label}</span><select data-s="${k}">${opts.map(([v, n]) => `<option value="${v}" ${String(s[k]) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    this.screens.settings.querySelector('.set-grid').innerHTML = `
      <div><h3>AUDIO</h3>${slider('masterVol', 'Master', 0, 1, 0.05)}${slider('musicVol', 'Music', 0, 1, 0.05)}${slider('sfxVol', 'Sound effects', 0, 1, 0.05)}</div>
      <div><h3>CAMERA</h3>${slider('fov', 'Field of view', 55, 90, 1)}${tog('shake', 'Camera shake')}</div>
      <div><h3>MAP &amp; HUD</h3>${tog('minimapRotate', 'Rotate minimap with camera')}${tog('gps', 'GPS route line')}${tog('showFps', 'Show FPS')}${tog('helpline', 'Show key hints')}</div>
      <div><h3>GRAPHICS</h3>${sel('quality', 'Quality', [['low', 'Low (fast)'], ['medium', 'Medium'], ['high', 'High']])}${sel('pixel', 'Pixel size', [[1, 'Sharp'], [1.5, 'Chunky'], [2, 'Extra chunky']])}${tog('shadows', 'Shadows')}${tog('outlines', 'Cartoon outlines (restart)')}</div>`;
  }
  _settingInput(e) {
    const t = e.target, k = t.dataset.s; if (!k) return;
    const s = this.game.settings;
    s[k] = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : (isNaN(+t.value) ? t.value : +t.value);
    const em = t.parentElement.querySelector('em');
    if (em) em.textContent = k.includes('Vol') ? Math.round(s[k] * 100) + '%' : s[k];
    this.game.applySettings();
    if (e.type === 'change') this.game.audio.sfx('blip');
  }

  // ---- inventory / garage / journal / stats
  openMenu(tab) {
    if (this.mode === 'menu') { if (tab === this.menuTab) { this.closeMenu(); return; } }
    else if (!this.canOpenMenu()) return;
    this.menuTab = tab || this.menuTab;
    this.show('menu'); this.setMode('menu');
    this.game.audio.sfx('select');
    this.refreshMenu();
  }
  closeMenu() { this.hide('menu'); this.setMode('play'); this.game.audio.sfx('back'); }
  refreshMenu() {
    if (this.mode !== 'menu') return;
    const g = this.game, body = this.screens.menu.querySelector('.menu-body');
    this.screens.menu.querySelectorAll('.menu-tabs [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === this.menuTab));
    if (this.menuTab === 'inventory') {
      const items = g.inventory.list();
      body.innerHTML = `<div class="inv-head"><div class="money big">${fmtMoney(g.economy.money)}</div><div class="dim">Golden Raindrops: ${g.quests.collected.size}/${COLLECTIBLES.length}</div></div>
        <div class="inv-grid">${items.map((i) => `<div class="inv-item"><div class="ic">${i.icon}</div><b>${i.name}</b><small>x${i.n}</small><p>${i.desc}</p>${g.inventory.usable(i.id) ? `<button class="btn small" data-use="${i.id}">USE</button>` : ''}</div>`).join('') || '<div class="dim">Empty pockets.</div>'}</div>
        <div class="dim small">Buy repair kits and energy sodas at the Gas &amp; Go or Wrench Bros.</div>`;
    } else if (this.menuTab === 'garage') {
      const bikes = g.vehicles.ownedBikes();
      body.innerHTML = `<div class="garage">${bikes.map((b) => `
        <div class="gar-bike ${g.vehicles.lastRidden === b ? 'main' : ''}">
          <i class="sw" style="background:linear-gradient(135deg, ${b.custom.primary} 60%, ${b.custom.secondary} 60%)"></i>
          <div class="gb-info"><b>${b.def.name}</b>${g.vehicles.lastRidden === b ? '<em>MAIN RIDE</em>' : ''}
            <div class="mini-stats">${['speed', 'accel', 'handling', 'jump'].map((k) => `<span>${k.toUpperCase()}<i style="width:${statPct(k, b.def.stats[k])}%"></i></span>`).join('')}</div>
            <div class="small">Condition ${Math.round(b.ctrl.condition)}% · ${(b.custom.accessories || []).length} accessories · ${Math.round(b.ctrl.state.pos.distanceTo(g.player.pos))} m away</div></div>
          <div class="gb-btns"><button class="btn small" data-summon="${b.uid}">CALL IT HERE</button><button class="btn small" data-main="${b.uid}">SET MAIN</button><button class="btn small" data-way="${b.uid}">FIND</button></div>
        </div>`).join('')}</div><div class="dim small">Visit Rain City Moto to buy more bikes and customize paint &amp; accessories. Wrench Bros repairs bikes.</div>`;
    } else if (this.menuTab === 'journal') {
      const Q = g.quests, a = Q.active;
      const list = Object.entries(QUESTS).map(([id, q]) => {
        const done = Q.isDone(id), act = a && a.id === id, can = Q.canStart(id);
        const giver = g.npcs.giver(q.giver);
        return `<div class="jr-q ${act ? 'act' : done ? 'done' : can ? 'avail' : 'locked'}"><b>${q.title}</b><span>${act ? 'ACTIVE' : done ? '✔ DONE' + (Q.counts[id] > 1 ? ' x' + Q.counts[id] : '') : can ? 'AVAILABLE' : 'LOCKED'}</span><p>${q.desc}</p><small>From ${giver ? giver.name : q.giver}${q.reward ? ' · ' + fmtMoney(q.reward) : ''}</small>${can && !act && giver ? `<button class="btn small" data-findnpc="${q.giver}">MARK ON MAP</button>` : ''}</div>`;
      }).join('');
      body.innerHTML = `${a ? `<div class="jr-active"><h3>CURRENT MISSION</h3><b>${QUESTS[a.id].title}</b><p>${(Q.objective() || {}).label || ''}</p><button class="btn small red" data-abandon="1">ABANDON</button></div>` : '<div class="jr-active dim">No active mission. Look for people with a <b style="color:#ffd23f">!</b> above them.</div>'}
        <h3>MISSIONS</h3><div class="jr-list">${list}</div>
        <h3>LANDMARKS ${Q.discovered.size}/${Object.values(POIS).filter((p) => p.landmark).length}</h3>
        <div class="jr-lm">${Object.entries(POIS).filter(([, p]) => p.landmark).map(([id, p]) => `<span class="${Q.discovered.has(id) ? 'on' : ''}">${Q.discovered.has(id) ? p.name : '???'}</span>`).join('')}</div>`;
    } else {
      const R = g.restaurant.stats, S = g.stats;
      const row = (k, v) => `<div class="st"><span>${k}</span><b>${v}</b></div>`;
      body.innerHTML = `<div class="stats-grid"><div><h3>${g.playerName.toUpperCase()}</h3>
        ${row('Play time', fmtTime(g.playTime))}${row('Cash', fmtMoney(g.economy.money))}${row('Total earned', fmtMoney(g.economy.totalEarned))}${row('Total spent', fmtMoney(g.economy.totalSpent))}
        ${row('Distance ridden', (S.distance / 1000).toFixed(2) + ' km')}${row('Top speed', Math.round(S.topSpeed) + ' mph')}${row('Longest jump air', S.bestAir.toFixed(2) + ' s')}${row('Crashes', S.crashes)}${row('Bikes owned', g.vehicles.ownedBikes().length)}
        ${row('Golden Raindrops', g.quests.collected.size + '/' + COLLECTIBLES.length)}</div>
        <div><h3>TONY'S BURRITOS</h3>${row('Level', R.level)}${row('Shifts worked', R.shifts)}${row('Orders served', R.served)}${row('Perfect orders', R.perfect)}${row('Wages + tips', fmtMoney(R.earned))}${row('Best shift', fmtMoney(R.best))}
        <h3>RECENT CASH</h3><div class="ledger">${g.economy.ledger.slice(0, 10).map((l) => `<div class="${l.amount > 0 ? 'plus' : 'minus'}"><span>${l.reason || '—'}</span><b>${l.amount > 0 ? '+' : '−'}${fmtMoney(Math.abs(l.amount))}</b></div>`).join('') || '<div class="dim">Nothing yet.</div>'}</div></div></div>`;
    }
  }
  _menuClick(e) {
    const g = this.game, t = e.target.closest('button'); if (!t) return;
    const d = t.dataset;
    if (d.tab) { this.menuTab = d.tab; g.audio.sfx('blip'); this.refreshMenu(); return; }
    if (d.act === 'close') { this.closeMenu(); return; }
    if (d.use) { g.inventory.use(d.use); this.refreshMenu(); return; }
    const bike = (uid) => g.vehicles.bikes.find((b) => b.uid === +uid);
    if (d.summon) { this.closeMenu(); g.summonBike(bike(d.summon)); return; }
    if (d.main) { g.vehicles.lastRidden = bike(d.main); g.audio.sfx('success'); this.refreshMenu(); return; }
    if (d.way) { const b = bike(d.way); g.map.setWaypoint(b.ctrl.state.pos.x, b.ctrl.state.pos.z, b.def.name); this.refreshMenu(); return; }
    if (d.abandon) { g.quests.abandon(); this.refreshMenu(); return; }
    if (d.findnpc) { const n = g.npcs.giver(d.findnpc); g.map.setWaypoint(n.pos.x, n.pos.z, n.name); return; }
  }

  // ---- shift summary
  shiftSummary(r) {
    const S = this.screens.summary;
    S.querySelector('.sum-stars').innerHTML = [1, 2, 3].map((i) => `<span class="${i <= r.stars ? 'on' : ''}">★</span>`).join('');
    S.querySelector('.sum-body').innerHTML = `
      <div class="st"><span>Orders served</span><b>${r.served}/${r.total}</b></div>
      <div class="st"><span>Perfect burritos</span><b>${r.perfect}</b></div>
      <div class="st"><span>Wages</span><b>${fmtMoney(r.earned)}</b></div>
      <div class="st"><span>Tips</span><b>${fmtMoney(r.tips)}</b></div>
      <div class="st total"><span>TOTAL</span><b>${fmtMoney(r.earned + r.tips)}</b></div>
      ${r.lvlUp ? `<div class="lvlup">LEVEL UP! You're now a level ${r.level} burrito maker.<br><small>Busier shifts, bigger orders, better pay.</small></div>` : `<div class="dim">Burrito level ${r.level}${r.level < 6 ? ' · Earn 2+ stars to level up' : ' (max)'}</div>`}`;
    this.show('summary'); this.setMode('summary');
  }

  update(dt) {
    if (this.game.started) this.updateHud(dt);
    this.hud.querySelector('#helpline').style.display = this.game.settings.helpline ? '' : 'none';
  }
}
export { clamp };
