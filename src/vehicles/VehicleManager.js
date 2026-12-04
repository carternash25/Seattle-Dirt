// Owns every bike in the world: parked bikes, the one being ridden, test rides.
// Handles spawning, summoning ("call my bike"), switching, parking and saving.
import * as THREE from 'three';
import { BikeModel } from './BikeModel.js';
import { MotorcycleController } from './MotorcycleController.js';
import { bikeById } from './bikeData.js';

let UID = 1;

export class VehicleManager {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.col = game.col;
    this.bikes = []; // {uid, def, custom, model, ctrl, owned, test}
    this.active = null; // the bike being ridden
    this.dyn = [];
  }
  create(defId, custom = {}, { x, z, yaw = 0, owned = true, test = false, uid } = {}) {
    const def = bikeById(defId);
    const model = new BikeModel(def, custom);
    const ctrl = new MotorcycleController({ def }, this.col);
    const bike = { uid: uid || UID++, def, custom: model.custom, model, ctrl, owned, test };
    UID = Math.max(UID, bike.uid + 1);
    ctrl.place(x, z, yaw);
    model.apply(ctrl.state);
    this.scene.add(model.root);
    this.bikes.push(bike);
    // parked bikes are solid obstacles
    bike.dyn = { x, z, r: 0.75, kind: 'bike', owner: ctrl, active: true };
    this.col.dynamic.push(bike.dyn);
    return bike;
  }
  remove(bike) {
    this.scene.remove(bike.model.root);
    this.bikes = this.bikes.filter((b) => b !== bike);
    this.col.dynamic = this.col.dynamic.filter((d) => d !== bike.dyn);
    if (this.active === bike) this.active = null;
  }
  ownedBikes() { return this.bikes.filter((b) => b.owned && !b.test); }
  byDef(defId) { return this.bikes.find((b) => b.def.id === defId && b.owned && !b.test); }

  nearest(pos, maxD = 2.6) {
    let best = null, bd = maxD;
    for (const b of this.bikes) {
      if (b === this.active) continue;
      const d = b.ctrl.state.pos.distanceTo(pos);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  /** Bring an owned bike next to the player. */
  summon(bike, pos, yaw) {
    const ox = pos.x + Math.cos(yaw) * 2, oz = pos.z - Math.sin(yaw) * 2;
    const free = !this.col.blocked(ox, oz, 0.6, pos.y, 0.75);
    bike.ctrl.place(free ? ox : pos.x, free ? oz : pos.z + 2, yaw);
    bike.ctrl.condition = Math.max(bike.ctrl.condition, 0);
    bike.model.apply(bike.ctrl.state);
  }
  update(dt) {
    for (const b of this.bikes) {
      const st = b.ctrl.state;
      if (b.frozen) { b.model.apply(st); b.dyn.active = false; b.model.root.visible = true; continue; } // carried by a ferry
      if (b !== this.active) {
        st.ridden = false;
        if (st.fallen > 0 || Math.abs(st.speed) > 0.05 || !st.grounded) {
          b.ctrl.update(dt, { throttle: 0, brake: 0, steer: 0, jump: false, wheelie: false, boost: false });
        } else {
          st.lean = st.lean * 0.9 + 0.14 * 0.1; // resting on the kickstand
          st.steer = st.steer * 0.9 + 0.3 * 0.1;
        }
      }
      b.model.apply(st);
      b.dyn.x = st.pos.x; b.dyn.z = st.pos.z;
      b.dyn.active = b !== this.active;
      // distance culling
      const far = st.pos.distanceToSquared(this.game.player.pos) > 220 * 220;
      b.model.root.visible = !far;
    }
  }
  serialize() {
    return this.ownedBikes().map((b) => ({
      uid: b.uid, id: b.def.id, custom: b.custom, condition: b.ctrl.condition,
      x: +b.ctrl.state.pos.x.toFixed(2), z: +b.ctrl.state.pos.z.toFixed(2), yaw: +b.ctrl.state.yaw.toFixed(3),
    }));
  }
  load(list) {
    for (const b of [...this.bikes]) this.remove(b);
    for (const s of list) {
      const b = this.create(s.id, s.custom, { x: s.x, z: s.z, yaw: s.yaw, uid: s.uid });
      b.ctrl.condition = s.condition !== undefined ? s.condition : 100;
    }
  }
}
export { THREE };
