// Branching dialogue with typewriter text, selectable responses (click or 1-4),
// a two-shot conversation camera and gaze locking between player and NPC.
import * as THREE from 'three';

export class DialogueSystem {
  constructor(game) {
    this.game = game;
    this.npc = null;
    this.node = null;
    this.shown = 0;
    this.speaking = false;
    this.el = game.ui.dialogueEl;
  }
  get open() { return !!this.npc; }
  start(npc, node) {
    const g = this.game;
    if (!node) return;
    this.npc = npc;
    g.player.lock(true);
    g.player.faceTarget = npc.pos;
    g.player.lookTarget = new THREE.Vector3(npc.pos.x, npc.pos.y + 1.55, npc.pos.z);
    if (npc.state !== undefined && !npc.giver) g.npcs.startTalk(npc);
    // conversation camera
    const p = g.player.pos, n = npc.pos;
    const mid = new THREE.Vector3().addVectors(p, n).multiplyScalar(0.5);
    const d = new THREE.Vector3().subVectors(n, p); d.y = 0; d.normalize();
    const side = new THREE.Vector3(-d.z, 0, d.x);
    const cam = g.camera;
    const camYawFwd = cam.forward;
    if (side.dot(camYawFwd) > 0) side.negate();
    let pos = mid.clone().addScaledVector(side, 3.6).add(new THREE.Vector3(0, 1.9, 0)).addScaledVector(d, -0.8);
    const hit = g.col.raycast(mid.x, mid.y + 1.6, mid.z, pos.x - mid.x, pos.y - mid.y - 1.6, pos.z - mid.z, 1);
    if (hit < 0.95) pos = mid.clone().lerp(pos, Math.max(0.3, hit - 0.1)).setY(mid.y + 1.9);
    cam.setFixed(pos, mid.clone().add(new THREE.Vector3(0, 1.4, 0)));
    g.audio.sfx('blip');
    this.show(node);
  }
  show(node) {
    this.node = typeof node === 'function' ? node() : node;
    if (!this.node) { this.close(); return; }
    this.shown = 0;
    this.speaking = true;
    this.game.ui.showDialogue(this.npc.name, '', []);
  }
  choose(i) {
    const n = this.node;
    if (!n || this.speaking) return;
    const opts = n.options && n.options.length ? n.options : [{ label: 'See ya!' }];
    const o = opts[i];
    if (!o) return;
    this.game.audio.sfx('select');
    this.game.player.playOnce('talk', 0.9);
    this.game.player.model.setExpression('talk', 0.9);
    if (o.action) o.action();
    const next = typeof o.next === 'function' ? o.next() : o.next;
    if (next && this.npc) this.show(next);
    else this.close();
  }
  close() {
    const g = this.game;
    if (!this.npc) return;
    this.npc = null; this.node = null;
    g.player.lock(false);
    g.player.faceTarget = null;
    g.player.lookTarget = null;
    g.player.talking = false;
    g.camera.clearFixed();
    g.ui.hideDialogue();
  }
  update(dt, input) {
    if (!this.npc) return;
    const n = this.node;
    const text = n.text || '';
    if (this.speaking) {
      const before = Math.floor(this.shown);
      this.shown += dt * 48;
      if (Math.floor(this.shown) > before && Math.floor(this.shown) % 3 === 0 && text[Math.floor(this.shown)] !== ' ') this.game.audio.sfx('talk', { pitch: this.npc.voice || 1 });
      if (input.consume('Space') || input.consume('KeyE') || input.consume('Enter')) this.shown = text.length;
      if (this.shown >= text.length) {
        this.speaking = false;
        const opts = n.options && n.options.length ? n.options : [{ label: 'See ya!' }];
        this.game.ui.showDialogue(this.npc.name, text, opts.map((o) => o.label), (i) => this.choose(i));
      } else this.game.ui.showDialogue(this.npc.name, text.slice(0, Math.floor(this.shown)), []);
    } else {
      for (let i = 0; i < 4; i++) if (input.consume('Digit' + (i + 1))) this.choose(i);
      const opts = n.options && n.options.length ? n.options : null;
      if (!opts && (input.consume('Space') || input.consume('KeyE') || input.consume('Enter'))) this.choose(0);
    }
    this.game.player.talking = false;
    if (input.consume('Escape')) this.close();
    // abort if the NPC walked off
    if (this.npc && this.npc.pos.distanceTo(this.game.player.pos) > 8) this.close();
  }
}
