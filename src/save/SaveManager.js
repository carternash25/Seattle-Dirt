// localStorage save system. Saves player, money, bikes, quests, restaurant,
// inventory, settings and map markers. Autosaves on key events + every 60 s.
const KEY = 'sdl_save_v1';
const SETTINGS_KEY = 'sdl_settings_v1';

export class SaveManager {
  constructor(game) {
    this.game = game;
    this.timer = 0;
    this.lastSave = 0;
  }
  static hasSave() { try { return !!localStorage.getItem(KEY); } catch { return false; } }
  static peek() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
  static wipe() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
  static loadSettings() { try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || null; } catch { return null; } }
  static saveSettings(s) { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ } }

  serialize() {
    const g = this.game, p = g.player;
    // if riding, save the player standing next to the bike
    const s = {
      v: 1, t: Date.now(),
      name: g.playerName, look: p.look,
      pos: { x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), yaw: +p.yaw.toFixed(3) },
      playTime: Math.round(g.playTime),
      economy: g.economy.serialize(),
      bikes: g.vehicles.serialize(),
      activeBikeUid: g.vehicles.lastRidden ? g.vehicles.lastRidden.uid : null,
      quests: g.quests.serialize(),
      restaurant: g.restaurant.serialize(),
      inventory: g.inventory.serialize(),
      map: g.map.serialize(),
      stats: g.stats,
      wardrobe: g.shop ? g.shop.serialize() : [],
      raceWins: g.race ? g.race.wins : 0,
      // open-world expansion
      clock: g.clock ? g.clock.serialize() : null,
      fishing: g.fishing ? g.fishing.serialize() : null,
      market: g.market ? g.market.serialize() : null,
      home: g.home ? g.home.serialize() : null,
      folks: g.folks ? g.folks.serialize() : null,
      mx: g.mx ? g.mx.serialize() : null,
      tricks: g.tricks ? g.tricks.serialize() : null,
    };
    // never leave the player mid-crossing or stuck behind a market counter in a save
    if (g.ferry) g.ferry.fixSave(s);
    if (g.market) g.market.fixSave(s);
    return s;
  }
  save(manual = false) {
    const g = this.game;
    if (!g.started) return false;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.serialize()));
      this.lastSave = performance.now();
      g.ui.saveIcon();
      if (manual) g.ui.toast('Game saved.');
      return true;
    } catch (e) {
      console.warn('save failed', e);
      if (manual) g.ui.toast('Could not save (storage full or blocked).', 'warn');
      return false;
    }
  }
  autosave() {
    // debounce: at most every 3 seconds
    if (performance.now() - this.lastSave < 3000) return;
    this.save(false);
  }
  update(dt) {
    this.timer += dt;
    if (this.timer > 60) { this.timer = 0; this.autosave(); }
  }
  /** Apply a save object to the running game (world must already be built). */
  apply(s) {
    const g = this.game;
    g.playerName = s.name || g.playerName;
    if (s.look) g.player.setLook(s.look);
    if (g.shop) { g.shop.load(s.wardrobe); g.shop.ownLook(g.player.look); }
    if (g.race) g.race.wins = s.raceWins || 0;
    g.economy.load(s.economy);
    g.quests.load(s.quests);
    g.restaurant.load(s.restaurant);
    g.inventory.load(s.inventory);
    g.map.load(s.map);
    if (s.stats) Object.assign(g.stats, s.stats);
    g.playTime = s.playTime || 0;
    if (s.bikes && s.bikes.length) g.vehicles.load(s.bikes);
    g.vehicles.lastRidden = g.vehicles.bikes.find((b) => b.uid === s.activeBikeUid) || g.vehicles.ownedBikes()[0] || null;
    if (s.pos) g.player.teleport(s.pos.x, s.pos.z, s.pos.yaw, s.pos.y);
    if (g.clock) g.clock.load(s.clock);
    if (g.fishing) g.fishing.load(s.fishing);
    if (g.market) g.market.load(s.market);
    if (g.home) g.home.load(s.home);
    if (g.folks) g.folks.load(s.folks);
    if (g.mx) g.mx.load(s.mx);
    if (g.tricks) g.tricks.load(s.tricks);
  }
}
