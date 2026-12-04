// Dirt bike tricks: air tricks (Superman, Can-Can, Backflip, 360) with combos.
// The wheelie itself lives in MotorcycleController (hold Q / Ctrl); this module
// scores wheelies too, and adds the rest of the trick set on top of the physics.
const TAU = Math.PI * 2;

export const TRICKS = {
  superman: { name: 'Superman', keys: ['KeyZ', 'Digit1'], label: 'Z / 1', dur: 0.5, safe: 0.6, pts: 150, color: '#ffd23e' },
  cancan:   { name: 'Can-Can', keys: ['KeyX', 'Digit2'], label: 'X / 2', dur: 0.42, safe: 0.6, pts: 120, color: '#ff7ad9' },
  backflip: { name: 'Backflip', keys: ['KeyR', 'Digit3'], label: 'R / 3', dur: 0.8, safe: 0.85, pts: 400, color: '#ff5a3c', flip: true },
  spin:     { name: '360', keys: ['KeyF', 'Digit4'], label: 'F / 4', dur: 0.55, safe: 0.7, pts: 250, color: '#3ee0ff', spin: true },
};
const ORDER = ['superman', 'cancan', 'backflip', 'spin'];
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const FLIP_H = 0.75; // flip pivot height above the wheels' contact point

export class Tricks {
  constructor(game) {
    this.game = game;
    this.cur = null;      // { id, t }
    this.combo = [];      // trick ids landed in this air time
    this.flip = 0; this.spin = 0;
    this.best = 0;        // best single combo score
    this.total = 0;       // tricks landed (lifetime)
    this._bike = null;
    this._buildHud();
  }

  _buildHud() {
    const bar = document.createElement('div');
    bar.id = 'trick-bar';
    bar.className = 'hidden';
    bar.innerHTML = ORDER.map((id) => `<span data-t="${id}"><b>${TRICKS[id].label}</b>${TRICKS[id].name}</span>`).join('') + '<span data-t="wheelie"><b>Q</b>Wheelie</span>';
    document.getElementById('ui').appendChild(bar);
    this.$bar = bar;
    const cb = document.createElement('div');
    cb.id = 'trick-combo';
    cb.className = 'hidden';
    document.getElementById('ui').appendChild(cb);
    this.$combo = cb;
  }

  /** Called from PlayerController while riding, before the bike physics step. */
  handleInput(input, bike) {
    this._bike = bike;
    const st = bike.ctrl.state;
    // press keys are consumed even on the ground so they don't linger
    let want = null;
    for (const id of ORDER) for (const k of TRICKS[id].keys) if (input.consume(k)) want = want || id;
    if (!want) return;
    if (st.fallen > 0) return;
    if (st.grounded) { this.buffer = { id: want, t: 0.3 }; return; } // pressed at take-off: start once airborne
    if (this.cur) { this.queued = want; return; } // chain it right after the current one
    // a backflip / 360 needs some hang time left; you can still try (and crash)
    this._start(want);
  }

  _start(id) {
    this.cur = { id, t: 0 };
    this.queued = null;
    this.game.audio.sfx('jump');
  }

  /** Rider pose override while a trick is running. */
  riderPose() {
    if (!this.cur) return null;
    const T = TRICKS[this.cur.id];
    const k = Math.min(1, this.cur.t / T.dur);
    const amt = Math.sin(Math.min(1, k * 1.15) * Math.PI); // out, then back in
    return { pose: 'trick', params: { trick: this.cur.id, amt, k } };
  }

  /** Called from main.onBikeEvent on 'land'. Returns true if the landing was a crash. */
  onLand(bike) {
    if (bike !== this._bike) return false;
    const g = this.game;
    let crashed = false;
    if (this.cur) {
      const T = TRICKS[this.cur.id];
      const k = this.cur.t / T.dur;
      if (k < T.safe) crashed = true;
      else this.combo.push(this.cur.id); // close enough: stomp it
      this.cur = null;
    }
    this.queued = null;
    this._resetVisual(bike);
    if (crashed) {
      this.combo = [];
      this._showCombo('BAILED!', '#ff5a3c');
      bike.ctrl.crash('trick');
      return true;
    }
    if (this.combo.length) this._award(bike, this.combo);
    this.combo = [];
    return false;
  }

  _award(bike, list) {
    const g = this.game;
    let pts = 0;
    for (const id of list) pts += TRICKS[id].pts;
    const unique = new Set(list).size;
    const mult = list.length > 1 ? 1 + 0.5 * (list.length - 1) + 0.25 * (unique - 1) : 1;
    pts = Math.round(pts * mult);
    const names = list.map((id) => TRICKS[id].name).join(' + ');
    const cash = Math.max(5, Math.round(pts / 20));
    this.total += list.length;
    if (pts > this.best) this.best = pts;
    if (bike.test) return;
    g.stats.stunts++;
    g.economy.add(cash, 'Stunt: tricks');
    g.ui.floatText(`${names}${list.length > 1 ? ` x${mult.toFixed(1)}` : ''} · ${pts} pts`, TRICKS[list[list.length - 1]].color);
    this._showCombo(`${names}<small>${pts} pts · +$${cash}</small>`, TRICKS[list[0]].color);
    g.audio.sfx('stunt');
    g.player.model.setExpression('happy', 1.5);
  }

  _showCombo(html, color) {
    this.$combo.innerHTML = html;
    this.$combo.style.color = color;
    this.$combo.classList.remove('hidden');
    this._comboT = 2.2;
  }

  _resetVisual(bike) {
    this.flip = 0; this.spin = 0;
    if (bike) bike.model.tilt.position.set(0, 0, 0);
  }

  /** After VehicleManager.apply(): layer trick rotations onto the bike model. */
  update(dt) {
    const g = this.game, p = g.player;
    const riding = p.mode === 'riding' && p.bike;
    if (this._comboT !== undefined) { this._comboT -= dt; if (this._comboT <= 0) { this.$combo.classList.add('hidden'); this._comboT = undefined; } }
    this.$bar.classList.toggle('hidden', !(riding && g.ui.mode === 'play'));
    if (!riding) {
      if (this.cur || this.combo.length || this.flip || this.spin) { this.cur = null; this.queued = null; this.buffer = null; this.combo = []; this._resetVisual(this._bike); }
      return;
    }
    const bike = p.bike, st = bike.ctrl.state;
    if (this._bike && this._bike !== bike) this._resetVisual(this._bike);
    this._bike = bike;
    if (this.$bar) for (const s of this.$bar.children) s.classList.toggle('on', this.cur ? s.dataset.t === this.cur.id : s.dataset.t === 'wheelie' && st.wheelie > 0.2);
    if (this.buffer) {
      if (!st.grounded && !this.cur) { this._start(this.buffer.id); this.buffer = null; }
      else if ((this.buffer.t -= dt) <= 0) { this.buffer = null; if (g.ui.mode === 'play') g.ui.hint('Tricks only work in the air: hit a ramp or hop with Space'); }
    }
    if (this.cur) {
      const T = TRICKS[this.cur.id];
      this.cur.t += dt;
      const k = Math.min(1, this.cur.t / T.dur);
      this.flip = T.flip ? ease(k) * TAU : 0;
      this.spin = T.spin ? ease(k) * TAU : 0;
      if (k >= 1) { this.combo.push(this.cur.id); this.cur = null; this.flip = 0; this.spin = 0; if (this.queued) this._start(this.queued); else g.ui.hint(`${T.name}! Land it…`); }
    }
    // visual layering (apply() already set the base transform this frame)
    const M = bike.model;
    if (this.spin) M.root.rotation.y += this.spin;
    if (this.flip) {
      const a = this.flip; // nose up and over backwards
      M.tilt.rotation.x -= a;
      M.tilt.position.set(0, FLIP_H - FLIP_H * Math.cos(a), FLIP_H * Math.sin(a));
    } else M.tilt.position.set(0, 0, 0);
  }

  serialize() { return { best: this.best, total: this.total }; }
  load(d) { if (!d) return; this.best = d.best || 0; this.total = d.total || 0; }
}
