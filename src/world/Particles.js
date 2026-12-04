// Pooled square "pixel" particles: dust, exhaust, sparkles, confetti, splashes, boost flames.
import * as THREE from 'three';

const MAX = 1800;
const PRESETS = {
  dust: { colors: ['#b48a5a', '#c9a070', '#9a7048'], size: [0.25, 0.55], life: [0.5, 1.1], speed: 2.2, up: 1.6, grav: -1, drag: 2.5 },
  exhaust: { colors: ['#9a9aa0', '#c8c8cc', '#77777c'], size: [0.12, 0.28], life: [0.4, 0.8], speed: 0.4, up: 0.8, grav: -0.5, drag: 1.5 },
  boost: { colors: ['#ffd23f', '#ff7a1a', '#ff3a2a'], size: [0.12, 0.3], life: [0.15, 0.35], speed: 0.6, up: 0.2, grav: 0, drag: 1 },
  sparkle: { colors: ['#ffe680', '#ffffff', '#ffd23f'], size: [0.12, 0.3], life: [0.6, 1.2], speed: 3, up: 3, grav: 4, drag: 1.5 },
  confetti: { colors: ['#ff4d6d', '#ffd23f', '#3ee0ff', '#7dff6b', '#b46bff', '#ff8c1a'], size: [0.15, 0.3], life: [1.4, 2.4], speed: 6, up: 8, grav: 9, drag: 1.2 },
  splash: { colors: ['#bfe6ff', '#ffffff', '#5aa8e8'], size: [0.2, 0.4], life: [0.6, 1.1], speed: 4, up: 7, grav: 14, drag: 0.5 },
  skid: { colors: ['#3a3a3e', '#55555a'], size: [0.2, 0.4], life: [0.6, 1.0], speed: 0.6, up: 0.5, grav: -0.3, drag: 2 },
};

export class Particles {
  constructor(scene) {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.size = new Float32Array(MAX);
    this.alpha = new Float32Array(MAX);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 600 } },
      vertexShader: `attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float scale;
        void main(){ vC=color; vA=alpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*scale/max(0.1,-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ if(vA<=0.01) discard; gl_FragColor=vec4(vC,vA); }`,
      transparent: true, depthWrite: false,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.p = [];
    for (let i = 0; i < MAX; i++) this.p.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, grav: 0, drag: 0, s: 0 });
    this.cursor = 0;
    this._c = new THREE.Color();
  }
  emit(type, at, n = 1, { vel, spread = 1 } = {}) {
    const P = PRESETS[type];
    for (let k = 0; k < n; k++) {
      const i = this.cursor; this.cursor = (this.cursor + 1) % MAX;
      const p = this.p[i];
      p.life = p.max = P.life[0] + Math.random() * (P.life[1] - P.life[0]);
      const a = Math.random() * Math.PI * 2, s = P.speed * (0.4 + Math.random()) * spread;
      p.vx = Math.cos(a) * s + (vel ? vel.x : 0); p.vz = Math.sin(a) * s + (vel ? vel.z : 0);
      p.vy = P.up * (0.5 + Math.random()) + (vel ? vel.y || 0 : 0);
      p.grav = P.grav; p.drag = P.drag;
      p.s = P.size[0] + Math.random() * (P.size[1] - P.size[0]);
      this.pos[i * 3] = at.x + (Math.random() - 0.5) * 0.3; this.pos[i * 3 + 1] = at.y + Math.random() * 0.2; this.pos[i * 3 + 2] = at.z + (Math.random() - 0.5) * 0.3;
      this._c.set(P.colors[(Math.random() * P.colors.length) | 0]);
      this.col[i * 3] = this._c.r; this.col[i * 3 + 1] = this._c.g; this.col[i * 3 + 2] = this._c.b;
    }
  }
  burst(type, at, n, opts) { this.emit(type, at, n, opts); }
  update(dt) {
    for (let i = 0; i < MAX; i++) {
      const p = this.p[i];
      if (p.life <= 0) { this.alpha[i] = 0; continue; }
      p.life -= dt;
      const d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.grav * dt;
      this.pos[i * 3] += p.vx * dt; this.pos[i * 3 + 1] += p.vy * dt; this.pos[i * 3 + 2] += p.vz * dt;
      const k = Math.max(0, p.life / p.max);
      this.alpha[i] = Math.min(1, k * 2);
      this.size[i] = p.s * (0.6 + 0.4 * k);
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true; g.attributes.alpha.needsUpdate = true; g.attributes.size.needsUpdate = true; g.attributes.color.needsUpdate = true;
  }
  setScale(h) { this.points.material.uniforms.scale.value = h * 0.9; }
}
