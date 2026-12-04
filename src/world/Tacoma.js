// Tacoma + the Interstate 5 corridor. Seattle's grid, roads, sidewalks, traffic and
// pedestrians extend here automatically from layout.js (Tacoma avenues/streets/blocks);
// this file adds what makes Tacoma Tacoma: the Tacoma Dome, Union Station, the Ruston Way
// waterfront with its ferry terminal and fishing pier, plus the freeway corridor itself
// (barriers, overhead signs, forests and SoDo warehouses).
import * as THREE from 'three';
import { landHeight, TACOMA, I5_X, MX_PARK, SHORE_X } from './layout.js';
import { toon, toonMap, glow, boxMesh } from './materials.js';
import * as T from './textures.js';
import { rand, pick } from '../core/utils.js';

const signMesh = (text, w, h, opts) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: T.signTex(text, opts), side: THREE.DoubleSide }));

/** Pier deck + pilings + side railings (open far end), like the Seattle piers. */
export function pier(wb, shoreX, zc, w, len, { kind = 'pier' } = {}) {
  const M = wb.M;
  const x0 = shoreX - len, x1 = shoreX + 0.5, z0 = zc - w / 2, z1 = zc + w / 2;
  wb.box((x0 + x1) / 2, -0.6, zc, x1 - x0, 1.0, w, M.wood, { collide: true, top: 0.4 });
  for (let x = x0 + 2; x < x1; x += 6) for (const z of [z0 + 1, z1 - 1]) wb.prop('piling', x, z, 0, { y: 0 });
  for (let x = x0 + 2; x < x1 - 4; x += 4) {
    wb.prop('railing', x + 2, z0 + 0.2, 0, { y: 0.4 }); wb.prop('railing', x + 2, z1 - 0.2, 0, { y: 0.4 });
    wb.col.box(x, x + 4, z0, z0 + 0.4, 1.6); wb.col.box(x, x + 4, z1 - 0.4, z1, 1.6);
  }
  for (let x = x0 + 6; x < x1 - 4; x += 14) { wb.prop('lantern', x, z0 + 1.2, 0, { y: 0.4 }); wb.prop('lantern', x, z1 - 1.2, Math.PI, { y: 0.4 }); }
  wb.footprints.push({ x0, z0, x1, z1, h: 0, color: '#9a7a50', flat: true, pierDeck: true });
  (wb.allPiers || (wb.allPiers = [])).push({ x0, x1, z0, z1, kind });
  return { x0, x1, z0, z1 };
}

export function buildTacoma(wb) {
  const M = wb.M, r = wb.rng;
  corridor(wb);
  waterfront(wb);
  tacomaDome(wb);
  unionStation(wb);
  // North Shore ferry dock (Shilshole) + terminal data for the ferry system
  pier(wb, SHORE_X, -338, 14, 36, { kind: 'ferry' });
  const ns = signMesh('SHILSHOLE FERRY', 8, 1.4, { bg: '#0f6b4a', border: '#f4f4f0', w: 384, h: 64, font: 'bold 24px "Press Start 2P", monospace' });
  const nsy = landHeight(SHORE_X + 3, -338);
  wb.box(SHORE_X + 3, nsy, -345.5, 0.4, 4, 0.4, M.darkMetal, { collide: true });
  ns.position.set(SHORE_X + 3, nsy + 4.4, -345.5); ns.rotation.y = Math.PI / 2; wb.group.add(ns);
  wb.ferryTerminals = {
    seattle: { name: 'Seattle (Colman Dock)', end: SHORE_X - 62, z: 130, landYaw: Math.PI / 2 },
    tacoma: { name: 'Tacoma (Ruston Way)', end: TACOMA.shoreX - 60, z: 650, landYaw: Math.PI / 2 },
    north: { name: 'North Shore (Shilshole)', end: SHORE_X - 36, z: -338, landYaw: Math.PI / 2 },
  };
  // "Welcome to Tacoma" sign by the freeway
  const y = landHeight(I5_X + 14, 548);
  wb.box(I5_X + 14, y, 548, 0.5, 4, 0.5, M.darkMetal, { collide: true });
  wb.box(I5_X + 20, y, 548, 0.5, 4, 0.5, M.darkMetal, { collide: true });
  const s = signMesh('WELCOME TO TACOMA', 8, 2, { bg: '#0f6b4a', border: '#f4f4f0', w: 384, h: 96, font: 'bold 30px "Press Start 2P", monospace' });
  s.position.set(I5_X + 17, y + 4.6, 548); s.rotation.y = Math.PI; wb.group.add(s);
  void r;
}

// ------------------------------------------------------------------ I-5 corridor
function corridor(wb) {
  const M = wb.M, r = wb.rng;
  const zA = 292, zB = 552; // between Seattle's south edge and Tacoma's north edge
  // jersey barriers + median through the corridor (gap at the MX Park exit)
  const barrier = toon('#c9c6bd');
  for (let z = zA; z < zB; z += 8) {
    const gapW = Math.abs(z + 4 - 425) < 12;
    const y = landHeight(I5_X, z + 4);
    if (!gapW) wb.box(I5_X, y, z + 4, 0.5, 0.9, 8, barrier, { collide: true }); // median (open at the exit so both directions can turn off)
    if (!gapW) wb.box(I5_X - 11.6, y, z + 4, 0.6, 1, 8, barrier, { collide: true });
    wb.box(I5_X + 11.6, y, z + 4, 0.6, 1, 8, barrier, { collide: true });
  }
  // overhead sign gantries
  const gantry = (z, lines, face) => {
    const y = landHeight(I5_X, z);
    for (const dx of [-12.4, 12.4]) wb.box(I5_X + dx, y, z, 0.5, 7.5, 0.5, M.darkMetal, { collide: true });
    wb.box(I5_X, y + 7.3, z, 25, 0.5, 0.5, M.darkMetal);
    lines.forEach(([txt, sub], i) => {
      const m = signMesh(txt, 9, 2.4, { bg: '#0f6b4a', border: '#f4f4f0', fg: '#f4f4f0', w: 320, h: 86, font: 'bold 24px "Press Start 2P", monospace' });
      m.position.set(I5_X + (i ? 5.5 : -5.5) * (face > 0 ? -1 : 1), y + 6.1, z + face * 0.3); m.rotation.y = face > 0 ? 0 : Math.PI;
      wb.group.add(m);
      if (sub) { const sm = signMesh(sub, 4, 0.9, { bg: '#f0c020', border: '#1d1e22', fg: '#1d1e22', w: 192, h: 44, font: 'bold 16px "Press Start 2P", monospace' }); sm.position.set(m.position.x, y + 4.5, m.position.z); sm.rotation.y = m.rotation.y; wb.group.add(sm); }
    });
  };
  gantry(300, [['I-5 SOUTH', 'TACOMA 9'], ['EXIT 142', 'MX PARK']], -1);
  gantry(545, [['I-5 NORTH', 'SEATTLE 9'], ['EXIT 133', 'TACOMA DOME']], 1);
  // SoDo: warehouses + rail yard just south of Seattle
  for (let x = -150; x < 200; x += rand(r, 26, 40)) {
    const w = rand(r, 16, 24), d = rand(r, 14, 22), z0 = rand(r, 296, 302);
    if (x + w > I5_X - 16) break;
    if (x + w > MX_PARK.x0 - 4 && x < MX_PARK.x1 + 4 && z0 + d > MX_PARK.z0 - 4) continue;
    wb.building(x, z0, x + w, z0 + d, rand(r, 7, 11), pick(r, ['warehouse', 'brickBrown', 'garage']), { color: '#5a6a7a' });
  }
  // forests of Douglas fir along the freeway and around the MX park
  for (let i = 0; i < 360; i++) {
    const x = rand(r, SHORE_X + 6, 318), z = rand(r, 326, 552);
    if (Math.abs(x - I5_X) < 16) continue;
    if (x > MX_PARK.x0 - 6 && x < MX_PARK.x1 + 6 && z > MX_PARK.z0 - 6 && z < MX_PARK.z1 + 6) continue;
    if (Math.abs(z - 425) < 9 && x > MX_PARK.x1 - 2 && x < I5_X) continue; // the MX Park road
    wb.tree(x, z, r() < 0.8 ? 'pine' : 'oak');
  }
  // the coast between the cities: a beach path with benches
  wb.patch(SHORE_X, 300, SHORE_X + 10, TACOMA.z0 - 1, M.plaza, 0.05, { uvFn: (x, z) => [x / 4, z / 4] });
  for (let z = 310; z < TACOMA.z0 - 10; z += 40) wb.bench(SHORE_X + 3, z, -Math.PI / 2);
}

// ------------------------------------------------------------------ Ruston Way waterfront
function waterfront(wb) {
  const M = wb.M, sx = TACOMA.shoreX;
  // promenade between the bay and Ruston Way
  wb.patch(sx, TACOMA.z0 + 2, -86, 926, M.plaza, 0.06, { uvFn: (x, z) => [x / 4, z / 4] });
  wb.pedRings.push({ pts: [[-93, 566], [-91, 566], [-91, 914], [-93, 914]], doors: [], promenade: true });
  // ferry terminal pier + building, fishing pier, Old Town dock
  const fp = pier(wb, sx, 650, 22, 60, { kind: 'ferry' });
  const tb = wb.building(-128, 641, -114, 649, 6, 'officeGray', { color: '#2a6f5a', foundation: false });
  wb.footprints[wb.footprints.length - 1].pier = true;
  // keep a drive-through lane on the south half: building only covers the north half
  const fs = signMesh('TACOMA FERRY', 9, 1.6, { bg: '#0f6b4a', border: '#f4f4f0', w: 320, h: 56, font: 'bold 24px "Press Start 2P", monospace' });
  fs.position.set(-113.9, tb.top - 1.4, 645); fs.rotation.y = Math.PI / 2; wb.group.add(fs);
  const fishPier = pier(wb, sx, 830, 12, 50, { kind: 'fishing' });
  pier(wb, sx, 740, 10, 30, { kind: 'dock' });
  wb.tacomaFerryPier = fp;
  wb.tacomaFishPier = fishPier;
  // railings along the shoreline with gaps at the piers
  for (let z = TACOMA.z0 + 4; z < 920; z += 4) {
    if ([650, 830, 740].some((pz) => Math.abs(z + 2 - pz) < 13)) continue;
    wb.prop('railing', sx + 0.6, z + 2, Math.PI / 2, { y: landHeight(sx + 1, z + 2) - 0.1 });
    wb.col.box(sx + 0.3, sx + 0.9, z, z + 4, landHeight(sx + 1, z) + 1.3);
  }
  for (let z = 580; z < 915; z += 30) {
    if ([650, 830, 740].some((pz) => Math.abs(z - pz) < 15)) continue;
    wb.bench(sx + 3, z, -Math.PI / 2);
    wb.prop('lantern', -88, z + 15, Math.PI / 2, { collide: 0.25, h: 5 });
    wb.prop('flowerpot', -97, z + 8, 0, { collide: 0.5, h: 1 });
  }
  // Museum of Glass-style cone on the waterfront
  const gy = landHeight(-60, 575);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(5, 18, 12), toon('#b8bcc4'));
  cone.position.set(-60, gy + 9, 572); cone.rotation.z = 0.12; wb.batch.addObject(cone);
  wb.col.boxC(-60, 572, 8, 8, gy + 16);
}

// ------------------------------------------------------------------ Tacoma Dome
function tacomaDome(wb) {
  const b = wb.blocks.find((k) => k.key === '160,740');
  const M = wb.M;
  wb.patch(b.ix0, b.iz0, b.ix1, b.iz1, M.asphalt, 0.06, { uvFn: (x, z) => [x / 8, z / 8] });
  const cx = (b.ix0 + b.ix1) / 2, cz = (b.iz0 + b.iz1) / 2 + 2;
  const rx = 28, rz = 16, H = 15;
  const y = landHeight(cx, cz);
  // wooden geodesic dome: a lattice texture on a flattened hemisphere
  const c = T.makeCanvas(32, 32), x = c.getContext('2d');
  x.fillStyle = '#8a6a48'; x.fillRect(0, 0, 32, 32);
  x.strokeStyle = '#5a4030'; x.lineWidth = 2;
  for (let i = -32; i < 64; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 16, 32); x.stroke(); x.beginPath(); x.moveTo(i + 16, 0); x.lineTo(i, 32); x.stroke(); }
  x.beginPath(); x.moveTo(0, 16); x.lineTo(32, 16); x.stroke();
  const tex = T.canvasTexture(c); tex.repeat.set(16, 4);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), toonMap(tex, '#d0b896'));
  dome.scale.set(rx, H, rz); dome.position.set(cx, y + 3, cz);
  wb.batch.addObject(dome);
  // base ring wall + entrances
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 3.2, 40, 1, true), toon('#3a7bd5'));
  ring.scale.set(rx, 1, rz); ring.position.set(cx, y + 1.5, cz); wb.batch.addObject(ring);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.01, 1.01, 0.5, 40, 1, true), toon('#f4f4f0'));
  band.scale.set(rx, 1, rz); band.position.set(cx, y + 3.1, cz); wb.batch.addObject(band);
  // collision: slices of the ellipse, each with the dome's height there
  for (let i = -6; i < 6; i++) {
    const a = (i + 0.5) / 6, hz = rz * Math.sqrt(Math.max(0, 1 - a * a));
    const top = y + 3 + H * Math.sqrt(Math.max(0, 1 - a * a));
    wb.col.box(cx + (i / 6) * rx, cx + ((i + 1) / 6) * rx, cz - hz, cz + hz, top);
  }
  wb.footprints.push({ x0: cx - rx, z0: cz - rz, x1: cx + rx, z1: cz + rz, h: H, color: '#8a6a48', round: true });
  const s = signMesh('TACOMA DOME', 12, 2, { bg: '#1d1e22', border: '#3a7bd5', fg: '#f4f4f0', w: 384, h: 64, font: 'bold 28px "Press Start 2P", monospace' });
  s.position.set(cx, y + 6.5, cz - rz - 2.2); s.rotation.y = Math.PI; wb.group.add(s);
  for (const dx of [-6, 6]) wb.box(cx + dx, y, cz - rz - 2.2, 0.4, 6, 0.4, M.darkMetal, { collide: true });
  // parked cars around the dome
  const cars = ['carRed', 'carBlue', 'carWhite', 'carYellow', 'carGreen'];
  for (let xx = b.ix0 + 3; xx < b.ix1 - 3; xx += 3.4) {
    if (wb.rng() < 0.55) { const z = b.iz1 - 3; wb.prop(pick(wb.rng, cars), xx, z, Math.PI); wb.col.box(xx - 1, xx + 1, z - 2.1, z + 2.1, landHeight(xx, z) + 1.5); }
  }
  wb.tacomaDome = { x: cx, z: cz, rx, rz, y };
}

// ------------------------------------------------------------------ Union Station
function unionStation(wb) {
  const b = wb.blocks.find((k) => k.key === '40,680');
  const M = wb.M;
  wb.patch(b.ix0, b.iz0, b.ix1, b.iz1, M.plaza, 0.06, { uvFn: (x, z) => [x / 4, z / 4] });
  const x0 = b.ix0 + 4, x1 = b.ix1 - 4, z0 = b.iz0 + 6, z1 = b.iz1 - 4;
  const res = wb.building(x0, z0, x1, z1, 11, 'brickCream', { color: '#b98a5a' });
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const copper = toon('#4fa58a');
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 3, 20), M.trim);
  drum.position.set(cx, res.top + 1.5, cz); wb.batch.addObject(drum);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), copper);
  dome.position.set(cx, res.top + 3, cz); wb.batch.addObject(dome);
  const lantern = boxMesh(1.4, 2.4, 1.4, copper, cx, res.top + 11, cz); wb.batch.addObject(lantern);
  wb.col.boxC(cx, cz, 14, 14, res.top + 9);
  // big arched window + sign facing S 11th St
  wb.box(cx, res.ground + 1, z0 - 0.15, 9, 7, 0.3, toon('#2f4660'));
  const s = signMesh('UNION STATION', 11, 1.6, { bg: '#2a1f16', border: '#d9a63a', fg: '#ffd98a', w: 448, h: 64, font: 'bold 28px "Press Start 2P", monospace' });
  s.position.set(cx, res.ground + 9, z0 - 0.35); s.rotation.y = Math.PI; wb.group.add(s);
  wb.addDoor(b, cx, z0, Math.PI);
  for (let i = 0; i < 6; i++) wb.tree(x0 + 2 + i * ((x1 - x0 - 4) / 5), b.iz0 + 2.5, 'oak');
}
