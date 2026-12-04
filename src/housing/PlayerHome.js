// Your house on the hill: walk in through the front door, buy and swap furniture for each
// spot in the room, repaint the walls, change the floor, put Pike Place decor on the shelf,
// show off race trophies, sleep until morning, and keep up to three bikes in the garage.
// Everything here is saved (see serialize/load).
import * as THREE from 'three';
import { ITEM_INFO } from '../inventory/Inventory.js';
import { toon, boxMesh, glow } from '../world/materials.js';
import { fmtMoney } from '../core/utils.js';

// spot: [x, z, yaw] inside the house (x 87..97, z 194..203, door at x 92 on the z=194 side)
const SPOTS = {
  bed: { name: 'Bed', at: [88.9, 201.2, 0] },
  sofa: { name: 'Seating', at: [88.2, 197.3, Math.PI / 2] },
  tv: { name: 'TV', at: [96.2, 197.3, -Math.PI / 2] },
  rug: { name: 'Rug', at: [92.2, 197.6, 0] },
  table: { name: 'Table', at: [92.2, 197.6, 0] },
  kitchen: { name: "Kitchen", at: [95.0, 201.9, Math.PI] },
  desk: { name: "Desk", at: [91.6, 202.2, Math.PI] },
  plant: { name: 'Plant', at: [88.1, 194.9, 0] },
  lamp: { name: 'Lamp', at: [90.6, 202.3, 0] },
  shelf: { name: 'Trophy Shelf', at: [96.4, 194.9, -Math.PI / 2] },
};
// furniture catalog: price 0 = you start with it
export const FURNITURE = {
  futon: { spot: 'bed', name: 'Floor Futon', price: 0, c: '#5a6b8a' },
  queen: { spot: 'bed', name: 'Queen Bed', price: 260, c: '#d8282a' },
  captain: { spot: 'bed', name: 'Captain\'s Bed', price: 520, c: '#2a63a8' },
  beanbags: { spot: 'sofa', name: 'Bean Bags', price: 90, c: '#ff7a1a' },
  couch: { spot: 'sofa', name: 'Fabric Couch', price: 180, c: '#3f8f5f' },
  leather: { spot: 'sofa', name: 'Leather Sofa', price: 420, c: '#5a3418' },
  crt: { spot: 'tv', name: 'Old CRT TV', price: 60, c: '#7a7a72' },
  flat: { spot: 'tv', name: 'Flat-Screen TV', price: 350, c: '#1d1e22' },
  theater: { spot: 'tv', name: 'Home Theater', price: 900, c: '#1d1e22' },
  roundrug: { spot: 'rug', name: 'Round Rug', price: 40, c: '#c9a060' },
  persian: { spot: 'rug', name: 'Persian Rug', price: 150, c: '#8e2a2a' },
  checker: { spot: 'rug', name: 'Checkered Moto Rug', price: 110, c: '#1d1e22' },
  coffeetable: { spot: 'table', name: 'Coffee Table', price: 70, c: '#8a5a32' },
  glasstable: { spot: 'table', name: 'Glass Table', price: 160, c: '#9fd0e8' },
  kitchenette: { spot: 'kitchen', name: 'Kitchenette', price: 300, c: '#f4f4f0', desc: 'Fridge restocks one free snack every day.' },
  chefkitchen: { spot: 'kitchen', name: 'Chef\'s Kitchen', price: 750, c: '#c9ccd2', desc: 'Three free snacks every day.' },
  desk: { spot: 'desk', name: 'Work Desk', price: 120, c: '#a0683a' },
  rig: { spot: 'desk', name: 'Gaming Rig', price: 700, c: '#1d1e22' },
  fern: { spot: 'plant', name: 'Fern', price: 25, c: '#3f8f3f' },
  monstera: { spot: 'plant', name: 'Monstera', price: 60, c: '#2e7d4f' },
  bonsai: { spot: 'plant', name: 'Bonsai', price: 140, c: '#4a7a2a' },
  floorlamp: { spot: 'lamp', name: 'Floor Lamp', price: 45, c: '#ffe0a0' },
  lavalamp: { spot: 'lamp', name: 'Lava Lamp', price: 35, c: '#ff4fa3' },
  trophyshelf: { spot: 'shelf', name: 'Trophy Shelf', price: 90, c: '#8a5a32', desc: 'Shows your race trophies and up to 4 decor pieces.' },
};
export const WALLS = { cream: ['Cream', '#efe6d2', 0], sky: ['Sky Blue', '#a8d0ee', 35], sage: ['Sage', '#a8c8a0', 35], blush: ['Blush', '#f0b8b8', 35], sun: ['Sunflower', '#f6d873', 35], charcoal: ['Charcoal', '#4a4d55', 35], orca: ['Orca Night', '#1f2a44', 60] };
export const FLOORS = { oak: ['Oak Boards', '#a0683a', 0], walnut: ['Walnut', '#5a3418', 70], tile: ['Checker Tile', '#e8e8e0', 80], carpet: ['Blue Carpet', '#3a5a8a', 90], concrete: ['Polished Concrete', '#9a9a96', 50] };

export class PlayerHome {
  constructor(game) {
    this.game = game;
    this.H = game.world.homeHouse;
    this.G = game.world.homeGarage;
    this.owned = new Set(['futon']);
    this.placed = { bed: 'futon' };
    this.wall = 'cream'; this.floor = 'oak';
    this.ownedPaint = new Set(['cream', 'oak']);
    this.decor = []; // item ids on the shelf
    this.bench = false; // garage tool bench
    this.snackDay = 0; this.snacks = 0;
    this.meshes = {}; this.colliders = {};
    this._buildRoom();
    this.refresh();
  }
  get insideHouse() { const p = this.game.player.pos; return this.H.inside(p.x, p.z); }
  get insideGarage() { const p = this.game.player.pos; return this.G.inside(p.x, p.z); }
  get inside() { return this.insideHouse || this.insideGarage; }

  // ------------------------------------------------------------------ room
  _buildRoom() {
    const g = this.game, H = this.H, y = H.ground, t = H.t;
    const x0 = H.x0 + t + 0.02, x1 = H.x1 - t - 0.02, z0 = H.z0 + t + 0.02, z1 = H.z1 - t - 0.02;
    this.wallMat = toon(WALLS.cream[1]);
    this.floorMat = toon(FLOORS.oak[1]);
    const room = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), this.floorMat);
    floor.rotation.x = -Math.PI / 2; floor.position.set((x0 + x1) / 2, y + 0.125, (z0 + z1) / 2);
    room.add(floor);
    // floorboard lines
    const line = toon('#000000', { transparent: true, opacity: 0.12 });
    for (let x = x0 + 0.8; x < x1; x += 0.8) room.add(boxMesh(0.03, 0.005, z1 - z0, line, x, y + 0.13, (z0 + z1) / 2));
    // interior wall skins (repaintable), front wall split around the door
    const wh = 3.1;
    const skin = (w, d, cx, cz) => room.add(boxMesh(w, wh, d, this.wallMat, cx, y + 0.12 + wh / 2, cz));
    skin(x1 - x0, 0.02, (x0 + x1) / 2, z1);
    skin(0.02, z1 - z0, x0, (z0 + z1) / 2); skin(0.02, z1 - z0, x1, (z0 + z1) / 2);
    skin(91.1 - x0, 0.02, (x0 + 91.1) / 2, z0); skin(x1 - 92.9, 0.02, (92.9 + x1) / 2, z0);
    skin(1.8, wh - 2.3, 92, z0).position.y = 0;
    room.children[room.children.length - 1].position.y = y + 2.4 + (wh - 2.3) / 2;
    // baseboards + a window on the back wall + ceiling light
    const trim = toon('#f4f4f0');
    room.add(boxMesh(x1 - x0, 0.15, 0.04, trim, (x0 + x1) / 2, y + 0.2, z1 - 0.01));
    room.add(boxMesh(2.2, 1.2, 0.05, toon('#9fd0e8'), 89.6, y + 1.9, z1 - 0.02));
    room.add(boxMesh(2.4, 0.1, 0.08, trim, 89.6, y + 1.25, z1 - 0.03));
    room.add(boxMesh(0.8, 0.1, 0.8, glow('#fff2d0', 1.2), 92, y + 3.15, 198.5));
    g.scene.add(room);
    this.room = room;
    // front door sign
    this.y = y;
  }
  /** (Re)build all furniture meshes + colliders from this.placed */
  refresh() {
    const g = this.game;
    for (const k of Object.keys(this.meshes)) { g.scene.remove(this.meshes[k]); }
    for (const k of Object.keys(this.colliders)) for (const c of this.colliders[k]) g.col.remove(c);
    this.meshes = {}; this.colliders = {};
    this.wallMat.color.set(WALLS[this.wall][1]);
    this.floorMat.color.set(FLOORS[this.floor][1]);
    for (const [spot, id] of Object.entries(this.placed)) {
      if (!id) continue;
      const [x, z, yaw] = SPOTS[spot].at;
      const { group, boxes } = buildFurniture(id, this);
      group.position.set(x, this.y + 0.12, z); group.rotation.y = yaw;
      g.scene.add(group);
      this.meshes[spot] = group;
      this.colliders[spot] = boxes.map(([w, d, h]) => {
        const rw = Math.abs(Math.cos(yaw)) > 0.5 ? w : d, rd = Math.abs(Math.cos(yaw)) > 0.5 ? d : w;
        return g.col.box(x - rw / 2, x + rw / 2, z - rd / 2, z + rd / 2, this.y + 0.12 + h);
      });
    }
  }

  // ------------------------------------------------------------------ interactions
  interactables() {
    const g = this.game, p = g.player, out = [];
    const V = (x, z) => new THREE.Vector3(x, p.pos.y, z);
    if (Math.hypot(p.pos.x - 97, p.pos.z - 202) > 30) return out;
    if (p.onFoot && this.insideHouse) {
      out.push({ pos: V(92, 196.2), radius: 3.2, label: 'Decorate: furniture, paint & floors', action: () => this.openDecor() });
      const bed = SPOTS.bed.at;
      out.push({ pos: V(bed[0] + 1, bed[1] - 0.6), radius: 1.9, label: 'Sleep until morning', action: () => this.sleep() });
      if (this.placed.kitchen) { const k = SPOTS.kitchen.at; out.push({ pos: V(k[0], k[1] - 1.1), radius: 1.6, label: 'Fridge: grab a snack', action: () => this.fridge() }); }
      if (this.placed.shelf) { const s = SPOTS.shelf.at; out.push({ pos: V(s[0] - 1, s[1] + 0.6), radius: 1.6, label: 'Decor shelf: place items', action: () => this.openShelf() }); }
      out.push({ pos: V(95.9, 199.3), radius: 1.5, label: 'Wardrobe: change outfit', action: () => g.shop.open('home') });
    }
    // garage: drive in and store, or manage bikes
    const gx = (this.G.x0 + this.G.x1) / 2;
    if (p.riding && p.bike && !p.bike.test && Math.abs(p.pos.x - gx) < 4.5 && p.pos.z > this.G.z0 - 4 && p.pos.z < this.G.z1) {
      out.push({ pos: V(gx, this.G.z0 + 1), radius: 5, allowBike: true, label: `Park ${p.bike.def.name} in the garage`, action: () => this.store(p.bike) });
    }
    if (p.onFoot && (this.insideGarage || Math.hypot(p.pos.x - gx, p.pos.z - (this.G.z0 - 1)) < 2.5)) out.push({ pos: V(gx, this.G.z0 + 1.2), radius: 3, label: 'Garage: bikes & storage', action: () => this.openGarage() });
    return out;
  }
  sleep() {
    const g = this.game, c = g.clock;
    const mins = ((24 * 60 - c.minutes) + 7 * 60) % (24 * 60) || 24 * 60;
    c.advance(mins);
    g.player.model.setExpression('happy', 3);
    g.audio.sfx('success');
    g.ui.banner('GOOD MORNING', `Day ${c.day} · 7:00 AM`, '#ffd23f', 3);
    const bike = g.vehicles.lastRidden;
    if (bike) bike.ctrl.state.boost = 1;
    this.save();
  }
  fridge() {
    const g = this.game;
    const per = this.placed.kitchen === 'chefkitchen' ? 3 : 1;
    if (this.snackDay !== g.clock.day) { this.snackDay = g.clock.day; this.snacks = per; }
    if (this.snacks <= 0) { g.ui.toast('The fridge is empty — it restocks tomorrow.', 'warn'); return; }
    this.snacks--;
    const pick = ['apple', 'croissant', 'piroshky', 'chowder'][Math.floor(Math.random() * 4)];
    g.inventory.add(pick);
    g.audio.sfx('pickup');
    g.ui.toast(`Grabbed a ${ITEM_INFO[pick] ? ITEM_INFO[pick].name : pick} from the fridge. (${this.snacks} left today)`);
  }
  openDecor() {
    const g = this.game;
    g.panel.open(() => {
      const sections = [];
      for (const [spot, S] of Object.entries(SPOTS)) {
        const items = Object.entries(FURNITURE).filter(([, f]) => f.spot === spot).map(([id, f]) => {
          const own = this.owned.has(id), on = this.placed[spot] === id;
          return {
            icon: on ? '✅' : own ? '🏠' : '🛒', name: f.name, desc: f.desc || '', on,
            btn: on ? 'REMOVE' : own ? 'PLACE' : fmtMoney(f.price),
            action: () => {
              if (on) { if (spot === 'bed') { g.ui.toast('You need somewhere to sleep!', 'warn'); return; } this.placed[spot] = null; }
              else if (own || g.economy.spend(f.price, f.name)) { this.owned.add(id); this.placed[spot] = id; g.audio.sfx(own ? 'blip' : 'purchase'); }
              this.refresh(); this.save();
            },
          };
        });
        sections.push({ title: S.name.toUpperCase(), items });
      }
      const paint = (table, key, ownedKey) => Object.entries(table).map(([id, [name, col, price]]) => {
        const own = this.ownedPaint.has(id), on = this[key] === id;
        return { icon: `<i class="swatch" style="background:${col}"></i>`, name, on, disabled: on, btn: on ? 'CURRENT' : own ? 'USE' : fmtMoney(price), action: () => { if (own || g.economy.spend(price, name)) { this.ownedPaint.add(id); this[key] = id; this.refresh(); this.save(); } } };
      });
      return {
        title: 'Home Design', color: '#7dff6b',
        sub: 'Buy furniture once, then swap it around for free. Paint and floors work the same way.',
        sections: [{ title: 'WALL PAINT', items: paint(WALLS, 'wall') }, { title: 'FLOORING', items: paint(FLOORS, 'floor') }, ...sections],
      };
    });
  }
  openShelf() {
    const g = this.game, inv = g.inventory;
    g.panel.open(() => {
      const have = Object.keys(inv.items).filter((id) => ITEM_INFO[id] && ITEM_INFO[id].decor);
      return {
        title: 'Decor Shelf', color: '#ffd23f',
        sub: `Up to 4 pieces. Decor comes from Pike Place Market (flowers, crafts). Trophies on display: ${this.trophies()}.`,
        sections: [
          { title: 'ON THE SHELF', items: this.decor.map((id, i) => ({ icon: ITEM_INFO[id].icon, name: ITEM_INFO[id].name, btn: 'TAKE BACK', action: () => { this.decor.splice(i, 1); inv.add(id); this.refresh(); this.save(); } })), empty: 'Nothing yet.' },
          { title: 'FROM YOUR INVENTORY', items: have.map((id) => ({ icon: ITEM_INFO[id].icon, name: ITEM_INFO[id].name, desc: `You have ${inv.items[id]}.`, btn: 'DISPLAY', disabled: this.decor.length >= 4, action: () => { if (this.decor.length < 4 && inv.remove(id)) { this.decor.push(id); this.refresh(); this.save(); g.audio.sfx('blip'); } } })), empty: 'No decor items. Visit Cascade Flowers or Sound Crafts at Pike Place.' },
        ],
      };
    });
  }
  trophies() { const g = this.game; return (g.race ? g.race.wins || 0 : 0) + (g.mx ? g.mx.trophyCount() : 0); }

  // ------------------------------------------------------------------ garage
  slotOf(bike) { const p = bike.ctrl.state.pos; return this.G.slots.findIndex((s) => Math.hypot(p.x - s.x, p.z - s.z) < 0.9); }
  freeSlot() { const owned = this.game.vehicles.ownedBikes(); return this.G.slots.findIndex((s) => !owned.some((b) => Math.hypot(b.ctrl.state.pos.x - s.x, b.ctrl.state.pos.z - s.z) < 0.9)); }
  store(bike) {
    const g = this.game, p = g.player;
    const i = this.freeSlot();
    if (i < 0) { g.ui.toast('All three garage bays are full.', 'warn'); return; }
    const s = this.G.slots[i];
    if (p.riding) p.teleport(s.x, this.G.z0 - 1.5, Math.PI);
    bike.ctrl.place(s.x, s.z, s.yaw); bike.ctrl.state.speed = 0;
    bike.model.apply(bike.ctrl.state);
    g.vehicles.lastRidden = bike;
    g.audio.sfx('door');
    g.ui.toast(`${bike.def.name} parked in bay ${i + 1}.${this.bench ? ' The tool bench will tune it up.' : ''}`);
    this.save();
  }
  openGarage() {
    const g = this.game;
    g.panel.open(() => {
      const bikes = g.vehicles.ownedBikes();
      const items = bikes.map((b) => {
        const slot = this.slotOf(b), cond = Math.round(b.ctrl.condition);
        return { icon: '🏍️', name: b.def.name, note: slot >= 0 ? `BAY ${slot + 1}` : '', desc: `Condition ${cond}%. ${slot >= 0 ? 'Stored in the garage.' : `Parked ${Math.round(b.ctrl.state.pos.distanceTo(g.player.pos))} m away.`}`, btn: slot >= 0 ? null : 'TOW HERE $15', action: () => { if (this.freeSlot() < 0) { g.ui.toast('Garage is full.', 'warn'); return; } if (g.economy.spend(15, 'Tow to garage')) this.store(b); } };
      });
      return {
        title: 'Garage', color: '#3ee0ff',
        sub: `Three bays. Ride in and press E to park, or tow a bike home. ${this.bench ? 'Your tool bench repairs stored bikes and refills their boost.' : ''}`,
        sections: [
          { title: 'YOUR BIKES', items },
          { title: 'UPGRADES', items: [{ icon: '🧰', name: 'Tool Bench', desc: 'Stored bikes slowly repair to 100% and refill boost.', disabled: this.bench, btn: this.bench ? 'OWNED' : fmtMoney(250), action: () => { if (!this.bench && g.economy.spend(250, 'Tool bench')) { this.bench = true; this._benchMesh(); this.save(); } } }] },
        ],
      };
    });
  }
  _benchMesh() {
    if (!this.bench || this.benchM) return;
    const G = this.G, y = G.ground + 0.1;
    const m = new THREE.Group();
    m.add(boxMesh(4, 0.9, 0.7, toon('#c0392b'), 0, 0.45, 0));
    m.add(boxMesh(4, 1.2, 0.08, toon('#5a5a5a'), 0, 1.5, 0.3));
    for (let i = 0; i < 6; i++) m.add(boxMesh(0.08, 0.4, 0.05, toon('#c9ccd2'), -1.5 + i * 0.6, 1.6, 0.24));
    m.position.set((G.x0 + G.x1) / 2, y, G.z1 - 0.75);
    this.game.scene.add(m);
    this.benchM = m;
    this.game.col.box(m.position.x - 2, m.position.x + 2, G.z1 - 1.1, G.z1 - 0.3, y + 0.9);
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game;
    const inH = this.insideHouse;
    if (inH && !this._wasIn && this.placed.shelf) this.refresh(); // new trophies show up on the shelf
    this._wasIn = inH;
    this.H.roof.visible = !inH;
    this.G.roof.visible = !this.insideGarage;
    if (this.bench) {
      for (const b of g.vehicles.ownedBikes()) {
        if (b === g.vehicles.active || this.slotOf(b) < 0) continue;
        b.ctrl.condition = Math.min(100, b.ctrl.condition + dt * 2);
        b.ctrl.state.boost = Math.min(1, (b.ctrl.state.boost || 0) + dt * 0.05);
      }
    }
  }
  save() { this.game.save.autosave(); }
  serialize() { return { owned: [...this.owned], placed: this.placed, wall: this.wall, floor: this.floor, ownedPaint: [...this.ownedPaint], decor: this.decor, bench: this.bench, snackDay: this.snackDay, snacks: this.snacks }; }
  load(s) {
    if (!s) return;
    this.owned = new Set(s.owned || ['futon']); this.placed = s.placed || { bed: 'futon' };
    this.wall = WALLS[s.wall] ? s.wall : 'cream'; this.floor = FLOORS[s.floor] ? s.floor : 'oak';
    this.ownedPaint = new Set(s.ownedPaint || ['cream', 'oak']);
    this.decor = (s.decor || []).filter((id) => ITEM_INFO[id]); this.bench = !!s.bench;
    this.snackDay = s.snackDay || 0; this.snacks = s.snacks || 0;
    this.refresh(); this._benchMesh();
  }
}

// ------------------------------------------------------------------ furniture models
// Each returns { group, boxes: [[w, d, h]] } in local space (front faces +z after yaw).
function buildFurniture(id, home) {
  const f = FURNITURE[id], c = toon(f.c), g = new THREE.Group(), boxes = [];
  const B = (w, h, d, mat, x, y, z) => { g.add(boxMesh(w, h, d, mat, x, y + h / 2, z)); };
  const wood = toon('#8a5a32'), white = toon('#f4f4f0'), black = toon('#1d1e22');
  switch (f.spot) {
    case 'bed': {
      const tall = id === 'futon' ? 0.25 : 0.5;
      B(1.6, tall, 2.2, id === 'captain' ? wood : black, 0, 0, 0);
      B(1.5, 0.22, 2.1, white, 0, tall, 0);
      B(1.5, 0.12, 1.4, c, 0, tall + 0.2, 0.3);
      B(0.6, 0.15, 0.4, white, -0.35, tall + 0.22, -0.8); B(0.6, 0.15, 0.4, white, 0.35, tall + 0.22, -0.8);
      if (id !== 'futon') B(1.6, 1.1, 0.12, id === 'captain' ? c : wood, 0, 0, -1.1);
      boxes.push([1.6, 2.2, tall + 0.3]);
      break;
    }
    case 'sofa':
      if (id === 'beanbags') { for (const x of [-0.6, 0.6]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), c); s.scale.y = 0.65; s.position.set(x, 0.3, 0); g.add(s); } boxes.push([2, 0.9, 0.5]); }
      else { B(2.2, 0.45, 0.9, c, 0, 0, 0); B(2.2, 0.55, 0.22, c, 0, 0.45, -0.34); B(0.2, 0.3, 0.9, c, -1.0, 0.45, 0); B(0.2, 0.3, 0.9, c, 1.0, 0.45, 0); boxes.push([2.2, 0.9, 0.5]); }
      break;
    case 'tv':
      B(1.4, 0.5, 0.45, wood, 0, 0, 0);
      if (id === 'crt') B(0.7, 0.6, 0.55, c, 0, 0.5, 0);
      else { B(id === 'theater' ? 2.0 : 1.3, id === 'theater' ? 1.1 : 0.75, 0.06, black, 0, 0.6, -0.1); g.add(boxMesh(id === 'theater' ? 1.9 : 1.2, id === 'theater' ? 1.0 : 0.66, 0.01, glow('#3a6ad8', 0.6), 0, (id === 'theater' ? 1.15 : 0.98), -0.06)); }
      if (id === 'theater') for (const x of [-1.3, 1.3]) B(0.3, 1.0, 0.3, black, x, 0, 0);
      boxes.push([id === 'theater' ? 2.9 : 1.4, 0.5, 0.5]);
      break;
    case 'rug': {
      if (id === 'roundrug') { const m = new THREE.Mesh(new THREE.CircleGeometry(1.3, 20), c); m.rotation.x = -Math.PI / 2; m.position.y = 0.015; g.add(m); }
      else if (id === 'checker') { for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) g.add(boxMesh(0.5, 0.01, 0.5, (i + j) % 2 ? black : white, -1 + i * 0.5, 0.01, -0.75 + j * 0.5)); }
      else { B(2.6, 0.01, 1.9, c, 0, 0, 0); B(2.2, 0.012, 1.5, toon('#d9b060'), 0, 0, 0); B(1.6, 0.014, 0.9, c, 0, 0, 0); }
      break;
    }
    case 'table':
      if (id === 'glasstable') { B(1.1, 0.04, 0.6, toon('#9fd0e8', { transparent: true, opacity: 0.6 }), 0, 0.4, 0); for (const [x, z] of [[-0.5, -0.25], [0.5, -0.25], [-0.5, 0.25], [0.5, 0.25]]) B(0.04, 0.4, 0.04, toon('#c9ccd2'), x, 0, z); }
      else B(1.1, 0.4, 0.6, c, 0, 0, 0);
      boxes.push([1.1, 0.6, 0.44]);
      break;
    case 'kitchen': {
      const w = id === "chefkitchen" ? 2.6 : 2.2;
      B(w, 0.9, 0.6, c, 0, 0, 0); B(w, 0.05, 0.62, toon('#3a3a3e'), 0, 0.9, 0);
      B(0.8, 1.9, 0.65, white, w / 2 + 0.45, 0, 0); // fridge
      B(0.5, 0.05, 0.4, toon('#c9ccd2'), -0.4, 0.95, 0);
      if (id === 'chefkitchen') B(w, 0.6, 0.35, wood, 0, 1.5, -0.12);
      boxes.push([w + 0.9, 0.65, 1.9]);
      break;
    }
    case 'desk':
      B(1.4, 0.75, 0.6, c, 0, 0, 0);
      if (id === 'rig') { B(0.8, 0.5, 0.05, black, 0, 0.75, -0.15); g.add(boxMesh(0.75, 0.44, 0.01, glow('#7dff6b', 0.5), 0, 1.0, -0.12)); B(0.25, 0.5, 0.5, glow('#b46bff', 0.6), 0.5, 0.75, 0); }
      else { B(0.4, 0.3, 0.04, black, 0, 0.75, -0.1); }
      B(0.5, 0.45, 0.5, black, 0, 0, 0.6);
      boxes.push([1.4, 1.1, 0.8]);
      break;
    case 'plant': {
      B(0.45, 0.45, 0.45, toon('#b0603a'), 0, 0, 0);
      const s = new THREE.Mesh(new THREE.SphereGeometry(id === 'bonsai' ? 0.35 : 0.55, 8, 6), c);
      s.position.y = id === 'bonsai' ? 0.75 : 1.0; s.scale.y = id === 'monstera' ? 1.3 : 1; g.add(s);
      boxes.push([0.5, 0.5, 1]);
      break;
    }
    case 'lamp':
      if (id === 'lavalamp') { B(0.2, 0.5, 0.2, toon('#c9ccd2'), 0, 0.75, 0); g.add(boxMesh(0.14, 0.3, 0.14, glow('#ff4fa3', 1.2), 0, 1.25, 0)); B(0.4, 0.75, 0.4, wood, 0, 0, 0); }
      else { B(0.05, 1.6, 0.05, black, 0, 0, 0); g.add(boxMesh(0.45, 0.35, 0.45, glow('#ffe0a0', 1.4), 0, 1.75, 0)); }
      boxes.push([0.4, 0.4, 1.5]);
      break;
    case 'shelf': {
      B(1.8, 1.8, 0.4, c, 0, 0, 0);
      for (const y of [0.6, 1.2]) B(1.7, 0.04, 0.35, wood, 0, y, 0.03);
      const n = Math.min(6, home.trophies());
      for (let i = 0; i < n; i++) { const gold = toon('#ffd23f', { emissive: new THREE.Color('#8a6a10'), emissiveIntensity: 0.3 }); B(0.12, 0.08, 0.12, black, -0.65 + i * 0.26, 1.24, 0.05); const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.04, 0.16, 8), gold); cup.position.set(-0.65 + i * 0.26, 1.4, 0.05); g.add(cup); }
      const DC = { bouquet: '#ff4fa3', sunflowers: '#ffd23f', glassfloat: '#3ee0ff', poster: '#d8282a', pig: '#b0703a', totem: '#2a2c33' };
      home.decor.forEach((d, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), toon(DC[d] || '#ffffff')); m.position.set(-0.6 + i * 0.4, 0.78, 0.05); m.scale.y = d === 'totem' || d === 'bouquet' || d === 'sunflowers' ? 1.6 : 1; g.add(m); });
      boxes.push([1.8, 0.4, 1.8]);
      break;
    }
    default: B(0.5, 0.5, 0.5, c, 0, 0, 0);
  }
  return { group: g, boxes };
}
