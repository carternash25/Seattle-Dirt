// Procedural pixel-art textures drawn on small canvases (nearest-neighbour filtered).
// These are placeholder art with a clear replacement path: swap any function's
// return value for a THREE.TextureLoader().load('public/assets/...png') texture.
import * as THREE from 'three';
import { mulberry32, shade } from '../core/utils.js';

const rng = mulberry32(1337);
const cache = new Map();

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
export function canvasTexture(c, { repeat = true, linear = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function cached(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}
function noise(ctx, w, h, base, amt) {
  const c = parseInt(base.slice(1), 16);
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  const img = ctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const n = (rng() - 0.5) * amt;
    img.data[i * 4] = r + n; img.data[i * 4 + 1] = g + n; img.data[i * 4 + 2] = b + n; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
function px(ctx, x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }

export const grassTex = () => cached('grass', () => {
  const c = makeCanvas(32, 32), ctx = c.getContext('2d');
  noise(ctx, 32, 32, '#5aa83c', 26);
  for (let i = 0; i < 40; i++) px(ctx, (rng() * 32) | 0, (rng() * 32) | 0, 1, 2, rng() < 0.5 ? '#4b9431' : '#74c24c');
  return canvasTexture(c);
});
export const dirtTex = () => cached('dirt', () => {
  const c = makeCanvas(32, 32), ctx = c.getContext('2d');
  noise(ctx, 32, 32, '#a4743f', 30);
  for (let i = 0; i < 30; i++) px(ctx, (rng() * 32) | 0, (rng() * 32) | 0, 2, 1, rng() < 0.5 ? '#8a5e30' : '#c08c52');
  return canvasTexture(c);
});
export const asphaltTex = () => cached('asphalt', () => {
  const c = makeCanvas(32, 32), ctx = c.getContext('2d');
  noise(ctx, 32, 32, '#4a4d55', 14);
  return canvasTexture(c);
});
// One tile = 12 m road width x 12 m length. u = across, v = along.
export const roadTex = () => cached('road', () => {
  const c = makeCanvas(32, 32), ctx = c.getContext('2d');
  noise(ctx, 32, 32, '#4a4d55', 14);
  px(ctx, 1, 0, 1, 32, '#d9d9d0'); px(ctx, 30, 0, 1, 32, '#d9d9d0');
  px(ctx, 15, 0, 1, 20, '#f0c020'); px(ctx, 16, 0, 1, 20, '#f0c020');
  px(ctx, 8, 2, 1, 8, '#c8c8c0'); px(ctx, 23, 18, 1, 8, '#c8c8c0');
  return canvasTexture(c);
});
export const crosswalkTex = () => cached('cross', () => {
  const c = makeCanvas(16, 16), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 16, 16);
  for (let i = 0; i < 16; i += 4) px(ctx, i, 0, 2, 16, '#eeeeea');
  return canvasTexture(c);
});
export const sidewalkTex = () => cached('sidewalk', () => {
  const c = makeCanvas(16, 16), ctx = c.getContext('2d');
  noise(ctx, 16, 16, '#b8b6ae', 12);
  px(ctx, 0, 0, 16, 1, '#9a978f'); px(ctx, 0, 0, 1, 16, '#9a978f');
  return canvasTexture(c);
});
export const plazaTex = () => cached('plaza', () => {
  const c = makeCanvas(16, 16), ctx = c.getContext('2d');
  noise(ctx, 16, 16, '#c9b9a2', 14);
  px(ctx, 0, 0, 16, 1, '#a99a84'); px(ctx, 0, 0, 1, 16, '#a99a84');
  px(ctx, 8, 8, 8, 1, '#a99a84'); px(ctx, 8, 8, 1, 8, '#a99a84');
  return canvasTexture(c);
});
export const woodTex = () => cached('wood', () => {
  const c = makeCanvas(16, 16), ctx = c.getContext('2d');
  noise(ctx, 16, 16, '#8a6038', 20);
  for (let y = 0; y < 16; y += 4) px(ctx, 0, y, 16, 1, '#5e3e22');
  return canvasTexture(c);
});
export const waterTex = () => cached('water', () => {
  const c = makeCanvas(64, 64), ctx = c.getContext('2d');
  noise(ctx, 64, 64, '#1f6fc4', 10);
  for (let i = 0; i < 70; i++) {
    const x = (rng() * 64) | 0, y = (rng() * 64) | 0;
    px(ctx, x, y, 3 + ((rng() * 4) | 0), 1, rng() < 0.6 ? '#4f9ae0' : '#9cd0ff');
  }
  return canvasTexture(c);
});
export const roofTex = () => cached('roof', () => {
  const c = makeCanvas(32, 32), ctx = c.getContext('2d');
  noise(ctx, 32, 32, '#5c5e66', 18);
  px(ctx, 4, 6, 6, 5, '#8d9099'); px(ctx, 5, 7, 4, 3, '#6e7179');
  px(ctx, 20, 18, 8, 6, '#8d9099'); px(ctx, 22, 19, 4, 1, '#3c3e44');
  return canvasTexture(c);
});
export const shingleTex = (col) => cached('sh' + col, () => {
  const c = makeCanvas(16, 16), ctx = c.getContext('2d');
  noise(ctx, 16, 16, col, 16);
  for (let y = 0; y < 16; y += 4) {
    px(ctx, 0, y, 16, 1, shade(col, -0.35));
    for (let x = (y / 4) % 2 ? 2 : 0; x < 16; x += 4) px(ctx, x, y, 1, 4, shade(col, -0.25));
  }
  return canvasTexture(c);
});
export const concreteTex = () => cached('concrete', () => {
  const c = makeCanvas(16, 16), ctx = c.getContext('2d');
  noise(ctx, 16, 16, '#a9a9a6', 14);
  return canvasTexture(c);
});
export const tileFloorTex = (a, b) => cached('tile' + a + b, () => {
  const c = makeCanvas(8, 8), ctx = c.getContext('2d');
  for (let y = 0; y < 8; y += 4) for (let x = 0; x < 8; x += 4) px(ctx, x, y, 4, 4, ((x + y) / 4) % 2 ? a : b);
  return canvasTexture(c);
});

// Facades: returns { map, tileW, tileH } — tileW/H are metres covered by one texture repeat.
const FACADES = {
  glassBlue: { kind: 'glass', wall: '#9fb4c8', glass: '#3a7bd5', hi: '#8ec5ff' },
  glassTeal: { kind: 'glass', wall: '#a8c0bc', glass: '#2e9c9a', hi: '#8fe6dc' },
  glassDark: { kind: 'glass', wall: '#4a5060', glass: '#273349', hi: '#5c7aa6' },
  officeGray: { kind: 'office', wall: '#c9c6bd', glass: '#40607f', hi: '#90b8dc' },
  officeTan: { kind: 'office', wall: '#d8c39a', glass: '#3e5a78', hi: '#88aed0' },
  brickRed: { kind: 'brick', wall: '#a8432f', glass: '#2f4660', hi: '#7ea4c8' },
  brickBrown: { kind: 'brick', wall: '#7a4a30', glass: '#2f4660', hi: '#7ea4c8' },
  brickCream: { kind: 'brick', wall: '#d9c79c', glass: '#2f4660', hi: '#7ea4c8' },
  houseBlue: { kind: 'house', wall: '#4b6fb5', glass: '#2a3a50', hi: '#f6e7a6' },
  houseYellow: { kind: 'house', wall: '#e3c25a', glass: '#2a3a50', hi: '#f6e7a6' },
  houseGreen: { kind: 'house', wall: '#6f9a6a', glass: '#2a3a50', hi: '#f6e7a6' },
  houseRed: { kind: 'house', wall: '#b9574a', glass: '#2a3a50', hi: '#f6e7a6' },
  houseWhite: { kind: 'house', wall: '#e8e4da', glass: '#2a3a50', hi: '#f6e7a6' },
  houseTeal: { kind: 'house', wall: '#4fa3a0', glass: '#2a3a50', hi: '#f6e7a6' },
  warehouse: { kind: 'warehouse', wall: '#3f6f9a', glass: '#2a3a50', hi: '#7aa0c8' },
  garage: { kind: 'garage', wall: '#9c9c98', glass: '#222', hi: '#555' },
};
export const FACADE_NAMES = Object.keys(FACADES);

export function facade(name) {
  return cached('fac' + name, () => {
    const f = FACADES[name];
    const c = makeCanvas(64, 64), ctx = c.getContext('2d');
    let tileW = 16, tileH = 16;
    if (f.kind === 'glass') {
      noise(ctx, 64, 64, f.glass, 18);
      for (let y = 0; y < 64; y += 8) px(ctx, 0, y, 64, 1, f.wall);
      for (let x = 0; x < 64; x += 8) px(ctx, x, 0, 1, 64, f.wall);
      for (let i = 0; i < 10; i++) px(ctx, ((rng() * 8) | 0) * 8 + 1, ((rng() * 8) | 0) * 8 + 1, 7, 7, rng() < 0.5 ? '#f3d98a' : f.hi);
      for (let d = 0; d < 64; d += 16) for (let k = 0; k < 6; k++) px(ctx, (d + k * 2) % 64, (k * 3 + d) % 64, 1, 1, '#ffffff');
      tileW = 16; tileH = 16;
    } else if (f.kind === 'office') {
      noise(ctx, 64, 64, f.wall, 10);
      for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) {
        px(ctx, x + 2, y + 4, 12, 9, f.glass);
        px(ctx, x + 2, y + 4, 12, 1, shade(f.wall, -0.3));
        if (rng() < 0.3) px(ctx, x + 3, y + 5, 10, 7, '#f3d98a');
        else px(ctx, x + 3, y + 5, 3, 3, f.hi);
      }
      tileW = 16; tileH = 16;
    } else if (f.kind === 'brick') {
      noise(ctx, 64, 64, f.wall, 16);
      for (let y = 0; y < 64; y += 2) px(ctx, 0, y, 64, 1, shade(f.wall, -0.12));
      for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) {
        px(ctx, x + 3, y + 3, 10, 10, '#e9e4d8');
        px(ctx, x + 4, y + 4, 8, 8, f.glass);
        px(ctx, x + 4, y + 8, 8, 1, '#e9e4d8'); px(ctx, x + 8, y + 4, 1, 8, '#e9e4d8');
        if (rng() < 0.35) { px(ctx, x + 4, y + 4, 4, 4, '#f3d98a'); px(ctx, x + 9, y + 9, 3, 3, '#f3d98a'); }
        else px(ctx, x + 5, y + 5, 2, 2, f.hi);
        px(ctx, x + 2, y + 13, 12, 1, '#d8d0c0');
      }
      tileW = 16; tileH = 14;
    } else if (f.kind === 'house') {
      noise(ctx, 64, 64, f.wall, 10);
      for (let y = 0; y < 64; y += 3) px(ctx, 0, y, 64, 1, shade(f.wall, -0.15));
      for (let y = 0; y < 64; y += 32) for (let x = 0; x < 64; x += 32) {
        px(ctx, x + 9, y + 9, 14, 14, '#f2efe6');
        px(ctx, x + 11, y + 11, 10, 10, rng() < 0.4 ? f.hi : f.glass);
        px(ctx, x + 16, y + 11, 1, 10, '#f2efe6'); px(ctx, x + 11, y + 16, 10, 1, '#f2efe6');
      }
      tileW = 8; tileH = 6;
    } else if (f.kind === 'warehouse') {
      noise(ctx, 64, 64, f.wall, 10);
      for (let x = 0; x < 64; x += 4) px(ctx, x, 0, 1, 64, shade(f.wall, -0.2));
      px(ctx, 0, 8, 64, 4, '#3a4f66');
      tileW = 16; tileH = 16;
    } else {
      noise(ctx, 64, 64, f.wall, 12);
      for (let y = 0; y < 64; y += 16) { px(ctx, 0, y + 6, 64, 8, '#2c2e33'); px(ctx, 0, y + 14, 64, 2, '#77777a'); }
      for (let x = 0; x < 64; x += 16) for (let y = 0; y < 64; y += 16) { px(ctx, x + 3, y + 9, 6, 3, rng() < 0.5 ? '#c0392b' : '#2e6fbd'); }
      tileW = 16; tileH = 12;
    }
    return { map: canvasTexture(c), tileW, tileH };
  });
}

// Text sign texture (not repeating).
export function signTex(text, { fg = '#fff', bg = '#c0392b', border = '#ffd23f', w = 256, h = 64, font = 'bold 34px "Press Start 2P", monospace', glow = null } = {}) {
  const c = makeCanvas(w, h), ctx = c.getContext('2d');
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); }
  if (border) { ctx.strokeStyle = border; ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6); }
  ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 12; }
  ctx.fillStyle = fg;
  ctx.fillText(text, w / 2, h / 2 + 2, w - 16);
  const t = canvasTexture(c, { repeat: false, linear: true });
  return t;
}

// Flame skull T-shirt graphic (16x16 pixel art) for the player's tee.
export function shirtTex(base, graphic) {
  return cached('shirt' + base + graphic, () => {
    const c = makeCanvas(16, 16), ctx = c.getContext('2d');
    noise(ctx, 16, 16, base, 8);
    if (graphic === 'flame') {
      const F = ['....r...r.......', '...ryr.ryr..r...', '..ryyrryyyrryr..', '..ryyyyyyyyyyr..', '...rywwwwwwyr...', '...rwwwwwwwwr...', '...wwkkwwkkww...', '...wwkkwwkkww...', '...wwwwkkwwww...', '....wwwwwwww....', '.....wkwkwkw....', '.....wwwwwww....'];
      const col = { r: '#e0391e', y: '#ffc21a', w: '#fafafa', k: '#1b1b1b' };
      F.forEach((row, y) => [...row].forEach((ch, x) => { if (col[ch]) px(ctx, x, y + 2, 1, 1, col[ch]); }));
    } else if (graphic === 'star') {
      const S = ['.......y........', '......yyy.......', '..yyyyyyyyyyy...', '...yyyyyyyyy....', '....yyyyyyy.....', '....yyy.yyy.....', '...yy.....yy....'];
      S.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'y') px(ctx, x, y + 4, 1, 1, '#ffcf33'); }));
    } else if (graphic === 'orca') { // Seattle Orcas crest: an orca leaping over a teal stripe
      px(ctx, 0, 10, 16, 2, '#19b5a5');
      const O = ['.........k......', '........kk......', '..kkkkkkkkkk....', '.kkwkkkkkkkkk...', 'kkkkkkkkkkkkkk.k', '.wwwwwwkkkkkkkkk', '..wwwwwwww.k..k.'];
      O.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'k') px(ctx, x, y + 2, 1, 1, '#111418'); if (ch === 'w') px(ctx, x, y + 2, 1, 1, '#f4f4f4'); }));
    } else if (graphic === 'beaver') { // Portland Beavers: brown chest band + white "PB"
      px(ctx, 0, 5, 16, 6, '#5a3a1e');
      const B = ['www..www.', 'w.w..w.w.', 'www..www.', 'w....w.w.', 'w....www.'];
      B.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'w') px(ctx, x + 4, y + 5, 1, 1, '#ffffff'); }));
    } else if (graphic === 'ref') { // referee stripes
      for (let x = 0; x < 16; x += 4) px(ctx, x, 0, 2, 16, '#f4f4f4');
    } else if (graphic === 'bolt') {
      const L = ['.......yy.', '......yy..', '.....yy...', '....yyyyy.', '......yy..', '.....yy...', '....yy....'];
      L.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'y') px(ctx, x + 2, y + 3, 1, 1, '#ffd23f'); }));
    } else if (graphic === 'needle') { // Space Needle silhouette
      const N = ['.......w........', '.......w........', '....wwwwwww.....', '.....wwwww......', '......w.w.......', '......w.w.......', '.....w...w......', '....w.....w.....'];
      N.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'w') px(ctx, x, y + 3, 1, 1, '#f4f4f4'); }));
    } else if (graphic === 'drop') { // golden raindrop
      const D = ['....y...', '...yyy..', '..yyyyy.', '.yyywyyy', '.yyyyyyy', '..yyyyy.'];
      D.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'y') px(ctx, x + 4, y + 4, 1, 1, '#ffc21a'); if (ch === 'w') px(ctx, x + 4, y + 4, 1, 1, '#fff8d0'); }));
    } else if (graphic === 'checker') { // racing checkers
      for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) px(ctx, x * 2, 6 + y * 1, 2, 1, (x + y) % 2 ? '#111418' : '#f4f4f4');
    } else if (graphic === 'stripe') {
      px(ctx, 0, 6, 16, 2, '#ffffff'); px(ctx, 0, 9, 16, 1, '#1b1b1b');
    } else if (graphic === 'heart') {
      const H = ['..rr..rr..', '.rrrrrrrr.', '.rrrrrrrr.', '..rrrrrr..', '...rrrr...', '....rr....'];
      H.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'r') px(ctx, x + 3, y + 4, 1, 1, '#e8344e'); }));
    }
    return canvasTexture(c, { repeat: false });
  });
}

// Generic flat-color pixel noise texture.
export function noiseTex(col, amt = 14) {
  return cached('noise' + col + amt, () => {
    const c = makeCanvas(16, 16), ctx = c.getContext('2d');
    noise(ctx, 16, 16, col, amt);
    return canvasTexture(c);
  });
}

// Tire with knobby tread.
export const tireTex = () => cached('tire', () => {
  const c = makeCanvas(16, 16), ctx = c.getContext('2d');
  noise(ctx, 16, 16, '#232326', 10);
  for (let x = 0; x < 16; x += 4) px(ctx, x, 0, 2, 16, '#3a3a3e');
  return canvasTexture(c);
});
