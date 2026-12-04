// Hand-built landmarks and special blocks: Space Needle, Great Wheel, Pike Place Market,
// bridges, stadium, dirt park, piers, ferry, home, gas station, garage, etc.
import * as THREE from 'three';
import { landHeight, CANAL, SHORE_X, DIRT_PARK, POIS } from './layout.js';
import { toon, toonMap, glow, beamMesh, boxMesh, StaticBatch } from './materials.js';
import * as T from './textures.js';
import { rand, pick } from '../core/utils.js';
import { buildRestaurant, buildDealership } from './Interiors.js';
import { gableGeometry } from './WorldBuilder.js';

export function buildLandmarks(wb) {
  spaceNeedle(wb);
  museum(wb);
  pikePlace(wb);
  wb.restaurant = buildRestaurant(wb);
  wb.dealership = buildDealership(wb);
  garage(wb);
  gasStation(wb);
  mechanic(wb);
  park(wb);
  home(wb);
  stadium(wb);
  boutique(wb);
  dirtPark(wb);
  bridges(wb);
  waterfrontLandmarks(wb);
  northShore(wb);
  boats(wb);
  billboards(wb);
}

/**
 * Big roadside billboards showing the project's own concept art
 * (public/assets/billboards — cropped/downscaled from public/references).
 */
const _loader = new THREE.TextureLoader();
function billboard(wb, x, z, rot, img, w, h, lift, frameColor = '#1d1e22') {
  const y = landHeight(x, z);
  const g = new THREE.Group();
  const tex = _loader.load('public/assets/billboards/' + img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const metal = toon('#3a3d44'), frame = toon(frameColor);
  // posts
  for (const px of w > 6 ? [-w * 0.3, w * 0.3] : [0]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, lift + h / 2, 0.5), metal);
    post.position.set(px, (lift + h / 2) / 2, -0.35); post.castShadow = true; g.add(post);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(1, 0.4, 1), toon('#9a958c'));
    foot.position.set(px, 0.2, -0.35); g.add(foot);
  }
  // frame + art (both sides show the art)
  const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, h + 0.6, 0.35), frame);
  back.position.set(0, lift + h / 2, -0.35); back.castShadow = true; g.add(back);
  const artM = new THREE.MeshBasicMaterial({ map: tex });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), artM);
  front.position.set(0, lift + h / 2, -0.16); g.add(front);
  const rear = front.clone(); rear.rotation.y = Math.PI; rear.position.z = -0.54; g.add(rear);
  // catwalk + spotlights
  const walk = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 0.9), metal);
  walk.position.set(0, lift - 0.1, 0.1); g.add(walk);
  for (let i = 0; i < 3; i++) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.35), glow('#fff2c0', 1.2));
    lamp.position.set(-w / 3 + (i * w) / 3, lift + h + 0.55, 0.3); g.add(lamp);
  }
  g.position.set(x, y, z); g.rotation.y = rot;
  wb.group.add(g);
  // posts collide
  const c = Math.cos(rot), s = Math.sin(rot);
  for (const px of w > 6 ? [-w * 0.3, w * 0.3] : [0]) wb.col.boxC(x + px * c - 0.35 * s, z - px * s - 0.35 * c, 0.6, 0.6, y + lift + h);
}
function billboards(wb) {
  billboard(wb, 40, 129.6, Math.PI, 'billboard-crew.jpg', 14, 6.3, 4.5, '#0b3d5c'); // Hilltop Park, facing Yesler Way
  billboard(wb, 292, -130.5, 0, 'billboard-bike.jpg', 12, 6.75, 4.5, '#ffd23f'); // Cascade Dirt Park, facing Bell St
  billboard(wb, -172.5, 92, Math.PI / 2, 'billboard-skyline.jpg', 12, 6.75, 4.5, '#19b5a5'); // waterfront, facing Alaskan Way
  billboard(wb, 79, 190.5, Math.PI, 'poster-jax.jpg', 2.4, 6.2, 0.6, '#d8282a'); // poster in your front yard
}

/** Wedge/ramp mesh + collision. h0 at min edge, h1 at max edge along axis. */
export function rampVol(wb, minX, maxX, minZ, maxZ, h0, h1, axis, mat, base) {
  const b = base !== undefined ? base : landHeight((minX + maxX) / 2, (minZ + maxZ) / 2);
  const w = maxX - minX, d = maxZ - minZ;
  const g = new THREE.BoxGeometry(w, 1, d, 1, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const lx = p.getX(i), ly = p.getY(i), lz = p.getZ(i);
    const t = axis === 'x' ? (lx + w / 2) / w : (lz + d / 2) / d;
    p.setY(i, ly > 0 ? b + h0 + (h1 - h0) * t : b - 1.5);
  }
  g.computeVertexNormals();
  wb.batch.add(g, mat, new THREE.Matrix4().makeTranslation((minX + maxX) / 2, 0, (minZ + maxZ) / 2));
  g.dispose();
  return wb.col.ramp(minX, maxX, minZ, maxZ, b, h0, h1, axis);
}
function cyl(rt, rb, h, mat, seg = 12) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); }

function spaceNeedle(wb) {
  const P = POIS.spaceNeedle, y0 = landHeight(P.x, P.z);
  const b = wb.blocks.find((k) => k.key === '10,-240');
  wb.patch(b.ix0, b.iz0, b.ix1, b.iz1, wb.M.plaza, 0.06, { uvFn: (x, z) => [x / 4, z / 4] });
  const g = new THREE.Group();
  g.position.set(P.x, y0, P.z);
  const white = toon('#f1efe8'), gray = toon('#8f949c'), orange = toon('#f28c28'), glass = toonMap(T.facade('glassBlue').map);
  const legR = 0.55;
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    for (const s of [-0.16, 0.16]) {
      const base = new THREE.Vector3(Math.cos(a + s) * 9, 0, Math.sin(a + s) * 9);
      const waist = new THREE.Vector3(Math.cos(a + s * 2) * 2.4, 42, Math.sin(a + s * 2) * 2.4);
      const top = new THREE.Vector3(Math.cos(a + s * 0.6) * 6.5, 73, Math.sin(a + s * 0.6) * 6.5);
      g.add(beamMesh(base, waist, legR, white, 6));
      g.add(beamMesh(waist, top, legR * 0.85, white, 6));
    }
    wb.col.boxC(P.x + Math.cos(a) * 9, P.z + Math.sin(a) * 9, 2.6, 2.6, y0 + 6);
  }
  const core = cyl(1.4, 1.6, 80, gray, 8); core.position.y = 40; g.add(core);
  const waistRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.5, 6, 12), orange); waistRing.rotation.x = Math.PI / 2; waistRing.position.y = 42; g.add(waistRing);
  const under = cyl(13, 6, 5, white, 16); under.position.y = 75.5; g.add(under);
  const deck = cyl(13.5, 13.5, 3, glass, 16); deck.position.y = 79.5; g.add(deck);
  const halo = cyl(14.8, 14.8, 0.8, orange, 16); halo.position.y = 81.4; g.add(halo);
  const top = cyl(3, 12, 6, white, 16); top.position.y = 84.8; g.add(top);
  const spire = cyl(0.3, 0.5, 16, gray, 6); spire.position.y = 95.8; g.add(spire);
  const tip = cyl(0, 0.6, 1.5, glow('#ff3030', 2), 6); tip.position.y = 104.5; g.add(tip);
  wb.batch.addObject(g);
  wb.col.boxC(P.x, P.z, 3.4, 3.4, y0 + 80);
  // walkable observation deck (top of the halo) — reached by the elevator
  wb.needleDeckY = y0 + 81.8;
  wb.col.boxC(P.x, P.z, 20, 20, wb.needleDeckY, { bottom: y0 + 77, noCamera: true });
  wb.needleBase = { x: P.x, z: P.z + 3.2, y: y0 };
  // fountain + benches
  for (let i = 0; i < 6; i++) { const a = i * 1.05; wb.bench(P.x + Math.cos(a) * 17, P.z + Math.sin(a) * 17, -a - Math.PI / 2); }
  for (let i = 0; i < 8; i++) wb.tree(rand(wb.rng, b.ix0 + 2, b.ix1 - 2), b.iz0 + 2 + (i % 2) * 38, 'blossom');
  wb.footprints.push({ x0: P.x - 6, z0: P.z - 6, x1: P.x + 6, z1: P.z + 6, h: 100, color: '#dfe6f0', round: true });
}

function museum(wb) {
  const P = POIS.popMuseum, y0 = landHeight(P.x, P.z);
  const b = wb.blocks.find((k) => k.key === '70,-240');
  wb.patch(b.ix0, b.iz0, b.ix1, b.iz1, wb.M.grassPatch, 0.05, { uvFn: (x, z) => [x / 6, z / 6] });
  const g = new THREE.Group(); g.position.set(P.x, y0, P.z);
  const cols = ['#d8282a', '#2c6fbb', '#8e44ad', '#e0a526', '#c0c4cc'];
  const blobs = [[-5, 5, -3, 8], [5, 6, 2, 9], [0, 4, 7, 6], [-7, 3, 6, 5], [8, 4, -6, 6]];
  blobs.forEach(([x, y, z, r], i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), toon(cols[i]));
    m.position.set(x, y, z); m.scale.set(1, 0.75, 1); g.add(m);
  });
  wb.batch.addObject(g);
  wb.col.boxC(P.x, P.z, 26, 22, y0 + 10);
  wb.footprints.push({ x0: P.x - 13, z0: P.z - 11, x1: P.x + 13, z1: P.z + 11, h: 10, color: '#b05aa8' });
  for (let i = 0; i < 6; i++) wb.tree(b.ix0 + 3 + i * 7, b.iz1 - 3, 'oak');
}

function pikePlace(wb) {
  const b = wb.blocks.find((k) => k.key === '-110,-120');
  wb.patch(b.ix0, b.iz0, b.ix1, b.iz1, wb.M.plaza, 0.06, { uvFn: (x, z) => [x / 4, z / 4] });
  // the main arcade is a walk-in hall now (stalls + vendors live in market/PikeMarket.js)
  const res = marketHall(wb);
  // open-air arcade along 1st Ave with a green canopy
  const green = toon('#2e7d4f');
  wb.box(-98.5, res.ground + 4, -91, 5.6, 0.4, 40, green);
  for (let z = -110; z <= -72; z += 6) { wb.box(-101, res.ground, z, 0.3, 4, 0.3, green, { collide: true }); }
  const produce = ['#e74c3c', '#f39c12', '#27ae60', '#f1c40f', '#8e44ad', '#d35400'];
  // outdoor produce tables under the arcade (gaps left at the three side doors)
  for (let z = -108; z < -73; z += 3.2) {
    if ([-104, -94, -84].some((d) => Math.abs(z - d) < 2.6)) continue;
    wb.box(-97.3, res.ground, z, 1.0, 0.9, 2.6, wb.M.wood, { collide: true });
    wb.box(-97.3, res.ground + 0.9, z, 0.9, 0.25, 2.4, toon(produce[Math.floor((z + 108) / 3.2) % produce.length]));
  }
  // ice table out front + a big fish sign
  wb.box(-97.3, res.ground + 0.9, -76, 0.9, 0.2, 2.4, toon('#dff4ff'));
  const fish = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.6), new THREE.MeshBasicMaterial({ map: T.signTex('FRESH FISH', { bg: '#1f5fa8', border: '#ffffff', fg: '#ffffff', w: 256, h: 96, font: 'bold 28px "Press Start 2P", monospace' }) }));
  fish.position.set(-96.05, res.ground + 5.4, -76); fish.rotation.y = -Math.PI / 2;
  wb.group.add(fish);
  // iconic neon sign + clock facing down Pike St
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(13, 3.2), new THREE.MeshBasicMaterial({ map: T.signTex('PUBLIC MARKET', { bg: '#14161c', border: '#2e7d4f', fg: '#ff2a3a', glow: '#ff4d5d', w: 512, h: 128, font: 'bold 50px "Press Start 2P", monospace' }), side: THREE.DoubleSide }));
  sign.position.set(-89, res.top + 2.6, -70.9);
  wb.group.add(sign);
  const sign2 = sign.clone(); sign2.material = sign.material.clone(); sign2.material.map = T.signTex('CENTER', { bg: '#14161c', border: '#2e7d4f', fg: '#ff2a3a', glow: '#ff4d5d', w: 512, h: 128, font: 'bold 50px "Press Start 2P", monospace' });
  sign2.scale.set(0.6, 0.6, 1); sign2.position.set(-89, res.top + 0.6, -70.9); wb.group.add(sign2);
  for (const x of [-95, -83]) wb.box(x, res.top, -71.2, 0.3, 4.5, 0.3, green);
  const clockC = T.makeCanvas(64, 64), ctx = clockC.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(32, 32, 30, 0, 7); ctx.fill();
  ctx.strokeStyle = '#d8282a'; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(32, 32); ctx.lineTo(32, 12); ctx.moveTo(32, 32); ctx.lineTo(46, 36); ctx.stroke();
  const clock = new THREE.Mesh(new THREE.CircleGeometry(1.6, 16), new THREE.MeshBasicMaterial({ map: T.canvasTexture(clockC, { repeat: false }) }));
  clock.position.set(-80.5, res.top + 2.6, -70.85); wb.group.add(clock);
  // other market buildings + alley
  wb.building(-78, -111, -59, -96, 12, 'brickRed', { color: '#a8432f' });
  wb.building(-78, -88, -59, -71, 9, 'brickBrown', { color: '#7a4a30' });
  for (let i = 0; i < 4; i++) wb.prop('crate', -80 + i * 0.3, -92 + i * 1.1, i, { collide: 0.45, h: 0.9 });
  wb.prop('trash', -64, -92, 0, { collide: 0.3, h: 1 });
  if (b.ring) for (const z of [-104, -94, -84, -76]) b.ring.doors.push({ x: -99, z });
  wb.marketStalls = { x: -98, z0: -108, z1: -73 };
}

// Pike Place main arcade as an enterable shell: brick walls with three side doors onto
// the 1st Ave arcade, big entrances at both ends (Pike St + north), a tiled floor and a
// roof that hides while the player is inside.
function marketHall(wb) {
  const x0 = -96, x1 = -82, z0 = -111, z1 = -71, H = 10, t = 0.5;
  const hs = [landHeight(x0, z0), landHeight(x1, z0), landHeight(x0, z1), landHeight(x1, z1)];
  const ground = Math.max(...hs), base = Math.min(...hs) - 1.5, top = ground + H;
  const brick = toonMap(T.facade('brickCream').map);
  const piece = (ax, bx, az, bz) => { if (bx - ax > 0.05 && bz - az > 0.05) wb.box((ax + bx) / 2, base, (az + bz) / 2, bx - ax, top - base, bz - az, brick, { collide: true, top }); };
  const lintel = (ax, bx, az, bz) => wb.box((ax + bx) / 2, ground + 3.2, (az + bz) / 2, bx - ax, top - ground - 3.2, bz - az, brick);
  // west wall (1st Ave) with three doors
  const doors = [-104, -94, -84], dh = 1.3;
  let zc = z0;
  for (const d of doors) { piece(x0, x0 + t, zc, d - dh); lintel(x0, x0 + t, d - dh, d + dh); zc = d + dh; }
  piece(x0, x0 + t, zc, z1);
  piece(x1 - t, x1, z0, z1); // east wall
  for (const [za, zb] of [[z0, z0 + t], [z1 - t, z1]]) { piece(x0 + t, -89 - 1.8, za, zb); piece(-89 + 1.8, x1 - t, za, zb); lintel(-89 - 1.8, -89 + 1.8, za, zb); }
  wb.footprints.push({ x0, z0, x1, z1, h: H, color: '#d9c79c' });
  // plain painted-brick skin on the inside faces (the outside keeps its windows)
  const inner = toon('#cdb88e'), sh = 7.5, e = 0.03;
  const skin = (ax, bx, az, bz) => wb.box((ax + bx) / 2, ground, (az + bz) / 2, bx - ax, sh, bz - az, inner);
  zc = z0 + t;
  for (const d of doors) { skin(x0 + t, x0 + t + e, zc, d - dh); zc = d + dh; }
  skin(x0 + t, x0 + t + e, zc, z1 - t);
  skin(x1 - t - e, x1 - t, z0 + t, z1 - t);
  for (const za of [z0 + t, z1 - t - e]) { skin(x0 + t, -89 - 1.8, za, za + e); skin(-89 + 1.8, x1 - t, za, za + e); }
  wb.patch(x0 + t, z0 + t, x1 - t, z1 - t, toonMap(T.tileFloorTex('#7a5636', '#94704a')), 0.1, { step: 6, uvFn: (x, z) => [x / 2, z / 2] });
  // hanging market lights + green steel trusses
  const lamp = glow('#ffe0a0', 1.2), steel = toon('#2e7d4f');
  for (let z = z0 + 4; z < z1 - 2; z += 6) {
    wb.box(-89, ground + 6.5, z, x1 - x0 - 1, 0.3, 0.3, steel);
    for (const x of [-92, -86]) { wb.box(x, ground + 4.6, z, 0.05, 1.9, 0.05, wb.M.black); wb.box(x, ground + 4.3, z, 0.6, 0.35, 0.6, lamp); }
  }
  const roof = new THREE.Group();
  roof.add(boxMesh(x1 - x0 + 0.6, 0.6, z1 - z0 + 0.6, wb.M.roof, (x0 + x1) / 2, top + 0.3, (z0 + z1) / 2));
  roof.add(boxMesh(4, 0.9, z1 - z0 - 4, toon('#9fd0e8', { transparent: true, opacity: 0.7 }), (x0 + x1) / 2, top + 0.9, (z0 + z1) / 2));
  wb.group.add(roof);
  wb.pikeHall = { x0, x1, z0, z1, ground, top, roof, inside(px, pz) { return px > x0 && px < x1 && pz > z0 && pz < z1; } };
  return { top, base, ground };
}

function garage(wb) {
  const b = wb.blocks.find((k) => k.key === '130,0');
  const M = wb.M;
  wb.patch(b.ix0, b.iz0, b.ix1, b.iz1, M.asphalt, 0.06, { uvFn: (x, z) => [x / 8, z / 8] });
  const res = wb.building(144, 14, 176, 46, 8.5, 'garage', { color: '#888888', roofMat: M.concrete });
  wb.garageTop = res.top;
  // spiral-free rooftop ramp along the east side
  const base = landHeight(178.5, 30);
  rampVol(wb, 176, 181, 14, 46, res.top - base, 0, 'z', M.concrete, base);
  for (let z = 15; z < 46; z += 4) wb.col.box(180.8, 181.3, z, z + 4, base + 9.2);
  // rooftop parked cars + a kicker that launches you off the roof toward Boren Ave
  const cars = ['carRed', 'carBlue', 'carWhite', 'carYellow'];
  for (let i = 0; i < 5; i++) { const x = 150 + i * 5, z = 41; wb.prop(cars[i % 4], x, z, 0, { y: res.top }); wb.col.box(x - 1, x + 1, z - 2.1, z + 2.1, res.top + 1.5); }
  rampVol(wb, 145, 150, 24, 32, 1.6, 0, 'x', toon('#e0a526'), res.top);
  for (const [x, z] of [[146, 16], [174, 16], [146, 44], [174, 44]]) wb.prop('lamp', x, z, 0, { y: res.top });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ map: T.signTex('P', { bg: '#1f5fd8', border: '#ffffff', w: 64, h: 64, font: 'bold 44px "Press Start 2P", monospace' }) }));
  s.position.set(160, res.ground + 6, 46.05); wb.group.add(s);
}

function gasStation(wb) {
  const b = wb.blocks.find((k) => k.key === '190,60');
  const M = wb.M;
  wb.patch(b.ix0, b.iz0, b.ix1, b.iz1, M.concrete, 0.06, { uvFn: (x, z) => [x / 4, z / 4] });
  const y = landHeight(215, 82);
  const red = toon('#d8282a');
  wb.box(214, y + 5, 82, 18, 0.8, 11, M.white);
  wb.box(214, y + 5.8, 82, 18.2, 0.5, 11.2, red);
  for (const [x, z] of [[207, 78], [221, 78], [207, 86], [221, 86]]) wb.box(x, y, z, 0.5, 5, 0.5, M.white, { collide: true });
  for (const [x, z] of [[210, 82], [218, 82]]) { wb.box(x, y, z, 1, 1.7, 0.7, red, { collide: true }); wb.box(x, y + 1.2, z + 0.36, 0.7, 0.3, 0.02, glow('#7dff6b', 0.8)); }
  wb.building(228, 74, 241, 92, 4.5, 'houseWhite', { color: '#e8e4da' });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.6), new THREE.MeshBasicMaterial({ map: T.signTex('GAS & GO', { bg: '#d8282a', border: '#ffffff', w: 256, h: 48, font: 'bold 26px "Press Start 2P", monospace' }) }));
  s.position.set(227.9, y + 3.8, 83); s.rotation.y = -Math.PI / 2; wb.group.add(s);
  wb.box(203, y, 72, 0.4, 7, 0.4, M.metal, { collide: true });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ map: T.signTex('$3', { bg: '#ffffff', fg: '#d8282a', border: '#d8282a', w: 64, h: 64, font: 'bold 26px "Press Start 2P", monospace' }), side: THREE.DoubleSide }));
  p.position.set(203, y + 7.5, 72); wb.group.add(p);
  wb.house(b, 233, 104, 8, 9, Math.PI / 2);
}

function mechanic(wb) {
  const b = wb.blocks.find((k) => k.key === '190,120');
  const M = wb.M;
  wb.patch(b.ix0, b.iz0, b.ix1, b.iz1, M.concrete, 0.06, { uvFn: (x, z) => [x / 4, z / 4] });
  const res = wb.building(203, 131, 227, 147, 6, 'officeGray', { color: '#9a9a9a' });
  for (const x of [208, 216]) wb.box(x, res.ground, 130.9, 5, 3.6, 0.2, toon('#2c2e33'));
  const s = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.6), new THREE.MeshBasicMaterial({ map: T.signTex('WRENCH BROS', { bg: '#1f5fd8', border: '#ffd23f', w: 320, h: 48, font: 'bold 24px "Press Start 2P", monospace' }) }));
  s.position.set(214, res.ground + 4.6, 130.85); s.rotation.y = Math.PI; wb.group.add(s);
  for (let i = 0; i < 3; i++) wb.prop('tires', 223 + i * 1.1, 129.5, 0, { collide: 0.45, h: 1 });
  wb.mechanicSpot = { x: 214, z: 128.6 };
  wb.building(229, 155, 241, 171, 12, 'brickBrown', { color: '#7a4a30' });
  wb.house(b, 210, 162, 8, 9, Math.PI);
}

function park(wb) {
  const b = wb.blocks.find((k) => k.key === '10,120');
  const M = wb.M;
  wb.patch(b.ix0, b.iz0, b.ix1, b.iz1, M.grassPatch, 0.05, { uvFn: (x, z) => [x / 6, z / 6] });
  wb.patch(b.ix0, b.cz - 1.5, b.ix1, b.cz + 1.5, M.plaza, 0.07, { uvFn: (x, z) => [x / 4, z / 4] });
  wb.patch(b.cx - 1.5, b.iz0, b.cx + 1.5, b.iz1, M.plaza, 0.075, { uvFn: (x, z) => [x / 4, z / 4] });
  const y = landHeight(48, 160);
  wb.box(50, y - 0.3, 162, 12, 0.35, 9, toon('#4fa8e8', { transparent: true, opacity: 0.85 }));
  for (const [x, z] of [[22, 132], [58, 132], [22, 168], [30, 160], [58, 168], [36, 132], [24, 150]]) wb.tree(x, z, 'blossom');
  for (const [x, z] of [[44, 140], [56, 143]]) wb.tree(x, z, 'oak');
  for (const x of [26, 34]) wb.bench(x, b.cz + 3, 0);
  wb.bench(b.cx + 3, 140, -Math.PI / 2); wb.bench(b.cx - 3, 158, Math.PI / 2);
  // little skate spot
  rampVol(wb, 26, 31, 136, 142, 0, 1.2, 'x', M.concrete);
  rampVol(wb, 31, 35, 136, 142, 1.2, 1.2, 'x', M.concrete);
  rampVol(wb, 35, 40, 136, 142, 1.2, 0, 'x', M.concrete);
  wb.parks.push({ x0: b.ix0, z0: b.iz0, x1: b.ix1, z1: b.iz1 });
}

function home(wb) {
  const b = wb.blocks.find((k) => k.key === '70,180');
  const M = wb.M;
  wb.patch(b.ix0, b.iz0, b.ix1, b.iz1, M.grassPatch, 0.05, { uvFn: (x, z) => [x / 6, z / 6] });
  // your house + garage are walk-in shells now (furniture & storage: housing/PlayerHome.js)
  const door = homeShell(wb, b);
  wb.homeDoor = door;
  wb.patch(100, 189, 108, 203, M.concrete, 0.08, { uvFn: (x, z) => [x / 4, z / 4] });
  garageShell(wb);
  wb.house(b, 117, 198.5, 8, 9, Math.PI);
  wb.house(b, 88, 221.5, 9, 9, 0);
  wb.house(b, 112, 221.5, 8, 9, 0);
  for (const [x, z] of [[82, 192], [121, 210], [96, 210], [80, 228]]) wb.tree(x, z, 'pine');
  wb.homeParking = [{ x: 104, z: 193, yaw: Math.PI }, { x: 101.5, z: 197, yaw: Math.PI }, { x: 106.5, z: 197, yaw: Math.PI }, { x: 101.5, z: 200.5, yaw: Math.PI }, { x: 106.5, z: 200.5, yaw: Math.PI }, { x: 104, z: 200.5, yaw: Math.PI }];
}

function shellWalls(wb, mat, ground, base, top) {
  return {
    piece(ax, bx, az, bz) { if (bx - ax > 0.05 && bz - az > 0.05) wb.box((ax + bx) / 2, base, (az + bz) / 2, bx - ax, top - base, bz - az, mat, { collide: true, top }); },
    lintel(ax, bx, az, bz, from) { wb.box((ax + bx) / 2, from, (az + bz) / 2, bx - ax, top - from, bz - az, mat); },
  };
}
function cornerHeights(x0, z0, x1, z1) {
  const hs = [landHeight(x0, z0), landHeight(x1, z0), landHeight(x0, z1), landHeight(x1, z1)];
  return { ground: Math.max(...hs), base: Math.min(...hs) - 1.5 };
}
// Two-storey blue house, open-plan ground floor. Front door faces the street (-z).
function homeShell(wb, b) {
  const x0 = 87, x1 = 97, z0 = 194, z1 = 203, H = 6.4, t = 0.3, dx = 92;
  const { ground, base } = cornerHeights(x0, z0, x1, z1), top = ground + H;
  const W = shellWalls(wb, toonMap(T.facade('houseBlue').map), ground, base, top);
  W.piece(x0, dx - 0.9, z0, z0 + t); W.piece(dx + 0.9, x1, z0, z0 + t); W.lintel(dx - 0.9, dx + 0.9, z0, z0 + t, ground + 2.4);
  W.piece(x0, x1, z1 - t, z1); W.piece(x0, x0 + t, z0 + t, z1 - t); W.piece(x1 - t, x1, z0 + t, z1 - t);
  wb.footprints.push({ x0, z0, x1, z1, h: H, color: '#7dff6b' });
  wb.box(dx, ground - 0.5, z0 - 0.9, 3.2, 0.85, 1.8, wb.M.wood);
  wb.col.box(x0 + t, x1 - t, z0 + t, z1 - t, ground + 0.12); // raised floor (the visible floor lives in PlayerHome)
  const roof = new THREE.Group();
  roof.add(boxMesh(x1 - x0, 0.25, z1 - z0, wb.M.trim, (x0 + x1) / 2, ground + 3.25, (z0 + z1) / 2));
  const gm = new THREE.Mesh(gableGeometry(x1 - x0 + 0.8, 2.4, z1 - z0 + 0.8, true), [wb.M.shingles[0], wb.M.trim]);
  gm.position.set((x0 + x1) / 2, top, (z0 + z1) / 2); roof.add(gm);
  roof.add(boxMesh(0.8, 3, 0.8, toon('#9a4a3a'), x0 + 2.5, top + 0.8, (z0 + z1) / 2));
  wb.group.add(roof);
  const door = { x: dx, z: z0 - 2.6, rot: Math.PI };
  wb.houseDoors.push(door);
  if (b && b.ring) b.ring.doors.push(door);
  wb.homeHouse = { x0, x1, z0, z1, t, ground, top, roof, door: { x: dx, z: z0 }, inside(px, pz) { return px > x0 && px < x1 && pz > z0 && pz < z1; } };
  return door;
}
// Garage with an open roll-up door onto the driveway and three bike bays.
function garageShell(wb) {
  const x0 = 101, x1 = 108, z0 = 203, z1 = 211, H = 3.4, t = 0.3;
  const { ground, base } = cornerHeights(x0, z0, x1, z1), top = ground + H;
  const W = shellWalls(wb, toonMap(T.facade('garage').map), ground, base, top);
  W.piece(x0, x0 + 0.8, z0, z0 + t); W.piece(x1 - 0.8, x1, z0, z0 + t); W.lintel(x0 + 0.8, x1 - 0.8, z0, z0 + t, ground + 2.7);
  W.piece(x0, x1, z1 - t, z1); W.piece(x0, x0 + t, z0 + t, z1 - t); W.piece(x1 - t, x1, z0 + t, z1 - t);
  wb.footprints.push({ x0, z0, x1, z1, h: H, color: '#999' });
  wb.patch(x0 + t, z0 + t, x1 - t, z1 - t, wb.M.concrete, 0.1, { uvFn: (x, z) => [x / 4, z / 4] });
  for (const x of [102.6, 104.5, 106.4]) wb.box(x, ground + 0.11, 207.6, 0.08, 0.01, 2.6, toon('#ffd23f'));
  const roof = new THREE.Group();
  roof.add(boxMesh(x1 - x0 + 0.4, 0.4, z1 - z0 + 0.4, wb.M.roof, (x0 + x1) / 2, top + 0.2, (z0 + z1) / 2));
  roof.add(boxMesh(x1 - x0 - 1.6, 0.5, 0.25, toon('#c9ccd2'), (x0 + x1) / 2, ground + 2.95, z0 + 0.4)); // rolled-up door
  wb.group.add(roof);
  wb.homeGarage = {
    x0, x1, z0, z1, ground, roof,
    slots: [102.6, 104.5, 106.4].map((x) => ({ x, z: 207.6, yaw: 0 })),
    inside(px, pz) { return px > x0 && px < x1 && pz > z0 && pz < z1; },
  };
}

// Lumen Field: a compact soccer stadium with walkable stepped stands on all four
// sides (north stand split by the entrance tunnel), goals, a scoreboard and
// floodlights. The match itself (players, ball, crowd) lives in sports/SoccerMatch.js.
function stadium(wb) {
  const b = wb.blocks.find((k) => k.key === '-110,180');
  const M = wb.M;
  const x0 = b.ix0 + 1, x1 = b.ix1 - 1, z0 = b.iz0 + 1, z1 = b.iz1 - 1;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const y = landHeight(cx, cz);
  const WALL = 2, ROWS = 5, ROW_D = 0.9, RISE = 0.55, H = 9;
  const inner = WALL + ROWS * ROW_D; // stands depth from the outer edge
  const F = { x0: x0 + inner + 1, x1: x1 - inner - 1, z0: z0 + inner + 1, z1: z1 - inner - 1 };
  // ground + pitch
  wb.patch(x0 + WALL, z0 + WALL, x1 - WALL, z1 - WALL, toon('#5f6470'), 0.04, { useLand: false, uvFn: () => [0, 0] });
  const fc = T.makeCanvas(128, 128), ctx = fc.getContext('2d');
  for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? '#3f9a3a' : '#4fb046'; ctx.fillRect(i * 128 / 12, 0, 128 / 12 + 1, 128); }
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.strokeRect(5, 5, 118, 118); ctx.beginPath(); ctx.moveTo(64, 5); ctx.lineTo(64, 123); ctx.stroke();
  ctx.beginPath(); ctx.arc(64, 64, 14, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeRect(5, 40, 18, 48); ctx.strokeRect(105, 40, 18, 48);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(62, 62, 4, 4);
  const fieldMat = toonMap(T.canvasTexture(fc, { repeat: false }));
  const px0 = F.x0 - 1.2, px1 = F.x1 + 1.2, pz0 = F.z0 - 1.2, pz1 = F.z1 + 1.2;
  wb.patch(px0, pz0, px1, pz1, fieldMat, 0.08, { useLand: false, uvFn: (x, z) => [(x - px0) / (px1 - px0), (z - pz0) / (pz1 - pz0)] });
  // outer walls (north wall has an 8 m entrance)
  const wallMat = toonMap(T.facade('officeGray').map, '#d6dbe4');
  const navy = toon('#0b2a4a'), teal = toon('#19b5a5');
  const gate = 4;
  const wall = (ax0, az0, ax1, az1) => wb.box((ax0 + ax1) / 2, y - 1, (az0 + az1) / 2, ax1 - ax0, H + 1, az1 - az0, wallMat, { collide: true });
  wall(x0, z0, cx - gate, z0 + WALL); wall(cx + gate, z0, x1, z0 + WALL);
  wall(x0, z1 - WALL, x1, z1); wall(x0, z0 + WALL, x0 + WALL, z1 - WALL); wall(x1 - WALL, z0 + WALL, x1, z1 - WALL);
  // teal + navy trim band around the top
  for (const [ax0, az0, ax1, az1] of [[x0, z0, cx - gate, z0 + WALL], [cx + gate, z0, x1, z0 + WALL], [x0, z1 - WALL, x1, z1], [x0, z0, x0 + WALL, z1], [x1 - WALL, z0, x1, z1]]) {
    wb.box((ax0 + ax1) / 2, y + H, (az0 + az1) / 2, ax1 - ax0 + 0.2, 0.6, az1 - az0 + 0.2, teal);
    wb.box((ax0 + ax1) / 2, y + H - 1.2, (az0 + az1) / 2, ax1 - ax0 + 0.15, 0.6, az1 - az0 + 0.15, navy);
  }
  // stepped stands — walkable (each row rises less than the player's step height)
  const seatCols = [toon('#0b3d5c'), toon('#19b5a5'), toon('#0b3d5c'), toon('#e8f4f2'), toon('#0b3d5c')];
  const rows = [];
  const stand = (side, A0, A1) => {
    // split long stands into short segments so each follows the (slightly sloped) ground
    const n = Math.max(1, Math.round((A1 - A0) / 7));
    for (let s = 0; s < n; s++) {
      const a0 = A0 + ((A1 - A0) * s) / n, a1 = A0 + ((A1 - A0) * (s + 1)) / n, am = (a0 + a1) / 2;
      for (let r = 0; r < ROWS; r++) {
        const off = WALL + r * ROW_D + ROW_D / 2;
        const [bx, bz] = side === 'S' ? [am, z1 - off] : side === 'N' ? [am, z0 + off] : side === 'W' ? [x0 + off, am] : [x1 - off, am];
        const ground = Math.max(landHeight(bx, bz), side === 'S' || side === 'N' ? Math.max(landHeight(a0, bz), landHeight(a1, bz)) : Math.max(landHeight(bx, a0), landHeight(bx, a1)));
        const top = ground - 0.05 + (ROWS - r) * RISE; // r = 0 is the back row (highest); front row is one step up
        const h = top - (ground - 1);
        if (side === 'S' || side === 'N') wb.box(bx, ground - 1, bz, a1 - a0 + 0.02, h, ROW_D, seatCols[r], { collide: true });
        else wb.box(bx, ground - 1, bz, ROW_D, h, a1 - a0 + 0.02, seatCols[r], { collide: true });
        rows.push({ side, a0, a1, top, off, x: bx, z: bz });
      }
    }
  };
  stand('S', x0 + WALL, x1 - WALL);
  stand('W', z0 + inner, z1 - inner);
  stand('E', z0 + inner, z1 - inner);
  stand('N', x0 + WALL, cx - gate);
  stand('N', cx + gate, x1 - WALL);
  // goals (frames + nets) at the west and east ends
  const white = toon('#f4f4f4'), net = new THREE.MeshToonMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, side: THREE.DoubleSide });
  const GW = 2.6, GH = 2.1;
  for (const [gx, dir] of [[F.x0, -1], [F.x1, 1]]) {
    for (const s of [-1, 1]) wb.box(gx, y, cz + s * GW, 0.15, GH, 0.15, white);
    wb.box(gx, y + GH, cz, 0.15, 0.15, GW * 2 + 0.15, white);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(GW * 2, GH), net);
    back.position.set(gx + dir * 1.2, y + GH / 2, cz); back.rotation.y = Math.PI / 2; wb.group.add(back);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(1.2, GW * 2), net);
    top.position.set(gx + dir * 0.6, y + GH, cz); top.rotation.x = -Math.PI / 2; wb.group.add(top);
    for (const s of [-1, 1]) { const side = new THREE.Mesh(new THREE.PlaneGeometry(1.2, GH), net); side.position.set(gx + dir * 0.6, y + GH / 2, cz + s * GW); wb.group.add(side); }
  }
  // corner flags
  for (const [fx, fz] of [[F.x0, F.z0], [F.x1, F.z0], [F.x0, F.z1], [F.x1, F.z1]]) { wb.box(fx, y, fz, 0.06, 1.3, 0.06, white); wb.box(fx + 0.15, y + 1, fz, 0.3, 0.25, 0.02, toon('#ffd23f')); }
  // floodlight towers in the corners
  const steel = toon('#dfe3ea');
  for (const [lx, lz] of [[x0 + 1, z0 + 1], [x1 - 1, z0 + 1], [x0 + 1, z1 - 1], [x1 - 1, z1 - 1]]) {
    wb.box(lx, y, lz, 0.6, H + 7, 0.6, steel);
    wb.box(lx, y + H + 7, lz, 2.6, 1.3, 2.6, toon('#2c2e33'));
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.0, 2.3), glow('#fff6d0', 1.6));
    lamp.position.set(lx, y + H + 7.5, lz); wb.group.add(lamp);
  }
  // roof canopy arches over the long sides
  const g = new THREE.Group();
  for (const zz of [z0 + 1, z1 - 1]) for (let i = 0; i < 10; i++) {
    const a0 = (i / 10) * Math.PI, a1 = ((i + 1) / 10) * Math.PI, R = (x1 - x0) / 2;
    g.add(beamMesh(new THREE.Vector3(cx - Math.cos(a0) * R, y + H + Math.sin(a0) * 6, zz), new THREE.Vector3(cx - Math.cos(a1) * R, y + H + Math.sin(a1) * 6, zz), 0.4, steel, 6));
  }
  wb.batch.addObject(g);
  // "LUMEN FIELD" sign over the entrance (both faces) + team banners outside
  const signMat = new THREE.MeshBasicMaterial({ map: T.signTex('LUMEN FIELD', { bg: '#0b2a4a', border: '#19b5a5', fg: '#e8f4f2', w: 512, h: 96, font: 'bold 44px "Press Start 2P", monospace' }), side: THREE.DoubleSide });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.6), signMat);
  sign.position.set(cx, y + H + 2, z0 - 0.15); wb.group.add(sign);
  wb.box(cx - 7.3, y + H - 0.5, z0, 0.4, 4.2, 0.4, navy); wb.box(cx + 7.3, y + H - 0.5, z0, 0.4, 4.2, 0.4, navy);
  wb.box(cx, y + H - 2.4, z0 + WALL / 2, gate * 2, 2.4, WALL, wallMat); // lintel over the gate
  const ban = (text, bg, x) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 6), new THREE.MeshBasicMaterial({ map: T.signTex(text, { bg, border: '#ffffff', fg: '#ffffff', w: 256, h: 64, font: 'bold 26px "Press Start 2P", monospace' }) })); m.position.set(x, y + 4.5, z0 - 0.12); m.rotation.set(0, Math.PI, Math.PI / 2); wb.group.add(m); };
  ban('ORCAS', '#0b3d5c', cx - 11); ban('ORCAS', '#19b5a5', cx + 11);
  // scoreboard above the south stand, facing the pitch (canvas updated by SoccerMatch)
  const sc = T.makeCanvas(256, 96);
  const scTex = T.canvasTexture(sc, { repeat: false, linear: true });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(13, 4.9), new THREE.MeshBasicMaterial({ map: scTex }));
  board.position.set(cx, y + H + 3.2, z1 - WALL - 0.1); board.rotation.y = Math.PI; wb.group.add(board);
  wb.box(cx, y + H, z1 - WALL / 2, 13.6, 0.6, 0.6, toon('#2c2e33'));
  wb.stadium = { x0, x1, z0, z1, cx, cz, y, field: F, goalHalf: GW, goalH: GH, rows, rowDepth: ROW_D, wall: WALL, gate, board: { canvas: sc, tex: scTex }, H };
  wb.footprints.push({ x0, z0, x1, z1, h: H, color: '#19b5a5', stadium: true });
}

// Emerald Threads: a clothing boutique next to the player's home. Storefront faces
// Cherry St (north). Mannequins + the shop UI are added by economy/ClothingShop.js.
function boutique(wb) {
  const b = wb.blocks.find((k) => k.key === '10,180');
  const M = wb.M;
  wb.patch(b.ix0, b.iz0, b.ix1, b.iz1, M.grassPatch, 0.05, { uvFn: (x, z) => [x / 6, z / 6] });
  wb.patch(b.ix0, b.iz0, b.ix1, 197, M.plaza, 0.07, { uvFn: (x, z) => [x / 4, z / 4] });
  const res = wb.building(26, 197, 54, 210, 7.5, 'brickCream', { color: '#d9c79c' });
  const y = res.ground, fz = 196.95;
  // shop windows (lit), door and a teal/pink striped awning
  const win = glow('#bfe9ff', 0.55);
  for (const x of [31, 49]) wb.box(x, y + 0.5, fz, 7, 3.2, 0.1, win);
  wb.box(40, y, fz, 2.4, 2.8, 0.1, toon('#19b5a5'));
  wb.box(40, y + 2.8, fz, 2.8, 0.2, 0.12, toon('#ffd23f'));
  for (let i = 0; i < 14; i++) wb.box(27 + i * 2 + 1, y + 3.9, fz - 1, 2, 0.25, 2, toon(i % 2 ? '#ff4fa3' : '#e8f4f2'));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.2), new THREE.MeshBasicMaterial({ map: T.signTex('EMERALD THREADS', { bg: '#0f5a3c', border: '#ff4fa3', fg: '#ffffff', w: 512, h: 72, font: 'bold 34px "Press Start 2P", monospace' }) }));
  sign.position.set(40, y + 5.6, fz - 0.06); sign.rotation.y = Math.PI; wb.group.add(sign);
  // hanging shirt sign
  const shirt = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: T.signTex('👕', { bg: '#ffd23f', border: '#1d1e22', w: 64, h: 64, font: '40px sans-serif' }), side: THREE.DoubleSide }));
  shirt.position.set(55.4, y + 3.6, fz - 1); shirt.rotation.y = Math.PI / 2; wb.group.add(shirt);
  wb.box(55.4, y, fz - 1, 0.2, 4.4, 0.2, M.metal);
  // planters + benches out front
  for (const x of [23, 57]) { wb.box(x, y, 192, 2, 0.7, 2, toon('#7a5028'), { collide: true, top: y + 0.7 }); wb.tree(x, 192, 'blossom'); }
  wb.bench(33, 191, Math.PI); wb.bench(47, 191, Math.PI);
  // houses at the back of the block
  wb.house(b, 30, 222, 9, 9, 0);
  wb.house(b, 52, 222, 9, 9, 0);
  for (const [x, z] of [[21, 214], [41, 216], [59, 212], [41, 228]]) wb.tree(x, z, 'pine');
  wb.boutique = { door: { x: 40, z: 195.2 }, y, mannequins: [{ x: 29.5, z: 194.2 }, { x: 33, z: 194.2 }, { x: 47, z: 194.2 }, { x: 50.5, z: 194.2 }] };
}

function dirtPark(wb) {
  const D = DIRT_PARK, M = wb.M;
  wb.patch(D.x0, D.z0, D.x1, D.z1, M.dirt, 0.05, { step: 4, uvFn: (x, z) => [x / 4, z / 4] });
  const fenceMat = toon('#7a5028');
  const fence = (x0, z0, x1, z1) => { wb.box((x0 + x1) / 2, landHeight((x0 + x1) / 2, (z0 + z1) / 2) - 0.5, (z0 + z1) / 2, Math.max(0.3, x1 - x0), 1.8, Math.max(0.3, z1 - z0), fenceMat, { collide: true }); };
  for (let x = D.x0; x < D.x1; x += 10) { if (!(x >= 220 && x < 240)) fence(x, D.z1 - 0.3, Math.min(x + 10, D.x1), D.z1); fence(x, D.z0, Math.min(x + 10, D.x1), D.z0 + 0.3); }
  for (let z = D.z0; z < D.z1; z += 10) { if (!(z >= -200 && z < -180)) fence(D.x0, z, D.x0 + 0.3, Math.min(z + 10, D.z1)); fence(D.x1 - 0.3, z, D.x1, Math.min(z + 10, D.z1)); }
  const ramp = toon('#b98a50'), wood = M.wood;
  // jump line 1: kicker -> landing (heading north)
  rampVol(wb, 228, 236, -160, -152, 2.4, 0, 'z', ramp);
  rampVol(wb, 228, 236, -186, -176, 0, 2.2, 'z', ramp);
  { const tb = landHeight(232, -168); wb.box(232, tb - 1, -168, 8, 3.2, 16, ramp, { collide: true, top: tb + 2.2 }); } // table between kicker and landing
  // tabletop
  rampVol(wb, 254, 266, -170, -162, 3, 0, 'z', ramp);
  wb.box(260, landHeight(260, -181) - 1, -181, 12, 4 + (landHeight(260, -170) - landHeight(260, -181)), 22, ramp, { collide: true, top: landHeight(260, -170) + 3 });
  rampVol(wb, 254, 266, -200, -192, 0, 3, 'z', ramp, landHeight(260, -170));
  // whoops section
  for (let i = 0; i < 6; i++) {
    const x = 212 + i * 6;
    rampVol(wb, x, x + 3, -238, -228, 0, 0.7, 'x', ramp);
    rampVol(wb, x + 3, x + 6, -238, -228, 0.7, 0, 'x', ramp);
  }
  // mesa with a long climb (collectible on top)
  const mb = landHeight(275, -256);
  rampVol(wb, 262, 290, -262, -250, 0, 6, 'x', ramp, mb);
  wb.box(303, mb - 1, -256, 26, 7, 24, ramp, { collide: true });
  wb.mesaTop = { x: 305, z: -256, y: mb + 6 };
  // big gap jump
  rampVol(wb, 290, 298, -150, -140, 3.2, 0, 'z', ramp);
  rampVol(wb, 290, 298, -186, -174, 0, 2.6, 'z', ramp);
  // lookout tower
  const tx = 214, tz = -260, ty = landHeight(tx, tz);
  for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) wb.box(tx + dx, ty, tz + dz, 0.4, 9, 0.4, wood);
  wb.box(tx, ty + 9, tz, 4.4, 0.4, 4.4, wood); wb.box(tx, ty + 10.6, tz, 4.6, 0.3, 4.6, toon('#c0392b'));
  wb.col.boxC(tx, tz, 4, 4, ty + 9);
  // start gate + props
  wb.box(232, landHeight(232, -134), -134, 10, 0.6, 1.2, toon('#ffd23f'));
  for (let i = 0; i < 16; i++) wb.prop(i % 3 ? 'hay' : 'tires', rand(wb.rng, D.x0 + 6, D.x1 - 6), rand(wb.rng, D.z0 + 6, D.z1 - 6), wb.rng() * 3, { collide: 0.7, h: 0.9 });
  for (let i = 0; i < 14; i++) wb.prop('cone', 212 + (i % 7) * 12, -205 - Math.floor(i / 7) * 10, 0, {});
  const s = new THREE.Mesh(new THREE.PlaneGeometry(10, 2), new THREE.MeshBasicMaterial({ map: T.signTex('DIRT PARK', { bg: '#7a5028', border: '#ffd23f', w: 320, h: 64, font: 'bold 34px "Press Start 2P", monospace' }), side: THREE.DoubleSide }));
  s.position.set(230, landHeight(230, -128) + 4.5, -127.7); wb.group.add(s);
  wb.box(224.5, landHeight(224, -128) - 0.5, -127.7, 0.5, 6, 0.5, wood, { collide: true });
  wb.box(235.5, landHeight(236, -128) - 0.5, -127.7, 0.5, 6, 0.5, wood, { collide: true });
  wb.footprints.push({ x0: D.x0, z0: D.z0, x1: D.x1, z1: D.z1, h: 0, color: '#b98a50', flat: true });
}

function bridges(wb) {
  const steel = toon('#3f6b5a'), conc = toon('#9a978f'), dark = toon('#4a4d55');
  for (const B of [{ x: 70, arch: true }, { x: 190, arch: false }]) {
    const z0 = CANAL.z0 - 1, z1 = CANAL.z1 + 1;
    const top = landHeight(B.x, (z0 + z1) / 2);
    wb.col.box(B.x - 6.5, B.x + 6.5, z0, z1, top, { noCamera: true });
    wb.box(B.x, top - 1.6, (z0 + z1) / 2, 14, 1.6, z1 - z0, dark);
    for (const sx of [-1, 1]) {
      wb.box(B.x + sx * 6.7, top, (z0 + z1) / 2, 0.4, 1.1, z1 - z0, steel);
      wb.col.box(B.x + sx * 6.7 - 0.3, B.x + sx * 6.7 + 0.3, z0, z1, top + 1.4);
    }
    for (const zz of [CANAL.z0 + 8, CANAL.z1 - 8]) wb.box(B.x, -8, zz, 6, top - 1.6 + 8, 3, conc);
    const g = new THREE.Group();
    if (B.arch) {
      for (const sx of [-5, 5]) for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * Math.PI, a1 = ((i + 1) / 8) * Math.PI;
        const R = (z1 - z0) / 2, cz = (z0 + z1) / 2;
        g.add(beamMesh(new THREE.Vector3(B.x + sx, top - 1.6 - Math.sin(a0) * 6, cz - Math.cos(a0) * R), new THREE.Vector3(B.x + sx, top - 1.6 - Math.sin(a1) * 6, cz - Math.cos(a1) * R), 0.45, steel, 6));
      }
    } else {
      for (const sx of [-6.9, 6.9]) {
        g.add(beamMesh(new THREE.Vector3(B.x + sx, top + 5, z0), new THREE.Vector3(B.x + sx, top + 5, z1), 0.3, steel, 4));
        for (let z = z0; z < z1; z += 8) {
          g.add(beamMesh(new THREE.Vector3(B.x + sx, top, z), new THREE.Vector3(B.x + sx, top + 5, z + 4), 0.2, steel, 4));
          g.add(beamMesh(new THREE.Vector3(B.x + sx, top + 5, z + 4), new THREE.Vector3(B.x + sx, top, z + 8), 0.2, steel, 4));
        }
      }
      for (let z = z0; z <= z1; z += 8) g.add(beamMesh(new THREE.Vector3(B.x - 6.9, top + 5, z), new THREE.Vector3(B.x + 6.9, top + 5, z), 0.2, steel, 4));
    }
    wb.batch.addObject(g);
  }
}

function waterfrontLandmarks(wb) {
  // Great Wheel on its pier
  const P = POIS.greatWheel;
  const deckY = 0.4, R = 18, cy = deckY + R + 4;
  const wheel = new THREE.Group();
  wheel.position.set(P.x, cy, P.z);
  const white = toon('#f4f4f0'), steel = toon('#c9ced8');
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.45, 6, 40), white); ring.rotation.y = Math.PI / 2;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(R - 1.5, 0.25, 6, 40), steel); ring2.rotation.y = Math.PI / 2;
  const spin = new THREE.Group();
  spin.add(ring, ring2);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    spin.add(beamMesh(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, Math.sin(a) * R, Math.cos(a) * R), 0.12, steel, 4));
  }
  const hub = cyl(1.4, 1.4, 1.6, toon('#d8282a'), 10); hub.rotation.z = Math.PI / 2; spin.add(hub);
  const gondolas = [];
  const gMat = glow('#4fb4ff', 0.6), gFrame = toon('#e8e8f0');
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const piv = new THREE.Group(); piv.position.set(0, Math.sin(a) * R, Math.cos(a) * R);
    const cab = boxMesh(1.8, 1.8, 1.8, gFrame, 0, -1.3, 0); const win = boxMesh(1.9, 1.0, 1.4, gMat, 0, -1.2, 0);
    piv.add(cab, win); spin.add(piv); gondolas.push(piv);
  }
  wheel.add(spin);
  for (const sx of [-2.6, 2.6]) for (const sz of [-6, 6]) wheel.add(beamMesh(new THREE.Vector3(sx, deckY - cy, sz), new THREE.Vector3(sx * 0.5, 0, 0), 0.35, white, 6));
  wb.group.add(wheel);
  wb.col.boxC(P.x, P.z, 6, 14, cy);
  wb.animated.push({ update: (dt) => { spin.rotation.x += dt * 0.08; for (const g of gondolas) g.rotation.x = -spin.rotation.x; } });
  wb.footprints.push({ x0: P.x - 3, z0: P.z - 8, x1: P.x + 3, z1: P.z + 8, h: 30, color: '#e8e8f0', round: true });
  const booth = wb.building(-200, -8, -194, -2, 3.2, 'houseWhite', { color: '#e8e4da', foundation: false });
  void booth;
  // Aquarium + Ferry Terminal buildings on their piers
  wb.building(-232, 52, -200, 62, 7, 'houseTeal', { color: '#4fa3a0', foundation: false });
  const aq = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.8), new THREE.MeshBasicMaterial({ map: T.signTex('AQUARIUM', { bg: '#0f5d7a', border: '#7fe6ff', w: 320, h: 56, font: 'bold 30px "Press Start 2P", monospace' }) }));
  aq.position.set(-216, 5.2, 62.06); wb.group.add(aq);
  wb.building(-228, 120, -198, 128, 9, 'houseWhite', { color: '#e8e4da', foundation: false });
  const fe = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.8), new THREE.MeshBasicMaterial({ map: T.signTex('FERRY TERMINAL', { bg: '#0f6b4a', border: '#ffffff', w: 384, h: 56, font: 'bold 24px "Press Start 2P", monospace' }) }));
  fe.position.set(-213, 7.4, 128.06); wb.group.add(fe);
}

function northShore(wb) {
  const P = POIS.lighthouse, y = landHeight(P.x, P.z);
  const c = T.makeCanvas(8, 16), ctx = c.getContext('2d');
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#d8282a' : '#ffffff'; ctx.fillRect(0, i * 4, 8, 4); }
  const stripe = toonMap(T.canvasTexture(c));
  const g = new THREE.Group(); g.position.set(P.x, y, P.z);
  const tower = cyl(1.2, 1.8, 14, stripe, 10); tower.position.y = 7; g.add(tower);
  const lamp = cyl(1.3, 1.3, 1.6, glow('#fff2a0', 1.6), 10); lamp.position.y = 14.8; g.add(lamp);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.6, 10), toon('#d8282a')); roof.position.y = 16.4; g.add(roof);
  wb.batch.addObject(g);
  wb.col.boxC(P.x, P.z, 3.6, 3.6, y + 14);
  wb.building(P.x + 4, P.z - 4, P.x + 10, P.z + 2, 3, 'houseWhite', { color: '#eee' });
  wb.footprints.push({ x0: P.x - 2, z0: P.z - 2, x1: P.x + 2, z1: P.z + 2, h: 14, color: '#ffffff', round: true });
  // radio tower
  const rx = 245, rz = -344, ry = landHeight(rx, rz);
  const t = new THREE.Group();
  const red = toon('#d8282a'), wht = toon('#f4f4f0');
  for (let i = 0; i < 8; i++) {
    const h0 = i * 5, h1 = (i + 1) * 5, w0 = 3 - i * 0.32, w1 = 3 - (i + 1) * 0.32, m = i % 2 ? red : wht;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) t.add(beamMesh(new THREE.Vector3(rx + sx * w0, ry + h0, rz + sz * w0), new THREE.Vector3(rx + sx * w1, ry + h1, rz + sz * w1), 0.15, m, 4));
    t.add(beamMesh(new THREE.Vector3(rx - w0, ry + h0, rz - w0), new THREE.Vector3(rx + w1, ry + h1, rz + w1), 0.08, m, 4));
  }
  wb.batch.addObject(t);
  wb.col.boxC(rx, rz, 6, 6, ry + 40);
}

function boats(wb) {
  const W = (c) => toon(c);
  const makeFerry = () => {
    const g = new THREE.Group();
    g.add(boxMesh(10, 3, 34, W('#f4f4f0'), 0, 0.5, 0));
    g.add(boxMesh(10.2, 1, 34.2, W('#0f6b4a'), 0, -0.6, 0));
    g.add(boxMesh(8.5, 2.6, 24, W('#f4f4f0'), 0, 3.3, 0));
    g.add(boxMesh(8.6, 0.8, 24.1, W('#2a3d55'), 0, 3.6, 0));
    g.add(boxMesh(7, 2, 10, W('#f4f4f0'), 0, 5.6, 0));
    g.add(boxMesh(1.6, 3, 1.6, W('#0f6b4a'), 0, 8, 0));
    return g;
  };
  void makeFerry; // the ferries are real, scheduled vessels now (transport/FerrySystem.js)
  // small boats bobbing around the bay
  const smalls = [];
  const sail = () => { const g = new THREE.Group(); g.add(boxMesh(1.8, 0.8, 5, W('#f4f4f0'), 0, 0.2, 0)); g.add(boxMesh(0.15, 6, 0.15, W('#5a3a22'), 0, 3.5, 0)); const s = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1, 0.2), new THREE.Vector3(0, 6.3, 0.2), new THREE.Vector3(0, 1, 2.3)]), W('#ffffff')); s.geometry.computeVertexNormals(); s.material.side = THREE.DoubleSide; g.add(s); return g; };
  const taxi = () => { const g = new THREE.Group(); g.add(boxMesh(2.6, 1, 7, W('#f0c020'), 0, 0.3, 0)); g.add(boxMesh(2.2, 1.2, 3.5, W('#f0c020'), 0, 1.3, -0.4)); g.add(boxMesh(2.3, 0.5, 3.6, W('#2a3d55'), 0, 1.5, -0.4)); return g; };
  const ship = () => { const g = new THREE.Group(); g.add(boxMesh(10, 4, 60, W('#a8322a'), 0, 0.5, 0)); const cols = ['#2c6fbb', '#2e8b57', '#e0a526', '#c0392b']; for (let i = 0; i < 12; i++) g.add(boxMesh(2.4, 2.4, 5.8, W(cols[i % 4]), (i % 3 - 1) * 2.6, 3.7, -18 + Math.floor(i / 3) * 6.2)); g.add(boxMesh(8, 6, 6, W('#f4f4f0'), 0, 5.5, 24)); return g; };
  const add = (obj, cx, cz, rad, speed, phase) => { wb.group.add(obj); smalls.push({ obj, cx, cz, rad, speed, phase }); };
  add(sail(), -300, -60, 40, 0.05, 0); add(sail(), -280, 70, 30, -0.06, 2); add(sail(), -350, 200, 50, 0.04, 4);
  add(taxi(), -260, -120, 55, 0.07, 1); add(ship(), -520, -100, 260, 0.012, 0);
  add(sail(), 0, -290, 120, 0.02, 1);
  wb.animated.push({ update: (dt, time) => {
    for (const s of smalls) {
      const a = s.phase + time * s.speed;
      s.obj.position.set(s.cx + Math.cos(a) * s.rad, -1.2 + Math.sin(time * 1.7 + s.phase) * 0.12, s.cz + Math.sin(a) * s.rad);
      s.obj.rotation.y = -a + (s.speed > 0 ? 0 : Math.PI);
      s.obj.rotation.z = Math.sin(time * 1.1 + s.phase) * 0.05;
    }
  } });
  // moored fishing boats
  const fb = new StaticBatch();
  for (const [x, z] of [[-200, -165], [-220, -95], [-205, 42], [-240, 80]]) {
    const g = new THREE.Group(); g.position.set(x, -1.2, z);
    g.add(boxMesh(3, 1.2, 8, W('#e8e8e4'), 0, 0.2, 0)); g.add(boxMesh(2.4, 1.6, 2.6, W('#2c6fbb'), 0, 1.4, -1.5)); g.add(boxMesh(0.15, 4, 0.15, W('#555'), 0, 2.6, 1.5));
    fb.addObject(g);
  }
  fb.build(wb.group);
}
