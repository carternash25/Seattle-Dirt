// Puget Sound fish, gear and bait. Prices are what Pike Place pays on an average day;
// the fishmonger's daily demand multiplies them (see PikeMarket).
// where: 'seattle' | 'tacoma' | 'both'; time: preferred periods from WorldClock.period().
export const FISH = {
  herring: { name: 'Pacific Herring', icon: '🐟', price: 6, kg: [0.1, 0.4], fight: 0.25, weight: 30, bait: ['worm', 'shrimp'], where: 'both' },
  flounder: { name: 'Starry Flounder', icon: '🐟', price: 14, kg: [0.5, 2.2], fight: 0.4, weight: 20, bait: ['worm', 'shrimp'], where: 'both' },
  sculpin: { name: 'Cabezon Sculpin', icon: '🐡', price: 11, kg: [0.6, 3.5], fight: 0.45, weight: 14, bait: ['worm'], where: 'both' },
  rockfish: { name: 'Copper Rockfish', icon: '🐠', price: 22, kg: [0.6, 2.6], fight: 0.5, weight: 14, bait: ['shrimp', 'squid'], where: 'seattle' },
  squid: { name: 'Market Squid', icon: '🦑', price: 12, kg: [0.1, 0.3], fight: 0.3, weight: 18, bait: ['worm', 'shrimp', 'squid', 'herring'], where: 'both', time: ['night'], only: true },
  pink: { name: 'Pink Salmon', icon: '🐟', price: 32, kg: [1.4, 3.2], fight: 0.6, weight: 10, bait: ['herring', 'squid'], where: 'both', time: ['dawn', 'dusk'] },
  coho: { name: 'Coho Salmon', icon: '🐟', price: 55, kg: [2.5, 6], fight: 0.72, weight: 7, bait: ['herring'], where: 'both', time: ['dawn', 'dusk'] },
  lingcod: { name: 'Lingcod', icon: '🐊', price: 48, kg: [3, 15], fight: 0.78, weight: 6, bait: ['squid', 'herring'], where: 'both' },
  chinook: { name: 'Chinook (King) Salmon', icon: '👑', price: 125, kg: [6, 20], fight: 0.9, weight: 2.5, bait: ['herring'], where: 'both', time: ['dawn', 'dusk'], rod: 2 },
  halibut: { name: 'Pacific Halibut', icon: '🐟', price: 150, kg: [10, 40], fight: 0.94, weight: 2, bait: ['squid'], where: 'tacoma', rod: 2 },
  boot: { name: 'Soggy Old Boot', icon: '👢', price: 1, kg: [0.6, 0.9], fight: 0.15, weight: 5, bait: ['worm', 'shrimp', 'squid', 'herring'], where: 'both' },
  ghost: { name: 'Ghost Chinook (Legendary)', icon: '✨', price: 650, kg: [18, 30], fight: 0.98, weight: 0.35, bait: ['herring'], where: 'both', time: ['night', 'dawn'], rod: 3 },
};

export const BAIT = {
  worm: { name: 'Nightcrawlers', icon: '🪱', pack: 5, price: 5, desc: 'Herring, flounder, sculpin.' },
  shrimp: { name: 'Sand Shrimp', icon: '🦐', pack: 5, price: 10, desc: 'Rockfish and flatfish love it.' },
  squid: { name: 'Squid Strips', icon: '🦑', pack: 5, price: 16, desc: 'Lingcod, halibut, salmon.' },
  herring: { name: 'Cut-Plug Herring', icon: '🐟', pack: 5, price: 15, desc: 'THE salmon bait.' },
};

export const RODS = {
  rod_basic: { name: 'Bamboo Pier Rod', icon: '🎣', price: 40, tier: 1, reel: 1.0, desc: 'A starter rod. Fine for the pier.' },
  rod_graphite: { name: 'Graphite Mooching Rod', icon: '🎣', price: 170, tier: 2, reel: 1.35, desc: 'Reels faster. Needed for kings and halibut.' },
  rod_pro: { name: 'Emerald Pro Rod', icon: '🎣', price: 480, tier: 3, reel: 1.75, desc: 'Tournament grade. Legends only bite for this.' },
};
export const TACKLE = {
  line_braid: { name: 'Braided Line', icon: '🧵', price: 60, desc: 'Tension builds 25% slower — fewer snapped lines.' },
  tackle_box: { name: 'Tackle Box', icon: '🧰', price: 90, desc: 'Lures and flashers: fish bite 30% sooner.' },
};

/** Inventory item definitions for everything above. */
export function fishingItems() {
  const out = {};
  for (const [id, f] of Object.entries(FISH)) out['fish_' + id] = { name: f.name, icon: f.icon, desc: `Sells for about $${f.price} at Pike Place Market.`, fish: id };
  for (const [id, b] of Object.entries(BAIT)) out['bait_' + id] = { name: b.name, icon: b.icon, desc: 'Fishing bait. ' + b.desc };
  for (const [id, r] of Object.entries(RODS)) out[id] = { name: r.name, icon: r.icon, desc: r.desc };
  for (const [id, t] of Object.entries(TACKLE)) out[id] = { name: t.name, icon: t.icon, desc: t.desc };
  return out;
}
