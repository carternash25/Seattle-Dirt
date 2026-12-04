// Dirt Dollars. Every earning/spending goes through here so the HUD, sounds,
// the journal's ledger and the save file stay in sync.
import { fmtMoney } from '../core/utils.js';

export class EconomyManager {
  constructor(game) {
    this.game = game;
    this.money = 60;
    this.totalEarned = 0;
    this.totalSpent = 0;
    this.ledger = []; // recent transactions {amount, reason, t}
  }
  add(amount, reason = '') {
    amount = Math.round(amount);
    if (!amount) return;
    this.money += amount;
    this.totalEarned += Math.max(0, amount);
    this._log(amount, reason);
    this.game.ui.moneyPop(amount, reason);
    this.game.audio.sfx('coin');
  }
  canAfford(n) { return this.money >= n; }
  spend(amount, reason = '') {
    amount = Math.round(amount);
    if (this.money < amount) {
      this.game.ui.toast(`Not enough cash! You need ${fmtMoney(amount - this.money)} more.`, 'warn');
      this.game.audio.sfx('fail');
      return false;
    }
    this.money -= amount;
    this.totalSpent += amount;
    this._log(-amount, reason);
    this.game.ui.moneyPop(-amount, reason);
    this.game.audio.sfx('purchase');
    return true;
  }
  _log(amount, reason) {
    this.ledger.unshift({ amount, reason, t: Date.now() });
    if (this.ledger.length > 30) this.ledger.length = 30;
  }
  serialize() { return { money: this.money, totalEarned: this.totalEarned, totalSpent: this.totalSpent, ledger: this.ledger }; }
  load(s) { if (!s) return; Object.assign(this, { money: s.money ?? this.money, totalEarned: s.totalEarned || 0, totalSpent: s.totalSpent || 0, ledger: s.ledger || [] }); }
}
