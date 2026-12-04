// Builds the static city: terrain, water, roads, sidewalks, blocks of buildings and props.
// All static geometry goes through StaticBatch (merged per material) and PropInstancer
// (InstancedMesh) so the whole city renders in a few dozen draw calls.
import * as THREE from 'three';
import { mulberry32, rand, randInt, pick, shade } from '../core/utils.js';
import {
  AVENUES, STREETS, BOUNDS, WATER_Y, SHORE_X, CANAL, ROAD_HALF, SIDEWALK, DIRT_PARK,
  heightAt, landHeight, isWater, computeBlocks, buildRoadGraph, POIS, TACOMA,
} from './layout.js';
import { buildTacoma } from './Tacoma.js';
import * as T from './textures.js';
import { toon, toonMap, glow, tiledBox, StaticBatch, PropInstancer, partBox, partCyl } from './materials.js';
import { buildLandmarks } from './Landmarks.js';

export class WorldBuilder {
  constructor(scene, collision) {
    this.scene = scene;
    this.col = collision;
    this.rng = mulberry32(20260412);
    this.batch = new StaticBatch();
    this.props = new PropInstancer();
    this.group = new THREE.Group();
    this.group.name = 'city';
    scene.add(this.group);
    this.footprints = []; // for the map: {x0,z0,x1,z1,color}
    this.benches = [];
    this.pedRings = [];
    this.houseDoors = [];
    this.signalHeads = [];
    this.parks = [];
    this.blocks = computeBlocks();
    this.graph = buildRoadGraph();
    this.animated = []; // objects with update(dt,t)
    this.interactables = [];
    this._initMaterials();
    this._defineProps();
  }

  _initMaterials() {
    const M = (this.M = {});
    M.facade = {};
    for (const n of T.FACADE_NAMES) {
      const f = T.facade(n);
      M.facade[n] = { mat: toonMap(f.map), tileW: f.tileW, tileH: f.tileH };
    }
    M.roof = toonMap(T.roofTex());
    M.road = toonMap(T.roadTex());
    M.asphalt = toonMap(T.asphaltTex());
    M.sidewalk = toonMap(T.sidewalkTex());
    M.plaza = toonMap(T.plazaTex());
    M.crosswalk = toonMap(T.crosswalkTex(), '#ffffff', { transparent: true, alphaTest: 0.5 });
    M.wood = toonMap(T.woodTex());
    M.dirt = toonMap(T.dirtTex());
    M.concrete = toonMap(T.concreteTex());
    const g = T.grassTex().clone(); g.needsUpdate = true;
    M.grassPatch = toonMap(g);
    M.shingles = ['#3b3f4a', '#6b3b2a', '#2f4a3a', '#4a4f6b'].map((c) => toonMap(T.shingleTex(c)));
    M.trim = toon('#f2efe6');
    M.door = toon('#5a3a22');
    M.doorGlass = toon('#2a3d55');
    M.metal = toon('#5c6068');
    M.darkMetal = toon('#33363c');
    M.white = toon('#f4f4f0');
    M.black = toon('#1d1e22');
    M.awnings = ['#c0392b', '#2e8b57', '#2c6fbb', '#e0a526', '#8e44ad', '#d35400'].map((c) => toon(c));
    M.signGlow = ['#ff4d6d', '#ffd23f', '#3ee0ff', '#7dff6b', '#ff8c1a'].map((c) => glow(c, 1.2));
    M.seawall = toon('#8f8d86');
  }

  _defineProps() {
    const P = this.props, M = this.M;
    const pineMat = toon('#2f6b3a'), pineDark = toon('#24552f'), trunk = toon('#6b4426');
    P.define('pine', [
      partBox(0.45, 1.6, 0.45, trunk, 0, 0.8, 0),
      partBox(2.8, 1.5, 2.8, pineDark, 0, 2.2, 0),
      partBox(2.1, 1.4, 2.1, pineMat, 0, 3.4, 0, 0, Math.PI / 4),
      partBox(1.3, 1.3, 1.3, pineDark, 0, 4.5, 0),
      partBox(0.6, 0.8, 0.6, pineMat, 0, 5.4, 0, 0, Math.PI / 4),
    ]);
    const oakMat = toon('#4f9a3a'), oakLight = toon('#6cb84a');
    P.define('oak', [
      partBox(0.45, 2.2, 0.45, trunk, 0, 1.1, 0),
      partBox(2.6, 2.0, 2.6, oakMat, 0, 3.0, 0),
      partBox(1.6, 1.4, 1.6, oakLight, 0.7, 3.9, 0.3),
      partBox(1.4, 1.2, 1.4, oakLight, -0.8, 3.4, -0.6),
    ]);
    const pink = toon('#f2a3c4'), pinkL = toon('#ffc8dd');
    P.define('blossom', [
      partBox(0.4, 2.0, 0.4, trunk, 0, 1.0, 0),
      partBox(2.4, 1.6, 2.4, pink, 0, 2.7, 0),
      partBox(1.4, 1.2, 1.4, pinkL, 0.5, 3.5, 0.2),
    ]);
    P.define('lamp', [
      partBox(0.18, 5, 0.18, M.darkMetal, 0, 2.5, 0),
      partBox(0.12, 0.12, 1.2, M.darkMetal, 0, 4.9, 0.55),
      { ...partBox(0.4, 0.2, 0.5, glow('#ffe9a8', 0.8), 0, 4.8, 1.1), shadow: false },
      partBox(0.4, 0.4, 0.4, M.darkMetal, 0, 0.2, 0),
    ]);
    const benchWood = toon('#a0683a');
    P.define('bench', [
      partBox(1.8, 0.1, 0.5, benchWood, 0, 0.48, 0),
      partBox(1.8, 0.45, 0.08, benchWood, 0, 0.78, -0.24),
      partBox(0.1, 0.48, 0.5, M.black, -0.8, 0.24, 0),
      partBox(0.1, 0.48, 0.5, M.black, 0.8, 0.24, 0),
    ]);
    P.define('trash', [partCyl(0.3, 0.27, 0.9, toon('#2f5d4a'), 0, 0.45, 0, 8), partCyl(0.32, 0.32, 0.06, M.black, 0, 0.92, 0, 8)]);
    P.define('hydrant', [partCyl(0.14, 0.17, 0.6, toon('#d8282a'), 0, 0.3, 0, 6), partBox(0.42, 0.1, 0.1, toon('#d8282a'), 0, 0.4, 0), partCyl(0.12, 0.12, 0.1, toon('#ffd23f'), 0, 0.65, 0, 6)]);
    P.define('mailbox', [partBox(0.5, 0.55, 0.45, toon('#2c55b8'), 0, 0.75, 0), partBox(0.1, 0.5, 0.1, M.black, 0, 0.25, 0)]);
    P.define('busstop', [
      partBox(3.2, 0.1, 1.4, M.darkMetal, 0, 2.6, 0),
      partBox(0.1, 2.6, 0.1, M.darkMetal, -1.5, 1.3, -0.6), partBox(0.1, 2.6, 0.1, M.darkMetal, 1.5, 1.3, -0.6),
      partBox(3.0, 1.8, 0.05, toon('#9fd0e8', { transparent: true, opacity: 0.55 }), 0, 1.5, -0.65),
      partBox(2.4, 0.1, 0.45, benchWood, 0, 0.5, -0.35),
    ]);
    P.define('cone', [partCyl(0.04, 0.22, 0.6, toon('#ff7a1a'), 0, 0.3, 0, 6), partBox(0.5, 0.05, 0.5, M.black, 0, 0.02, 0)]);
    P.define('barrier', [partBox(1.6, 0.8, 0.5, toon('#e8e4da'), 0, 0.4, 0), partBox(1.62, 0.2, 0.52, toon('#ff6a1a'), 0, 0.6, 0)]);
    P.define('hay', [partBox(1.4, 0.8, 0.8, toon('#e0c060'), 0, 0.4, 0), partBox(1.42, 0.05, 0.82, toon('#b89a40'), 0, 0.6, 0)]);
    P.define('tires', [partCyl(0.45, 0.45, 0.3, toon('#222226'), 0, 0.15, 0, 10), partCyl(0.45, 0.45, 0.3, toon('#2a2a2e'), 0, 0.46, 0, 10), partCyl(0.45, 0.45, 0.3, toon('#222226'), 0, 0.77, 0, 10)]);
    P.define('crate', [partBox(0.9, 0.9, 0.9, toon('#b07a40'), 0, 0.45, 0), partBox(0.92, 0.1, 0.92, toon('#7a5028'), 0, 0.6, 0)]);
    P.define('planter', [partBox(1.4, 0.6, 1.4, toon('#9a958c'), 0, 0.3, 0), partBox(1.2, 0.5, 1.2, toon('#4f9a3a'), 0, 0.75, 0), partBox(0.3, 0.2, 0.3, toon('#ff6fa0'), 0.3, 1.05, 0.2), partBox(0.3, 0.2, 0.3, toon('#ffd23f'), -0.3, 1.05, -0.2)]);
    // --- props modelled on the street-props concept sheet ---
    const gold = toon('#d9a63a'), iron = toon('#2a2c33');
    P.define('lantern', [
      partBox(0.5, 0.5, 0.5, iron, 0, 0.25, 0), partBox(0.22, 3.6, 0.22, iron, 0, 2.1, 0),
      partBox(0.32, 0.12, 0.32, gold, 0, 1.2, 0), partBox(0.34, 0.12, 0.34, gold, 0, 3.85, 0),
      { ...partBox(0.5, 0.65, 0.5, glow('#ffd98a', 1.1), 0, 4.25, 0), shadow: false },
      partBox(0.64, 0.12, 0.64, iron, 0, 4.62, 0), partBox(0.2, 0.22, 0.2, iron, 0, 4.78, 0),
    ]);
    const umbR = toon('#d8282a'), umbY = toon('#ffd23f');
    P.define('foodcart', [
      partBox(1.8, 0.85, 0.9, toon('#c9ccd2'), 0, 0.85, 0), partBox(1.82, 0.12, 0.92, umbY, 0, 0.9, 0),
      partCyl(0.25, 0.25, 0.12, M.black, -0.6, 0.25, 0.47, 8), partCyl(0.25, 0.25, 0.12, M.black, 0.6, 0.25, -0.47, 8),
      partBox(0.08, 1.6, 0.08, iron, 0, 2.0, 0),
      partBox(2.4, 0.18, 0.6, umbR, 0, 2.85, -0.6), partBox(2.4, 0.18, 0.6, umbY, 0, 2.95, 0), partBox(2.4, 0.18, 0.6, umbR, 0, 2.85, 0.6),
      partBox(0.25, 0.3, 0.25, toon('#ff4d2a'), -0.5, 1.45, 0), partBox(0.25, 0.3, 0.25, toon('#ffd23f'), -0.15, 1.45, 0),
    ]);
    P.define('vending', [
      partBox(1.0, 2.0, 0.8, toon('#d8282a'), 0, 1.0, 0),
      { ...partBox(0.62, 1.3, 0.05, glow('#bfe8ff', 0.7), -0.12, 1.25, 0.41), shadow: false },
      partBox(0.22, 0.6, 0.05, toon('#1d1e22'), 0.33, 1.3, 0.41), partBox(0.8, 0.22, 0.05, toon('#1d1e22'), 0, 0.3, 0.41),
    ]);
    P.define('flowerpot', [
      partCyl(0.6, 0.48, 0.65, toon('#8f8c86'), 0, 0.33, 0, 8), partCyl(0.55, 0.55, 0.25, toon('#3f8a34'), 0, 0.72, 0, 8),
      partBox(0.28, 0.22, 0.28, toon('#ff6fb0'), 0.25, 0.92, 0.1), partBox(0.26, 0.2, 0.26, toon('#9b6bff'), -0.25, 0.9, 0.15),
      partBox(0.26, 0.22, 0.26, toon('#ffb82a'), 0.02, 0.98, -0.28), partBox(0.22, 0.18, 0.22, toon('#ff6fb0'), -0.2, 0.95, -0.2),
    ]);
    P.define('bikerack', [
      partBox(0.08, 0.8, 0.08, M.darkMetal, -0.5, 0.4, -0.3), partBox(0.08, 0.8, 0.08, M.darkMetal, -0.5, 0.4, 0.3), partBox(0.08, 0.08, 0.68, M.darkMetal, -0.5, 0.8, 0),
      partBox(0.08, 0.8, 0.08, M.darkMetal, 0.5, 0.4, -0.3), partBox(0.08, 0.8, 0.08, M.darkMetal, 0.5, 0.4, 0.3), partBox(0.08, 0.08, 0.68, M.darkMetal, 0.5, 0.8, 0),
    ]);
    P.define('meter', [partBox(0.1, 1.1, 0.1, iron, 0, 0.55, 0), partBox(0.28, 0.4, 0.22, toon('#4a4d55'), 0, 1.3, 0), { ...partBox(0.16, 0.1, 0.02, glow('#7dff6b', 0.8), 0, 1.38, 0.12), shadow: false }]);
    P.define('railing', [partBox(4, 0.08, 0.08, M.black, 0, 1.0, 0), partBox(4, 0.06, 0.06, M.black, 0, 0.55, 0), partBox(0.1, 1.05, 0.1, M.black, -1.95, 0.52, 0), partBox(0.1, 1.05, 0.1, M.black, 1.95, 0.52, 0)]);
    P.define('piling', [partCyl(0.35, 0.35, 9, toon('#4a3a2a'), 0, -4.4, 0, 6)]);
    P.define('signalPole', [partBox(0.22, 5.2, 0.22, toon('#3a3d44'), 0, 2.6, 0), partBox(0.3, 0.3, 0.3, toon('#3a3d44'), 0, 0.15, 0)]);
    const carColors = { carRed: '#c0392b', carBlue: '#2c6fbb', carWhite: '#e8e8e4', carYellow: '#f0c020', carGreen: '#2e8b57' };
    for (const [n, c] of Object.entries(carColors)) {
      P.define(n, [
        partBox(1.9, 0.7, 4.2, toon(c), 0, 0.65, 0),
        partBox(1.7, 0.6, 2.2, toon(shade(c, -0.15)), 0, 1.25, -0.2),
        partBox(1.72, 0.45, 2.0, toon('#2a3d55'), 0, 1.28, -0.2),
        partBox(2.0, 0.5, 0.6, M.black, 0, 0.35, 1.3), partBox(2.0, 0.5, 0.6, M.black, 0, 0.35, -1.3),
      ]);
    }
  }

  // ---------- helpers ----------
  /** Batched box. Returns the collision volume if collide. */
  box(x, y, z, w, h, d, mat, { collide = false, top, noCamera = false } = {}) {
    const g = mat && mat.map ? tiledBox(w, h, d, 2, 2, 2) : new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Matrix4().makeTranslation(x, y + h / 2, z);
    this.batch.add(g, mat, m);
    g.dispose();
    if (collide) return this.col.box(x - w / 2, x + w / 2, z - d / 2, z + d / 2, top !== undefined ? top : y + h, { noCamera });
    return null;
  }
  /** Building with a tiled facade. Returns {top, base}. */
  building(x0, z0, x1, z1, h, facadeName, { roofMat, color = '#888', collide = true, map = true, foundation = true } = {}) {
    const base = Math.min(landHeight(x0, z0), landHeight(x1, z0), landHeight(x0, z1), landHeight(x1, z1)) - (foundation ? 1.5 : 0);
    const ground = Math.max(landHeight(x0, z0), landHeight(x1, z0), landHeight(x0, z1), landHeight(x1, z1));
    const top = ground + h;
    const w = x1 - x0, d = z1 - z0, hh = top - base;
    const f = this.M.facade[facadeName];
    const g = tiledBox(w, hh, d, f.tileW, f.tileH, 8);
    // shift v so windows start at street level rather than at the sunk foundation
    const uv = g.attributes.uv;
    const off = (ground - base) / f.tileH;
    for (let fc of [0, 1, 4, 5]) for (let i = 0; i < 4; i++) { const k = fc * 4 + i; uv.setY(k, uv.getY(k) - off); }
    const roof = roofMat || this.M.roof;
    this.batch.add(g, [f.mat, f.mat, roof, roof, f.mat, f.mat], new THREE.Matrix4().makeTranslation((x0 + x1) / 2, base + hh / 2, (z0 + z1) / 2));
    g.dispose();
    if (collide) this.col.box(x0, x1, z0, z1, top);
    if (map) this.footprints.push({ x0, z0, x1, z1, h, color });
    return { top, base, ground };
  }
  /** Ground patch following the terrain. uvFn(x,z)->[u,v]. */
  patch(x0, z0, x1, z1, mat, yOff = 0.05, { step = 4, uvFn, useLand = true } = {}) {
    if (x1 <= x0 || z1 <= z0) return;
    const nx = Math.max(1, Math.ceil((x1 - x0) / step)), nz = Math.max(1, Math.ceil((z1 - z0) / step));
    const pos = [], uvs = [];
    const H = useLand ? landHeight : heightAt;
    const uvf = uvFn || ((x, z) => [x / 4, z / 4]);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const ax = x0 + ((x1 - x0) * i) / nx, bx = x0 + ((x1 - x0) * (i + 1)) / nx;
      const az = z0 + ((z1 - z0) * j) / nz, bz = z0 + ((z1 - z0) * (j + 1)) / nz;
      const v = (x, z) => { pos.push(x, H(x, z) + yOff, z); uvs.push(...uvf(x, z)); };
      v(ax, az); v(ax, bz); v(bx, az);
      v(bx, az); v(ax, bz); v(bx, bz);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    this.batch.add(g, mat);
    g.dispose();
  }
  prop(name, x, z, rot = 0, { collide = 0, y, h = 2.5, scale = 1 } = {}) {
    const yy = y !== undefined ? y : landHeight(x, z);
    this.props.place(name, x, yy, z, rot, scale);
    if (collide) this.col.box(x - collide, x + collide, z - collide, z + collide, yy + h);
  }
  tree(x, z, kind) {
    if (isWater(x, z)) return;
    const k = kind || pick(this.rng, ['pine', 'pine', 'oak', 'oak', 'blossom']);
    this.prop(k, x, z, this.rng() * Math.PI, { collide: 0.35, h: 4, scale: rand(this.rng, 0.85, 1.25) });
  }
  bench(x, z, rot, y) {
    this.prop('bench', x, z, rot, { y });
    const yy = y !== undefined ? y : landHeight(x, z);
    this.col.box(x - 0.7, x + 0.7, z - 0.7, z + 0.7, yy + 0.5);
    // seat point slightly in front of the backrest (bench faces +z local)
    this.benches.push({ x: x + Math.sin(rot) * 0.15, z: z + Math.cos(rot) * 0.15, y: yy, rot, taken: false });
  }

  // ---------- build pipeline ----------
  async build(progress = () => {}) {
    const steps = [
      ['Raising the hills', () => this.buildTerrain()],
      ['Filling Elliott Bay', () => this.buildWater()],
      ['Paving streets', () => this.buildRoads()],
      ['Building neighbourhoods', () => this.buildBlocks()],
      ['Waterfront & piers', () => this.buildWaterfront()],
      ['North shore', () => this.buildNorthShore()],
      ['Landmarks', () => buildLandmarks(this)],
      ['Tacoma & Interstate 5', () => buildTacoma(this)],
      ['Street furniture', () => this.buildStreetProps()],
      ['Forests & mountains', () => this.buildScenery()],
      ['Merging geometry', () => this.finish()],
    ];
    for (let i = 0; i < steps.length; i++) {
      progress(steps[i][0], i / steps.length);
      await new Promise((r) => setTimeout(r, 16));
      steps[i][1]();
    }
    progress('Ready!', 1);
  }

  buildTerrain() {
    const W = BOUNDS.x1 - BOUNDS.x0 + 80, D = BOUNDS.z1 - BOUNDS.z0 + 80;
    const cx = (BOUNDS.x0 + BOUNDS.x1) / 2, cz = (BOUNDS.z0 + BOUNDS.z1) / 2;
    const seg = 4;
    const g = new THREE.PlaneGeometry(W, D, Math.round(W / seg), Math.round(D / seg));
    g.rotateX(-Math.PI / 2);
    g.translate(cx, 0, cz);
    const p = g.attributes.position;
    const colors = [];
    const dirt = new THREE.Color('#c79a5c'), sand = new THREE.Color('#c8b98a'), white = new THREE.Color('#ffffff'), edge = new THREE.Color('#8fbf6a');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const w = isWater(x, z);
      let y = w ? -8 : landHeight(x, z);
      const out = x > BOUNDS.x1 || z > BOUNDS.z1 || z < BOUNDS.z0;
      if (out && !w) y += Math.max(0, (Math.max(x - BOUNDS.x1, z - BOUNDS.z1, BOUNDS.z0 - z)) * 0.5);
      p.setY(i, y);
      let c = white;
      if (w) c = sand;
      else if (x > DIRT_PARK.x0 && x < DIRT_PARK.x1 && z > DIRT_PARK.z0 && z < DIRT_PARK.z1) c = dirt;
      else if (out) c = edge;
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const tex = T.grassTex().clone();
    tex.needsUpdate = true;
    tex.repeat.set(W / 6, D / 6);
    const mesh = new THREE.Mesh(g, toonMap(tex, '#ffffff', { vertexColors: true }));
    mesh.receiveShadow = true;
    mesh.name = 'terrain';
    this.group.add(mesh);
    this.terrain = mesh;
  }

  buildWater() {
    const tex = T.waterTex();
    tex.repeat.set(120, 120);
    const mat = new THREE.MeshToonMaterial({ color: '#ffffff', map: tex, gradientMap: this.M.roof.gradientMap, transparent: true, opacity: 0.92 });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), mat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, WATER_Y, 0);
    water.receiveShadow = true;
    this.group.add(water);
    this.animated.push({ update: (dt, t) => { tex.offset.x = t * 0.004; tex.offset.y = Math.sin(t * 0.3) * 0.01; } });
    // Seawall along the bay and canal banks
    // Tacoma: Commencement Bay shoreline + the step where the shore turns east
    for (let z = TACOMA.z0; z < TACOMA.z1; z += 8) this.box(TACOMA.shoreX + 0.6, -8, z + 4, 1.4, 8 + landHeight(TACOMA.shoreX + 1, z + 4) + 0.35, 8, this.M.seawall);
    for (let x = SHORE_X; x < TACOMA.shoreX; x += 8) this.box(x + 4, -8, TACOMA.z0 - 0.6, 8, 8 + landHeight(x + 4, TACOMA.z0 - 1) + 0.35, 1.4, this.M.seawall);
    for (let z = -352; z < TACOMA.z0; z += 8) {
      if (z > CANAL.z0 - 8 && z < CANAL.z1) continue;
      this.box(SHORE_X + 0.6, -8, z + 4, 1.4, 8 + landHeight(SHORE_X + 1, z + 4) + 0.35, 8, this.M.seawall);
    }
    for (const zz of [CANAL.z0, CANAL.z1]) {
      for (let x = SHORE_X; x < 330; x += 8) {
        if (Math.abs(x + 4 - 70) < 8 || Math.abs(x + 4 - 190) < 8) continue;
        const zc = zz === CANAL.z0 ? zz - 0.6 : zz + 0.6;
        this.box(x + 4, -8, zc, 8, 8 + landHeight(x + 4, zc) + 0.3, 1.4, this.M.seawall);
      }
    }
  }

  buildRoads() {
    const M = this.M;
    for (const a of AVENUES) {
      const segs = [[a.z0, a.z1]];
      for (const [z0, z1] of segs) this.patch(a.x - ROAD_HALF, z0, a.x + ROAD_HALF, z1, M.road, 0.03, { step: 4, uvFn: (x, z) => [(x - a.x + ROAD_HALF) / 12, z / 12] });
      if (a.freeway) {
        // extra lanes + shoulders either side of I-5
        for (const sgn of [-1, 1]) this.patch(sgn < 0 ? a.x - ROAD_HALF - 5 : a.x + ROAD_HALF, a.z0, sgn < 0 ? a.x - ROAD_HALF : a.x + ROAD_HALF + 5, a.z1, M.asphalt, 0.028, { step: 4, uvFn: (x, z) => [x / 8, z / 8] });
      }
    }
    for (const s of STREETS) {
      this.patch(s.x0, s.z - ROAD_HALF, s.x1, s.z + ROAD_HALF, M.road, 0.035, { step: 4, uvFn: (x, z) => [(z - s.z + ROAD_HALF) / 12, x / 12] });
    }
    for (const n of this.graph.nodes) {
      this.patch(n.x - ROAD_HALF, n.z - ROAD_HALF, n.x + ROAD_HALF, n.z + ROAD_HALF, M.asphalt, 0.045, { step: 6, uvFn: (x, z) => [x / 8, z / 8] });
      if (n.lights) {
        const cw = (x0, z0, x1, z1, along) => this.patch(x0, z0, x1, z1, M.crosswalk, 0.055, { step: 6, uvFn: (x, z) => (along ? [x / 2.4, z / 2.4] : [z / 2.4, x / 2.4]) });
        cw(n.x - ROAD_HALF, n.z - ROAD_HALF - 2.6, n.x + ROAD_HALF, n.z - ROAD_HALF, true);
        cw(n.x - ROAD_HALF, n.z + ROAD_HALF, n.x + ROAD_HALF, n.z + ROAD_HALF + 2.6, true);
        cw(n.x - ROAD_HALF - 2.6, n.z - ROAD_HALF, n.x - ROAD_HALF, n.z + ROAD_HALF, false);
        cw(n.x + ROAD_HALF, n.z - ROAD_HALF, n.x + ROAD_HALF + 2.6, n.z + ROAD_HALF, false);
        // signal poles on two corners
        for (const [sx, sz] of [[1, 1], [-1, -1]]) {
          const px = n.x + sx * (ROAD_HALF + 1.2), pz = n.z + sz * (ROAD_HALF + 1.2);
          const y = landHeight(px, pz);
          this.prop('signalPole', px, pz, 0, { collide: 0.2, h: 5 });
          this.signalHeads.push({ x: px, y: y + 4.6, z: pz, axis: 'z', face: sz > 0 ? 1 : -1 });
          this.signalHeads.push({ x: px, y: y + 4.6, z: pz, axis: 'x', face: sx > 0 ? 1 : -1 });
        }
      }
    }
    // Sidewalks around every block
    for (const b of this.blocks) {
      const o = ROAD_HALF, s = SIDEWALK;
      const sw = (x0, z0, x1, z1) => this.patch(x0, z0, x1, z1, M.sidewalk, 0.07, { step: 4, uvFn: (x, z) => [x / 2, z / 2] });
      if (!b.edgeN) sw(b.x0 + o, b.z0 + o, b.x1 - (b.edgeE ? 0 : o), b.z0 + o + s);
      if (!b.edgeS) sw(b.x0 + o, b.z1 - o - s, b.x1 - (b.edgeE ? 0 : o), b.z1 - o);
      sw(b.x0 + o, b.z0 + o + (b.edgeN ? -o + 4 : s), b.x0 + o + s, b.z1 - o - (b.edgeS ? -o + 4 : s));
      if (!b.edgeE) sw(b.x1 - o - s, b.z0 + o + (b.edgeN ? -o + 4 : s), b.x1 - o, b.z1 - o - (b.edgeS ? -o + 4 : s));
      if (!b.edgeN && !b.edgeS && !b.edgeE) {
        const r = 1.6 + o;
        this.pedRings.push({ pts: [[b.x0 + r, b.z0 + r], [b.x1 - r, b.z0 + r], [b.x1 - r, b.z1 - r], [b.x0 + r, b.z1 - r]], block: b, doors: [] });
        b.ring = this.pedRings[this.pedRings.length - 1];
      }
    }
  }

  buildBlocks() {
    for (const b of this.blocks) {
      if (b.special) { b.doors = []; continue; } // handled in Landmarks
      if (b.x0 === -160) this.bluffBlock(b);
      else if (b.district === 'downtown' || b.district === 'tacomaDowntown') this.downtownBlock(b);
      else if (b.district === 'market' || b.district === 'tacomaWaterfront') this.marketBlock(b);
      else this.residentialBlock(b);
    }
  }
  addDoor(b, x, z, faceRot) {
    if (b.ring) b.ring.doors.push({ x: x + Math.sin(faceRot) * 1.2, z: z + Math.cos(faceRot) * 1.2 });
    const y = landHeight(x, z);
    this.box(x + Math.sin(faceRot) * 0.02, y, z + Math.cos(faceRot) * 0.02, Math.abs(Math.cos(faceRot)) > 0.5 ? 1.6 : 0.2, 2.4, Math.abs(Math.cos(faceRot)) > 0.5 ? 0.2 : 1.6, this.M.doorGlass);
  }

  downtownBlock(b) {
    const r = this.rng;
    const core = b.tacoma ? 0.5 * Math.max(0, 1 - Math.hypot(b.cx - 40, b.cz - 650) / 140) : Math.max(0, 1 - Math.hypot(b.cx - 60, b.cz + 70) / 190);
    const roll = r();
    const facades = ['glassBlue', 'glassTeal', 'glassDark', 'officeGray', 'officeTan', 'glassBlue'];
    const H = () => 16 + core * 75 * rand(r, 0.5, 1.25) + rand(r, 0, 14);
    if (roll < 0.1 && core < 0.7) {
      // pocket plaza
      this.patch(b.ix0, b.iz0, b.ix1, b.iz1, this.M.plaza, 0.06, { uvFn: (x, z) => [x / 4, z / 4] });
      for (let i = 0; i < 6; i++) this.tree(rand(r, b.ix0 + 4, b.ix1 - 4), rand(r, b.iz0 + 4, b.iz1 - 4), pick(r, ['oak', 'blossom']));
      this.bench(b.cx - 6, b.cz, Math.PI / 2); this.bench(b.cx + 6, b.cz, -Math.PI / 2);
      const y = landHeight(b.cx, b.cz);
      this.box(b.cx, y, b.cz, 5, 0.7, 5, this.M.concrete, { collide: true });
      this.box(b.cx, y + 0.71, b.cz, 4.2, 0.02, 4.2, toon('#4fa8e8'));
      this.parks.push({ x0: b.ix0, z0: b.iz0, x1: b.ix1, z1: b.iz1 });
      return;
    }
    if (roll < 0.2) {
      // surface parking lot
      this.patch(b.ix0, b.iz0, b.ix1, b.iz1, this.M.asphalt, 0.06, { uvFn: (x, z) => [x / 8, z / 8] });
      const cars = ['carRed', 'carBlue', 'carWhite', 'carYellow', 'carGreen'];
      for (let x = b.ix0 + 4; x < b.ix1 - 3; x += 3.2) for (const z of [b.iz0 + 5, b.iz1 - 5]) {
        if (r() < 0.6) { this.prop(pick(r, cars), x, z, z < b.cz ? 0 : Math.PI); this.col.box(x - 1, x + 1, z - 2.1, z + 2.1, landHeight(x, z) + 1.5); }
      }
      this.footprints.push({ x0: b.ix0, z0: b.iz0, x1: b.ix1, z1: b.iz1, h: 0, color: '#6d7078', flat: true });
      return;
    }
    this.patch(b.ix0, b.iz0, b.ix1, b.iz1, this.M.concrete, 0.06, { uvFn: (x, z) => [x / 4, z / 4] });
    const lots = roll < 0.42
      ? [[b.ix0 + 3, b.iz0 + 3, b.ix1 - 3, b.iz1 - 3]]
      : (() => {
        const mx = b.cx, mz = b.cz, g = 1.8;
        return [[b.ix0, b.iz0, mx - g, mz - g], [mx + g, b.iz0, b.ix1, mz - g], [b.ix0, mz + g, mx - g, b.iz1], [mx + g, mz + g, b.ix1, b.iz1]];
      })();
    for (const [x0, z0, x1, z1] of lots) {
      const w = x1 - x0, d = z1 - z0;
      const bw = Math.min(w, rand(r, w * 0.7, w)), bd = Math.min(d, rand(r, d * 0.7, d));
      // align to outer corner of the block
      const ax0 = x0 < b.cx ? x0 : x1 - bw, az0 = z0 < b.cz ? z0 : z1 - bd;
      const fac = pick(r, facades);
      const h = H() * (lots.length === 1 ? 1.25 : 1);
      const res = this.building(ax0, az0, ax0 + bw, az0 + bd, h, fac, { color: '#4b5d7a' });
      if (h > 40 && r() < 0.65) {
        const sw = bw * 0.65, sd = bd * 0.65, sx = ax0 + (bw - sw) / 2, sz = az0 + (bd - sd) / 2;
        const g = tiledBox(sw, h * 0.28, sd, 16, 16, 8);
        const f = this.M.facade[fac];
        this.batch.add(g, [f.mat, f.mat, this.M.roof, this.M.roof, f.mat, f.mat], new THREE.Matrix4().makeTranslation(sx + sw / 2, res.top + h * 0.14, sz + sd / 2));
        if (r() < 0.5) this.box(sx + sw / 2, res.top + h * 0.28, sz + sd / 2, 0.4, 12, 0.4, this.M.metal);
      } else {
        this.box(ax0 + bw * 0.3, res.top, az0 + bd * 0.4, 3, 1.6, 3, this.M.metal);
      }
      // entrance doors on street sides
      const fz = az0 < b.cz ? az0 : az0 + bd, fx = ax0 < b.cx ? ax0 : ax0 + bw;
      this.addDoor(b, ax0 + bw / 2, fz, az0 < b.cz ? Math.PI : 0);
      this.addDoor(b, fx, az0 + bd / 2, ax0 < b.cx ? -Math.PI / 2 : Math.PI / 2);
    }
  }

  /** Row of buildings along the perimeter (market / residential apartments). */
  perimeterRow(b, depth, opts) {
    const r = this.rng;
    const sides = [
      { a0: b.ix0, a1: b.ix1, fixed: b.iz0, axis: 'x', out: -1 },
      { a0: b.ix0, a1: b.ix1, fixed: b.iz1, axis: 'x', out: 1 },
      { a0: b.iz0 + depth, a1: b.iz1 - depth, fixed: b.ix0, axis: 'z', out: -1 },
      { a0: b.iz0 + depth, a1: b.iz1 - depth, fixed: b.ix1, axis: 'z', out: 1 },
    ];
    for (const s of sides) {
      let a = s.a0;
      while (a < s.a1 - 4) {
        const w = Math.min(s.a1 - a, rand(r, opts.minW, opts.maxW));
        if (w < 4) break;
        if (r() < opts.gap) { a += rand(r, 3, 5); continue; }
        let x0, z0, x1, z1;
        if (s.axis === 'x') { x0 = a; x1 = a + w; if (s.out < 0) { z0 = s.fixed; z1 = s.fixed + depth; } else { z0 = s.fixed - depth; z1 = s.fixed; } }
        else { z0 = a; z1 = a + w; if (s.out < 0) { x0 = s.fixed; x1 = s.fixed + depth; } else { x0 = s.fixed - depth; x1 = s.fixed; } }
        opts.make(x0, z0, x1, z1, s);
        a += w + (r() < 0.25 ? 0.4 : 0);
      }
    }
  }

  marketBlock(b) {
    const r = this.rng;
    this.patch(b.ix0, b.iz0, b.ix1, b.iz1, this.M.concrete, 0.06, { uvFn: (x, z) => [x / 4, z / 4] });
    const fac = ['brickRed', 'brickBrown', 'brickCream', 'brickRed', 'officeTan'];
    this.perimeterRow(b, 11, {
      minW: 8, maxW: 14, gap: 0.12,
      make: (x0, z0, x1, z1, s) => {
        const h = rand(r, 7, 17);
        const res = this.building(x0, z0, x1, z1, h, pick(r, fac), { color: '#8a5a44' });
        this.shopFront(b, x0, z0, x1, z1, s, res.ground);
      },
    });
    // alley clutter in the middle
    for (let i = 0; i < 4; i++) this.prop('crate', rand(r, b.ix0 + 13, b.ix1 - 13), rand(r, b.iz0 + 13, b.iz1 - 13), r() * 3, { collide: 0.45, h: 0.9 });
    this.prop('trash', b.cx + 3, b.cz - 2, 0, { collide: 0.3, h: 1 });
  }
  shopFront(b, x0, z0, x1, z1, s, ground) {
    const r = this.rng;
    const awn = pick(r, this.M.awnings);
    if (s.axis === 'x') {
      const z = s.out < 0 ? z0 - 0.8 : z1 + 0.8;
      this.box((x0 + x1) / 2, ground + 2.9, z, x1 - x0 - 1, 0.35, 1.6, awn);
      if (r() < 0.6) this.box((x0 + x1) / 2, ground + 3.6, s.out < 0 ? z0 - 0.15 : z1 + 0.15, Math.min(5, x1 - x0 - 2), 0.8, 0.25, pick(r, this.M.signGlow));
      this.addDoor(b, (x0 + x1) / 2, s.out < 0 ? z0 : z1, s.out < 0 ? Math.PI : 0);
    } else {
      const x = s.out < 0 ? x0 - 0.8 : x1 + 0.8;
      this.box(x, ground + 2.9, (z0 + z1) / 2, 1.6, 0.35, z1 - z0 - 1, awn);
      if (r() < 0.6) this.box(s.out < 0 ? x0 - 0.15 : x1 + 0.15, ground + 3.6, (z0 + z1) / 2, 0.25, 0.8, Math.min(5, z1 - z0 - 2), pick(r, this.M.signGlow));
      this.addDoor(b, s.out < 0 ? x0 : x1, (z0 + z1) / 2, s.out < 0 ? -Math.PI / 2 : Math.PI / 2);
    }
  }

  residentialBlock(b) {
    const r = this.rng;
    const apartments = (b.cz < 125 && b.cz > 60 && r() < 0.6) || !['residential', 'tacomaHilltop'].includes(b.district);
    if (apartments) {
      this.perimeterRow(b, 13, {
        minW: 12, maxW: 18, gap: 0.2,
        make: (x0, z0, x1, z1, s) => {
          const res = this.building(x0, z0, x1, z1, rand(r, 10, 20), pick(r, ['brickRed', 'brickBrown', 'officeGray', 'brickCream']), { color: '#8a6a5a' });
          if (s.axis === 'x') this.addDoor(b, (x0 + x1) / 2, s.out < 0 ? z0 : z1, s.out < 0 ? Math.PI : 0);
          else this.addDoor(b, s.out < 0 ? x0 : x1, (z0 + z1) / 2, s.out < 0 ? -Math.PI / 2 : Math.PI / 2);
          void res;
        },
      });
      for (let i = 0; i < 3; i++) this.tree(rand(r, b.ix0 + 16, b.ix1 - 16), rand(r, b.iz0 + 16, b.iz1 - 16));
      return;
    }
    // houses on lots facing each street
    const lotW = 12, setback = 3, hd = 9;
    const sides = [];
    if (!b.edgeN) sides.push({ axis: 'x', out: -1, fixed: b.iz0, a0: b.ix0, a1: b.ix1 });
    if (!b.edgeS) sides.push({ axis: 'x', out: 1, fixed: b.iz1, a0: b.ix0, a1: b.ix1 });
    sides.push({ axis: 'z', out: -1, fixed: b.ix0, a0: b.iz0 + 14, a1: b.iz1 - 14 });
    if (!b.edgeE) sides.push({ axis: 'z', out: 1, fixed: b.ix1, a0: b.iz0 + 14, a1: b.iz1 - 14 });
    for (const s of sides) {
      for (let a = s.a0; a + lotW <= s.a1 + 0.1; a += lotW) {
        if (r() < 0.12) { this.tree(s.axis === 'x' ? a + 6 : s.fixed + (s.out < 0 ? 6 : -6), s.axis === 'x' ? s.fixed + (s.out < 0 ? 6 : -6) : a + 6); continue; }
        const w = rand(r, 7.5, 9.5);
        let cx, cz, rot;
        if (s.axis === 'x') { cx = a + lotW / 2; cz = s.fixed + s.out * -(setback + hd / 2); rot = s.out < 0 ? Math.PI : 0; }
        else { cz = a + lotW / 2; cx = s.fixed + s.out * -(setback + hd / 2); rot = s.out < 0 ? -Math.PI / 2 : Math.PI / 2; }
        this.house(b, cx, cz, w, hd, rot);
        if (r() < 0.6) {
          const tx = s.axis === 'x' ? a + 1.5 : s.fixed + s.out * -1.5, tz = s.axis === 'x' ? s.fixed + s.out * -1.5 : a + 1.5;
          this.tree(tx, tz, pick(r, ['oak', 'pine', 'blossom']));
        }
      }
    }
    for (let i = 0; i < 3; i++) this.tree(rand(r, b.ix0 + 15, b.ix1 - 15), rand(r, b.iz0 + 15, b.iz1 - 15), 'pine');
  }
  /** House: body + gable roof + porch + door. rot = direction the front faces. */
  house(b, cx, cz, w, d, rot, { facade, stories } = {}) {
    const r = this.rng;
    const fac = facade || pick(r, ['houseBlue', 'houseYellow', 'houseGreen', 'houseRed', 'houseWhite', 'houseTeal']);
    const st = stories || (r() < 0.45 ? 2 : 1);
    const h = st * 3.2;
    const along = Math.abs(Math.sin(rot)) > 0.5; // front faces ±x
    const hw = along ? d : w, hdp = along ? w : d;
    const x0 = cx - hw / 2, x1 = cx + hw / 2, z0 = cz - hdp / 2, z1 = cz + hdp / 2;
    const res = this.building(x0, z0, x1, z1, h, fac, { color: '#c9a27a' });
    // gable roof prism; ridge runs parallel to the front
    const roofH = 2.4;
    const ridgeAlongX = !along;
    const g = gableGeometry(hw + 0.8, roofH, hdp + 0.8, ridgeAlongX);
    this.batch.add(g, [pick(r, this.M.shingles), this.M.trim], new THREE.Matrix4().makeTranslation(cx, res.top, cz));
    g.dispose();
    this.col.box(x0, x1, z0, z1, res.top + roofH * 0.6);
    // chimney
    this.box(cx + (ridgeAlongX ? hw * 0.25 : 0), res.top, cz + (ridgeAlongX ? 0 : hdp * 0.25), 0.8, roofH + 0.6, 0.8, toon('#9a4a3a'));
    // porch + door on the front
    const fx = cx + Math.sin(rot) * (hdp / 2 + (along ? 0 : 0)), fz = cz + Math.cos(rot) * (along ? 0 : hdp / 2);
    const doorX = along ? cx + Math.sin(rot) * hw / 2 : cx, doorZ = along ? cz : cz + Math.cos(rot) * hdp / 2;
    void fx; void fz;
    const y = res.ground;
    this.box(doorX + Math.sin(rot) * 0.9, y - 0.5, doorZ + Math.cos(rot) * 0.9, along ? 1.8 : 3.2, 0.85, along ? 3.2 : 1.8, this.M.wood);
    this.box(doorX + Math.sin(rot) * 0.05, y, doorZ + Math.cos(rot) * 0.05, along ? 0.12 : 1.2, 2.3, along ? 1.2 : 0.12, this.M.door);
    const door = { x: doorX + Math.sin(rot) * 2.6, z: doorZ + Math.cos(rot) * 2.6, rot };
    this.houseDoors.push(door);
    if (b && b.ring) b.ring.doors.push(door);
    return door;
  }

  bluffBlock(b) {
    const r = this.rng;
    // waterfront shops at the bottom of the bluff (facing Alaskan Way)
    for (let z = b.iz0 + 1; z < b.iz1 - 8; z += rand(r, 12, 16)) {
      const w = rand(r, 9, 12);
      const res = this.building(b.ix0, z, b.ix0 + 9, Math.min(z + w, b.iz1), rand(r, 6, 9), pick(r, ['warehouse', 'brickRed', 'houseWhite']), { color: '#5a7a9a' });
      this.box(b.ix0 - 0.8, res.ground + 2.8, (z + Math.min(z + w, b.iz1)) / 2, 1.6, 0.35, Math.min(w, b.iz1 - z) - 1, pick(r, this.M.awnings));
      this.addDoor(b, b.ix0, (z + Math.min(z + w, b.iz1)) / 2, -Math.PI / 2);
    }
    // grassy slope with evergreens and the hillclimb stairs
    for (let i = 0; i < 9; i++) this.tree(rand(r, b.ix0 + 13, b.ix1 - 2), rand(r, b.iz0 + 2, b.iz1 - 2), r() < 0.7 ? 'pine' : 'oak');
    const sz = b.cz;
    for (let x = b.ix0 + 11; x < b.ix1 - 1; x += 1.2) {
      const y = landHeight(x, sz);
      this.box(x, y - 0.3, sz, 1.2, 0.45, 4, this.M.concrete);
    }
    this.bench(b.ix1 - 2, sz + 4, Math.PI / 2 * -1);
  }

  buildWaterfront() {
    const M = this.M, r = this.rng;
    // promenade
    this.patch(SHORE_X, -272, -166, 268, M.plaza, 0.06, { uvFn: (x, z) => [x / 4, z / 4] });
    this.pedRings.push({ pts: [[-172, -262], [-169, -262], [-169, 262], [-172, 262]], doors: [], promenade: true });
    const piers = [
      { z: -150, w: 16, len: 56, kind: 'shed' },
      { z: -80, w: 16, len: 60, kind: 'restaurant' },
      { z: -10, w: 22, len: 70, kind: 'wheel' },
      { z: 60, w: 18, len: 60, kind: 'aquarium' },
      { z: 130, w: 24, len: 62, kind: 'ferry' },
      { z: 205, w: 14, len: 48, kind: 'fishing' },
    ];
    this.piers = piers;
    for (const p of piers) {
      const x0 = SHORE_X - p.len, x1 = SHORE_X + 0.5, z0 = p.z - p.w / 2, z1 = p.z + p.w / 2;
      this.box((x0 + x1) / 2, -0.6, p.z, x1 - x0, 1.0, p.w, M.wood, { collide: true, top: 0.4 });
      for (let x = x0 + 2; x < x1; x += 6) for (const z of [z0 + 1, z1 - 1]) this.prop('piling', x, z, 0, { y: 0 });
      for (let x = x0 + 2; x < x1 - 4; x += 4) {
        this.prop('railing', x + 2, z0 + 0.2, 0, { y: 0.4 }); this.prop('railing', x + 2, z1 - 0.2, 0, { y: 0.4 });
        this.col.box(x, x + 4, z0, z0 + 0.4, 1.6); this.col.box(x, x + 4, z1 - 0.4, z1, 1.6);
      }
      // the far end is left open: ride off the pier for a splash!
      if (p.kind === 'shed' || p.kind === 'restaurant') {
        const res = this.building(x0 + 6, z0 + 2, x1 - 10, z1 - 2, p.kind === 'shed' ? 8 : 7, p.kind === 'shed' ? 'warehouse' : 'brickRed', { color: '#5a7a9a', foundation: false });
        void res;
        this.footprints[this.footprints.length - 1].pier = true;
      }
      this.footprints.push({ x0, z0, x1, z1, h: 0, color: '#9a7a50', flat: true, pierDeck: true });
      this.bench(x0 + 4, p.z, -Math.PI / 2, 0.4);
      for (let x = x0 + 6; x < x1 - 4; x += 14) { this.prop('lamp', x, z0 + 1.2, 0, { y: 0.4 }); this.prop('lamp', x, z1 - 1.2, Math.PI, { y: 0.4 }); }
    }
    // shoreline railings with gaps at the piers and benches looking at the water
    for (let z = -268; z < 266; z += 4) {
      if (piers.some((p) => Math.abs(z + 2 - p.z) < p.w / 2 + 1)) continue;
      if (Math.floor(z / 4) % 9 === 0) continue; // occasional gap: you can launch into the bay
      this.prop('railing', SHORE_X + 0.6, z + 2, Math.PI / 2, { y: 0.3 });
      this.col.box(SHORE_X + 0.3, SHORE_X + 0.9, z, z + 4, 1.4);
    }
    for (let z = -260; z < 262; z += 26) {
      if (piers.some((p) => Math.abs(z - p.z) < p.w / 2 + 3)) continue;
      this.bench(SHORE_X + 3, z, -Math.PI / 2);
      this.prop('lamp', -167, z + 13, Math.PI / 2, { collide: 0.2, h: 5 });
      if (r() < 0.5) this.prop('planter', -174, z + 6, 0, { collide: 0.7, h: 1 });
    }
  }

  buildNorthShore() {
    const r = this.rng;
    // canal-side park strip
    this.patch(-150, CANAL.z0 - 18, 300, CANAL.z0 - 1, this.M.grassPatch, 0.04, { uvFn: (x, z) => [x / 6, z / 6] });
    for (let x = -140; x < 300; x += rand(r, 9, 16)) this.tree(x, rand(r, CANAL.z0 - 16, CANAL.z0 - 4), r() < 0.7 ? 'pine' : 'oak');
    for (let x = -120; x < 290; x += 40) this.bench(x, CANAL.z0 - 3, Math.PI);
    // houses on the north side of Shilshole Way
    for (let x = -130; x < 290; x += 13) {
      if (Math.abs(x - 70) < 10 || Math.abs(x - 190) < 10) continue;
      if (r() < 0.25) { this.tree(x, -345, 'pine'); continue; }
      this.house(null, x, -344, 8, 8, 0, { stories: 1 });
    }
    this.pedRings.push({ pts: [[-140, -322], [280, -322], [280, -321], [-140, -321]], doors: [], promenade: true });
  }

  buildStreetProps() {
    const r = this.rng;
    // lamps, trees and hydrants along sidewalks
    for (const b of this.blocks) {
      if (b.x0 >= 190 && b.z1 <= -120) continue;
      const o = ROAD_HALF + 0.8;
      const urban = ['downtown', 'market', 'tacomaDowntown', 'tacomaWaterfront'].includes(b.district);
      const sides = [];
      if (!b.edgeN) sides.push(['x', b.z0 + o, Math.PI, b.x0 + 10, b.x1 - 10]);
      if (!b.edgeS) sides.push(['x', b.z1 - o, 0, b.x0 + 10, b.x1 - 10]);
      sides.push(['z', b.x0 + o, -Math.PI / 2, b.z0 + 10, b.z1 - 10]);
      if (!b.edgeE) sides.push(['z', b.x1 - o, Math.PI / 2, b.z0 + 10, b.z1 - 10]);
      for (const [axis, fixed, rot, a0, a1] of sides) {
        const n = Math.max(1, Math.floor((a1 - a0) / 18));
        for (let i = 0; i <= n; i++) {
          const a = a0 + ((a1 - a0) * i) / n;
          const [x, z] = axis === 'x' ? [a, fixed] : [fixed, a];
          if (isWater(x, z)) continue;
          if (i % 2 === 0) this.prop(urban || b.district === 'waterfront' ? 'lantern' : 'lamp', x, z, rot + Math.PI, { collide: 0.25, h: 5 });
          else if (urban) { this.tree(x, z, b.district === 'market' ? 'blossom' : 'oak'); }
          else if (r() < 0.5) this.tree(x, z, pick(r, ['oak', 'pine']));
          if (i === 1 && r() < 0.5) {
            const ox = axis === 'x' ? 3 : 0, oz = axis === 'z' ? 3 : 0;
            this.prop(pick(r, ['hydrant', 'trash', 'mailbox']), x + ox, z + oz, rot, { collide: 0.25, h: 1 });
          }
          // extra street life: food carts, vending machines, flower pots, bike racks, meters
          if (i === 1 && r() < (urban ? 0.6 : 0.35)) {
            const ox = axis === 'x' ? -3.2 : 0, oz = axis === 'z' ? -3.2 : 0;
            const kind = urban ? pick(r, ['foodcart', 'vending', 'flowerpot', 'flowerpot', 'bikerack', 'meter']) : pick(r, ['flowerpot', 'meter', 'bikerack']);
            const big = kind === 'foodcart' || kind === 'vending';
            this.prop(kind, x + ox, z + oz, rot + (big ? Math.PI : 0), { collide: big ? 0.6 : 0.3, h: kind === 'foodcart' ? 3 : 2 });
          }
          if (urban && i === 2 && r() < 0.25) {
            this.prop('busstop', x, z + (axis === 'x' ? 0 : 0), rot, {});
            this.col.boxC(x, z, axis === 'x' ? 3.2 : 1.4, axis === 'x' ? 1.4 : 3.2, landHeight(x, z) + 2.7);
          }
        }
      }
    }
  }

  buildScenery() {
    const r = this.rng;
    // forest beyond the playable edges
    for (let i = 0; i < 260; i++) {
      let x, z;
      const side = r();
      if (side < 0.45) { x = rand(r, BOUNDS.x1 + 4, BOUNDS.x1 + 90); z = rand(r, BOUNDS.z0, BOUNDS.z1 + 90); }
      else if (side < 0.85) { x = rand(r, -170, BOUNDS.x1 + 90); z = rand(r, BOUNDS.z1 + 4, BOUNDS.z1 + 90); }
      else { x = rand(r, -170, BOUNDS.x1); z = rand(r, BOUNDS.z0 - 40, BOUNDS.z0 - 2); }
      if (isWater(x, z)) continue;
      const y = landHeight(x, z) + Math.max(0, Math.max(x - BOUNDS.x1, z - BOUNDS.z1, BOUNDS.z0 - z)) * 0.5;
      this.props.place('pine', x, y, z, r() * 3, rand(r, 1.2, 2.2));
    }
    // distant mountains (Mt. Rainier to the south-east, the Olympics across the Sound)
    const mtnMat = new THREE.MeshToonMaterial({ color: '#7d93b8', gradientMap: this.M.roof.gradientMap, fog: false });
    const snowMat = new THREE.MeshToonMaterial({ color: '#f4f8ff', gradientMap: this.M.roof.gradientMap, fog: false });
    const mtn = (x, z, rad, h, snow) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), mtnMat);
      m.position.set(x, h / 2 - 10, z); this.group.add(m);
      if (snow) {
        const s = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.42, h * 0.42, 7), snowMat);
        s.position.set(x, h - h * 0.21 - 10 + 0.5, z); this.group.add(s);
      }
    };
    mtn(1150, 1300, 520, 520, true); // Rainier
    for (let i = 0; i < 9; i++) mtn(-1400 - (i % 3) * 120, -1200 + i * 300, rand(r, 180, 280), rand(r, 180, 300), true);
    for (let i = 0; i < 7; i++) mtn(1500, -900 + i * 330, rand(r, 200, 320), rand(r, 150, 260), i % 2 === 0);
  }

  finish() {
    const meshes = this.batch.build(this.group);
    this.staticMeshes = meshes;
    this.instanced = this.props.build(this.group);
  }
  update(dt, t) { for (const a of this.animated) a.update(dt, t); }
}

/** Gable roof prism centred on origin, base at y=0. Group 0 = slopes, group 1 = gable ends. */
export function gableGeometry(w, h, d, ridgeAlongX) {
  const hw = w / 2, hd = d / 2;
  let slopes, ends;
  if (ridgeAlongX) {
    slopes = [
      [-hw, 0, hd], [hw, 0, hd], [-hw, h, 0], [hw, 0, hd], [hw, h, 0], [-hw, h, 0],
      [hw, 0, -hd], [-hw, 0, -hd], [hw, h, 0], [-hw, 0, -hd], [-hw, h, 0], [hw, h, 0],
    ];
    ends = [[hw, 0, hd], [hw, 0, -hd], [hw, h, 0], [-hw, 0, -hd], [-hw, 0, hd], [-hw, h, 0]];
  } else {
    slopes = [
      [hw, 0, hd], [hw, 0, -hd], [0, h, hd], [hw, 0, -hd], [0, h, -hd], [0, h, hd],
      [-hw, 0, -hd], [-hw, 0, hd], [0, h, -hd], [-hw, 0, hd], [0, h, hd], [0, h, -hd],
    ];
    ends = [[-hw, 0, hd], [hw, 0, hd], [0, h, hd], [hw, 0, -hd], [-hw, 0, -hd], [0, h, -hd]];
  }
  const pos = [...slopes.flat(), ...ends.flat()];
  const uv = [];
  for (const p of [...slopes, ...ends]) uv.push((ridgeAlongX ? p[0] : p[2]) / 2, (p[1] + (ridgeAlongX ? p[2] : p[0])) / 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  g.addGroup(0, 12, 0);
  g.addGroup(12, 6, 1);
  return g;
}
