// Minimap + full-screen map + GPS. The map image is rendered once from the same
// layout data the 3D world is built from, so it always matches the city.
// Supports: waypoints, custom markers, GPS road routing, 3D beacons and an
// on-screen/edge indicator for the current target.
import * as THREE from 'three';
import { BOUNDS, AVENUES, STREETS, BRIDGES, POIS, DISTRICTS, DIRT_PARK, CANAL, isWater, landHeight, districtAt, findRoute, ROAD_HALF, TACOMA, MX_PARK, SHORE_X } from '../world/layout.js';
import { clamp } from '../core/utils.js';

const PPM = 2; // map pixels per metre
const W = (BOUNDS.x1 - BOUNDS.x0) * PPM, H = (BOUNDS.z1 - BOUNDS.z0) * PPM;
const ICONS = { needle: '🗼', market: '🐟', wheel: '🎡', ferry: '⛴️', stadium: '🏟️', race: '🏁', lighthouse: '🗼', museum: '🎸', park: '🌳', job: '🌯', shop: '🏍️', home: '🏠', wrench: '🔧', gas: '⛽', shirt: '👕', dome: '🏟️', fish: '🎣', homeless: '🧥' };
const ICON_COL = { job: '#ffd23f', shop: '#ff6a1a', home: '#7dff6b', wrench: '#c9ced8', gas: '#ff4d6d' };
const MARKER_COLS = ['#ff4fa3', '#3ee0ff', '#7dff6b', '#ffd23f', '#9b4dff', '#ff6a1a'];

const mx = (x) => (x - BOUNDS.x0) * PPM;
const mz = (z) => (z - BOUNDS.z0) * PPM;

export class MapManager {
  constructor(game) {
    this.game = game;
    this.markers = []; // {id, x, z, name, color}
    this.waypoint = null; // {x, z, name}
    this.route = [];
    this.routeT = 0;
    this.routeKey = '';
    this.view = { cx: 0, cz: -40, zoom: 1.1 };
    this.legend = { landmarks: true, services: true, quests: true, markers: true, bikes: true, givers: true };
    this._markerId = 1;
    this.base = this._renderBase();
    this._buildMini();
    this._buildFull();
    this._buildBeacon();
    this._buildIndicator();
  }

  // ------------------------------------------------------------------ base image
  _renderBase() {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    // water
    x.fillStyle = '#2a6fa8'; x.fillRect(0, 0, W, H);
    // land with height shading + district tint
    const step = 4;
    const tint = { downtown: [196, 204, 214], market: [226, 206, 172], waterfront: [190, 210, 214], residential: [176, 208, 150], corridor: [150, 190, 130], tacomaWaterfront: [190, 214, 210], tacomaDowntown: [222, 200, 180], tacomaDome: [210, 196, 226], tacomaHilltop: [176, 210, 150] };
    for (let py = 0; py < H; py += step) {
      for (let px = 0; px < W; px += step) {
        const wx = BOUNDS.x0 + px / PPM, wz = BOUNDS.z0 + py / PPM;
        if (isWater(wx, wz)) continue;
        const h = landHeight(wx, wz);
        const t = tint[districtAt(wx, wz)] || [180, 200, 160];
        const k = 0.86 + clamp(h / 40, 0, 0.3);
        x.fillStyle = `rgb(${t[0] * k | 0},${t[1] * k | 0},${t[2] * k | 0})`;
        x.fillRect(px, py, step, step);
      }
    }
    // shallow water edge
    x.strokeStyle = 'rgba(160,220,255,0.5)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(mx(SHORE_X), 0); x.lineTo(mx(SHORE_X), mz(TACOMA.z0)); x.lineTo(mx(TACOMA.shoreX), mz(TACOMA.z0)); x.lineTo(mx(TACOMA.shoreX), H); x.stroke();
    // motocross facility
    x.fillStyle = '#a8703c';
    x.fillRect(mx(MX_PARK.x0), mz(MX_PARK.z0), (MX_PARK.x1 - MX_PARK.x0) * PPM, (MX_PARK.z1 - MX_PARK.z0) * PPM);
    // parks
    const wb = this.game.world;
    x.fillStyle = '#6cbf55';
    for (const p of wb.parks) x.fillRect(mx(p.x0), mz(p.z0), (p.x1 - p.x0) * PPM, (p.z1 - p.z0) * PPM);
    // dirt park
    x.fillStyle = '#b07a45';
    x.fillRect(mx(DIRT_PARK.x0), mz(DIRT_PARK.z0), (DIRT_PARK.x1 - DIRT_PARK.x0) * PPM, (DIRT_PARK.z1 - DIRT_PARK.z0) * PPM);
    // roads
    const rw = ROAD_HALF * 2 * PPM;
    x.lineCap = 'square';
    const road = (col, w) => {
      x.strokeStyle = col; x.lineWidth = w;
      for (const a of AVENUES) { x.lineWidth = a.freeway ? w + 18 : w; x.beginPath(); x.moveTo(mx(a.x), mz(a.z0)); x.lineTo(mx(a.x), mz(a.z1)); x.stroke(); }
      x.lineWidth = w;
      for (const s of STREETS) { x.beginPath(); x.moveTo(mx(s.x0), mz(s.z)); x.lineTo(mx(s.x1), mz(s.z)); x.stroke(); }
    };
    road('#e9e3d0', rw + 6);
    road('#4a4d55', rw);
    // bridges over the canal
    x.strokeStyle = '#8a8f99'; x.lineWidth = rw + 8;
    for (const b of BRIDGES) { x.beginPath(); x.moveTo(mx(b.x), mz(CANAL.z0 - 2)); x.lineTo(mx(b.x), mz(CANAL.z1 + 2)); x.stroke(); }
    x.strokeStyle = '#4a4d55'; x.lineWidth = rw;
    for (const b of BRIDGES) { x.beginPath(); x.moveTo(mx(b.x), mz(CANAL.z0 - 2)); x.lineTo(mx(b.x), mz(CANAL.z1 + 2)); x.stroke(); }
    // centre lines
    x.strokeStyle = '#d9b43a'; x.lineWidth = 1; x.setLineDash([6, 6]);
    for (const a of AVENUES) { x.beginPath(); x.moveTo(mx(a.x), mz(a.z0)); x.lineTo(mx(a.x), mz(a.z1)); x.stroke(); }
    for (const s of STREETS) { x.beginPath(); x.moveTo(mx(s.x0), mz(s.z)); x.lineTo(mx(s.x1), mz(s.z)); x.stroke(); }
    x.setLineDash([]);
    // piers
    x.fillStyle = '#9c7650';
    for (const p of wb.piers || []) x.fillRect(mx(SHORE_X - p.len), mz(p.z - p.w / 2), p.len * PPM, p.w * PPM);
    for (const p of wb.allPiers || []) x.fillRect(mx(p.x0), mz(p.z0), (p.x1 - p.x0) * PPM, (p.z1 - p.z0) * PPM);
    // ferry routes (dashed)
    const fy = this.game.ferry;
    if (fy) {
      x.strokeStyle = '#f4f4f0'; x.lineWidth = 2; x.setLineDash([5, 5]);
      for (const R of fy.routes) { const pts = R.paths.ab.curve.getPoints(40); x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(mx(q.x), mz(q.z)) : x.moveTo(mx(q.x), mz(q.z)))); x.stroke(); }
      x.setLineDash([]);
    }
    // building footprints
    for (const f of wb.footprints) {
      const col = f.color || '#8d939e';
      x.fillStyle = 'rgba(0,0,0,0.25)';
      x.fillRect(mx(f.x0) + 2, mz(f.z0) + 2, (f.x1 - f.x0) * PPM, (f.z1 - f.z0) * PPM);
      x.fillStyle = col;
      x.fillRect(mx(f.x0), mz(f.z0), (f.x1 - f.x0) * PPM, (f.z1 - f.z0) * PPM);
      x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 1;
      x.strokeRect(mx(f.x0) + 0.5, mz(f.z0) + 0.5, (f.x1 - f.x0) * PPM - 1, (f.z1 - f.z0) * PPM - 1);
    }
    // street names
    x.font = 'bold 11px "Press Start 2P", monospace';
    x.fillStyle = '#ffffff'; x.strokeStyle = '#22252b'; x.lineWidth = 3;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const s of STREETS) { const tx = mx(s.x0 + 70), ty = mz(s.z); x.strokeText(s.name.toUpperCase(), tx, ty); x.fillText(s.name.toUpperCase(), tx, ty); }
    for (const a of AVENUES) {
      x.save(); x.translate(mx(a.x), mz(a.z0 + 30)); x.rotate(-Math.PI / 2);
      x.strokeText(a.name.toUpperCase(), 0, 0); x.fillText(a.name.toUpperCase(), 0, 0); x.restore();
    }
    // water labels
    x.font = 'bold 16px "Press Start 2P", monospace'; x.fillStyle = 'rgba(255,255,255,0.55)';
    x.save(); x.translate(mx(-260), mz(0)); x.rotate(-Math.PI / 2); x.fillText('ELLIOTT BAY', 0, 0); x.restore();
    x.font = 'bold 10px "Press Start 2P", monospace';
    x.fillText('SHIP CANAL', mx(-20), mz(-290));
    x.font = 'bold 16px "Press Start 2P", monospace';
    x.save(); x.translate(mx(-230), mz(760)); x.rotate(-Math.PI / 2); x.fillText('COMMENCEMENT BAY', 0, 0); x.restore();
    x.save(); x.translate(mx(-260), mz(420)); x.rotate(-Math.PI / 2); x.fillText('PUGET SOUND', 0, 0); x.restore();
    return c;
  }

  // ------------------------------------------------------------------ minimap
  _buildMini() {
    const wrap = document.createElement('div');
    wrap.id = 'minimap';
    wrap.innerHTML = '<canvas width="220" height="220"></canvas><div class="mm-n">N</div><div class="mm-dist"></div>';
    this.game.ui.hud.appendChild(wrap);
    this.mini = wrap.querySelector('canvas');
    this.miniN = wrap.querySelector('.mm-n');
    this.miniDist = wrap.querySelector('.mm-dist');
    wrap.addEventListener('click', () => this.open());
    wrap.title = 'Click or press M for the full map';
  }
  _target() {
    if (this.waypoint) return { ...this.waypoint, kind: 'waypoint' };
    const o = this.game.quests.objective();
    if (o && o.x !== undefined) return { x: o.x, z: o.z, y: o.y, name: o.label, kind: 'quest', radius: o.radius, moving: o.moving };
    return null;
  }
  _drawPins(x, toPx, scale, rot, cx, cy) {
    const g = this.game;
    const pin = (wx, wz, draw) => {
      const [px, py] = toPx(wx, wz);
      x.save(); x.translate(px, py); if (rot) x.rotate(rot); draw(); x.restore();
    };
    const icon = (wx, wz, emoji, ring, size = 14) => pin(wx, wz, () => {
      x.fillStyle = 'rgba(20,22,28,0.85)'; x.beginPath(); x.arc(0, 0, size * 0.75, 0, Math.PI * 2); x.fill();
      x.strokeStyle = ring; x.lineWidth = 2; x.stroke();
      x.font = `${size}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(emoji, 0, 1);
    });
    const L = this.legend;
    for (const [id, p] of Object.entries(POIS)) {
      if (p.landmark ? !L.landmarks : !L.services) continue;
      const found = !p.landmark || g.quests.discovered.has(id);
      icon(p.x, p.z, found ? ICONS[p.icon] : '❔', p.landmark ? (found ? '#3ee0ff' : '#888') : ICON_COL[p.icon] || '#fff');
    }
    if (L.givers) for (const n of g.npcs.givers) {
      if (!g.quests.giverHasNew(n.id)) continue;
      pin(n.pos.x, n.pos.z, () => { x.fillStyle = '#ffd23f'; x.strokeStyle = '#000'; x.lineWidth = 2; x.font = 'bold 16px "Press Start 2P", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeText('!', 0, 0); x.fillText('!', 0, 0); });
    }
    if (L.bikes) for (const b of g.vehicles.ownedBikes()) {
      if (b === g.vehicles.active) continue;
      pin(b.ctrl.state.pos.x, b.ctrl.state.pos.z, () => { x.fillStyle = b.custom.primary; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 5, 0, Math.PI * 2); x.fill(); x.stroke(); });
    }
    if (L.markers) for (const m of this.markers) pin(m.x, m.z, () => {
      x.fillStyle = m.color; x.strokeStyle = '#000'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(0, 0); x.lineTo(-6, -10); x.arc(0, -12, 6, Math.PI * 0.85, Math.PI * 0.15); x.closePath(); x.fill(); x.stroke();
    });
    // quest targets
    const o = g.quests.objective();
    if (L.quests && o) {
      if (o.multi) for (const t of o.multi) pin(t.x, t.z, () => { x.fillStyle = '#ffd23f'; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 6, 0, Math.PI * 2); x.fill(); x.stroke(); });
      if (o.radius) { const [px, py] = toPx(o.x, o.z); x.strokeStyle = 'rgba(255,210,63,0.9)'; x.setLineDash([5, 4]); x.lineWidth = 2; x.beginPath(); x.arc(px, py, o.radius * scale, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); }
      else if (o.x !== undefined) pin(o.x, o.z, () => { x.fillStyle = '#ffd23f'; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -9); x.lineTo(8, 0); x.lineTo(0, 9); x.lineTo(-8, 0); x.closePath(); x.fill(); x.stroke(); });
    }
    if (this.waypoint) pin(this.waypoint.x, this.waypoint.z, () => { x.fillStyle = '#ff4fa3'; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(-7, -12); x.lineTo(7, -12); x.closePath(); x.fill(); x.stroke(); x.fillRect(-1, -24, 2, 12); });
  }
  _drawRoute(x, toPx) {
    if (this.route.length < 2) return;
    x.strokeStyle = '#ff4fa3'; x.lineWidth = 4; x.lineJoin = 'round';
    x.beginPath();
    this.route.forEach((p, i) => { const [px, py] = toPx(p.x, p.z); if (i) x.lineTo(px, py); else x.moveTo(px, py); });
    x.stroke();
  }
  _drawMini() {
    const g = this.game, c = this.mini, x = c.getContext('2d');
    const S = c.width, half = S / 2;
    const p = g.player.pos;
    const rotate = g.settings.minimapRotate;
    const speed = g.player.riding ? Math.abs(g.vehicles.active.ctrl.state.speed) : 0;
    const zoom = 1.25 - clamp(speed / 40, 0, 0.55); // zoom out at speed
    const rot = rotate ? -g.camera.yaw : 0;
    x.save();
    x.clearRect(0, 0, S, S);
    x.beginPath(); x.arc(half, half, half - 2, 0, Math.PI * 2); x.clip();
    x.fillStyle = '#2a6fa8'; x.fillRect(0, 0, S, S);
    x.translate(half, half);
    x.rotate(rot);
    x.scale(zoom, zoom);
    x.imageSmoothingEnabled = false;
    x.drawImage(this.base, -mx(p.x), -mz(p.z));
    x.restore();
    // overlays in screen space
    const scale = zoom * PPM;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const toPx = (wx, wz) => { const dx = (wx - p.x) * scale, dz = (wz - p.z) * scale; return [half + dx * cs - dz * sn, half + dx * sn + dz * cs]; };
    x.save();
    x.beginPath(); x.arc(half, half, half - 2, 0, Math.PI * 2); x.clip();
    this._drawRoute(x, toPx);
    this._drawPins(x, (wx, wz) => { const [a, b] = toPx(wx, wz); const d = Math.hypot(a - half, b - half), r = half - 14; return d > r ? [half + (a - half) * r / d, half + (b - half) * r / d] : [a, b]; }, scale, 0);
    x.restore();
    // player arrow
    const heading = g.player.riding ? g.vehicles.active.ctrl.state.yaw : g.player.yaw;
    x.save(); x.translate(half, half);
    // model yaw: forward=(sin, cos) in world; screen: +x right, +z down
    const fx = Math.sin(heading), fz = Math.cos(heading);
    const sx = fx * cs - fz * sn, sy = fx * sn + fz * cs;
    x.rotate(Math.atan2(sx, -sy));
    x.fillStyle = '#ffffff'; x.strokeStyle = '#ff2d55'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(0, -11); x.lineTo(8, 8); x.lineTo(0, 3); x.lineTo(-8, 8); x.closePath(); x.stroke(); x.fill();
    x.restore();
    // ring
    x.strokeStyle = '#1d1e22'; x.lineWidth = 5; x.beginPath(); x.arc(half, half, half - 3, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = '#ffd23f'; x.lineWidth = 2; x.beginPath(); x.arc(half, half, half - 5, 0, Math.PI * 2); x.stroke();
    this.miniN.style.transform = `translate(${Math.sin(rot) * (half - 12)}px, ${-Math.cos(rot) * (half - 12)}px)`;
    const t = this._target();
    this.miniDist.textContent = t ? `${Math.round(Math.hypot(t.x - p.x, t.z - p.z))} m` : '';
  }

  // ------------------------------------------------------------------ full map
  _buildFull() {
    const el = document.createElement('div');
    el.id = 'fullmap'; el.className = 'overlay hidden';
    el.innerHTML = `
      <div class="fm-main"><canvas></canvas>
        <div class="fm-tip">Click: set waypoint · Right-click: drop marker · Drag: pan · Wheel: zoom</div>
        <div class="fm-zoom"><button data-z="1">+</button><button data-z="-1">−</button><button data-z="0">⌖</button></div>
      </div>
      <div class="fm-side panel">
        <h2>SEATTLE</h2>
        <div class="fm-loc"></div>
        <h3>SHOW</h3><div class="fm-legend"></div>
        <h3>PLACES</h3><div class="fm-places"></div>
        <h3>MY MARKERS</h3><div class="fm-markers"></div>
        <div class="fm-btns"><button class="btn" data-act="clearwp">Clear waypoint</button><button class="btn red" data-act="close">Close (M)</button></div>
      </div>`;
    this.game.ui.root.appendChild(el);
    this.full = el;
    this.fullC = el.querySelector('canvas');
    const C = this.fullC;
    let drag = null;
    C.addEventListener('mousedown', (e) => { if (e.button === 0) drag = { x: e.clientX, y: e.clientY, cx: this.view.cx, cz: this.view.cz, moved: false }; });
    window.addEventListener('mousemove', (e) => {
      if (!drag) return;
      const s = this.view.zoom * PPM;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      this.view.cx = drag.cx - dx / s; this.view.cz = drag.cz - dy / s;
      this._clampView();
    });
    window.addEventListener('mouseup', (e) => {
      if (drag && !drag.moved && e.button === 0 && this.isOpen) {
        const [wx, wz] = this._screenToWorld(e);
        const hit = this._poiAt(wx, wz);
        if (hit) this.setWaypoint(hit.x, hit.z, hit.name);
        else if (this.waypoint && Math.hypot(this.waypoint.x - wx, this.waypoint.z - wz) < 8 / this.view.zoom) this.clearWaypoint();
        else this.setWaypoint(wx, wz, 'Waypoint');
      }
      drag = null;
    });
    C.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const [wx, wz] = this._screenToWorld(e);
      const near = this.markers.find((m) => Math.hypot(m.x - wx, m.z - wz) < 10 / this.view.zoom);
      if (near) { this.removeMarker(near.id); return; }
      this.addMarker(wx, wz);
    });
    C.addEventListener('wheel', (e) => { e.preventDefault(); this._zoomAt(e, e.deltaY < 0 ? 1.18 : 1 / 1.18); }, { passive: false });
    el.querySelector('.fm-zoom').addEventListener('click', (e) => {
      const z = e.target.dataset.z; if (z === undefined) return;
      if (z === '0') { this.view.cx = this.game.player.pos.x; this.view.cz = this.game.player.pos.z; this.view.zoom = 1.6; }
      else this.view.zoom = clamp(this.view.zoom * (z === '1' ? 1.3 : 1 / 1.3), 0.45, 4);
      this.game.audio.sfx('blip');
    });
    el.querySelector('.fm-btns').addEventListener('click', (e) => {
      const a = e.target.dataset.act;
      if (a === 'clearwp') this.clearWaypoint();
      if (a === 'close') this.close();
    });
    el.querySelector('.fm-legend').addEventListener('change', (e) => { this.legend[e.target.dataset.k] = e.target.checked; this.game.audio.sfx('blip'); });
    el.querySelector('.fm-places').addEventListener('click', (e) => {
      const b = e.target.closest('[data-poi]'); if (!b) return;
      const p = POIS[b.dataset.poi];
      this.setWaypoint(p.x, p.z, p.name);
      this.view.cx = p.x; this.view.cz = p.z;
    });
    el.querySelector('.fm-markers').addEventListener('click', (e) => {
      const b = e.target.closest('[data-m]'); if (!b) return;
      const m = this.markers.find((k) => k.id === +b.dataset.m); if (!m) return;
      if (e.target.dataset.del) this.removeMarker(m.id);
      else { this.setWaypoint(m.x, m.z, m.name); this.view.cx = m.x; this.view.cz = m.z; }
    });
  }
  _clampView() { this.view.cx = clamp(this.view.cx, BOUNDS.x0, BOUNDS.x1); this.view.cz = clamp(this.view.cz, BOUNDS.z0, BOUNDS.z1); }
  _screenToWorld(e) {
    const r = this.fullC.getBoundingClientRect();
    const s = this.view.zoom * PPM;
    return [this.view.cx + (e.clientX - r.left - r.width / 2) / s, this.view.cz + (e.clientY - r.top - r.height / 2) / s];
  }
  _zoomAt(e, f) {
    const [wx, wz] = this._screenToWorld(e);
    const nz = clamp(this.view.zoom * f, 0.45, 4);
    const k = this.view.zoom / nz;
    this.view.cx = wx - (wx - this.view.cx) * k; this.view.cz = wz - (wz - this.view.cz) * k;
    this.view.zoom = nz;
    this._clampView();
  }
  _poiAt(wx, wz) {
    const r = 9 / this.view.zoom;
    for (const p of Object.values(POIS)) if (Math.hypot(p.x - wx, p.z - wz) < r) return p;
    return null;
  }
  get isOpen() { return !this.full.classList.contains('hidden'); }
  open() {
    const g = this.game;
    if (!g.started || this.isOpen || !g.ui.canOpenMenu()) return;
    this.view.cx = g.player.pos.x; this.view.cz = g.player.pos.z;
    this.full.classList.remove('hidden');
    g.ui.setMode('map');
    g.audio.sfx('select');
    this._renderSide();
  }
  close() {
    if (!this.isOpen) return;
    this.full.classList.add('hidden');
    this.game.ui.setMode('play');
    this.game.audio.sfx('back');
  }
  toggle() { if (this.isOpen) this.close(); else this.open(); }
  _renderSide() {
    const g = this.game, el = this.full;
    const p = g.player.pos, d = districtAt(p.x, p.z);
    el.querySelector('.fm-loc').innerHTML = `<b style="color:${DISTRICTS[d].color}">${DISTRICTS[d].name}</b><br>${g.ui.streetLabel || ''}`;
    const names = { landmarks: 'Landmarks', services: 'Shops & jobs', quests: 'Mission targets', markers: 'My markers', bikes: 'My bikes', givers: 'New missions (!)' };
    el.querySelector('.fm-legend').innerHTML = Object.entries(names).map(([k, n]) => `<label><input type="checkbox" data-k="${k}" ${this.legend[k] ? 'checked' : ''}> ${n}</label>`).join('');
    el.querySelector('.fm-places').innerHTML = Object.entries(POIS).map(([id, p]) => {
      const found = !p.landmark || g.quests.discovered.has(id);
      return `<button class="fm-place" data-poi="${id}">${found ? ICONS[p.icon] : '❔'} ${found ? p.name : '???'}</button>`;
    }).join('');
    el.querySelector('.fm-markers').innerHTML = this.markers.length ? this.markers.map((m) => `<div class="fm-mk" data-m="${m.id}"><i style="background:${m.color}"></i><span>${m.name}</span><button data-del="1" title="Delete">✕</button></div>`).join('') : '<div class="dim">Right-click the map to drop a marker.</div>';
  }
  _drawFull() {
    const C = this.fullC, r = C.getBoundingClientRect();
    if (C.width !== Math.round(r.width) || C.height !== Math.round(r.height)) { C.width = Math.round(r.width); C.height = Math.round(r.height); }
    const x = C.getContext('2d'), Wc = C.width, Hc = C.height;
    const s = this.view.zoom * PPM;
    x.fillStyle = '#2a6fa8'; x.fillRect(0, 0, Wc, Hc);
    x.save();
    x.imageSmoothingEnabled = this.view.zoom < 1;
    x.translate(Wc / 2, Hc / 2); x.scale(this.view.zoom, this.view.zoom);
    x.drawImage(this.base, -mx(this.view.cx), -mz(this.view.cz));
    x.restore();
    const toPx = (wx, wz) => [Wc / 2 + (wx - this.view.cx) * s, Hc / 2 + (wz - this.view.cz) * s];
    this._drawRoute(x, toPx);
    // district names
    x.font = 'bold 14px "Press Start 2P", monospace'; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = 'rgba(0,0,0,0.6)';
    for (const [k, [wx, wz]] of Object.entries({ downtown: [40, -60], market: [-80, -140], waterfront: [-160, 60], residential: [190, 180], corridor: [130, 470], tacomaWaterfront: [-60, 600], tacomaDowntown: [60, 640], tacomaDome: [205, 830], tacomaHilltop: [60, 830] })) {
      const [px, py] = toPx(wx, wz); x.fillStyle = DISTRICTS[k].color; x.strokeText(DISTRICTS[k].name.toUpperCase(), px, py); x.fillText(DISTRICTS[k].name.toUpperCase(), px, py);
    }
    this._drawPins(x, toPx, s, 0);
    // labels for POIs when zoomed in
    if (this.view.zoom > 0.9) {
      x.font = '9px "Press Start 2P", monospace'; x.lineWidth = 3; x.strokeStyle = '#000'; x.fillStyle = '#fff';
      for (const [id, p] of Object.entries(POIS)) {
        const found = !p.landmark || this.game.quests.discovered.has(id);
        const [px, py] = toPx(p.x, p.z);
        const n = found ? p.name : '???';
        x.strokeText(n, px, py + 22); x.fillText(n, px, py + 22);
      }
    }
    // player
    const g = this.game, P = g.player.pos;
    const heading = g.player.riding ? g.vehicles.active.ctrl.state.yaw : g.player.yaw;
    const [ppx, ppy] = toPx(P.x, P.z);
    x.save(); x.translate(ppx, ppy); x.rotate(Math.atan2(Math.sin(heading), -Math.cos(heading)));
    const pulse = 1 + Math.sin(performance.now() / 200) * 0.15;
    x.scale(pulse * 1.3, pulse * 1.3);
    x.fillStyle = '#fff'; x.strokeStyle = '#ff2d55'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(0, -11); x.lineTo(8, 8); x.lineTo(0, 3); x.lineTo(-8, 8); x.closePath(); x.stroke(); x.fill();
    x.restore();
    // compass
    x.fillStyle = 'rgba(20,22,28,0.8)'; x.beginPath(); x.arc(Wc - 40, 40, 24, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ff4d6d'; x.font = 'bold 14px "Press Start 2P", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('N', Wc - 40, 30);
    x.fillStyle = '#fff'; x.font = '9px "Press Start 2P", monospace'; x.fillText('▲', Wc - 40, 48);
  }

  // ------------------------------------------------------------------ waypoints & markers
  setWaypoint(x, z, name = 'Waypoint') {
    this.waypoint = { x, z, name };
    this.routeKey = '';
    this.game.audio.sfx('checkpoint');
    this.game.ui.toast(`Waypoint set: ${name}`);
    if (this.isOpen) this._renderSide();
  }
  clearWaypoint() {
    if (!this.waypoint) return;
    this.waypoint = null; this.route = []; this.routeKey = '';
    this.game.audio.sfx('back');
    this.game.ui.toast('Waypoint cleared.');
  }
  addMarker(x, z, name) {
    const id = this._markerId++;
    const m = { id, x, z, name: name || `Marker ${id}`, color: MARKER_COLS[(id - 1) % MARKER_COLS.length] };
    this.markers.push(m);
    this.game.audio.sfx('pickup');
    this._renderSide();
    return m;
  }
  removeMarker(id) { this.markers = this.markers.filter((m) => m.id !== id); this.game.audio.sfx('back'); this._renderSide(); }

  // ------------------------------------------------------------------ 3D beacon + screen indicator
  _buildBeacon() {
    const grp = new THREE.Group();
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 80, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#ff4fa3', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    col.position.y = 40;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.15, 4, 24), new THREE.MeshBasicMaterial({ color: '#ff4fa3' }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.3;
    grp.add(col, ring);
    grp.visible = false;
    this.game.scene.add(grp);
    this.beacon = grp; this.beaconRing = ring;
  }
  _buildIndicator() {
    const el = document.createElement('div');
    el.id = 'target-ind';
    el.innerHTML = '<div class="ti-arrow">▲</div><div class="ti-dist"></div>';
    this.game.ui.hud.appendChild(el);
    this.ind = el; this.indArrow = el.querySelector('.ti-arrow'); this.indDist = el.querySelector('.ti-dist');
  }
  _updateIndicator() {
    const g = this.game, t = this._target();
    if (!t || !g.started) { this.ind.style.display = 'none'; return; }
    const y = t.y !== undefined ? t.y + 1 : g.col.surfaceAt(t.x, t.z, 500, 0) + 2.5;
    const v = new THREE.Vector3(t.x, y, t.z).project(g.camera.cam);
    const W = window.innerWidth, H = window.innerHeight;
    let sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
    const behind = v.z > 1;
    if (behind) { sx = W - sx; sy = H - sy; }
    const m = 60;
    const on = !behind && sx > m && sx < W - m && sy > m && sy < H - m;
    let ang = 0;
    if (!on) {
      const cx = W / 2, cy = H / 2, dx = sx - cx, dy = sy - cy;
      const k = Math.min((W / 2 - m) / Math.abs(dx || 1e-3), (H / 2 - m) / Math.abs(dy || 1e-3));
      sx = cx + dx * k; sy = cy + dy * k;
      ang = Math.atan2(dy, dx) + Math.PI / 2;
    }
    const d = Math.hypot(t.x - g.player.pos.x, t.z - g.player.pos.z);
    this.ind.style.display = d < 4 ? 'none' : 'block';
    this.ind.style.transform = `translate(${sx}px, ${sy}px)`;
    this.ind.className = (on ? 'on ' : 'edge ') + t.kind;
    this.indArrow.style.transform = on ? 'rotate(180deg)' : `rotate(${ang}rad)`;
    this.indDist.textContent = `${Math.round(d)}m`;
  }

  // ------------------------------------------------------------------ per-frame
  update(dt) {
    const g = this.game;
    if (!g.started) return;
    const p = g.player.pos;
    // waypoint reached
    if (this.waypoint && Math.hypot(this.waypoint.x - p.x, this.waypoint.z - p.z) < 6) {
      g.ui.toast(`Arrived: ${this.waypoint.name}`);
      g.audio.sfx('checkpoint');
      this.waypoint = null; this.route = [];
    }
    // GPS route, recomputed every ~0.7 s
    const t = this._target();
    this.routeT -= dt;
    if (t && g.settings.gps !== false && this.routeT <= 0) {
      this.routeT = 0.7;
      const r = findRoute(g.world.graph, p.x, p.z, t.x, t.z);
      this.route = r.length ? [{ x: p.x, z: p.z }, ...r, { x: t.x, z: t.z }] : [];
      // drop the first node if we've already passed it
      if (this.route.length > 3) {
        const a = this.route[1], b = this.route[2];
        const along = (p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z);
        if (along > 0) this.route.splice(1, 1);
      }
    } else if (!t) this.route = [];
    // 3D beacon for waypoints (quest beacons are drawn by QuestManager)
    if (this.waypoint) {
      this.beacon.visible = true;
      const y = g.col.surfaceAt(this.waypoint.x, this.waypoint.z, 500, 0);
      this.beacon.position.set(this.waypoint.x, y, this.waypoint.z);
      this.beaconRing.scale.setScalar(1 + Math.sin(performance.now() / 250) * 0.12);
    } else this.beacon.visible = false;
    this._drawMini();
    this._updateIndicator();
    if (this.isOpen) this._drawFull();
  }
  drawWhilePaused() { if (this.isOpen) this._drawFull(); }
  serialize() { return { markers: this.markers, waypoint: this.waypoint, legend: this.legend }; }
  load(s) {
    if (!s) return;
    this.markers = s.markers || [];
    this._markerId = this.markers.reduce((m, k) => Math.max(m, k.id + 1), 1);
    this.waypoint = s.waypoint || null;
    if (s.legend) this.legend = { ...this.legend, ...s.legend };
  }
}
