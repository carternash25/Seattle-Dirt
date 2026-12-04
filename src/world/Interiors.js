// Enterable buildings: Tony's Burritos (restaurant job) and Rain City Moto (dealership).
// Roofs are separate meshes that hide while the player is inside (cutaway view).
import * as THREE from 'three';
import { landHeight } from './layout.js';
import { toon, toonMap, glow, boxMesh } from './materials.js';
import * as T from './textures.js';
import { ASSET } from '../core/utils.js';

export const INGREDIENTS = [
  { id: 'rice', name: 'Cilantro Rice', color: '#f4f1e4', key: '1' },
  { id: 'blackbeans', name: 'Black Beans', color: '#2a1f2e', key: '2' },
  { id: 'pintobeans', name: 'Pinto Beans', color: '#a5553a', key: '3' },
  { id: 'chicken', name: 'Chicken', color: '#d9a35a', key: '4' },
  { id: 'beef', name: 'Beef', color: '#6b3a22', key: '5' },
  { id: 'cheese', name: 'Cheese', color: '#f5b72a', key: '6' },
  { id: 'lettuce', name: 'Lettuce', color: '#7cc84a', key: '7' },
  { id: 'pico', name: 'Pico de Gallo', color: '#e2412f', key: '8' },
  { id: 'salsa', name: 'Hot Salsa', color: '#c0281c', key: '9' },
  { id: 'verde', name: 'Salsa Verde', color: '#9ab63a', key: '0' },
  { id: 'sourcream', name: 'Sour Cream', color: '#f8f8f4', key: '-' },
  { id: 'guac', name: 'Guacamole', color: '#86c440', key: '=' },
];

function wall(wb, x0, z0, x1, z1, y, h, mat) {
  wb.box((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, h, z1 - z0, mat, { collide: true });
}

export function buildRestaurant(wb) {
  const ox = -86, oz = -23, W = 24, D = 22;
  const x0 = ox - W / 2, x1 = ox + W / 2, z0 = oz - D / 2, z1 = oz + D / 2;
  const y = landHeight(ox, oz);
  const b = wb.blocks.find((k) => k.key === '-110,-60');
  wb.patch(b.ix0, b.iz0, b.ix1, b.iz1, wb.M.plaza, 0.06, { uvFn: (x, z) => [x / 4, z / 4] });
  const brick = toonMap(T.facade('brickRed').map);
  const H = 5, t = 0.5;
  wall(wb, x0, z0, x1, z0 + t, y, H, brick); // back
  wall(wb, x0, z0, x0 + t, z1, y, H, brick); // west
  wall(wb, x1 - t, z0, x1, z1, y, H, brick); // east
  // front with door gap and windows
  wall(wb, x0, z1 - t, ox - 1.6, z1, y, 1, brick);
  wall(wb, ox + 1.6, z1 - t, x1, z1, y, 1, brick);
  const glassMat = toon('#9fd0e8', { transparent: true, opacity: 0.35 });
  wb.box((x0 + ox - 1.6) / 2, y + 1, z1 - t / 2, ox - 1.6 - x0, 2.6, 0.12, glassMat, { collide: true, top: y + H });
  wb.box((ox + 1.6 + x1) / 2, y + 1, z1 - t / 2, x1 - ox - 1.6, 2.6, 0.12, glassMat, { collide: true, top: y + H });
  wb.box((x0 + ox - 1.6) / 2, y + 3.6, z1 - t / 2, ox - 1.6 - x0, 1.4, t, brick);
  wb.box((ox + 1.6 + x1) / 2, y + 3.6, z1 - t / 2, x1 - ox - 1.6, 1.4, t, brick);
  wb.box(ox, y + 3, z1 - t / 2, 3.2, 2, t, brick);
  wb.footprints.push({ x0, z0, x1, z1, h: H, color: '#d8282a', special: 'restaurant' });
  // floor
  wb.patch(x0 + t, z0 + t, x1 - t, z1 - t, toonMap(T.tileFloorTex('#c94a32', '#f1e3c8')), 0.1, { step: 6, uvFn: (x, z) => [x / 2, z / 2] });
  // roof (dynamic so it can hide)
  const roof = new THREE.Group();
  roof.add(boxMesh(W + 0.6, 0.5, D + 0.6, wb.M.roof, ox, y + H + 0.25, oz));
  roof.add(boxMesh(W + 0.8, 0.8, 0.4, toon('#c0392b'), ox, y + H + 0.6, z1 + 0.1));
  wb.group.add(roof);
  // awning + sign
  const awnC = T.makeCanvas(16, 4), ac = awnC.getContext('2d');
  for (let i = 0; i < 16; i += 2) { ac.fillStyle = i % 4 ? '#ffd23f' : '#d8282a'; ac.fillRect(i, 0, 2, 4); }
  wb.box(ox, y + 2.9, z1 + 0.9, W - 2, 0.3, 1.8, toonMap(T.canvasTexture(awnC)));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.6), new THREE.MeshBasicMaterial({ map: T.signTex("TONY'S BURRITOS", { bg: '#d8282a', border: '#ffd23f', w: 448, h: 80, font: 'bold 34px "Press Start 2P", monospace' }) }));
  sign.position.set(ox, y + 4.2, z1 + 0.06);
  wb.group.add(sign);
  roof.add(sign);
  // patio
  for (const dx of [-8, 8]) { wb.box(ox + dx, y, z1 + 2.3, 1.1, 0.75, 1.1, wb.M.wood, { collide: true }); wb.box(ox + dx, y + 0.75, z1 + 2.3, 0.1, 1.4, 0.1, wb.M.white); wb.box(ox + dx, y + 2.1, z1 + 2.3, 2.2, 0.15, 2.2, toon('#d8282a')); }

  // --- interior (local coords: +z = front/door) ---
  const L = (lx, lz) => [ox + lx, oz + lz];
  const counterZ = -1;
  const zig = T.makeCanvas(16, 8), zc = zig.getContext('2d');
  zc.fillStyle = '#c0392b'; zc.fillRect(0, 0, 16, 8);
  zc.fillStyle = '#ffd23f';
  for (let x = 0; x < 16; x++) zc.fillRect(x, 3 + Math.abs((x % 4) - 2) - 1, 1, 2);
  const counterMat = toonMap(T.canvasTexture(zig));
  const [cx0] = L(-10, 0), [cx1] = L(6, 0);
  const cz = oz + counterZ;
  wb.box((cx0 + cx1) / 2, y, cz, cx1 - cx0, 1.05, 1.2, counterMat, { collide: true });
  wb.box((cx0 + cx1) / 2, y + 1.05, cz, cx1 - cx0 + 0.1, 0.08, 1.3, wb.M.wood);
  wb.box((cx0 + cx1) / 2 - 2, y + 1.6, cz + 0.4, 12.5, 0.05, 0.6, toon('#cfe9f5', { transparent: true, opacity: 0.4 }));
  // ingredient pans
  const pans = [];
  const steel = toon('#b8bcc4');
  INGREDIENTS.forEach((ing, i) => {
    const px = ox - 8.5 + i * 0.95;
    wb.box(px, y + 1.08, cz, 0.82, 0.1, 0.62, steel);
    wb.box(px, y + 1.15, cz, 0.7, 0.07, 0.5, toon(ing.color));
    pans.push({ id: ing.id, x: px, z: cz });
  });
  const tortillaX = ox - 9.5;
  wb.box(tortillaX, y + 1.08, cz, 0.8, 0.35, 0.7, toon('#9aa0aa'));
  wb.box(tortillaX, y + 1.43, cz, 0.6, 0.05, 0.6, toon('#f1d9a0'));
  const wrapX = ox + 3.0, drinkX = ox + 4.1, registerX = ox + 5.3;
  wb.box(wrapX, y + 1.08, cz, 0.9, 0.25, 0.7, toon('#d0d4da'));
  wb.box(drinkX, y + 1.08, cz - 0.2, 0.8, 1.0, 0.5, toon('#d8282a'));
  wb.box(registerX, y + 1.08, cz, 0.7, 0.35, 0.5, wb.M.black);
  wb.box(registerX, y + 1.43, cz - 0.1, 0.6, 0.4, 0.06, glow('#7dff6b', 0.6));
  // kitchen along the back wall
  const [kx] = L(0, 0), kz = z0 + 1.2;
  wb.box(kx - 6, y, kz, 3, 1, 1.4, steel, { collide: true });
  wb.box(kx - 6, y + 1, kz, 2.8, 0.1, 1.3, wb.M.black);
  wb.box(kx - 1.5, y, kz, 2, 2.3, 1.2, toon('#cfd3da'), { collide: true });
  wb.box(kx + 2.5, y, kz, 3, 2.2, 1, steel, { collide: true });
  wb.box(kx + 7, y, kz, 2.4, 2.2, 1.2, toon('#3a7bd5'), { collide: true });
  wb.box(kx + 7, y + 0.3, kz + 0.61, 2, 1.6, 0.02, glow('#bfe6ff', 0.4));
  // menu boards with the food art from the reference sheet
  const loader = new THREE.TextureLoader();
  ['burrito', 'bowl', 'tacos', 'nachos'].forEach((n, i) => {
    const tex = loader.load(ASSET('food/' + n + '.png'));
    tex.colorSpace = THREE.SRGBColorSpace;
    const frame = boxMesh(2.4, 1.6, 0.1, toon('#1d1e22'), ox - 6 + i * 4, y + 3.6, z0 + 0.6);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.35), new THREE.MeshBasicMaterial({ map: tex }));
    pic.position.set(ox - 6 + i * 4, y + 3.6, z0 + 0.66);
    wb.group.add(frame, pic);
  });
  // seating
  const seats = [];
  const chairMat = toon('#d8282a');
  for (const [lx, lz] of [[-8, 5], [-4, 5], [-8, 8.5], [-4, 8.5], [4, 5.5], [8, 5.5], [4, 9], [8, 9]]) {
    const [tx, tz] = L(lx, lz);
    wb.box(tx, y, tz, 1.2, 0.75, 1.2, wb.M.wood, { collide: true });
    wb.box(tx, y + 0.75, tz, 0.3, 0.3, 0.3, toon('#3f9a3a'));
    for (const s of [-1, 1]) {
      wb.box(tx + s * 1.0, y, tz, 0.5, 0.45, 0.5, chairMat);
      wb.box(tx + s * 1.25, y + 0.45, tz, 0.08, 0.6, 0.5, chairMat);
      seats.push({ x: tx + s * 1.0, z: tz, y, rot: s > 0 ? -Math.PI / 2 : Math.PI / 2, taken: false });
    }
  }
  for (const [lx, lz] of [[-11, 10], [11, 10], [-11, -10]]) { const [px, pz] = L(lx, lz); wb.prop('planter', px, pz, 0, { collide: 0.7, h: 1 }); }
  const pendant = glow('#ffd88a', 1.1);
  for (let i = -2; i <= 2; i++) { wb.box(ox + i * 3.2 - 2, y + 4.3, cz, 0.05, 0.7, 0.05, wb.M.black); wb.box(ox + i * 3.2 - 2, y + 4.0, cz, 0.5, 0.3, 0.5, pendant); }

  return {
    ox, oz, y, x0, x1, z0, z1, roof, pans, seats,
    tortillaX, wrapX, drinkX, registerX, counterZ: cz,
    workZ: cz - 1.3,
    queue: [L(-6, 1.0), L(-2, 1.0), L(2, 1.0)].map(([x, z]) => ({ x, z })),
    door: { x: ox, z: z1 + 1.5 }, doorInside: { x: ox, z: z1 - 1.5 },
    station: { x: ox - 2, z: cz - 1.3 },
    tony: { x: ox + 8.5, z: cz - 1.6 },
    inside(px, pz) { return px > x0 && px < x1 && pz > z0 && pz < z1; },
  };
}

export function buildDealership(wb) {
  const ox = 160, oz = 87, W = 36, D = 26;
  const x0 = ox - W / 2, x1 = ox + W / 2, z0 = oz - D / 2, z1 = oz + D / 2;
  const y = landHeight(ox, oz);
  const b = wb.blocks.find((k) => k.key === '130,60');
  wb.patch(b.ix0, b.iz0, b.ix1, b.iz1, wb.M.concrete, 0.06, { uvFn: (x, z) => [x / 4, z / 4] });
  const dark = toonMap(T.facade('glassDark').map), H = 6, t = 0.5;
  const red = toon('#d8282a');
  wall(wb, x0, z1 - t, x1, z1, y, H, dark);
  wall(wb, x0, z0, x0 + t, z1, y, H, dark);
  wall(wb, x1 - t, z0, x1, z1, y, H, dark);
  const glass = toon('#9fd0e8', { transparent: true, opacity: 0.3 });
  wb.box((x0 + ox - 2) / 2, y, z0 + t / 2, ox - 2 - x0, 4.6, 0.12, glass, { collide: true, top: y + H });
  wb.box((ox + 2 + x1) / 2, y, z0 + t / 2, x1 - ox - 2, 4.6, 0.12, glass, { collide: true, top: y + H });
  wb.box(ox, y + 4.6, z0 + t / 2, W, 1.4, t, red);
  for (let x = x0; x <= x1; x += 6) wb.box(x, y, z0 + t / 2, 0.3, 4.6, 0.3, wb.M.black);
  wb.patch(x0 + t, z0 + t, x1 - t, z1 - t, toonMap(T.tileFloorTex('#d8d8d4', '#c4c6cc')), 0.1, { step: 6, uvFn: (x, z) => [x / 3, z / 3] });
  wb.footprints.push({ x0, z0, x1, z1, h: H, color: '#d8282a', special: 'dealership' });
  const roof = new THREE.Group();
  roof.add(boxMesh(W + 0.6, 0.5, D + 0.6, wb.M.roof, ox, y + H + 0.25, oz));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.2), new THREE.MeshBasicMaterial({ map: T.signTex('RAIN CITY MOTO', { bg: '#1d1e22', border: '#ff6a1a', fg: '#ffffff', w: 512, h: 80, font: 'bold 36px "Press Start 2P", monospace' }) }));
  sign.position.set(ox, y + 7.6, z0 - 0.05); sign.rotation.y = Math.PI;
  roof.add(sign);
  roof.add(boxMesh(14.4, 2.6, 0.3, wb.M.black, ox, y + 7.6, z0 + 0.12));
  wb.group.add(roof);
  // podiums for the display bikes
  const podiums = [];
  const podMat = toon('#2c2e33'), ringMat = glow('#ff9a3a', 0.9);
  for (const [lx, lz] of [[-11, -4], [0, -4], [11, -4], [-11, 6], [0, 6], [11, 6]]) {
    const px = ox + lx, pz = oz + lz;
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.4, 0.35, 16), podMat);
    pod.position.set(px, y + 0.175, pz); wb.group.add(pod);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.05, 4, 24), ringMat);
    ring.rotation.x = Math.PI / 2; ring.position.set(px, y + 0.3, pz); wb.group.add(ring);
    wb.col.boxC(px, pz, 3.4, 3.4, y + 0.35);
    podiums.push({ x: px, z: pz, y: y + 0.35, mesh: pod });
  }
  // counter, lounge, parts shelves, posters
  wb.box(173, y, 96.6, 8, 1.1, 1.2, toon('#a0683a'), { collide: true });
  wb.box(171, y + 1.1, 96.6, 0.6, 0.45, 0.4, wb.M.black);
  for (const [x, z] of [[146, 95], [150, 98]]) wb.box(x, y, z, 3, 0.8, 1.3, toon('#8a4a2a'), { collide: true });
  wb.box(148, y, 92, 2, 0.5, 1.2, wb.M.wood, { collide: true });
  for (let i = 0; i < 3; i++) {
    wb.box(x1 - 1.2, y, 78 + i * 5, 1.2, 3.2, 4, toon('#3a3d44'), { collide: true });
    for (let k = 0; k < 3; k++) wb.box(x1 - 1.4, y + 0.8 + k * 0.9, 78 + i * 5, 0.9, 0.5, 3.6, toon(['#d8282a', '#2c6fbb', '#ffd23f'][(i + k) % 3]));
  }
  const posters = [['DIRT', '#ff6a1a'], ['JUMP', '#3ee0ff'], ['RIDE', '#7dff6b']];
  posters.forEach(([txt, col], i) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.6), new THREE.MeshBasicMaterial({ map: T.signTex(txt, { bg: '#1d1e22', border: col, fg: col, w: 160, h: 104, font: 'bold 30px "Press Start 2P", monospace' }) }));
    p.position.set(ox - 10 + i * 10, y + 3.4, z1 - 0.56); p.rotation.y = Math.PI; wb.group.add(p);
  });
  return {
    ox, oz, y, x0, x1, z0, z1, roof, podiums,
    counter: { x: 173, z: 95.4 }, dealer: { x: 173, z: 98.2 },
    spawn: { x: 152, z: 70.5, yaw: -Math.PI / 2 },
    door: { x: ox, z: z0 - 1.5 },
    inside(px, pz) { return px > x0 && px < x1 && pz > z0 && pz < z1; },
  };
}
