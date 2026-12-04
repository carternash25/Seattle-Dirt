// In-game time of day. One real minute = one game hour (a full day every 24 minutes).
// Used by NPC daily routines, fishing bite times, market opening hours and the HUD clock.
// It does not change the lighting, so the existing look of the city is preserved.
export class WorldClock {
  constructor(game) {
    this.game = game;
    this.minutes = 9 * 60; // start at 9:00
    this.day = 1;
    this.rate = 1; // game minutes per real second
    const el = document.createElement('div');
    el.id = 'clock';
    game.ui.hud.querySelector('#hud-tl').appendChild(el);
    this.$ = el;
  }
  get hour() { return this.minutes / 60; }
  /** true when the hour is in [a, b) (wraps past midnight). */
  between(a, b) { const h = this.hour; return a <= b ? h >= a && h < b : h >= a || h < b; }
  label() {
    const h = Math.floor(this.hour), m = Math.floor(this.minutes % 60);
    const h12 = ((h + 11) % 12) + 1;
    return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  }
  period() { const h = this.hour; return h < 5 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : h < 20 ? 'dusk' : 'night'; }
  advance(mins) {
    this.minutes += mins;
    while (this.minutes >= 1440) { this.minutes -= 1440; this.day++; this.game.events.emit('newDay', this.day); }
  }
  update(dt) {
    this.advance(dt * this.rate);
    const txt = `☀ Day ${this.day} · ${this.label()}`;
    if (txt !== this._t) { this._t = txt; this.$.textContent = (this.period() === 'night' ? '☾' : '☀') + ` Day ${this.day} · ${this.label()}`; }
  }
  serialize() { return { minutes: this.minutes, day: this.day }; }
  load(s) { if (s) { this.minutes = s.minutes ?? this.minutes; this.day = s.day || 1; } }
}
