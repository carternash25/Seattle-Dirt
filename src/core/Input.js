// Keyboard, mouse (pointer-lock or drag-to-look) and gamepad input.
const PREVENT = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F1', 'F2', 'F3']);
// Gamepad button index -> keyboard code it behaves like.
const PAD_MAP = { 0: 'Space', 1: 'KeyQ', 2: 'KeyE', 3: 'KeyC', 4: 'ShiftLeft', 5: 'ShiftLeft', 8: 'KeyM', 9: 'Escape', 10: 'ShiftLeft', 11: 'KeyR', 12: 'Digit1', 13: 'Digit2', 14: 'Tab', 15: 'KeyF' };

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.padKeys = new Set();
    this.padPrev = {};
    this.mouseDX = 0; this.mouseDY = 0; this.wheel = 0;
    this.dragging = false; this.rightDown = false;
    this.pointerLocked = false;
    this.lookActivity = 0;
    this.pad = { lx: 0, ly: 0, rx: 0, ry: 0, rt: 0, lt: 0, connected: false };
    this.onLockChange = null;
    this.enabled = true;

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (PREVENT.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressed.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.dragging = false; this.rightDown = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 2) this.rightDown = true;
      this.dragging = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) this.rightDown = false;
      this.dragging = false;
    });
    // The camera always follows behind the character, so mouse / trackpad movement
    // and clicks are intentionally NOT used for looking around.
    canvas.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === canvas;
      if (this.onLockChange) this.onLockChange(this.pointerLocked);
    });
  }
  requestLock() {
    if (this.pointerLocked) return;
    try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
  }
  releaseLock() { if (document.pointerLockElement) document.exitPointerLock(); }
  down(code) { return this.keys.has(code) || this.padKeys.has(code); }
  hit(code) { return this.pressed.has(code); }
  consume(code) { const h = this.pressed.has(code); this.pressed.delete(code); return h; }
  get moveX() {
    let v = (this.down('KeyD') || this.down('ArrowRight') ? 1 : 0) - (this.down('KeyA') || this.down('ArrowLeft') ? 1 : 0);
    if (Math.abs(this.pad.lx) > 0.15) v = this.pad.lx;
    return v;
  }
  get moveY() {
    let v = (this.down('KeyW') || this.down('ArrowUp') ? 1 : 0) - (this.down('KeyS') || this.down('ArrowDown') ? 1 : 0);
    if (Math.abs(this.pad.ly) > 0.15) v = -this.pad.ly;
    return v;
  }
  get throttle() { return Math.max(this.down('KeyW') || this.down('ArrowUp') ? 1 : 0, this.pad.rt, this.pad.ly < -0.5 ? -this.pad.ly : 0); }
  get brake() { return Math.max(this.down('KeyS') || this.down('ArrowDown') ? 1 : 0, this.pad.lt); }
  pollGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads && [...pads].find((p) => p);
    this.padKeys.clear();
    if (!gp) { this.pad.connected = false; return; }
    this.pad.connected = true;
    const dz = (v) => (Math.abs(v) < 0.12 ? 0 : v);
    this.pad.lx = dz(gp.axes[0] || 0); this.pad.ly = dz(gp.axes[1] || 0);
    this.pad.rx = dz(gp.axes[2] || 0); this.pad.ry = dz(gp.axes[3] || 0);
    this.pad.lt = gp.buttons[6] ? gp.buttons[6].value : 0;
    this.pad.rt = gp.buttons[7] ? gp.buttons[7].value : 0;
    for (const [idx, code] of Object.entries(PAD_MAP)) {
      const b = gp.buttons[idx];
      const isDown = !!(b && b.pressed);
      if (isDown) this.padKeys.add(code);
      if (isDown && !this.padPrev[idx]) this.pressed.add(code);
      this.padPrev[idx] = isDown;
    }
    if (Math.abs(this.pad.rx) + Math.abs(this.pad.ry) > 0) this.lookActivity = 0;
  }
  endFrame() {
    this.pressed.clear();
    this.mouseDX = 0; this.mouseDY = 0; this.wheel = 0;
  }
}
