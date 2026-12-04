// Shared cartoon (toon) materials + geometry helpers (UV tiling, beams, static batching).
import * as THREE from 'three';

let GRADIENT = null;
export function gradientMap() {
  if (!GRADIENT) {
    GRADIENT = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
    GRADIENT.minFilter = GRADIENT.magFilter = THREE.NearestFilter;
    GRADIENT.needsUpdate = true;
  }
  return GRADIENT;
}
const matCache = new Map();
/** Cached toon material by colour (+ optional key). */
export function toon(color, opts = {}) {
  const key = color + JSON.stringify(Object.keys(opts).length ? Object.keys(opts).map((k) => [k, opts[k] && opts[k].uuid ? opts[k].uuid : opts[k]]) : '');
  if (opts.unique) { delete opts.unique; return new THREE.MeshToonMaterial({ color, gradientMap: gradientMap(), ...opts }); }
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshToonMaterial({ color, gradientMap: gradientMap(), ...opts }));
  return matCache.get(key);
}
export function toonMap(map, color = '#ffffff', extra = {}) {
  return new THREE.MeshToonMaterial({ color, map, gradientMap: gradientMap(), ...extra });
}
export const glow = (color, intensity = 1.5) => toon(color, { emissive: new THREE.Color(color), emissiveIntensity: intensity });

/** Box geometry whose UVs tile a texture every tileW x tileH metres (sides) and roofTile metres (top/bottom). */
export function tiledBox(w, h, d, tileW = 4, tileH = 4, roofTile = 8) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  // face order: +x, -x, +y, -y, +z, -z (4 verts each)
  const dims = [[d / tileW, h / tileH], [d / tileW, h / tileH], [w / roofTile, d / roofTile], [w / roofTile, d / roofTile], [w / tileW, h / tileH], [w / tileW, h / tileH]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]);
  }
  return g;
}

const _up = new THREE.Vector3(0, 1, 0);
/** Matrix that maps a unit-height (Y) primitive between two points. */
export function beamMatrix(a, b, thick = 1) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(_up, dir.clone().normalize());
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(thick, len, thick));
  return m;
}
export function beamMesh(a, b, r, mat, radial = 6) {
  const g = new THREE.CylinderGeometry(r, r, 1, radial);
  const m = new THREE.Mesh(g, mat);
  m.applyMatrix4(beamMatrix(a, b));
  return m;
}
export function boxMesh(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

/**
 * StaticBatch merges many static geometries into one mesh per material.
 * Keeps draw calls low for the whole city.
 */
export class StaticBatch {
  constructor() { this.buckets = new Map(); }
  add(geo, mats, matrix) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position.array, nor = g.attributes.normal.array;
    const uv = g.attributes.uv ? g.attributes.uv.array : null;
    const groups = g.groups.length ? g.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
    for (const gr of groups) {
      const m = Array.isArray(mats) ? mats[gr.materialIndex] : mats;
      if (!m) continue;
      let b = this.buckets.get(m);
      if (!b) { b = { pos: [], nor: [], uv: [] }; this.buckets.set(m, b); }
      for (let i = gr.start; i < gr.start + gr.count; i++) {
        b.pos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
        b.nor.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
        if (uv) b.uv.push(uv[i * 2], uv[i * 2 + 1]); else b.uv.push(0, 0);
      }
    }
    g.dispose();
  }
  addMesh(mesh) {
    mesh.updateMatrixWorld(true);
    this.add(mesh.geometry, mesh.material, mesh.matrixWorld);
  }
  addObject(obj) {
    obj.updateMatrixWorld(true);
    obj.traverse((o) => { if (o.isMesh) this.add(o.geometry, o.material, o.matrixWorld); });
  }
  build(parent, { castShadow = true, receiveShadow = true } = {}) {
    const meshes = [];
    for (const [mat, b] of this.buckets) {
      if (!b.pos.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = castShadow; mesh.receiveShadow = receiveShadow;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
      meshes.push(mesh);
    }
    this.buckets.clear();
    return meshes;
  }
}

/** Instanced props: describe a prop once as parts, add many placements, build InstancedMeshes. */
export class PropInstancer {
  constructor() { this.types = new Map(); }
  define(name, parts) { this.types.set(name, { parts, mats: [] }); }
  place(name, x, y, z, rotY = 0, scale = 1) {
    const t = this.types.get(name);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(_up, rotY), new THREE.Vector3(scale, scale, scale));
    t.mats.push(m);
  }
  build(parent, castShadow = true) {
    const out = {};
    for (const [name, t] of this.types) {
      if (!t.mats.length) continue;
      out[name] = [];
      for (const part of t.parts) {
        const im = new THREE.InstancedMesh(part.geo, part.mat, t.mats.length);
        const tmp = new THREE.Matrix4();
        t.mats.forEach((m, i) => { tmp.multiplyMatrices(m, part.matrix || new THREE.Matrix4()); im.setMatrixAt(i, tmp); });
        im.castShadow = castShadow && part.shadow !== false; im.receiveShadow = true;
        im.computeBoundingSphere();
        parent.add(im);
        out[name].push(im);
      }
    }
    return out;
  }
}
export function partBox(w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  return { geo: new THREE.BoxGeometry(w, h, d), mat, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)) };
}
export function partCyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 8) {
  return { geo: new THREE.CylinderGeometry(rt, rb, h, seg), mat, matrix: new THREE.Matrix4().makeTranslation(x, y, z) };
}
