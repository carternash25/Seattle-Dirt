// Generic list panel used by every shop / vendor / catalog / results screen:
//   panel.open({ title, sub, color, sections: [{ title, items: [{ icon, name, desc, price, btn, disabled, note, action }] }], onClose })
// Item actions run, then the panel re-renders from the same builder function so
// counts, prices and "owned" labels are always live. Esc or LEAVE closes it.
import { fmtMoney } from '../core/utils.js';

export class Panel {
  constructor(game) {
    this.game = game;
    const s = document.createElement('div');
    s.className = 'screen hidden gpanel';
    s.id = 'gpanel';
    s.innerHTML = '<div class="panel gp-box"><div class="gp-head"><h2></h2><div class="gp-money"></div></div><div class="gp-sub dim"></div><div class="gp-body"></div><div class="gp-btns"><button class="btn red" data-close>LEAVE</button></div></div>';
    game.ui.root.appendChild(s);
    this.$ = s;
    s.addEventListener('click', (e) => this._click(e));
    this.build = null;
  }
  get isOpen() { return !this.$.classList.contains('hidden'); }
  /** builder: () => spec (re-called after every action) or a plain spec */
  open(builder) {
    const g = this.game;
    this.build = typeof builder === 'function' ? builder : () => builder;
    this.$.classList.remove('hidden');
    g.ui.setMode('panel');
    g.audio.sfx('door');
    this.render();
  }
  close() {
    if (!this.isOpen) return;
    const spec = this.spec;
    this.$.classList.add('hidden');
    this.game.ui.setMode('play');
    this.game.audio.sfx('back');
    if (spec && spec.onClose) spec.onClose();
  }
  render() {
    const spec = (this.spec = this.build());
    if (!spec) { this.close(); return; }
    const $ = this.$;
    $.querySelector('h2').textContent = spec.title;
    $.querySelector('h2').style.color = spec.color || '';
    $.querySelector('.gp-sub').innerHTML = spec.sub || '';
    $.querySelector('.gp-money').textContent = fmtMoney(this.game.economy.money);
    this._actions = [];
    const item = (it) => {
      const id = this._actions.push(it.action || null) - 1;
      const btn = it.btn === null ? '' : `<button class="btn ${it.disabled ? '' : 'green'}" data-i="${id}" ${it.disabled ? 'disabled' : ''}>${it.btn || (it.price ? fmtMoney(it.price) : 'OK')}</button>`;
      return `<div class="gp-item ${it.disabled ? 'off' : ''} ${it.on ? 'on' : ''}"><span class="gp-ic">${it.icon || '•'}</span><div class="gp-txt"><b>${it.name}</b>${it.note ? `<em>${it.note}</em>` : ''}<small>${it.desc || ''}</small></div>${btn}</div>`;
    };
    $.querySelector('.gp-body').innerHTML = spec.sections.map((s) => `${s.title ? `<h3 class="gp-h">${s.title}</h3>` : ''}${s.html || ''}${(s.items || []).map(item).join('')}${s.empty && !(s.items || []).length ? `<div class="dim gp-empty">${s.empty}</div>` : ''}`).join('');
  }
  _click(e) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-close')) { this.close(); return; }
    const fn = this._actions && this._actions[+b.dataset.i];
    if (fn) { const keep = fn(); if (keep === 'close') { this.close(); return; } }
    if (this.isOpen) this.render();
  }
}
