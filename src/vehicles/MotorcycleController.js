// Arcade dirt-bike physics: throttle/brake/reverse, speed-sensitive steering, lean,
// suspension, wheelies, bunny-hop jumps, ramp launches, landings, crashes and boost.
import * as THREE from 'three';
import { clamp, damp, wrapAngle } from '../core/utils.js';
import { WATER_Y, isWater, landHeight } from '../world/layout.js';
import { BIKE_DIMS } from './BikeModel.js';

const G = 24;
const STEP = 0.75;
const RADIUS = 0.6;

export class MotorcycleController {
  constructor(bike, col) {
    this.bike = bike; // {def, model, custom}
    this.col = col;
    this.state = {
      pos: new THREE.Vector3(), yaw: 0, speed: 0, vy: 0, grounded: true, lean: 0, pitch: 0, wheelie: 0,
      steer: 0, wheelRot: 0, compress: 0, compressV: 0, ridden: false, boost: 1, airTime: 0, climb: 0,
      crashed: false, fallen: 0,
    };
    this.lastSafe = new THREE.Vector3();
    this.safeTimer = 0;
    this.wheelieTime = 0;
    this.condition = 100;
    this.events = []; // emitted per frame: {type, ...}
  }
  get stats() {
    const s = this.bike.def.stats;
    const dmg = this.condition <= 0 ? 0.55 : 1;
    return { speed: s.speed * dmg, accel: s.accel * dmg, handling: s.handling, jump: s.jump, brake: s.brake };
  }
  place(x, z, yaw) {
    const st = this.state;
    st.pos.set(x, this.col.surfaceAt(x, z, 500, 0), z);
    st.yaw = yaw; st.speed = 0; st.vy = 0; st.grounded = true; st.lean = 0; st.pitch = 0; st.wheelie = 0; st.fallen = 0; st.crashed = false;
    this.lastSafe.copy(st.pos);
  }
  get forward() { return new THREE.Vector3(Math.sin(this.state.yaw), 0, Math.cos(this.state.yaw)); }
  get mph() { return Math.abs(this.state.speed) * 2.237; }
  get gear() {
    const r = Math.abs(this.state.speed) / this.stats.speed;
    return this.state.speed < -0.2 ? 'R' : Math.min(5, 1 + Math.floor(r * 5.2));
  }
  get rpm() {
    const st = this.state;
    if (!st.ridden) return 0;
    const r = Math.abs(st.speed) / this.stats.speed;
    const g = Math.min(5, Math.floor(r * 5.2));
    const band = r * 5.2 - g;
    return clamp(0.25 + band * 0.7 + (this.throttle || 0) * 0.15 + (st.grounded ? 0 : 0.25), 0.2, 1.1);
  }

  /** input: {throttle, brake, steer, jump, wheelie, boost} */
  update(dt, input) {
    const st = this.state, S = this.stats;
    this.events.length = 0;
    this.throttle = input.throttle;
    if (st.fallen > 0) {
      // bike lying on its side after a crash: slide to a stop
      st.speed = damp(st.speed, 0, 3, dt);
      st.lean = damp(st.lean, 1.45 * Math.sign(st.lean || 1), 8, dt);
      this._moveHorizontal(dt);
      st.pos.y = this.col.surfaceAt(st.pos.x, st.pos.z, st.pos.y + 0.5, STEP);
      st.wheelRot += st.speed / BIKE_DIMS.wheelR * dt;
      return;
    }
    const top = S.speed * (input.boost && st.boost > 0 ? 1.35 : 1);
    const accel = S.accel * (input.boost && st.boost > 0 ? 1.6 : 1);
    if (input.boost && st.boost > 0 && input.throttle > 0.1 && st.ridden) { st.boost = Math.max(0, st.boost - dt * 0.28); this.events.push({ type: 'boosting' }); }
    else st.boost = Math.min(1, st.boost + dt * 0.1);

    if (st.grounded && st.ridden) {
      if (input.throttle > 0.05) {
        if (st.speed < -0.3) st.speed += S.brake * dt;
        else st.speed += accel * input.throttle * Math.max(0, 1 - (st.speed / top) ** 2) * dt;
        if (st.speed > top) st.speed = damp(st.speed, top, 2, dt);
      }
      if (input.brake > 0.05) {
        if (st.speed > 0.6) { st.speed -= S.brake * input.brake * dt; if (st.speed > 8) this.events.push({ type: 'skid', amount: st.speed / top }); }
        else st.speed = Math.max(-5, st.speed - 4 * input.brake * dt);
      }
      if (input.throttle <= 0.05 && input.brake <= 0.05) {
        const drag = 2.2 + 0.012 * st.speed * st.speed;
        st.speed -= Math.sign(st.speed) * Math.min(Math.abs(st.speed), drag * dt);
      }
    } else if (st.grounded) {
      st.speed = damp(st.speed, 0, 1.5, dt);
    }
    // steering
    st.steer = damp(st.steer, input.steer, 8, dt);
    const sp = Math.abs(st.speed);
    const steerFactor = Math.min(1, sp / 5) * (1 - 0.35 * Math.min(1, sp / S.speed));
    const yawRate = st.steer * S.handling * steerFactor * (st.speed < 0 ? -1 : 1) * (st.grounded ? 1 : 0.35);
    st.yaw = wrapAngle(st.yaw - yawRate * dt);
    if (st.grounded && Math.abs(st.steer) > 0.8 && sp > 0.85 * S.speed && st.ridden) this.events.push({ type: 'skid', amount: 0.4 });
    st.lean = damp(st.lean, st.steer * Math.min(1, sp / 10) * 0.5, 6, dt);

    // wheelie / jump
    const canWheelie = st.grounded && input.wheelie && sp > 3 && st.speed > 0;
    st.wheelie = damp(st.wheelie, canWheelie ? 0.55 + Math.sin(performance.now() / 300) * 0.05 : 0, canWheelie ? 3 : 6, dt);
    if (canWheelie) { this.wheelieTime += dt; } else if (this.wheelieTime > 0) { this.events.push({ type: 'wheelieEnd', time: this.wheelieTime }); this.wheelieTime = 0; }
    if (input.jump && st.grounded && st.ridden) {
      st.vy = S.jump * (0.75 + Math.min(0.25, sp / 40));
      st.grounded = false; st.airTime = 0;
      st.compress = -0.5;
      this.events.push({ type: 'jump' });
    }

    // horizontal motion with collision
    const hit = this._moveHorizontal(dt);
    if (hit && st.ridden) {
      const impact = sp;
      if (impact > 15 && !hit.slide) { this.crash('wall'); return; }
      if (!hit.slide) { st.speed = -st.speed * 0.25; this.events.push({ type: 'bump', amount: impact }); }
      else { st.speed *= 0.97; if (impact > 8) this.events.push({ type: 'scrape' }); }
    }
    // dynamic obstacles (cars, peds)
    for (const d of this.col.dynamicNear(st.pos.x, st.pos.z, RADIUS)) {
      if (d.owner === this) continue;
      const dx = st.pos.x - d.x, dz = st.pos.z - d.z, dist = Math.hypot(dx, dz) || 0.01, push = d.r + RADIUS - dist;
      if (push > 0) {
        st.pos.x += (dx / dist) * push; st.pos.z += (dz / dist) * push;
        if (d.kind === 'car') { if (sp > 14 && st.ridden) { this.crash('car'); return; } st.speed *= -0.3; this.events.push({ type: 'bump', amount: sp }); }
        else if (d.kind === 'npc') { st.speed *= 0.6; if (d.onHit) d.onHit(); }
      }
    }

    // vertical
    const ground = this.col.surfaceAt(st.pos.x, st.pos.z, st.pos.y, STEP);
    if (st.grounded) {
      if (ground < st.pos.y - 0.35) {
        st.grounded = false; st.vy = Math.max(-2, st.climb); st.airTime = 0;
      } else {
        const climb = (ground - st.pos.y) / Math.max(dt, 1e-4);
        st.climb = damp(st.climb, clamp(climb, -20, 20), 20, dt);
        st.pos.y = ground;
      }
    }
    if (!st.grounded) {
      st.vy -= G * dt;
      st.pos.y += st.vy * dt;
      st.airTime += dt;
      const g2 = this.col.surfaceAt(st.pos.x, st.pos.z, st.pos.y, STEP);
      if (st.pos.y <= g2 && st.vy <= 0) {
        const impact = -st.vy;
        st.pos.y = g2; st.grounded = true; st.climb = 0;
        st.compressV -= impact * 0.25;
        const badPitch = Math.abs(st.pitch) > 0.95;
        if (st.ridden && (impact > 26 || badPitch)) { this.crash('landing'); return; }
        this.events.push({ type: 'land', impact, airTime: st.airTime });
        st.vy = 0;
      }
    }
    // slope pitch from terrain ahead/behind
    const f = this.forward;
    if (st.grounded) {
      const hf = this.col.surfaceAt(st.pos.x + f.x * 0.75, st.pos.z + f.z * 0.75, st.pos.y + 0.6, STEP);
      const hb = this.col.surfaceAt(st.pos.x - f.x * 0.75, st.pos.z - f.z * 0.75, st.pos.y + 0.6, STEP);
      st.pitch = damp(st.pitch, Math.atan2(hf - hb, 1.5), 12, dt);
    } else {
      const air = clamp(st.vy * 0.03, -0.5, 0.5) + (input.throttle - input.brake) * -0.25;
      st.pitch = damp(st.pitch, air, 2, dt);
    }
    // suspension spring
    st.compressV += (-st.compress * 140 - st.compressV * 12) * dt;
    st.compress = clamp(st.compress + st.compressV * dt, -0.6, 1);
    st.wheelRot += (st.speed / BIKE_DIMS.wheelR) * dt;

    // water + safety
    if (isWater(st.pos.x, st.pos.z) && st.pos.y < WATER_Y + 0.2) { this.events.push({ type: 'splash' }); return; }
    if (st.grounded && !isWater(st.pos.x, st.pos.z)) {
      this.safeTimer += dt;
      if (this.safeTimer > 0.5 && sp < 30) { this.safeTimer = 0; this.lastSafe.copy(st.pos); this.lastSafeYaw = st.yaw; }
    }
    if (st.pos.y < -30) this.events.push({ type: 'splash' });
  }

  _moveHorizontal(dt) {
    const st = this.state;
    const dx = Math.sin(st.yaw) * st.speed * dt, dz = Math.cos(st.yaw) * st.speed * dt;
    const r = this.col.move(st.pos, dx, dz, RADIUS, st.grounded ? STEP : 0.25, 1.6);
    // also probe the nose so we don't poke through walls head-on
    if (!r.hit && Math.abs(st.speed) > 1) {
      const nose = Math.sign(st.speed) * 0.85;
      const nx = st.pos.x + Math.sin(st.yaw) * nose, nz = st.pos.z + Math.cos(st.yaw) * nose;
      const b = this.col.blocked(nx, nz, 0.25, st.pos.y, st.grounded ? STEP : 0.25, 1.6);
      if (b) { st.pos.x -= dx; st.pos.z -= dz; return { hit: true, slide: null, vol: b }; }
    }
    return r.hit ? r : null;
  }

  crash(reason) {
    const st = this.state;
    st.crashed = true;
    st.fallen = 1;
    st.lean = st.lean >= 0 ? 0.3 : -0.3;
    st.wheelie = 0;
    this.condition = Math.max(0, this.condition - 18);
    this.events.push({ type: 'crash', reason, speed: Math.abs(st.speed) });
  }
  standUp() {
    const st = this.state;
    st.fallen = 0; st.crashed = false; st.lean = 0; st.speed = 0; st.pitch = 0;
    st.pos.y = this.col.surfaceAt(st.pos.x, st.pos.z, st.pos.y + 1, STEP);
  }
  respawnSafe() {
    const p = this.lastSafe;
    this.place(p.x, p.z, this.lastSafeYaw || this.state.yaw);
    if (isWater(p.x, p.z)) this.place(p.x + 6, p.z, this.state.yaw);
    void landHeight;
  }
}
