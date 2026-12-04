// Lightweight arcade collision: the world is a height field (terrain) plus axis-aligned
// "volumes" (boxes and ramps) stored in a spatial hash. An entity can stand on any volume
// whose top is within its step height; anything taller blocks it like a wall.
// This gives buildings, kerbs, ramps, piers, bridges and rooftops from one simple rule.
import { heightAt, isWater, BOUNDS, WATER_Y } from './layout.js';

const CELL = 16;

export class CollisionWorld {
  constructor() {
    this.cells = new Map();
    this.vols = [];
    this.stamp = 0;
    this.dynamic = []; // moving circles {x,z,r,owner,active}
  }
  _key(cx, cz) { return cx * 73856093 ^ cz * 19349663; }
  /** Add a solid box: {minX,maxX,minZ,maxZ,top, [bottom]} or ramp {..., ramp:{axis,base,h0,h1}} */
  add(v) {
    v.id = this.vols.length;
    v._s = 0;
    this.vols.push(v);
    const cx0 = Math.floor(v.minX / CELL), cx1 = Math.floor(v.maxX / CELL);
    const cz0 = Math.floor(v.minZ / CELL), cz1 = Math.floor(v.maxZ / CELL);
    for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) {
      const k = this._key(cx, cz);
      if (!this.cells.has(k)) this.cells.set(k, []);
      this.cells.get(k).push(v);
    }
    return v;
  }
  box(minX, maxX, minZ, maxZ, top, extra = {}) {
    return this.add({ minX, maxX, minZ, maxZ, top, ...extra });
  }
  boxC(x, z, w, d, top, extra) { return this.box(x - w / 2, x + w / 2, z - d / 2, z + d / 2, top, extra); }
  /** Ramp rising from h0 to h1 (relative to base) along +axis. */
  ramp(minX, maxX, minZ, maxZ, base, h0, h1, axis) {
    return this.add({ minX, maxX, minZ, maxZ, top: base + Math.max(h0, h1), ramp: { axis, base, h0, h1 } });
  }
  remove(v) {
    v.disabled = true;
  }
  query(minX, minZ, maxX, maxZ, out = []) {
    out.length = 0;
    const s = ++this.stamp;
    const cx0 = Math.floor(minX / CELL), cx1 = Math.floor(maxX / CELL);
    const cz0 = Math.floor(minZ / CELL), cz1 = Math.floor(maxZ / CELL);
    for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) {
      const arr = this.cells.get(this._key(cx, cz));
      if (!arr) continue;
      for (const v of arr) if (v._s !== s && !v.disabled) { v._s = s; out.push(v); }
    }
    return out;
  }
  topAt(v, x, z) {
    if (!v.ramp) return v.top;
    const r = v.ramp;
    const t = r.axis === 'x' ? (x - v.minX) / (v.maxX - v.minX) : (z - v.minZ) / (v.maxZ - v.minZ);
    const tc = t < 0 ? 0 : t > 1 ? 1 : t;
    return r.base + r.h0 + (r.h1 - r.h0) * tc;
  }
  /** Highest walkable surface under (x,z) for something whose feet are at y. */
  surfaceAt(x, z, y, step = 0.6) {
    let h = heightAt(x, z);
    const list = this.query(x, z, x, z, this._q1 || (this._q1 = []));
    for (const v of list) {
      if (x < v.minX || x > v.maxX || z < v.minZ || z > v.maxZ) continue;
      if (v.noFloor) continue;
      const t = this.topAt(v, x, z);
      if (t <= y + step && t > h) h = t;
    }
    return h;
  }
  /** Is a circle of radius r at (x,z) with feet at y blocked? Returns the blocking volume, 'terrain', 'bounds' or null. */
  blocked(x, z, r, y, step = 0.6, height = 1.8) {
    if (x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BOUNDS.z1) return 'bounds';
    if (!isWater(x, z) && heightAt(x, z) > y + step) return 'terrain';
    const list = this.query(x - r, z - r, x + r, z + r, this._q2 || (this._q2 = []));
    for (const v of list) {
      const cx = x < v.minX ? v.minX : x > v.maxX ? v.maxX : x;
      const cz = z < v.minZ ? v.minZ : z > v.maxZ ? v.maxZ : z;
      const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz >= r * r) continue;
      const t = this.topAt(v, cx, cz);
      if (t > y + step && (v.bottom === undefined || v.bottom < y + height)) return v;
    }
    return null;
  }
  /** Move pos (x,z) by (dx,dz) with sliding. Returns {hit, slide, vol}. */
  move(pos, dx, dz, r, step, height) {
    const y = pos.y;
    // If we're already embedded in something, let us escape freely.
    if (this.blocked(pos.x, pos.z, r * 0.6, y, step, height)) { pos.x += dx; pos.z += dz; return { hit: false }; }
    const b = this.blocked(pos.x + dx, pos.z + dz, r, y, step, height);
    if (!b) { pos.x += dx; pos.z += dz; return { hit: false }; }
    if (!this.blocked(pos.x + dx, pos.z, r, y, step, height)) { pos.x += dx; return { hit: true, slide: 'x', vol: b }; }
    if (!this.blocked(pos.x, pos.z + dz, r, y, step, height)) { pos.z += dz; return { hit: true, slide: 'z', vol: b }; }
    return { hit: true, slide: null, vol: b };
  }
  inWater(x, z, y) { return isWater(x, z) && y < WATER_Y + 0.4 && this.surfaceAt(x, z, y + 0.5, 0.6) < WATER_Y; }
  /** Ray vs volumes + terrain, returns hit distance (for the camera). */
  raycast(ox, oy, oz, dx, dy, dz, maxD) {
    let best = maxD;
    const ex = ox + dx * maxD, ez = oz + dz * maxD;
    const list = this.query(Math.min(ox, ex), Math.min(oz, ez), Math.max(ox, ex), Math.max(oz, ez), this._q3 || (this._q3 = []));
    for (const v of list) {
      if (v.noCamera) continue;
      const t = rayBox(ox, oy, oz, dx, dy, dz, v.minX, v.bottom !== undefined ? v.bottom : -20, v.minZ, v.maxX, v.top, v.maxZ);
      if (t >= 0 && t < best) best = t;
    }
    // terrain march
    const steps = 12;
    for (let i = 1; i <= steps; i++) {
      const t = (best * i) / steps;
      const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t;
      if (!isWater(x, z) && y < heightAt(x, z) + 0.3) { best = Math.max(0, t - best / steps); break; }
    }
    return best;
  }
  // Dynamic circles (cars, NPCs) — registered each frame by their owners.
  dynamicNear(x, z, r) {
    const out = [];
    for (const d of this.dynamic) {
      if (!d.active) continue;
      const rr = d.r + r;
      const dx = d.x - x, dz = d.z - z;
      if (dx * dx + dz * dz < rr * rr) out.push(d);
    }
    return out;
  }
}

function rayBox(ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1) {
  let tmin = -Infinity, tmax = Infinity;
  const o = [ox, oy, oz], d = [dx, dy, dz], lo = [x0, y0, z0], hi = [x1, y1, z1];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-8) {
      if (o[i] < lo[i] || o[i] > hi[i]) return -1;
    } else {
      let t1 = (lo[i] - o[i]) / d[i], t2 = (hi[i] - o[i]) / d[i];
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return -1;
    }
  }
  if (tmax < 0) return -1;
  return tmin < 0 ? 0 : tmin;
}
