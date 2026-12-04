// SEATTLE DIRT LIFE — game bootstrap + main loop.
// Creates every system, wires them together and runs the frame loop.
import * as THREE from 'three';
import { EventBus } from './core/EventBus.js';
import { Input } from './core/Input.js';
import { clamp, fmtMoney, damp } from './core/utils.js';
import { CollisionWorld } from './world/Collision.js';
import { WorldBuilder } from './world/WorldBuilder.js';
import { Particles } from './world/Particles.js';
import { Traffic } from './world/Traffic.js';
import { districtAt, streetNameAt, POIS } from './world/layout.js';
import { PlayerController } from './player/PlayerController.js';
import { CameraController } from './camera/CameraController.js';
import { VehicleManager } from './vehicles/VehicleManager.js';
import { NPCManager } from './npcs/NPCManager.js';
import { DialogueSystem } from './npcs/DialogueSystem.js';
import { dialogueFor } from './npcs/dialogueData.js';
import { QuestManager } from './quests/QuestManager.js';
import { RestaurantManager } from './restaurant/RestaurantManager.js';
import { EconomyManager } from './economy/EconomyManager.js';
import { Dealership } from './economy/Dealership.js';
import { MapManager } from './map/MapManager.js';
import { AudioManager } from './audio/AudioManager.js';
import { SaveManager } from './save/SaveManager.js';
import { Inventory } from './inventory/Inventory.js';
import { UIManager, PRESETS } from './interface/UIManager.js';
import { SoccerMatch } from './sports/SoccerMatch.js';
import { DirtRace } from './sports/DirtRace.js';
import { ClothingShop } from './economy/ClothingShop.js';
import { WorldClock } from './core/WorldClock.js';
import { Panel } from './interface/Panel.js';
import { FerrySystem } from './transport/FerrySystem.js';
import { FishingSystem } from './fishing/FishingSystem.js';
import { PikeMarket } from './market/PikeMarket.js';
import { PlayerHome } from './housing/PlayerHome.js';
import { StreetFolks } from './npcs/StreetFolks.js';
import { Motocross } from './sports/Motocross.js';
import { Tricks } from './vehicles/Tricks.js';

const DEFAULT_SETTINGS = {
  masterVol: 0.8, musicVol: 0.5, sfxVol: 0.8, sensitivity: 1, invertY: false, fov: 68, shake: true,
  minimapRotate: true, gps: true, showFps: false, helpline: true, quality: 'medium', pixel: 1.5, shadows: true, outlines: true,
};
const GAS_SPOT = { x: 225.5, z: 83 };

class Game {
  constructor() {
    this.settings = { ...DEFAULT_SETTINGS, ...(SaveManager.loadSettings() || {}) };
    this.canvas = document.getElementById('game');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.15, 1400);
    this.events = new EventBus();
    this.input = new Input(this.canvas);
    this.audio = new AudioManager();
    this.col = new CollisionWorld();
    this.camera = new CameraController(this.cam, this);
    this.interact = { focus: null };
    this.stats = { distance: 0, topSpeed: 0, bestAir: 0, crashes: 0, bikesBought: 0, stunts: 0 };
    this.playTime = 0;
    this.playerName = 'Jax';
    this.started = false;
    this.built = false;
    this.ui = new UIManager(this);
    this._sky();
    this.applySettings();
    addEventListener('resize', () => this._resize());
    this._resize();
    this.canvas.addEventListener('click', () => this.audio.init());
    // first user gesture starts audio + music
    const kick = () => { this.audio.init(); this.audio.setVolumes(this._vol()); if (!this.audio.musicOn) this.audio.startMusic(); };
    addEventListener('pointerdown', kick, { once: true });
    addEventListener('keydown', kick, { once: true });
    this.ui.showTitle();
    this.frameClock = new THREE.Clock();
    this.time = 0;
    this.renderer.setAnimationLoop(() => this._frame());
    // save on tab close
    addEventListener('beforeunload', () => { if (this.started) this.save.save(false); });
    window.__game = this; // handy for debugging in the console
  }

  // ------------------------------------------------------------------ settings
  _vol() { const s = this.settings; return { master: s.masterVol, music: s.musicVol, sfx: s.sfxVol }; }
  applySettings() {
    const s = this.settings;
    SaveManager.saveSettings(s);
    this.audio.setVolumes(this._vol());
    this.camera.baseFov = s.fov;
    const q = { low: 0.75, medium: 1, high: 1.25 }[s.quality] || 1;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * q / s.pixel);
    this.canvas.style.imageRendering = s.pixel > 1 ? 'pixelated' : 'auto';
    this.renderer.shadowMap.enabled = s.shadows && s.quality !== 'low';
    if (this.sun) { this.sun.castShadow = this.renderer.shadowMap.enabled; const sz = s.quality === 'high' ? 2048 : 1024; if (this.sun.shadow.mapSize.x !== sz) { this.sun.shadow.mapSize.set(sz, sz); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } } }
    this.cam.far = s.quality === 'low' ? 700 : 1400;
    if (this.scene.fog) this.scene.fog.far = s.quality === 'low' ? 420 : 760;
    this.cam.updateProjectionMatrix();
    this._resize();
  }
  resetSettings() { this.settings = { ...DEFAULT_SETTINGS }; this.applySettings(); }
  hasSave() { return SaveManager.hasSave(); }
  peekSave() { return SaveManager.peek(); }
  wipeSave() { SaveManager.wipe(); }
  _resize() {
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.cam.aspect = innerWidth / innerHeight;
    this.cam.updateProjectionMatrix();
  }
  _sky() {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#2a66c8'); gr.addColorStop(0.4, '#7db8ee'); gr.addColorStop(0.58, '#ffc9a0'); gr.addColorStop(0.66, '#ffb38a'); gr.addColorStop(1, '#ffb38a');
    x.fillStyle = gr; x.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = t;
    this.scene.fog = new THREE.Fog('#c9d6ea', 140, 760);
    const hemi = new THREE.HemisphereLight('#dff1ff', '#7b8a6a', 1.35);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight('#ffe6c4', 2.5);
    sun.position.set(-60, 120, 40);
    sun.shadow.mapSize.set(1024, 1024);
    const S = sun.shadow.camera; S.left = -60; S.right = 60; S.top = 60; S.bottom = -60; S.near = 1; S.far = 300;
    sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04;
    this.scene.add(sun, sun.target);
    this.sun = sun;
  }

  // ------------------------------------------------------------------ world + systems
  async _buildWorld() {
    if (this.built) return;
    const prog = (k, t) => this.ui.loadingProgress(k * 0.85, t);
    try { await Promise.race([document.fonts.load('20px "Press Start 2P"'), new Promise((r) => setTimeout(r, 2500))]); } catch { /* fallback font */ }
    prog(0.02, 'Laying out the streets…');
    this.world = new WorldBuilder(this.scene, this.col);
    await this.world.build(prog);
    this.ui.loadingProgress(0.88, 'Waking up the city…');
    await new Promise((r) => setTimeout(r, 0));
    this.particles = new Particles(this.scene);
    this.economy = new EconomyManager(this);
    this.inventory = new Inventory(this);
    this.vehicles = new VehicleManager(this);
    this.vehicles.lastRidden = null;
    this.player = new PlayerController(this, PRESETS.jax.look);
    this.npcs = new NPCManager(this, this.world);
    this.traffic = new Traffic(this, this.world.graph, this.world.signalHeads);
    this.dialogue = new DialogueSystem(this);
    this.quests = new QuestManager(this);
    this.restaurant = new RestaurantManager(this, this.world.restaurant);
    this.dealership = new Dealership(this, this.world.dealership);
    // open-world expansion systems
    this.clock = new WorldClock(this);
    this.panel = new Panel(this);
    this.ferry = new FerrySystem(this, this.world.ferryTerminals);
    this.fishing = new FishingSystem(this);
    this.market = new PikeMarket(this);
    this.home = new PlayerHome(this);
    this.folks = new StreetFolks(this);
    this.mx = new Motocross(this);
    this.tricks = new Tricks(this);
    this.map = new MapManager(this);
    this.soccer = new SoccerMatch(this, this.world.stadium);
    this.race = new DirtRace(this);
    this.shop = new ClothingShop(this, this.world.boutique);
    this.audio.onTrack = (title, ctx) => { if (this.started && ctx === 'city') this.ui.toast(`♪ Now playing: ${title}`); };
    this.save = new SaveManager(this);
    this.quests.buildCollectibles();
    this.ui.loadingProgress(0.96, 'Warming up engines…');
    // track the bike you ride most recently (not test rides)
    this.events.on('mounted', (b) => { if (b.owned && !b.test) this.vehicles.lastRidden = b; });
    // compile shaders once so the first frames don't stutter
    this.renderer.compile(this.scene, this.cam);
    this.built = true;
  }
  async newGame(name, look) {
    this.ui.showLoading();
    await new Promise((r) => setTimeout(r, 30));
    await this._buildWorld();
    this.playerName = name;
    this.player.setLook(look);
    this.shop.ownLook(look);
    const P = this.world.homeParking;
    const bike = this.vehicles.create('puddle', {}, { x: P[0].x, z: P[0].z, yaw: P[0].yaw });
    this.vehicles.lastRidden = bike;
    const d = this.world.homeDoor;
    this.player.teleport(d.x, d.z + 0.5, d.rot);
    this.camera.snapBehind(d.rot);
    this._start();
    this.ui.banner('WELCOME TO SEATTLE', `Hey ${name}! Your bike is parked out front.`, '#7dff6b', 4);
    setTimeout(() => this.ui.toast('Walk to your yellow dirt bike and press E to ride.'), 1800);
    setTimeout(() => this.ui.toast("Need cash? Taco Tony's Burritos is hiring — check the map (M)."), 6000);
    this.map.setWaypoint(POIS.restaurant.x, POIS.restaurant.z, "Tony's Burritos");
    this.save.save(false);
  }
  async continueGame() {
    const s = SaveManager.peek();
    if (!s) { this.ui.openCharSelect(); return; }
    this.ui.showLoading();
    await new Promise((r) => setTimeout(r, 30));
    await this._buildWorld();
    this.save.apply(s);
    if (!this.vehicles.ownedBikes().length) {
      const P = this.world.homeParking;
      this.vehicles.lastRidden = this.vehicles.create('puddle', {}, { x: P[0].x, z: P[0].z, yaw: P[0].yaw });
    }
    this.camera.snapBehind(this.player.yaw);
    this._start();
    this.ui.banner('WELCOME BACK', this.playerName, '#7dff6b');
  }
  _start() {
    this.ui.loadingProgress(1, 'Ready!');
    this.started = true;
    this.ui.hideAllScreens();
    this.ui.setMode('play');
    this.audio.init();
    this.audio.setVolumes(this._vol());
    if (!this.audio.musicOn) this.audio.startMusic();
    this.ui.toast('W/S to move, A/D to turn — the camera follows behind you.');
  }

  // ------------------------------------------------------------------ bike events
  onBikeEvent(e, bike) {
    const st = bike.ctrl.state, A = this.audio, P = this.particles;
    switch (e.type) {
      case 'boosting': if (Math.random() < 0.6) P.emit('boost', bike.model.exhaustTip ? bike.model.exhaustTip.getWorldPosition(new THREE.Vector3()) : st.pos); break;
      case 'skid': if (Math.random() < 0.5) P.emit('skid', st.pos); if (!this._skidT || this.time - this._skidT > 0.35) { A.sfx('skid'); this._skidT = this.time; } break;
      case 'jump': A.sfx('jump'); P.burst('dust', st.pos, 10); break;
      case 'bump': A.sfx('thud'); this.camera.addShake(Math.min(0.5, (e.amount || 5) / 30)); break;
      case 'scrape': if (Math.random() < 0.3) A.sfx('skid'); P.emit('sparkle', st.pos); break;
      case 'land': {
        if (this.tricks.onLand(bike)) break; // bailed a trick: the crash event follows
        A.sfx(e.impact > 12 ? 'thud' : 'land');
        P.burst('dust', st.pos, Math.min(30, 6 + e.impact));
        this.camera.addShake(Math.min(0.6, e.impact / 40));
        if (e.airTime > this.stats.bestAir) this.stats.bestAir = e.airTime;
        if (e.airTime > 1.1 && !bike.test) {
          const cash = Math.round(e.airTime * 12);
          this.stats.stunts++;
          this.ui.floatText(`BIG AIR ${e.airTime.toFixed(1)}s!`, '#3ee0ff');
          this.economy.add(cash, 'Stunt: big air');
          A.sfx('stunt');
        }
        break;
      }
      case 'wheelieEnd':
        if (e.time > 2.5 && !bike.test) {
          const cash = Math.round(e.time * 4);
          this.ui.floatText(`WHEELIE ${e.time.toFixed(1)}s!`, '#7dff6b');
          this.economy.add(cash, 'Stunt: wheelie');
          A.sfx('stunt'); this.stats.stunts++;
        }
        break;
      case 'crash':
        A.sfx('crash');
        P.burst('dust', st.pos, 30); P.burst('sparkle', st.pos, 12);
        this.camera.addShake(1);
        this.stats.crashes++;
        this.player.eject();
        this.ui.toast(bike.ctrl.condition <= 0 ? 'Your bike is wrecked! Get it repaired at Wrench Bros.' : `Wipeout! Bike condition ${Math.round(bike.ctrl.condition)}%`, 'warn');
        break;
      case 'splash': {
        A.sfx('splash');
        P.burst('splash', st.pos, 40);
        const ls = bike.ctrl.lastSafe || this.player.lastSafe;
        this.player.teleport(ls.x, ls.z, st.yaw, ls.y);
        bike.ctrl.respawnSafe();
        bike.model.apply(bike.ctrl.state);
        this.ui.toast('SPLASH! Your bike was fished out of the water.', 'warn');
        break;
      }
      default: break;
    }
  }

  // ------------------------------------------------------------------ interaction
  summonBike(bike) {
    bike = bike || this.vehicles.lastRidden || this.vehicles.ownedBikes()[0];
    const p = this.player;
    if (!bike) { this.ui.toast("You don't own a bike yet!", 'warn'); return; }
    if (!p.onFoot) { this.ui.toast('You can only call your bike while on foot.', 'warn'); return; }
    if (this.restaurant.info.inside(p.pos.x, p.pos.z) || this.dealership.info.inside(p.pos.x, p.pos.z) || this.market.inside || this.home.insideHouse) { this.ui.toast('Step outside first!', 'warn'); return; }
    if (bike.ctrl.state.pos.distanceTo(p.pos) < 8) { this.ui.toast('Your bike is right here!'); return; }
    this.vehicles.summon(bike, p.pos, p.yaw);
    this.particles.burst('sparkle', bike.ctrl.state.pos, 20);
    this.audio.sfx('whoosh');
    this.ui.toast(`${bike.def.name} delivered!`);
  }
  _shopNode(kind) {
    const g = this;
    const buy = (id, price, name) => ({ label: `${name} — ${fmtMoney(price)}`, action: () => { if (g.economy.spend(price, name)) { g.inventory.add(id, 1); g.ui.toast(`Bought ${name}.`); } } });
    if (kind === 'gas') {
      return { text: "Welcome to the Gas & Go! Snacks, sodas and a few bike essentials. What'll it be?", options: [buy('energy', 15, 'Energy Soda (refills boost)'), buy('repairKit', 40, 'Repair Kit (+50% condition)'), { label: 'Fill up the tank — $3', action: () => { if (g.economy.spend(3, 'Gas')) g.ui.toast('Tank full. Vroom!'); } }, { label: 'Just looking.' }] };
    }
    const bike = this.vehicles.lastRidden;
    if (!bike) return { text: "No bike, no business! Come back when you've got wheels.", options: [{ label: 'OK' }] };
    const dmg = 100 - bike.ctrl.condition;
    const cost = Math.ceil(dmg * 1.2);
    const near = bike.ctrl.state.pos.distanceTo(this.player.pos) < 25;
    if (dmg < 1) return { text: `Your ${bike.def.name} is running perfect. Want a tune-up kit for the road?`, options: [buy('repairKit', 35, 'Repair Kit'), { label: 'Nah, thanks!' }] };
    if (!near) return { text: `Bring your ${bike.def.name} over here and I'll fix it up. Or I can sell you a kit.`, options: [{ label: 'Call my bike here (C)', action: () => this.summonBike(bike) }, buy('repairKit', 35, 'Repair Kit'), { label: 'Later.' }] };
    return {
      text: `Ooh, that ${bike.def.name} took a beating — ${Math.round(bike.ctrl.condition)}% condition. Full repair is ${fmtMoney(cost)}.`,
      options: [{ label: `Fix it! (${fmtMoney(cost)})`, action: () => { if (g.economy.spend(cost, 'Bike repair')) { bike.ctrl.condition = 100; bike.ctrl.standUp && bike.ctrl.state.fallen > 0 && bike.ctrl.standUp(); g.audio.sfx('success'); g.particles.burst('sparkle', bike.ctrl.state.pos, 25); g.ui.toast('Good as new!'); } } }, buy('repairKit', 35, 'Repair Kit'), { label: 'Too pricey.' }],
    };
  }
  _gatherInteractions() {
    const p = this.player, pos = p.pos, out = [];
    if (p.onFoot) {
      const b = this.vehicles.nearest(pos, 2.8);
      if (b) out.push({ pos: b.ctrl.state.pos, radius: 2.8, label: b.ctrl.state.fallen > 0 ? `Pick up ${b.def.name}` : `Ride ${b.def.name}${b.test ? ' (test)' : ''}`, headY: 0.8, action: () => p.mount(b) });
      const npc = this.npcs.nearestTo(pos, 3.2);
      if (npc && npc.state !== 'inside') {
        const isQ = this.quests.isTalkTarget(npc.id);
        out.push({ pos: npc.pos, radius: 3.2, label: `${isQ ? 'Talk to' : npc.giver && this.quests.giverHasNew(npc.id) ? '(!) Talk to' : 'Talk to'} ${npc.name}`, action: () => this.dialogue.start(npc, dialogueFor(npc, this)), npc: true });
      }
      out.push(...this.restaurant.interactables(), ...this.dealership.interactables(), ...this.shop.interactables());
      // Lumen Field: grab a seat and watch the match (just inside the north gate)
      const S = this.world.stadium;
      if (S && this.soccer.playerInside) out.push({ pos: new THREE.Vector3(S.cx, pos.y, S.z0 + S.wall + 2.5), radius: 4.5, label: 'Take a seat and watch the match', action: () => this._watchMatch(true) });
      // Space Needle elevator
      const nb = this.world.needleBase;
      if (nb) {
        if (Math.abs(pos.y - this.world.needleDeckY) < 2 && Math.hypot(pos.x - nb.x, pos.z - (nb.z - 3.2)) < 11) out.push({ pos: new THREE.Vector3(nb.x, this.world.needleDeckY, nb.z + 3), radius: 2.6, label: 'Take the elevator down', action: () => this._elevator(false) });
        out.push({ pos: new THREE.Vector3(nb.x, nb.y, nb.z), radius: 2.6, label: 'Ride the Space Needle elevator ($5)', action: () => this._elevator(true) });
      }
      const hd = this.world.homeDoor;
      if (hd) {
        out.push({ pos: new THREE.Vector3(hd.x, pos.y, hd.z), radius: 2.4, label: 'Home: rest & save game', action: () => { this.save.save(true); this.player.model.setExpression('happy', 2); this.audio.sfx('success'); this.ui.banner('HOME SWEET HOME', 'Game saved', '#7dff6b'); } });
        out.push({ pos: new THREE.Vector3(hd.x + 1.8, pos.y, hd.z), radius: 1.8, label: 'Wardrobe: change outfit', action: () => this.shop.open('home') });
      }
      const ms = this.world.mechanicSpot;
      if (ms) out.push({ pos: new THREE.Vector3(ms.x, pos.y, ms.z), radius: 3, label: 'Wrench Bros: repair shop', action: () => this.dialogue.start({ name: 'Gus (Mechanic)', pos: new THREE.Vector3(ms.x, pos.y, ms.z + 1.5), voice: 0.75 }, this._shopNode('mech')) });
      out.push({ pos: new THREE.Vector3(GAS_SPOT.x, pos.y, GAS_SPOT.z), radius: 3, label: 'Gas & Go: shop', action: () => this.dialogue.start({ name: 'Gas & Go Clerk', pos: new THREE.Vector3(GAS_SPOT.x + 2, pos.y, GAS_SPOT.z), voice: 1.2 }, this._shopNode('gas')) });
    }
    for (const q of [...this.quests.interactables(), ...this.race.interactables(), ...this.mx.interactables(), ...this.ferry.interactables(), ...this.fishing.interactables(), ...this.market.interactables(), ...this.home.interactables(), ...this.folks.interactables()]) if (p.onFoot || q.allowBike) out.push(q);
    // pick the closest that's in range, favouring things in front of the player
    let best = null, bs = Infinity;
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    for (const c of out) {
      const dx = c.pos.x - pos.x, dz = c.pos.z - pos.z, d = Math.hypot(dx, dz);
      if (d > c.radius || Math.abs((c.pos.y || pos.y) - pos.y) > 3) continue;
      const facing = d > 0.01 ? (dx * fx + dz * fz) / d : 1;
      const score = d - facing * 0.8;
      if (score < bs) { bs = score; best = c; }
    }
    return best;
  }
  _watchMatch(on) {
    const p = this.player, S = this.world.stadium;
    if (on) {
      const s = this.soccer.seat();
      this._watchFrom = { x: p.pos.x, z: p.pos.z, yaw: p.yaw };
      if (p.sitAt(s.x, s.y, s.z, s.yaw) === false) return;
      this.ui.setMode('watch');
      this.ui.banner('LUMEN FIELD', this.soccer.scoreText(), '#19b5a5', 2.5);
      this.ui.toast('Enjoy the match! Press E or Esc to leave your seat.');
    } else {
      const w = this._watchFrom || { x: S.cx, z: S.z0 + 4, yaw: 0 };
      p.standUp(w.x, w.z, w.yaw);
      this.camera.clearFixed();
      this.camera.snapBehind(w.yaw);
      this.ui.setMode('play');
    }
  }
  _elevator(up) {
    const nb = this.world.needleBase;
    if (up && !this.economy.spend(5, 'Space Needle ticket')) return;
    this.ui.toast(up ? 'Going up! 🎢' : 'Going down…');
    this.audio.sfx('door');
    const fade = document.getElementById('fade');
    fade.classList.add('on');
    setTimeout(() => {
      if (up) { this.player.teleport(nb.x, nb.z + 3, 0, this.world.needleDeckY); this.ui.banner('SPACE NEEDLE', 'Observation Deck — 520 ft', '#3ee0ff'); }
      else this.player.teleport(nb.x, nb.z + 1, 0, nb.y);
      this.camera.snapBehind(0);
      fade.classList.remove('on');
    }, 600);
  }

  // ------------------------------------------------------------------ input routing
  _handleKeys() {
    const I = this.input, ui = this.ui, m = ui.mode;
    if (m === 'pause') { if (I.consume('Escape') && performance.now() - (ui._pausedAt || 0) > 250) ui.resume(); return; }
    if (m === 'map') { if (I.consume('Escape') || I.consume('KeyM')) this.map.close(); return; }
    if (m === 'menu') {
      if (I.consume('Escape')) ui.closeMenu();
      if (I.consume('KeyI') || I.consume('Tab')) ui.openMenu('inventory');
      if (I.consume('KeyG')) ui.openMenu('garage');
      if (I.consume('KeyJ')) ui.openMenu('journal');
      return;
    }
    if (m === 'summary') { if (I.consume('Enter') || I.consume('Escape')) { ui.hide('summary'); ui.setMode('play'); } return; }
    if (['settings', 'controls', 'credits'].includes(m)) { if (I.consume('Escape')) ui._back(); return; }
    if (m === 'shift') { this.restaurant.handleInput(I); return; }
    if (m === 'dealer') { this.dealership.handleInput(I); return; }
    if (m === 'dialogue') return; // DialogueSystem consumes its own keys
    if (m === 'wardrobe') { if (I.consume('Escape')) this.shop.close(); return; }
    if (m === 'watch') { if (I.consume('Escape') || I.consume('KeyE')) this._watchMatch(false); return; }
    if (m === 'panel') { if (I.consume('Escape')) this.panel.close(); return; }
    if (m === 'fishing') { this.fishing.handleInput(I); return; }
    if (m === 'stall') { this.market.handleInput(I); return; }
    if (m === 'ferry') { if (I.consume('KeyM')) this.map.open(); return; }
    if (m !== 'play') return;
    this.dealership.handleInput(I); // Q during test ride
    if (I.consume('Escape')) { ui.pause(); return; }
    if (I.consume('KeyM')) this.map.open();
    if (I.consume('Tab') || I.consume('KeyI')) ui.openMenu('inventory');
    if (I.consume('KeyG')) ui.openMenu('garage');
    if (I.consume('KeyJ')) ui.openMenu('journal');
    if (I.consume('KeyV')) { this.camera.firstPerson = !this.camera.firstPerson; this.player.model.setHeadVisible(!this.camera.firstPerson); this.audio.sfx('blip'); }
    if (I.consume('KeyC')) this.summonBike();
    if (I.consume('KeyH') && this.player.riding) { this.audio.sfx('honk'); for (const n of this.npcs.peds) if (n.pos.distanceTo(this.player.pos) < 10 && n.state === 'walk') this.npcs.say(n, 'Whoa!', 1.2); }
    const p = this.player;
    if (I.consume('KeyE')) {
      if (p.riding) {
        const f = this.interact.focus;
        if (f && f.allowBike) f.action();
        else if (!p.dismount()) this.ui.toast('Slow down to get off!', 'warn');
      } else if (p.onFoot && this.interact.focus) {
        this.interact.focus.action();
        this.audio.sfx('blip');
      }
    }
  }

  // ------------------------------------------------------------------ frame
  _frame() {
    const dt = Math.min(0.05, this.frameClock.getDelta());
    const I = this.input;
    I.pollGamepad();
    if (!this.started) { I.endFrame(); if (this.built) this.renderer.render(this.scene, this.cam); return; }
    this.time += dt;
    this._handleKeys();
    const ui = this.ui;
    if (!ui.paused) this._simulate(dt);
    else {
      this.audio.updateEngine(0, 0, dt, true); // silence the engine while paused / in menus
      if (ui.mode === 'map') this.map.drawWhilePaused();
    }
    ui.update(dt);
    this.renderer.render(this.scene, this.cam);
    I.endFrame();
  }
  _simulate(dt) {
    const I = this.input, p = this.player;
    this.playTime += dt;
    // interaction focus (only when free to act)
    this.interact.focus = ['play'].includes(this.ui.mode) && (p.onFoot || p.riding) ? this._gatherInteractions() : null;
    const f = this.interact.focus;
    this.ui.setPrompt(f ? f.label : p.riding && p.canDismount() && this.ui.mode === 'play' ? 'Get off bike' : null);
    // systems
    this.dialogue.update(dt, I);
    p.update(dt, this.ui.mode === 'play' ? I : NULL_INPUT);
    this.vehicles.update(dt);
    this.tricks.update(dt);
    this.npcs.update(dt);
    this.traffic.update(dt);
    this.quests.update(dt);
    this.restaurant.update(dt);
    this.dealership.update(dt);
    this.soccer.update(dt);
    this.race.update(dt);
    this.shop.update(dt);
    this.clock.update(dt);
    this.ferry.update(dt);
    this.fishing.update(dt);
    this.market.update(dt);
    this.home.update(dt);
    this.folks.update(dt);
    this.mx.update(dt);
    // background music follows what you're doing
    this.audio.setContext(this.restaurant.shift ? 'work' : this.race.active || this.mx.active ? 'race' : this.soccer.playerInside ? 'stadium' : 'city');
    this.world.update(dt, this.time);
    this.particles.update(dt);
    this.map.update(dt);
    this.save.update(dt);
    // engine sound (fades out whenever you are not riding)
    this.audio.updateEngine(p.riding ? (p.bike.ctrl.rpm || Math.abs(p.bike.ctrl.state.speed) / p.bike.def.stats.speed) : 0, p.riding ? I.throttle : 0, dt);
    // stats
    if (p.riding) {
      const st = p.bike.ctrl.state, sp = Math.abs(st.speed);
      this.stats.distance += sp * dt;
      this.stats.topSpeed = Math.max(this.stats.topSpeed, sp * 2.237);
      if (st.grounded && sp > 6 && Math.random() < sp / 60) this.particles.emit('dust', st.pos);
    }
    // location
    if (!this._locT || this.time - this._locT > 0.25) {
      this._locT = this.time;
      this.districtNow = districtAt(p.pos.x, p.pos.z);
      this.streetNow = streetNameAt(p.pos.x, p.pos.z);
    }
    // camera
    const b = p.riding ? p.bike : null;
    const st = b ? b.ctrl.state : null;
    const inside = this.restaurant.info.inside(p.pos.x, p.pos.z) || this.dealership.info.inside(p.pos.x, p.pos.z) || this.market.inside || this.home.inside;
    const camInput = this.ui.mode === 'play' ? I : NULL_INPUT;
    if (this.ui.mode === 'watch') this.soccer.watchCamera(this.camera);
    this.camera.update(dt, camInput, {
      pos: st ? st.pos : p.pos, heading: st ? st.yaw : p.yaw, speed: st ? st.speed : Math.hypot(p.vel.x, p.vel.z),
      riding: !!b, airborne: st ? !st.grounded : !p.grounded, boosting: !!(b && I.down('ShiftLeft') && st.boost > 0 && I.throttle > 0.1),
      lean: st ? st.lean : 0, inside, cozy: this.home.inside && !this.camera.firstPerson, headPos: p.headPos(), model: p.model,
    });
    if (!this.settings.shake) this.camera.shake = 0;
    // sun + shadow follow the player
    this.sun.position.set(p.pos.x - 60, p.pos.y + 120, p.pos.z + 40);
    this.sun.target.position.copy(p.pos);
    this.particles.setScale && this.particles.setScale(1);
  }
}

// an input stub used while the player shouldn't be controlled
const NULL_INPUT = {
  keys: new Set(), pressed: new Set(), mouseDX: 0, mouseDY: 0, wheel: 0, rightDown: false, dragging: false, pad: { lx: 0, ly: 0, rx: 0, ry: 0, rt: 0, lt: 0 },
  down: () => false, hit: () => false, consume: () => false, moveX: 0, moveY: 0, throttle: 0, brake: 0,
};

window.addEventListener('DOMContentLoaded', () => {
  try { new Game(); }
  catch (e) {
    console.error(e);
    document.getElementById('ui').innerHTML = `<div class="fatal"><h2>Couldn't start the game</h2><p>${e.message}</p><p>Your browser needs WebGL support. Try Chrome, Edge, Firefox or Safari.</p></div>`;
  }
});
export { clamp, damp };
