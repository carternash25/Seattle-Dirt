// Pedestrians + named quest givers. Pedestrians walk sidewalk loops, sit on benches,
// pop into shops, chat with each other, wave at the player, dodge speeding bikes and
// get streamed around the player so the city always feels busy.
import * as THREE from 'three';
import { CharacterModel } from '../player/CharacterModel.js';
import { mulberry32, pick, rand, damp, dampAngle } from '../core/utils.js';
import { landHeight } from '../world/layout.js';
import { makeCanvas, canvasTexture } from '../world/textures.js';

const SKINS = ['#f1c7a4', '#e3a27a', '#c98a5e', '#a86b45', '#7a4a2e', '#5a3622'];
const HAIRS = ['#1b1210', '#3a2418', '#5a3418', '#8a5a2a', '#d8b060', '#b03a2a', '#c9c9c9', '#7a3aa8'];
const SHIRTS = ['#d8282a', '#2a63d8', '#f2f2ee', '#3fbf3f', '#ffd23f', '#8e44ad', '#1d1e22', '#ff7a1a', '#3ee0ff', '#ff4fa3', '#6b8e23'];
const PANTS = ['#2b3a5c', '#1d1e22', '#5a4a3a', '#3a5a8a', '#6b6b6b', '#8a6a4a', '#2e8b57'];
const FIRST = ['Sam', 'Alex', 'Jordan', 'Riley', 'Casey', 'Morgan', 'Jamie', 'Taylor', 'Quinn', 'Avery', 'Rowan', 'Skyler', 'Devon', 'Parker', 'Reese', 'Emery'];

export function randomLook(r) {
  const girl = r() < 0.45;
  return {
    body: girl ? 'girl' : 'boy', skin: pick(r, SKINS), hair: pick(r, HAIRS), shirt: pick(r, SHIRTS),
    graphic: pick(r, ['none', 'star', 'stripe', 'heart', 'none']), pants: pick(r, PANTS), shoes: pick(r, ['#f4f4f4', '#1d1e22', '#d8282a', '#8a5a2a']),
    accent: pick(r, SHIRTS), cap: pick(r, SHIRTS), capFront: '#f4f4f4', brim: pick(r, SHIRTS), capOn: r() < 0.35, capBack: r() < 0.5,
    hairStyle: girl ? pick(r, ['long', 'puff']) : pick(r, ['short', 'curly']),
  };
}

// Named characters (looks match the gameplay overview art).
export const GIVERS = [
  { id: 'tony', name: 'Taco Tony', x: -77.5, z: -25.6, yaw: Math.PI / 2 + 0.6, voice: 0.8, look: { skin: '#c98a5e', hair: '#1b1210', shirt: '#d8282a', graphic: 'none', pants: '#1d1e22', capOn: true, cap: '#d8282a', capFront: '#d8282a', brim: '#ffd23f', hairStyle: 'short' } },
  { id: 'maya', name: 'Maya the Courier', x: -103, z: -100, yaw: -Math.PI / 2, voice: 1.25, look: { body: 'girl', skin: '#a86b45', hair: '#1b1210', shirt: '#b46bff', graphic: 'none', pants: '#3a5a8a', hairStyle: 'puff', capOn: false } },
  { id: 'zoe', name: 'Zoe the Tourist', x: 52, z: -193, yaw: Math.PI, voice: 1.35, look: { body: 'girl', skin: '#f1c7a4', hair: '#d8b060', shirt: '#3ee0ff', graphic: 'star', pants: '#2e8b57', hairStyle: 'long', capOn: true, cap: '#ff4fa3', brim: '#ff4fa3', capFront: '#ffffff' } },
  { id: 'jayden', name: 'Jayden', x: 40, z: 134.5, yaw: 0, voice: 1.4, look: { skin: '#7a4a2e', hair: '#1b1210', shirt: '#2a63d8', graphic: 'stripe', pants: '#6b6b6b', capOn: true, capBack: true, cap: '#3fbf3f', brim: '#3fbf3f', hairStyle: 'short' } },
  { id: 'rex', name: 'Rex the Racer', x: 230, z: -131, yaw: 0, voice: 0.7, look: { skin: '#e3a27a', hair: '#c9c9c9', shirt: '#1d1e22', graphic: 'flame', pants: '#1d1e22', capOn: false, hairStyle: 'short' } },
  { id: 'lou', name: 'Captain Lou', x: -172, z: 117, yaw: -Math.PI / 2, voice: 0.65, look: { skin: '#f1c7a4', hair: '#c9c9c9', shirt: '#2a63d8', graphic: 'stripe', pants: '#2b3a5c', capOn: true, cap: '#f4f4f4', capFront: '#f4f4f4', brim: '#1d1e22', hairStyle: 'short' } },
  { id: 'rosa', name: 'Grandma Rosa', x: -98.3, z: -83, yaw: -Math.PI / 2, voice: 1.1, look: { body: 'girl', skin: '#c98a5e', hair: '#c9c9c9', shirt: '#ff7a1a', graphic: 'heart', pants: '#5a4a3a', hairStyle: 'long', capOn: false } },
  { id: 'dee', name: 'Dee (Sales)', x: 173, z: 98.2, yaw: Math.PI, voice: 1.15, look: { body: 'girl', skin: '#e3a27a', hair: '#b03a2a', shirt: '#1d1e22', graphic: 'none', pants: '#1d1e22', hairStyle: 'long', capOn: false } },
  { id: 'wrench', name: 'Gus the Mechanic', x: 212, z: 128.8, yaw: Math.PI, voice: 0.75, look: { skin: '#e3a27a', hair: '#3a2418', shirt: '#2a63d8', graphic: 'none', pants: '#2a63d8', capOn: true, cap: '#d8282a', brim: '#d8282a', capFront: '#d8282a', hairStyle: 'short' } },
];

function markerSprite() {
  const c = makeCanvas(32, 32), ctx = c.getContext('2d');
  ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#1d1e22'; ctx.lineWidth = 3;
  ctx.font = 'bold 28px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeText('!', 16, 17); ctx.fillText('!', 16, 17);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTexture(c, { repeat: false }), depthTest: false }));
  s.scale.set(0.8, 0.8, 1);
  s.renderOrder = 10;
  return s;
}

export class NPCManager {
  constructor(game, wb) {
    this.game = game;
    this.wb = wb;
    this.rng = mulberry32(777);
    this.peds = [];
    this.givers = [];
    this.timer = 0;
    this.rings = wb.pedRings;
    for (const g of GIVERS) this._spawnGiver(g);
    for (let i = 0; i < 38; i++) this._spawnPed(i < 14 ? this._ringNear(new THREE.Vector3(94, 0, 186), 0, 140) : pick(this.rng, this.rings));
  }
  _spawnGiver(def) {
    const model = new CharacterModel({ ...def.look }, { outline: true });
    const y = this.game.col.surfaceAt(def.x, def.z, 50, 0);
    model.root.position.set(def.x, y, def.z);
    model.root.rotation.y = def.yaw;
    this.game.scene.add(model.root);
    const marker = markerSprite();
    marker.position.set(0, 2.5, 0);
    model.root.add(marker);
    const npc = { ...def, giver: true, model, pos: new THREE.Vector3(def.x, y, def.z), homeYaw: def.yaw, yaw: def.yaw, marker, state: 'idle', t: 0 };
    npc.dyn = { x: def.x, z: def.z, r: 0.4, kind: 'npc', owner: npc, active: true };
    this.game.col.dynamic.push(npc.dyn);
    this.givers.push(npc);
  }
  giver(id) { return this.givers.find((g) => g.id === id); }
  _ringNear(p, minD, maxD) {
    const ok = this.rings.filter((r) => { const [x, z] = r.pts[0]; const d = Math.hypot(x - p.x, z - p.z); return d > minD && d < maxD; });
    return ok.length ? pick(this.rng, ok) : pick(this.rng, this.rings);
  }
  _spawnPed(ring) {
    const r = this.rng;
    const model = new CharacterModel(randomLook(r));
    this.game.scene.add(model.root);
    const ped = { name: pick(r, FIRST), model, pos: new THREE.Vector3(), yaw: 0, ring, idx: 0, state: 'walk', t: 0, speed: rand(r, 1.1, 1.6), voice: rand(r, 0.8, 1.4), cool: rand(r, 0, 10), dir: r() < 0.5 ? 1 : -1, lodT: 0 };
    ped.dyn = { x: 0, z: 0, r: 0.35, kind: 'npc', owner: ped, active: true, onHit: () => this._hit(ped) };
    this.game.col.dynamic.push(ped.dyn);
    this._placeOnRing(ped, ring);
    this.peds.push(ped);
  }
  _placeOnRing(ped, ring) {
    ped.ring = ring;
    const i = Math.floor(this.rng() * ring.pts.length);
    const a = ring.pts[i], b = ring.pts[(i + 1) % ring.pts.length], t = this.rng();
    ped.pos.set(a[0] + (b[0] - a[0]) * t, 0, a[1] + (b[1] - a[1]) * t);
    ped.pos.y = landHeight(ped.pos.x, ped.pos.z);
    ped.idx = ped.dir > 0 ? (i + 1) % ring.pts.length : i;
    ped.state = 'walk'; ped.model.root.visible = true;
    ped.target = null;
  }
  nearestTo(p, maxD) {
    let best = null, bd = maxD * maxD;
    for (const n of this.peds) { if (!n.model.root.visible) continue; const d = n.pos.distanceToSquared(p); if (d < bd) { bd = d; best = n; } }
    for (const n of this.givers) { const d = n.pos.distanceToSquared(p); if (d < bd) { bd = d; best = n; } }
    return best;
  }
  say(npc, text, dur = 2.6) { this.game.ui.bubble(npc, text, dur); }
  _hit(ped) {
    if (ped.state === 'angry') return;
    ped.state = 'angry'; ped.t = 1.6;
    ped.model.setExpression('angry', 2);
    this.say(ped, pick(this.rng, ['Hey! Watch it!', 'Sidewalk hog!', 'Seriously?!', 'Rude!']));
    this.game.events.emit('pedBumped', ped);
  }
  _walkTo(ped, tx, tz, dt, speed) {
    const dx = tx - ped.pos.x, dz = tz - ped.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.25) return true;
    const s = Math.min(d, speed * dt);
    ped.pos.x += (dx / d) * s; ped.pos.z += (dz / d) * s;
    ped.yaw = dampAngle(ped.yaw, Math.atan2(dx, dz), 8, dt);
    return false;
  }
  update(dt) {
    const g = this.game, player = g.player, pp = player.pos;
    const bike = player.riding ? player.bike.ctrl.state : null;
    this.timer += dt;
    if (this.timer > 1.5) {
      this.timer = 0;
      for (const p of this.peds) {
        if (p.state === 'customer') continue;
        if (p.pos.distanceToSquared(pp) > 165 * 165) this._placeOnRing(p, this._ringNear(pp, 50, 130));
      }
    }
    for (const n of this.givers) {
      const d2 = n.pos.distanceToSquared(pp);
      const talking = g.dialogue.npc === n;
      if (d2 < 64) { n.model.lookAt(_v.set(pp.x, pp.y + (player.riding ? 1.9 : 1.55), pp.z)); }
      else n.model.lookAt(null);
      if (talking) {
        const want = Math.atan2(pp.x - n.pos.x, pp.z - n.pos.z);
        n.yaw = dampAngle(n.yaw, want, 6, dt);
        n.model.setPose(g.dialogue.speaking ? 'talk' : 'listen');
        n.model.setExpression(g.dialogue.speaking ? 'talk' : 'happy', 0.2);
      } else {
        n.yaw = dampAngle(n.yaw, d2 < 36 ? Math.atan2(pp.x - n.pos.x, pp.z - n.pos.z) : n.homeYaw, 3, dt);
        n.t += dt;
        n.model.setPose(d2 < 36 && Math.sin(n.t * 0.7) > 0.85 ? 'wave' : 'idle');
      }
      n.model.root.rotation.y = n.yaw;
      n.marker.visible = g.quests.giverHasNew(n.id);
      n.marker.position.y = 2.5 + Math.sin(performance.now() / 300) * 0.12;
      const far = d2 > 140 * 140;
      n.model.root.visible = !far;
      if (!far) n.model.update(dt, { cheap: d2 > 50 * 50 });
    }
    for (const p of this.peds) this._updatePed(p, dt, pp, bike, player);
  }
  _updatePed(p, dt, pp, bike, player) {
    const g = this.game, M = p.model;
    const d2 = p.pos.distanceToSquared(pp);
    const visible = d2 < 150 * 150 && p.state !== 'inside';
    M.root.visible = visible;
    p.cool -= dt;
    p.t -= dt;
    // dodge speeding bikes
    if (bike && p.state !== 'inside' && p.state !== 'dodge' && p.state !== 'sit' && Math.abs(bike.speed) > 7 && d2 < 49) {
      const fx = Math.sin(bike.yaw), fz = Math.cos(bike.yaw);
      const dx = p.pos.x - pp.x, dz = p.pos.z - pp.z;
      const ahead = dx * fx + dz * fz, side = dx * fz - dz * fx;
      if (ahead > 0 && Math.abs(side) < 2.5) {
        p.state = 'dodge'; p.t = 0.7; p.dodgeDir = side >= 0 ? 1 : -1;
        p.dodgeV = { x: fz * p.dodgeDir * 5, z: -fx * p.dodgeDir * 5 };
        M.setExpression('surprised', 1.5);
        if (this.rng() < 0.6) this.say(p, pick(this.rng, ['Whoa!', 'Yikes!', 'Easy, speedster!', 'Hey!']), 1.4);
      }
    }
    switch (p.state) {
      case 'walk': {
        const target = p.target || p.ring.pts[p.idx];
        const tx = target.x !== undefined ? target.x : target[0], tz = target.z !== undefined ? target.z : target[1];
        if (this._walkTo(p, tx, tz, dt, p.speed)) {
          if (p.target) {
            if (p.target.bench) { p.state = 'sit'; p.t = rand(this.rng, 8, 18); p.yaw = p.target.bench.rot; }
            else if (p.target.door) { p.state = 'inside'; p.t = rand(this.rng, 5, 14); }
            p.target = null;
          } else {
            p.idx = (p.idx + p.dir + p.ring.pts.length) % p.ring.pts.length;
            const roll = this.rng();
            if (roll < 0.15 && p.ring.doors.length) { const d = pick(this.rng, p.ring.doors); p.target = { x: d.x, z: d.z, door: true }; }
            else if (roll < 0.28) {
              const bench = this.wb.benches.find((b) => !b.taken && Math.hypot(b.x - p.pos.x, b.z - p.pos.z) < 25);
              if (bench) { bench.taken = true; p.target = { x: bench.x, z: bench.z, bench }; }
            } else if (roll < 0.36) { p.state = 'idle'; p.t = rand(this.rng, 2, 5); }
          }
        }
        // chat with someone passing by
        if (p.cool < 0 && d2 < 90 * 90) {
          for (const o of this.peds) {
            if (o === p || o.state !== 'walk' || o.cool > 0) continue;
            if (o.pos.distanceToSquared(p.pos) < 4.5) {
              if (this.rng() < 0.35) {
                const dur = rand(this.rng, 6, 10);
                p.state = o.state = 'chat'; p.t = o.t = dur; p.partner = o; o.partner = p;
                this.say(p, pick(this.rng, SMALLTALK), 2.5);
              }
              p.cool = o.cool = 12;
              break;
            }
          }
        }
        // greet the player
        if (player.onFoot && d2 < 9 && p.cool < 0 && this.rng() < 0.02) {
          p.state = 'greet'; p.t = 2.4; p.cool = 25;
          this.say(p, pick(this.rng, GREETINGS(g)), 2.2);
        }
        M.setPose('walk', { cadence: 4 + p.speed * 2, amt: 0.6 });
        M.lookAt(d2 < 25 ? _v.set(pp.x, pp.y + 1.5, pp.z) : null);
        break;
      }
      case 'idle': M.setPose('idle'); if (p.t < 0) p.state = 'walk'; M.lookAt(d2 < 30 ? _v.set(pp.x, pp.y + 1.5, pp.z) : null); break;
      case 'sit': {
        M.setPose('sit');
        M.lookAt(d2 < 30 ? _v.set(pp.x, pp.y + 1.5, pp.z) : null);
        if (p.t < 0) { p.state = 'walk'; const b = this.wb.benches.find((b) => b.x === p.pos.x && b.z === p.pos.z); if (b) b.taken = false; for (const bb of this.wb.benches) if (Math.hypot(bb.x - p.pos.x, bb.z - p.pos.z) < 0.5) bb.taken = false; }
        break;
      }
      case 'inside': if (p.t < 0) { p.state = 'walk'; } break;
      case 'chat': {
        const o = p.partner;
        if (o) { p.yaw = dampAngle(p.yaw, Math.atan2(o.pos.x - p.pos.x, o.pos.z - p.pos.z), 5, dt); M.lookAt(_v.set(o.pos.x, o.pos.y + 1.5, o.pos.z)); }
        const speaking = Math.floor(p.t / 2.2) % 2 === (p.name < (o ? o.name : '') ? 0 : 1);
        M.setPose(speaking ? 'talk' : 'listen');
        if (speaking) M.setExpression('talk', 0.2);
        if (p.t < 0) { p.state = 'walk'; p.partner = null; }
        break;
      }
      case 'greet': {
        p.yaw = dampAngle(p.yaw, Math.atan2(pp.x - p.pos.x, pp.z - p.pos.z), 6, dt);
        M.setPose('wave'); M.setExpression('happy', 0.3);
        M.lookAt(_v.set(pp.x, pp.y + 1.5, pp.z));
        if (p.t < 0) p.state = 'walk';
        break;
      }
      case 'dodge': {
        p.pos.x += p.dodgeV.x * dt; p.pos.z += p.dodgeV.z * dt;
        M.setPose('dodge', { side: p.dodgeDir });
        if (p.t < 0) p.state = 'walk';
        break;
      }
      case 'angry': M.setPose('angry'); M.lookAt(_v.set(pp.x, pp.y + 1.5, pp.z)); p.yaw = dampAngle(p.yaw, Math.atan2(pp.x - p.pos.x, pp.z - p.pos.z), 8, dt); if (p.t < 0) p.state = 'walk'; break;
      case 'talkPlayer': {
        p.yaw = dampAngle(p.yaw, Math.atan2(pp.x - p.pos.x, pp.z - p.pos.z), 6, dt);
        M.lookAt(_v.set(pp.x, pp.y + 1.55, pp.z));
        M.setPose(g.dialogue.speaking ? 'talk' : 'listen');
        if (g.dialogue.speaking) M.setExpression('talk', 0.2);
        if (g.dialogue.npc !== p) p.state = 'walk';
        break;
      }
      default: break;
    }
    p.pos.y = damp(p.pos.y, landHeight(p.pos.x, p.pos.z) + (p.state === 'sit' ? 0.05 : 0), 10, dt);
    p.dyn.x = p.pos.x; p.dyn.z = p.pos.z; p.dyn.active = p.state !== 'inside';
    if (!visible) return;
    M.root.position.copy(p.pos);
    M.root.rotation.y = p.yaw;
    const far = d2 > 70 * 70;
    p.lodT += dt;
    if (far) { if (p.lodT > 0.1) { M.update(p.lodT, { cheap: true }); p.lodT = 0; } }
    else { M.update(p.lodT, {}); p.lodT = 0; }
  }
  startTalk(p) { p.state = 'talkPlayer'; }
}
const _v = new THREE.Vector3();
const SMALLTALK = ['Did you see the Space Needle at sunset?', 'Coffee number four today...', 'Is it going to rain? It\'s always going to rain.', 'Tony\'s burritos are the best!', 'I heard there\'s a dirt park up north-east.', 'The ferry was packed this morning.', 'Go Seattle!', 'Have you tried the Great Wheel?', 'My cousin lost a backpack in the park.'];
function GREETINGS(g) {
  const out = ['Hey there!', 'Morning!', 'Nice day for a ride!', 'Hi!', 'What\'s up?'];
  if (g.economy.money > 2000) out.push('Look who\'s rolling in cash!');
  if (g.restaurant && g.restaurant.stats.shifts > 0) out.push('Hey, burrito hero!');
  if (g.vehicles.ownedBikes().length > 2) out.push('How many bikes do you have?!');
  return out;
}
