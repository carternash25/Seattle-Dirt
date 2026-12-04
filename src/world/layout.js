// World layout data: a compact, simplified Seattle.
// Coordinates: +x = east, -z = north, y = up. 1 unit = 1 metre.
// Real-world anchors (simplified): Elliott Bay to the west, the waterfront on Alaskan Way,
// Pike Place Market on 1st Ave above the bluff, downtown towers east of it,
// Seattle Center + Space Needle to the north, the Ship Canal with two bridges north of that,
// Capitol Hill rising to the east and residential neighbourhoods to the south.
import { smoothstep, clamp } from '../core/utils.js';

export const WATER_Y = -1.2;
export const SHORE_X = -180;
export const CANAL = { z0: -305, z1: -275 };
export const BOUNDS = { x0: -330, x1: 322, z0: -352, z1: 950 };
// Tacoma (south, across a forested I-5 corridor). Commencement Bay pushes the shore east.
export const TACOMA = { z0: 556, z1: 950, shoreX: -100, x0: -80, x1: 250 };
export const I5_X = 250;
// Official motocross facility in the corridor between the two cities.
export const MX_PARK = { x0: 20, x1: 200, z0: 330, z1: 520 };
export const shoreXAt = (z) => (z > TACOMA.z0 ? TACOMA.shoreX : SHORE_X);
export const ROAD_HALF = 6;
export const SIDEWALK = 3;

export const AVENUES = [
  { x: -160, z0: -272, z1: 268, name: 'Alaskan Way' },
  { x: -110, z0: -272, z1: 268, name: '1st Ave' },
  { x: -50, z0: -272, z1: 268, name: '3rd Ave' },
  { x: 10, z0: -272, z1: 268, name: '5th Ave' },
  { x: 70, z0: -330, z1: 268, name: 'Aurora Ave' },
  { x: 130, z0: -272, z1: 268, name: 'Boren Ave' },
  { x: 190, z0: -330, z1: 268, name: 'Broadway' },
  { x: 250, z0: -120, z1: 268, name: '15th Ave' },
  // --- Interstate 5 + Tacoma ---
  { x: I5_X, z0: 268, z1: 920, name: 'Interstate 5', freeway: true },
  { x: -80, z0: 560, z1: 920, name: 'Ruston Way' },
  { x: -20, z0: 560, z1: 920, name: 'Dock St' },
  { x: 40, z0: 560, z1: 920, name: 'Pacific Ave' },
  { x: 100, z0: 560, z1: 920, name: 'Broadway' },
  { x: 160, z0: 560, z1: 920, name: 'Tacoma Ave' },
];
export const STREETS = [
  { z: -330, x0: -150, x1: 300, name: 'Shilshole Way' },
  { z: -240, x0: -160, x1: 190, name: 'Mercer St' },
  { z: -180, x0: -160, x1: 190, name: 'Denny Way' },
  { z: -120, x0: -160, x1: 310, name: 'Bell St' },
  { z: -60, x0: -160, x1: 310, name: 'Pike St' },
  { z: 0, x0: -160, x1: 310, name: 'Madison St' },
  { z: 60, x0: -160, x1: 310, name: 'Jackson St' },
  { z: 120, x0: -160, x1: 310, name: 'Yesler Way' },
  { z: 180, x0: -160, x1: 310, name: 'Cherry St' },
  { z: 240, x0: -160, x1: 310, name: 'Union St' },
  { z: 425, x0: 200, x1: 250, name: 'MX Park Rd' },
  { z: 560, x0: -80, x1: 250, name: 'Schuster Pkwy' },
  { z: 620, x0: -80, x1: 250, name: 'S 9th St' },
  { z: 680, x0: -80, x1: 250, name: 'S 11th St' },
  { z: 740, x0: -80, x1: 250, name: 'S 15th St' },
  { z: 800, x0: -80, x1: 250, name: 'S 19th St' },
  { z: 860, x0: -80, x1: 250, name: 'E 25th St' },
  { z: 920, x0: -80, x1: 250, name: 'S 38th St' },
];
export const BRIDGES = [
  { x: 70, name: 'Aurora Bridge' },
  { x: 190, name: 'Broadway Bridge' },
];

export function isWater(x, z) {
  if (x < SHORE_X) return true;
  if (z > TACOMA.z0 && x < TACOMA.shoreX) return true; // Commencement Bay
  if (z > CANAL.z0 && z < CANAL.z1) return true;
  return false;
}
/** Smooth land height (ignores water). */
export function landHeight(x, z) {
  // the bluff above the waterfront (Seattle) / above Ruston Way (Tacoma)
  const tb = smoothstep(520, 580, z);
  let h = 6 * smoothstep(-140 + 80 * tb, -112 + 82 * tb, x);
  h += 5 * smoothstep(160, 240, x); // Capitol Hill
  h += 2.5 * smoothstep(70, 130, z) * (0.5 + 0.5 * Math.sin(x * 0.018 + 1)); // rolling south neighbourhoods
  return h;
}
export function heightAt(x, z) {
  if (isWater(x, z)) return -8;
  return landHeight(x, z);
}

export const DISTRICTS = {
  downtown: { name: 'Downtown Seattle', color: '#7aa4d8' },
  market: { name: 'Market District', color: '#e8a64a' },
  waterfront: { name: 'Waterfront District', color: '#4fc3e0' },
  residential: { name: 'Residential District', color: '#7cc46a' },
  corridor: { name: 'I-5 Corridor', color: '#a8c88a' },
  tacomaWaterfront: { name: 'Tacoma Waterfront', color: '#5fd0c8' },
  tacomaDowntown: { name: 'Downtown Tacoma', color: '#d89a6a' },
  tacomaDome: { name: 'Tacoma Dome District', color: '#c9a3ff' },
  tacomaHilltop: { name: 'Hilltop Tacoma', color: '#9ed46a' },
};
export function districtAt(x, z) {
  if (z > TACOMA.z0) {
    if (x < -40) return 'tacomaWaterfront';
    if (x >= 160 && z >= 740) return 'tacomaDome';
    if (z < 740 && x < 160) return 'tacomaDowntown';
    return 'tacomaHilltop';
  }
  if (z > 290) return 'corridor';
  if (x < -135) return 'waterfront';
  if (z > 60 || x > 160 || z < -300) return 'residential';
  if (x < -20 && z > -150) return 'market';
  return 'downtown';
}

// Points of interest (landmarks are discoverable for cash).
export const POIS = {
  spaceNeedle: { x: 40, z: -210, name: 'Space Needle', landmark: true, icon: 'needle' },
  pikePlace: { x: -82, z: -88, name: 'Pike Place Market', landmark: true, icon: 'market' },
  greatWheel: { x: -236, z: -10, name: 'Great Wheel', landmark: true, icon: 'wheel' },
  ferryTerminal: { x: -205, z: 130, name: 'Ferry Terminal', landmark: true, icon: 'ferry' },
  stadium: { x: -80, z: 210, name: 'Lumen Field', landmark: true, icon: 'stadium' },
  dirtPark: { x: 258, z: -200, name: 'Cascade Dirt Park', landmark: true, icon: 'race' },
  lighthouse: { x: -165, z: -322, name: 'North Shore Lighthouse', landmark: true, icon: 'lighthouse' },
  popMuseum: { x: 100, z: -210, name: 'Pop Museum', landmark: true, icon: 'museum' },
  hilltopPark: { x: 40, z: 150, name: 'Hilltop Park', landmark: true, icon: 'park' },
  restaurant: { x: -86, z: -10, name: "Tony's Burritos", icon: 'job' },
  dealership: { x: 160, z: 66, name: 'Rain City Moto', icon: 'shop' },
  home: { x: 94, z: 188, name: 'Home (Safehouse)', icon: 'home' },
  mechanic: { x: 220, z: 126, name: 'Wrench Bros Repair', icon: 'wrench' },
  gas: { x: 220, z: 66, name: 'Gas Station', icon: 'gas' },
  boutique: { x: 40, z: 194, name: 'Emerald Threads (Clothes)', icon: 'shirt' },
  tacomaDome: { x: 205, z: 770, name: 'Tacoma Dome', landmark: true, icon: 'dome' },
  tacomaFerry: { x: -132, z: 650, name: 'Tacoma Ferry Terminal', landmark: true, icon: 'ferry' },
  mxPark: { x: 110, z: 425, name: 'Puget Sound MX Park', landmark: true, icon: 'race' },
  tackle: { x: -150, z: 95, name: 'Salty Dog Bait & Tackle', icon: 'fish' },
  tacomaPier: { x: -125, z: 830, name: 'Ruston Fishing Pier', landmark: true, icon: 'fish' },
};

// Special blocks keyed by "x0,z0" of the block's west/north road lines.
export const SPECIAL_BLOCKS = {
  '-110,-120': 'pikePlace',
  '-110,-60': 'restaurant',
  '10,-240': 'needle',
  '70,-240': 'museum',
  '130,0': 'garage',
  '130,60': 'dealership',
  '190,60': 'gas',
  '190,120': 'mechanic',
  '10,120': 'park',
  '70,180': 'home',
  '-110,180': 'stadium',
  '10,180': 'boutique',
  '160,740': 'tacomaDome',
  '40,680': 'unionStation',
};
export const DIRT_PARK = { x0: 198, x1: 320, z0: -272, z1: -128 };

/** Block list: each has road-line bounds and inner (buildable) bounds. */
export function computeBlocks() {
  const blocks = [];
  const grids = [
    { xs: [-160, -110, -50, 10, 70, 130, 190, 250, 324], zs: [-272, -240, -180, -120, -60, 0, 60, 120, 180, 240, 286] },
    { xs: [-80, -20, 40, 100, 160, 250], zs: [560, 620, 680, 740, 800, 860, 920], tacoma: true },
  ];
  for (const G of grids) for (let i = 0; i < G.xs.length - 1; i++) for (let j = 0; j < G.zs.length - 1; j++) {
    const xs = G.xs, zs = G.zs;
    const x0 = xs[i], x1 = xs[i + 1], z0 = zs[j], z1 = zs[j + 1];
    if (x0 >= 190 && z1 <= -120) continue; // dirt park
    const edgeE = x1 === 324, edgeN = z0 === -272, edgeS = z1 === 286;
    const m = ROAD_HALF + SIDEWALK;
    const b = {
      key: x0 + ',' + z0, x0, x1, z0, z1,
      ix0: x0 + m, ix1: edgeE ? x1 - 4 : x1 - m,
      iz0: edgeN ? z0 + 4 : z0 + m, iz1: edgeS ? z1 - 4 : z1 - m,
      edgeE, edgeN, edgeS,
    };
    b.cx = (b.ix0 + b.ix1) / 2; b.cz = (b.iz0 + b.iz1) / 2;
    b.district = districtAt(b.cx, b.cz);
    b.special = SPECIAL_BLOCKS[b.key] || null;
    b.tacoma = !!G.tacoma;
    blocks.push(b);
  }
  return blocks;
}

/** Road graph: intersection nodes + edges, used by traffic and GPS. */
export function buildRoadGraph() {
  const nodes = [];
  const key = (x, z) => Math.round(x) + ',' + Math.round(z);
  const idx = new Map();
  const addNode = (x, z) => {
    const k = key(x, z);
    if (idx.has(k)) return idx.get(k);
    const n = { id: nodes.length, x, z, edges: [], lights: false };
    nodes.push(n); idx.set(k, n.id);
    return n.id;
  };
  const lines = [];
  for (const a of AVENUES) {
    const pts = [a.z0, a.z1];
    for (const s of STREETS) if (s.z > a.z0 && s.z < a.z1 && a.x >= s.x0 && a.x <= s.x1) pts.push(s.z);
    pts.sort((p, q) => p - q);
    lines.push({ axis: 'z', name: a.name, ids: pts.map((z) => addNode(a.x, z)) });
  }
  for (const s of STREETS) {
    const pts = [s.x0, s.x1];
    for (const a of AVENUES) if (a.x > s.x0 && a.x < s.x1 && s.z >= a.z0 && s.z <= a.z1) pts.push(a.x);
    pts.sort((p, q) => p - q);
    lines.push({ axis: 'x', name: s.name, ids: pts.map((x) => addNode(x, s.z)) });
  }
  const edges = [];
  for (const l of lines) for (let i = 0; i < l.ids.length - 1; i++) {
    const a = l.ids[i], b = l.ids[i + 1];
    if (a === b) continue;
    const e = { id: edges.length, a, b, axis: l.axis, name: l.name };
    edges.push(e);
    nodes[a].edges.push(e.id); nodes[b].edges.push(e.id);
  }
  for (const n of nodes) n.lights = n.edges.length >= 3;
  return { nodes, edges };
}

export function nearestNode(graph, x, z) {
  let best = null, bd = Infinity;
  for (const n of graph.nodes) {
    const d = (n.x - x) ** 2 + (n.z - z) ** 2;
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}
/** A* over the road graph. Returns array of {x,z}. */
export function findRoute(graph, sx, sz, tx, tz) {
  const start = nearestNode(graph, sx, sz), goal = nearestNode(graph, tx, tz);
  if (!start || !goal) return [];
  const open = new Set([start.id]);
  const g = new Map([[start.id, 0]]), f = new Map([[start.id, Math.hypot(start.x - goal.x, start.z - goal.z)]]);
  const came = new Map();
  let guard = 0;
  while (open.size && guard++ < 5000) {
    let cur = null, cf = Infinity;
    for (const id of open) if (f.get(id) < cf) { cf = f.get(id); cur = id; }
    if (cur === goal.id) break;
    open.delete(cur);
    const cn = graph.nodes[cur];
    for (const eid of cn.edges) {
      const e = graph.edges[eid];
      const nb = e.a === cur ? e.b : e.a;
      const nn = graph.nodes[nb];
      const ng = g.get(cur) + Math.hypot(cn.x - nn.x, cn.z - nn.z);
      if (ng < (g.has(nb) ? g.get(nb) : Infinity)) {
        came.set(nb, cur); g.set(nb, ng);
        f.set(nb, ng + Math.hypot(nn.x - goal.x, nn.z - goal.z));
        open.add(nb);
      }
    }
  }
  const path = [];
  let c = goal.id;
  if (c !== start.id && !came.has(c)) return [];
  while (c !== undefined) { path.unshift({ x: graph.nodes[c].x, z: graph.nodes[c].z }); c = came.get(c); }
  return path;
}

/** Name of the street(s) at a position, for the HUD. */
export function streetNameAt(x, z) {
  let av = null, st = null;
  for (const a of AVENUES) if (Math.abs(x - a.x) < 9 && z >= a.z0 - 6 && z <= a.z1 + 6) av = a.name;
  for (const s of STREETS) if (Math.abs(z - s.z) < 9 && x >= s.x0 - 6 && x <= s.x1 + 6) st = s.name;
  if (av && st) return st + ' & ' + av;
  return av || st || '';
}
export const clampToBounds = (x, z) => [clamp(x, BOUNDS.x0, BOUNDS.x1), clamp(z, BOUNDS.z0, BOUNDS.z1)];
