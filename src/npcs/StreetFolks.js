// Neighbours without a home: six people with their own personalities, stories and daily
// routines (driven by the WorldClock). Each one lives on the sidewalk ring around a block
// (or the waterfront promenade) and walks between a day spot, an evening spot and the
// spot where they sleep. Talk to them, give a few dollars or some food, hear their story
// as you get to know them — friends help you out in their own way.
import * as THREE from 'three';
import { CharacterModel } from '../player/CharacterModel.js';
import { registerItems, ITEM_INFO } from '../inventory/Inventory.js';
import { toon, boxMesh } from '../world/materials.js';
import { landHeight } from '../world/layout.js';
import { dampAngle, pick } from '../core/utils.js';

registerItems({
  guitarpick: { name: "Jazz's Guitar Pick", icon: '🎸', decor: true, desc: 'A gift from Jazz. Home decor.' },
  sketch: { name: "Dee's Chalk Sketch", icon: '🎨', decor: true, desc: 'Your bike, drawn by Dee. Home decor.' },
  thanksnote: { name: "Benny's Thank-You Note", icon: '✉️', decor: true, desc: '"Made it home. Thank you." Home decor.' },
  historybook: { name: 'Tacoma History Book', icon: '📘', decor: true, desc: "Signed by Professor Lin. Home decor." },
});

// spots are snapped onto the nearest sidewalk ring; schedule rows: [fromHour, toHour, spot, activity]
const FOLKS = [
  {
    id: 'walt', name: 'Walt', voice: 0.7, ring: 'promenade', where: 'Seattle waterfront',
    look: { body: 'boy', skin: '#e3a27a', hair: '#c9c9c9', hairStyle: 'short', shirt: '#2b4a6b', graphic: 'none', pants: '#4a4a3a', shoes: '#5a3418', capOn: true, cap: '#1d3a5c', brim: '#1d3a5c', capFront: '#1d3a5c', accent: '#d9b060' },
    spots: { day: [-170, 196], eve: [-170, 128], night: [-170, 162] },
    schedule: [[6, 18, 'day', 'sit'], [18, 22, 'eve', 'stand'], [22, 6, 'night', 'sleep']],
    hello: ['Mornin\'. Water\'s calm today.', 'Hey, kid. Catch anything?', 'Gulls are loud today, huh?'],
    chat: ['Fished these waters thirty years. Had a boat called the Mary Lou.', 'Herring\'s the bait, if you\'re after salmon. Always was.', 'Ferry horn still makes me look up. Old habit.', 'Cold nights are the worst part. Mornings make up for it.'],
    story: ['Lost the Mary Lou to a storm and the bank, in that order. Lost the apartment after.', 'My daughter lives in Bremerton. We\'re talking again. Little by little.', 'I go to the clinic on Tuesdays now. Doc says my lungs are better. Small wins, right?'],
    thanks: ['That\'s real kind of you.', 'Appreciate it, kid. Truly.', 'You\'re alright, you know that?'],
    perk: { at: 3, label: 'Any fishing tips?', text: 'Alright, here\'s the real stuff: cast long, fish at dawn and dusk, and don\'t yank the line when it runs. Let it tire out. You\'ll land more — trust me.', give: (g) => { if (g.fishing) g.fishing.luck = Math.max(g.fishing.luck, 1.35); g.ui.toast('Walt\'s tips: bigger fish bite more often for you now.'); } },
  },
  {
    id: 'jazz', name: 'Jazz', voice: 1.25, ring: [-104, -100], where: 'Pike Place',
    look: { body: 'girl', skin: '#7a4a2e', hair: '#1b1210', hairStyle: 'puff', shirt: '#8e44ad', graphic: 'star', pants: '#1d1e22', shoes: '#f4f4f4', accent: '#ffd23f', capOn: false },
    spots: { day: [-104, -116], eve: [-104, -66], night: [-74, -116] },
    schedule: [[9, 19, 'day', 'busk'], [19, 23, 'eve', 'busk'], [23, 9, 'night', 'sleep']],
    hello: ['Hey hey! Got a request?', 'Music\'s free, smiles are encouraged.', '♪ ...oh, hi! ♪'],
    chat: ['Pike Place has the best acoustics in the city. Ask anyone.', 'I write my own stuff. Mostly about rain. It\'s Seattle.', 'The fish guys clap along sometimes. Best audience ever.'],
    story: ['Came out here from Ohio with a guitar and a plan. The plan didn\'t make it.', 'Couch-surfed for a year. Then the couches ran out.', 'Got a spot on a housing waitlist. Number 212. It moves, slowly. I\'ll get there.'],
    thanks: ['You\'re a gem!', 'This one\'s going in a song.', 'Thank you, seriously.'],
    perk: { at: 3, label: 'Play me something?', text: 'For you? Absolutely. This one\'s called "Puddle Jumper." ♪♪♪', give: (g, f) => { f.playT = 12; const b = g.vehicles.lastRidden; if (b) b.ctrl.state.boost = 1; g.ui.toast('The song fills you up. Boost refilled!'); }, gift: { at: 5, item: 'guitarpick' } },
  },
  {
    id: 'marcus', name: 'Marcus', voice: 0.85, ring: [-50, 260], where: 'SoDo',
    look: { body: 'boy', skin: '#5a3622', hair: '#1b1210', hairStyle: 'curly', shirt: '#5a4a3a', graphic: 'none', pants: '#2b3a5c', shoes: '#1d1e22', capOn: true, cap: '#d8282a', brim: '#d8282a', capFront: '#f4f4f4', accent: '#d9b060' },
    spots: { day: [-30, 250], eve: [-60, 290], night: [-30, 290] },
    schedule: [[7, 17, 'day', 'stand'], [17, 22, 'eve', 'sit'], [22, 7, 'night', 'sleep']],
    hello: ['That bike of yours is running rich. I can hear it.', 'Yo. Ride safe out there.', 'What\'s up, rider?'],
    chat: ['I was a mechanic for fifteen years. Bikes, mostly. Some boats.', 'You can tell a lot about a person by how they treat their machine.', 'Game day at the stadium is good for cans. And conversation.'],
    story: ['Shop closed. Then my back went. Then the rent went up. Dominoes, man.', 'Couldn\'t afford the surgery, couldn\'t work without it. That\'s the whole trap.', 'There\'s a program that might cover it. Paperwork\'s a monster, but I\'m filling it out.'],
    thanks: ['Respect. Thanks.', 'Good looking out.', 'That helps more than you know.'],
    perk: { at: 2, label: 'Could you look at my bike?', daily: true, text: 'Bring it here. ...There. Chain was loose and your idle was off. Good as new.', give: (g) => { const b = g.vehicles.lastRidden; if (b && b.ctrl.state.pos.distanceTo(g.player.pos) < 30) { b.ctrl.condition = 100; g.ui.toast(`Marcus tuned up your ${b.def.name}: 100% condition.`); } else g.ui.toast('Your bike needs to be nearby for Marcus to work on it.', 'warn'); } },
  },
  {
    id: 'dee', name: 'Dee', voice: 1.1, ring: [20, 40], where: 'Downtown',
    look: { body: 'girl', skin: '#f1c7a4', hair: '#b03a2a', hairStyle: 'long', shirt: '#3f8f5f', graphic: 'heart', pants: '#5a4a3a', shoes: '#d8282a', accent: '#ff7a1a', capOn: true, cap: '#ffd23f', brim: '#ffd23f', capFront: '#ffd23f' },
    spots: { day: [20, 20], eve: [-10, 40], night: [-10, 20] },
    schedule: [[8, 18, 'day', 'draw'], [18, 22, 'eve', 'stand'], [22, 8, 'night', 'sleep']],
    hello: ['Careful, wet chalk!', 'Oh! You\'re in my light. Kidding!', 'Hiya. Like it?'],
    chat: ['Rain washes it all away every few days. Fresh canvas, I guess.', 'Today\'s piece is an orca. Or a very surprised whale.', 'People step around my drawings. It\'s the nicest thing strangers do.'],
    story: ['Art school dropout. Student loans didn\'t drop out with me.', 'Left a bad situation at home. Sidewalk was safer. Sad but true.', 'A gallery in Georgetown wants three pieces. On paper! Real paper.'],
    thanks: ['You\'re sweet. Thank you.', 'Aww, really? Thanks!', 'I\'ll draw you something someday.'],
    perk: { at: 3, label: 'Would you draw my bike?', once: true, text: 'Hold still... and... done! Here — it\'s yours.', give: (g) => { g.inventory.add('sketch'); g.ui.toast('Got Dee\'s Chalk Sketch (home decor).'); } },
  },
  {
    id: 'benny', name: 'Benny', voice: 1.3, ring: [40, 680], where: 'Downtown Tacoma',
    look: { body: 'boy', skin: '#c98a5e', hair: '#3a2418', hairStyle: 'short', shirt: '#2a63d8', graphic: 'stripe', pants: '#3a5a8a', shoes: '#f4f4f4', capOn: true, capBack: true, cap: '#1d1e22', brim: '#1d1e22', capFront: '#1d1e22', accent: '#3ee0ff' },
    spots: { day: [40, 700], eve: [90, 700], night: [90, 690] },
    schedule: [[7, 20, 'day', 'stand'], [20, 23, 'eve', 'sit'], [23, 7, 'night', 'sleep']],
    hello: ['Oh, hey. You\'re not from Tacoma, are you?', 'Hey. Nice bike.', 'Hi there.'],
    chat: ['Union Station\'s right there. Funny, being this close to a station.', 'My mom\'s in Spokane. Haven\'t told her where I am yet.', 'Tacoma\'s alright. People here look you in the eye.'],
    story: ['Moved here for a warehouse job. Warehouse closed two weeks later.', 'Spent my last money on the deposit for a room. Then the room fell through.', 'A bus ticket home is sixty bucks. I\'m most of the way there... in spirit.'],
    thanks: ['Thank you. Really.', 'Man... thanks.', 'That\'s one step closer.'],
    ticket: 60,
  },
  {
    id: 'lin', name: 'Professor Lin', voice: 0.9, ring: [-50, 770], where: 'Tacoma',
    look: { body: 'girl', skin: '#f1c7a4', hair: '#c9c9c9', hairStyle: 'long', shirt: '#6b8e23', graphic: 'none', pants: '#2b3a5c', shoes: '#5a3418', accent: '#f4f4f4', capOn: false },
    spots: { day: [-50, 750], eve: [-50, 790], night: [-70, 790] },
    schedule: [[8, 18, 'day', 'sit'], [18, 21, 'eve', 'stand'], [21, 8, 'night', 'sleep']],
    hello: ['Ah, a visitor. Sit, if you like.', 'Good day to you.', 'Hello again, young rider.'],
    chat: ['Commencement Bay — named in 1841, when the survey "commenced" here. Truly.', 'The Tacoma Dome is one of the largest wooden domes in the world.', 'Halibut come into the bay to feed. Squid strips, from the Ruston pier.'],
    story: ['I taught history at a community college for twenty-two years.', 'My husband\'s illness took the savings, then the house. I don\'t regret a penny.', 'The library lets me volunteer. Books are still the best roof I know.'],
    thanks: ['How very generous.', 'Thank you, dear.', 'Kindness is always in season.'],
    perk: { at: 3, label: 'Any local legends?', text: 'They say a Ghost Chinook swims the Sound — pale as moonlight. Fishermen claim it bites only at night or dawn, only on cut herring, and only for a master\'s rod.', give: (g) => { if (g.fishing) g.fishing.luck = Math.max(g.fishing.luck, 1.25); g.ui.toast('Tip: the legendary Ghost Chinook bites at night/dawn on herring with the Emerald Pro Rod.'); }, gift: { at: 5, item: 'historybook' } },
  },
];

export class StreetFolks {
  constructor(game) {
    this.game = game;
    const wb = game.world;
    this.folks = [];
    for (const def of FOLKS) {
      const ring = def.ring === 'promenade' ? wb.pedRings.find((r) => r.promenade && r.pts[0][0] < -160 && r.pts[2][1] > 200) : nearestRing(wb.pedRings.filter((r) => !r.promenade), def.ring[0], def.ring[1]);
      if (!ring) continue;
      const P = ringPath(ring.pts);
      const spots = Object.fromEntries(Object.entries(def.spots).map(([k, [x, z]]) => [k, P.project(x, z)]));
      const model = new CharacterModel(def.look, { outline: true });
      game.scene.add(model.root);
      const f = { def, id: def.id, name: def.name, voice: def.voice, giver: true, model, P, spots, s: spots.night, pos: new THREE.Vector3(), yaw: 0, act: 'stand', friend: 0, gainDay: 0, gained: 0, given: 0, perkDay: 0, perkUsed: false, gifted: false, story: 0, gone: false, sayT: 5 + Math.random() * 6, playT: 0 };
      f.dyn = { x: 0, z: 0, r: 0.4, kind: 'npc', owner: f, active: true, onHit: () => game.ui.bubble(f, 'Whoa, easy!', 1.5) };
      game.col.dynamic.push(f.dyn);
      this._buildCamp(f);
      if (def.id === 'jazz') this._guitar(f);
      if (def.id === 'dee') this._chalk(f);
      this.folks.push(f);
    }
    this.placeAll();
  }
  /** Put everyone where their schedule says right now (after loading / sleeping). */
  placeAll() { for (const f of this.folks) { const row = this._row(f); f.s = f.spots[row[2]]; this._sync(f); } }
  _row(f) { const h = this.game.clock ? this.game.clock.hour : 12; return f.def.schedule.find(([a, b]) => (a < b ? h >= a && h < b : h >= a || h < b)) || f.def.schedule[0]; }
  _buildCamp(f) {
    const [x, z] = f.P.at(f.spots.night), y = landHeight(x, z);
    const n = f.P.normal(f.spots.night); // points away from the street
    const g = new THREE.Group();
    const bag = toon(pick(Math.random, ['#3a5a8a', '#6b3b2a', '#2e7d4f', '#7a3aa8']));
    g.add(boxMesh(0.9, 0.18, 2.0, bag, 0, 0.09, 0));
    g.add(boxMesh(0.8, 0.5, 0.4, toon('#5a4a3a'), 0.75, 0.25, -0.6));
    g.add(boxMesh(1.2, 0.05, 1.6, toon('#b08a5a'), -0.2, 0.02, 0.2)); // cardboard
    g.position.set(x + n[0] * 0.9, y + 0.05, z + n[1] * 0.9);
    g.rotation.y = Math.atan2(n[0], n[1]) + Math.PI / 2;
    this.game.scene.add(g);
    f.camp = g;
    f.bedPos = new THREE.Vector3(x + n[0] * 0.9, y, z + n[1] * 0.9);
  }
  _guitar(f) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 12), toon('#b0703a'));
    body.rotation.x = Math.PI / 2; g.add(body);
    g.add(boxMesh(0.05, 0.55, 0.04, toon('#3a2418'), 0, 0.33, 0));
    g.position.set(-0.05, 0.05, 0.24); g.rotation.z = 0.9;
    f.model.spine.add(g); f.guitar = g;
    const [x, z] = f.P.at(f.spots.day), y = landHeight(x, z);
    const n = f.P.normal(f.spots.day);
    const c = new THREE.Group();
    c.add(boxMesh(0.9, 0.12, 0.35, toon('#1d1e22'), 0, 0.06, 0));
    c.add(boxMesh(0.8, 0.02, 0.3, toon('#8e2a4a'), 0, 0.12, 0));
    for (let i = 0; i < 6; i++) c.add(boxMesh(0.05, 0.01, 0.05, toon('#ffd23f'), -0.3 + i * 0.12, 0.135, 0.05 * (i % 2)));
    c.position.set(x - n[0] * 1.0, y + 0.02, z - n[1] * 1.0);
    this.game.scene.add(c);
  }
  _chalk(f) {
    const [x, z] = f.P.at(f.spots.day), y = landHeight(x, z);
    const n = f.P.normal(f.spots.day);
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
    const c = cv.getContext('2d');
    c.fillStyle = '#3ee0ff'; c.beginPath(); c.ellipse(64, 64, 52, 26, 0, 0, 7); c.fill();
    c.fillStyle = '#1d1e22'; c.beginPath(); c.ellipse(64, 60, 44, 18, 0, 0, 7); c.fill();
    c.fillStyle = '#f4f4f4'; c.beginPath(); c.ellipse(80, 62, 10, 6, 0, 0, 7); c.fill();
    c.fillStyle = '#ffd23f'; c.font = 'bold 14px monospace'; c.fillText('SEATTLE', 30, 112);
    c.strokeStyle = '#ff4fa3'; c.lineWidth = 4; c.strokeRect(4, 4, 120, 120);
    const tex = new THREE.CanvasTexture(cv);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x - n[0] * 1.3, y + 0.09, z - n[1] * 1.3);
    this.game.scene.add(m);
  }
  _sync(f) {
    const [x, z] = f.P.at(f.s);
    f.pos.set(x, landHeight(x, z), z);
    f.dyn.x = x; f.dyn.z = z;
  }

  // ------------------------------------------------------------------ dialogue
  interactables() {
    const g = this.game, p = g.player, out = [];
    if (!p.onFoot) return out;
    for (const f of this.folks) {
      if (f.gone || !f.model.root.visible) continue;
      const d = Math.hypot(p.pos.x - f.pos.x, p.pos.z - f.pos.z);
      if (d < 3) out.push({ pos: f.pos.clone(), radius: 2.6, label: f.act === 'sleep' ? `${f.name} is asleep` : `Talk to ${f.name}`, action: () => this.talk(f) });
    }
    return out;
  }
  _gain(f, n) {
    const day = this.game.clock.day;
    if (f.gainDay !== day) { f.gainDay = day; f.gained = 0; }
    const add = Math.max(0, Math.min(n, 2.5 - f.gained));
    f.gained += add; f.friend = Math.min(10, f.friend + add);
    if (add > 0 && Math.floor(f.friend) > Math.floor(f.friend - add)) this.game.ui.floatText(`♥ ${f.name} · friendship ${Math.floor(f.friend)}`, '#ff8fb3');
  }
  talk(f) {
    const g = this.game, D = f.def;
    if (f.act === 'sleep') {
      const food = this._food();
      g.dialogue.start(f, { text: `${f.name} is sleeping. Best not to wake them.`, options: [
        ...(food ? [{ label: `Leave a ${ITEM_INFO[food].name} beside them`, action: () => { g.inventory.remove(food); this._gain(f, 1); f.given++; g.ui.toast(`You quietly left food for ${f.name}.`); } }] : []),
        { label: 'Let them sleep.' },
      ] });
      return;
    }
    f.ticket = f.ticket || 0;
    const back = () => [{ label: 'Back', next: node }];
    const story = () => (f.friend < 1
      ? { text: 'Heh. Maybe once we know each other a little better.', options: back() }
      : { text: D.story[Math.min(D.story.length - 1, Math.floor(f.friend / 2))], options: [{ label: 'Thanks for telling me.', action: () => this._gain(f, 0.25), next: node }] });
    const help = () => {
      const o = [];
      if (g.economy.money >= 5) o.push({ label: 'Here\'s $5.', action: () => { if (g.economy.spend(5, `Gave money to ${f.name}`)) { this._gain(f, 1); f.given++; g.audio.sfx('coin'); } }, next: () => ({ text: pick(Math.random, D.thanks), options: back() }) });
      const food = this._food();
      if (food) o.push({ label: `Want a ${ITEM_INFO[food].name}?`, action: () => { g.inventory.remove(food); this._gain(f, 1.5); f.given++; g.audio.sfx('pickup'); }, next: () => ({ text: `${pick(Math.random, D.thanks)} I was getting hungry.`, options: back() }) });
      if (D.ticket && f.ticket < D.ticket) { const amt = Math.min(20, D.ticket - f.ticket); o.push({ label: `Put $${amt} toward the bus ticket home`, action: () => this._ticket(f), next: () => (f.ticket >= D.ticket ? { text: 'You... you did it. I can go home. I\'m taking the morning bus. I won\'t forget this. Ever.', options: [{ label: 'Safe travels, Benny.' }] } : { text: `That's $${f.ticket} of $${D.ticket}. ${pick(Math.random, D.thanks)}`, options: back() }) }); }
      if (!o.length) return { text: 'Honestly, just stopping to talk means a lot.', options: back() };
      o.push({ label: 'Never mind.', next: node });
      return { text: 'Oh — you don\'t have to do anything.', options: o };
    };
    const node = () => {
      const opts = [{ label: 'How are you doing?', action: () => this._gain(f, 0.25), next: () => ({ text: D.chat[(f.chatI = ((f.chatI || 0) + 1) % D.chat.length)], options: [{ label: f.friend < 1 ? 'What\'s your story?' : 'Tell me more about you.', next: story }, ...back()] }) }];
      opts.push({ label: 'Can I help you out?', next: help });
      const P = D.perk;
      if (P && P.gift && f.friend >= P.gift.at && !f.gifted) opts.push({ label: 'You seem happy today.', action: () => { f.gifted = true; g.inventory.add(P.gift.item); g.ui.toast(`${f.name} gave you: ${ITEM_INFO[P.gift.item].name}`); g.audio.sfx('success'); }, next: { text: 'I want you to have this. For being a friend.', options: [{ label: 'Thank you!', next: node }] } });
      else if (P && f.friend >= P.at && !(P.once && f.perkUsed)) opts.push({ label: P.label, next: () => this._perk(f) });
      opts.push({ label: 'Take care.' });
      return { text: f.friend < 1 ? pick(Math.random, D.hello) : `${pick(Math.random, D.hello)} (Friendship ${Math.floor(f.friend)}/10)`, options: opts };
    };
    g.dialogue.start(f, node);
  }
  _perk(f) {
    const g = this.game, P = f.def.perk;
    if (P.daily && f.perkDay === g.clock.day) return { text: 'Already did that today, friend. Come back tomorrow.', options: [{ label: 'OK' }] };
    f.perkDay = g.clock.day; f.perkUsed = true;
    P.give(g, f);
    g.audio.sfx('success');
    return { text: P.text, options: [{ label: 'Thank you!' }] };
  }
  _ticket(f) {
    const g = this.game, need = Math.min(20, f.def.ticket - f.ticket);
    if (need <= 0 || !g.economy.spend(need, 'Bus ticket for Benny')) return;
    f.ticket += need; this._gain(f, 1.5);
    if (f.ticket >= f.def.ticket) { f.leaving = true; g.events.emit('folkHelped', f); }
  }
  _food() { return Object.keys(this.game.inventory.items).find((id) => ITEM_INFO[id] && ITEM_INFO[id].food); }

  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game, pp = g.player.pos;
    for (const f of this.folks) {
      const M = f.model;
      const near = Math.abs(f.pos.x - pp.x) < 160 && Math.abs(f.pos.z - pp.z) < 160;
      M.root.visible = near && !f.gone; f.dyn.active = M.root.visible;
      if (f.camp) f.camp.visible = !f.gone;
      if (f.gone) continue;
      // Benny takes the morning bus once his ticket is paid
      if (f.leaving && g.clock.hour >= 6 && g.clock.hour < 9 && !(g.dialogue.npc === f) && Math.hypot(f.pos.x - pp.x, f.pos.z - pp.z) > 30) { f.gone = true; g.inventory.add('thanksnote'); g.ui.toast('A note arrived from Benny: "Made it home to Spokane. Thank you." (added to your inventory)'); g.save.autosave(); continue; }
      const row = this._row(f), target = f.spots[row[2]];
      let ds = target - f.s; const L = f.P.len;
      if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L;
      const talking = g.dialogue.npc === f;
      if (!talking && Math.abs(ds) > 0.3) {
        // walk along the sidewalk toward the next spot (wake up first if needed)
        f.act = 'walk';
        const step = Math.sign(ds) * Math.min(Math.abs(ds), 1.05 * dt);
        if (!near) f.s = target; else f.s = (f.s + step + L) % L;
        this._sync(f);
        const [tx, tz] = f.P.at((f.s + Math.sign(ds) * 0.5 + L) % L);
        f.yaw = dampAngle(f.yaw, Math.atan2(tx - f.pos.x, tz - f.pos.z), 6, dt);
        M.setPose('walk', { cadence: 5, amt: 0.5 });
      } else if (!talking) {
        f.act = row[3];
        const n = f.P.normal(f.s);
        const faceStreet = Math.atan2(-n[0], -n[1]);
        if (f.act === 'sleep') { f.pos.copy(f.bedPos); f.yaw = Math.atan2(n[0], n[1]) + Math.PI / 2; }
        else { this._sync(f); f.yaw = dampAngle(f.yaw, faceStreet, 4, dt); }
        M.setPose(f.act === 'sleep' ? 'sleep' : f.act === 'busk' || f.playT > 0 ? 'busk' : f.act === 'draw' ? 'pickup' : f.act === 'sit' ? 'sit' : 'idle', { k: 0.5 + 0.3 * Math.sin(g.time * 1.3) });
      } else {
        if (f.act === 'sleep') { f.act = 'stand'; this._sync(f); }
        f.yaw = dampAngle(f.yaw, Math.atan2(pp.x - f.pos.x, pp.z - f.pos.z), 6, dt);
        M.setPose(g.dialogue.speaking ? 'talk' : 'listen');
        M.setExpression(g.dialogue.speaking ? 'talk' : 'happy', 0.2);
      }
      if (f.guitar) f.guitar.visible = f.act === 'busk' || f.playT > 0 || talking;
      f.playT = Math.max(0, f.playT - dt);
      // ambient lines when you walk past
      const d = Math.hypot(f.pos.x - pp.x, f.pos.z - pp.z);
      f.sayT -= dt;
      if (d < 7 && f.sayT <= 0 && !talking && f.act !== 'sleep') { f.sayT = 14 + Math.random() * 10; g.ui.bubble(f, f.act === 'busk' ? pick(Math.random, ['♪ la da dee ♪', '♪ rain on the Sound... ♪', '♪♪♪']) : pick(Math.random, f.def.hello), 2.6); }
      if (f.act === 'sleep' && d < 6 && f.sayT <= 0) { f.sayT = 10; g.ui.bubble(f, 'z z z', 2); }
      M.lookAt(d < 6 && f.act !== 'sleep' ? new THREE.Vector3(pp.x, pp.y + 1.5, pp.z) : null);
      M.root.position.copy(f.pos); M.root.rotation.y = f.yaw;
      if (near) M.update(dt, { cheap: d > 40 });
    }
  }
  serialize() { return Object.fromEntries(this.folks.map((f) => [f.id, { friend: f.friend, gainDay: f.gainDay, gained: f.gained, given: f.given, perkDay: f.perkDay, perkUsed: f.perkUsed, gifted: f.gifted, ticket: f.ticket || 0, leaving: !!f.leaving, gone: f.gone }])); }
  load(s) {
    if (!s) return;
    for (const f of this.folks) Object.assign(f, s[f.id] || {});
    this.placeAll();
  }
}

// ---------------------------------------------------------------- sidewalk ring helpers
function nearestRing(rings, x, z) {
  let best = null, bd = Infinity;
  for (const r of rings) { const P = ringPath(r.pts); const s = P.project(x, z); const [px, pz] = P.at(s); const d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; best = r; } }
  return best;
}
function ringPath(pts) {
  const segs = []; let len = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segs.push({ a, b, l, s0: len }); len += l;
  }
  // centroid, to know which side is "inside the block" (away from the street)
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const segAt = (s) => { s = ((s % len) + len) % len; return segs.find((q) => s >= q.s0 && s <= q.s0 + q.l) || segs[segs.length - 1]; };
  return {
    len,
    at(s) { s = ((s % len) + len) % len; const q = segAt(s), k = q.l ? (s - q.s0) / q.l : 0; return [q.a[0] + (q.b[0] - q.a[0]) * k, q.a[1] + (q.b[1] - q.a[1]) * k]; },
    normal(s) {
      const [x, z] = this.at(s), q = segAt(s);
      let nx = -(q.b[1] - q.a[1]), nz = q.b[0] - q.a[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      if ((cx - x) * nx + (cz - z) * nz < 0) { nx = -nx; nz = -nz; }
      return [nx, nz];
    },
    project(x, z) {
      let best = 0, bd = Infinity;
      for (const q of segs) {
        const dx = q.b[0] - q.a[0], dz = q.b[1] - q.a[1];
        const k = Math.max(0, Math.min(1, ((x - q.a[0]) * dx + (z - q.a[1]) * dz) / (q.l * q.l || 1)));
        const px = q.a[0] + dx * k, pz = q.a[1] + dz * k, d = Math.hypot(px - x, pz - z);
        if (d < bd) { bd = d; best = q.s0 + k * q.l; }
      }
      return best;
    },
  };
}
