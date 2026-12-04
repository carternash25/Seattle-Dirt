// Player inventory: quest items, collectibles and consumables.
export const ITEM_INFO = {
  package: { name: 'Mystery Package', icon: '📦', desc: "Maya's rush delivery. Handle with care!" },
  backpack: { name: "Jayden's Backpack", icon: '🎒', desc: 'Covered in skate stickers.' },
  hat: { name: "Captain Lou's Hat", icon: '🧢', desc: 'Slightly pecked. Very lucky.' },
  crate: { name: 'Fruit Crate', icon: '🍎', desc: "Grandma Rosa's apples." },
  burrito: { name: 'Hot Burrito', icon: '🌯', desc: "A Tony's special, wrapped for delivery." },
  repairKit: { name: 'Repair Kit', icon: '🔧', desc: 'Restores 50% bike condition. Use from the inventory.' },
  energy: { name: 'Energy Soda', icon: '🥤', desc: 'Refills your boost meter instantly.' },
  raindrop: { name: 'Golden Raindrop', icon: '💧', desc: 'Rare collectible hidden around the city.' },
  map: { name: 'City Map', icon: '🗺️', desc: 'Press M to open.' },
};
/** New systems (fishing, market, housing...) add their item types here. */
export function registerItems(defs) { Object.assign(ITEM_INFO, defs); }

export class Inventory {
  constructor(game) {
    this.game = game;
    this.items = { map: 1, repairKit: 1 };
  }
  add(id, n = 1) { this.items[id] = (this.items[id] || 0) + n; this.game.ui.refreshMenu?.(); }
  remove(id, n = 1) {
    if (!this.items[id]) return false;
    this.items[id] = Math.max(0, this.items[id] - n);
    if (!this.items[id]) delete this.items[id];
    this.game.ui.refreshMenu?.();
    return true;
  }
  has(id, n = 1) { return (this.items[id] || 0) >= n; }
  list() { return Object.entries(this.items).map(([id, n]) => ({ id, n, ...(ITEM_INFO[id] || { name: id, icon: '❔', desc: '' }) })); }
  usable(id) { return id === 'repairKit' || id === 'energy' || !!(ITEM_INFO[id] && ITEM_INFO[id].food); }
  use(id) {
    const g = this.game;
    const bike = g.vehicles.active || g.vehicles.lastRidden;
    if (id === 'repairKit') {
      if (!bike) { g.ui.toast('No bike to repair.', 'warn'); return; }
      if (bike.ctrl.condition >= 100) { g.ui.toast('Your bike is already in perfect shape.'); return; }
      bike.ctrl.condition = Math.min(100, bike.ctrl.condition + 50);
      this.remove('repairKit');
      g.audio.sfx('success');
      g.ui.toast(`${bike.def.name} repaired to ${Math.round(bike.ctrl.condition)}%`);
    } else if (ITEM_INFO[id] && ITEM_INFO[id].food) {
      const info = ITEM_INFO[id];
      this.remove(id);
      if (bike) bike.ctrl.state.boost = Math.min(1, (bike.ctrl.state.boost || 0) + info.food);
      g.player.model.setExpression('happy', 2);
      g.audio.sfx('success');
      g.ui.toast(`You ate the ${info.name}. ${bike ? 'Boost +' + Math.round(info.food * 100) + '%' : 'Delicious!'}`);
    } else if (id === 'energy') {
      if (!bike) { g.ui.toast('Ride a bike to use this.', 'warn'); return; }
      bike.ctrl.state.boost = 1;
      this.remove('energy');
      g.audio.sfx('whoosh');
      g.ui.toast('Boost refilled!');
    }
  }
  serialize() { return { ...this.items }; }
  load(s) { if (s) this.items = { ...s }; }
}
