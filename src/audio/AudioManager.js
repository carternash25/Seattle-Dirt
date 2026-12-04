// All audio is synthesised live with the Web Audio API — original, cartoony 1980s
// arcade-style chip sounds, so there are no licensing concerns. Replacement path:
// drop .ogg/.mp3 files in public/assets/audio and call audio.loadSample(name, url);
// sfx(name) prefers a loaded sample over the synth version when one exists.
import { arrange, BPM } from './themeSong.js';
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.vol = { master: 0.8, music: 0.5, sfx: 0.8 };
    this.samples = {};
    this.engine = null;
    this.musicOn = false;
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain(); this.master.connect(c.destination);
    this.sfxBus = c.createGain(); this.sfxBus.connect(this.master);
    this.musicBus = c.createGain(); this.musicBus.connect(this.master);
    const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = n;
    this.setVolumes(this.vol);
    this._setupEngine();
  }
  setVolumes(v) {
    this.vol = { ...this.vol, ...v };
    if (!this.ctx) return;
    this.master.gain.value = this.vol.master;
    this.sfxBus.gain.value = this.vol.sfx;
    this.musicBus.gain.value = this.vol.music * 0.55;
  }
  async loadSample(name, url) {
    if (!this.ctx) return;
    const buf = await fetch(url).then((r) => r.arrayBuffer()).then((b) => this.ctx.decodeAudioData(b));
    this.samples[name] = buf;
  }
  _tone(type, f0, f1, dur, vol = 0.3, t0 = 0, bus) {
    const c = this.ctx, t = c.currentTime + t0;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(bus || this.sfxBus); o.start(t); o.stop(t + dur + 0.02);
  }
  _noise(dur, vol = 0.3, t0 = 0, filt = 1200, type = 'lowpass', bus) {
    const c = this.ctx, t = c.currentTime + t0;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = filt;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || this.sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  _arp(notes, step, type = 'square', vol = 0.18, dur) {
    notes.forEach((n, i) => this._tone(type, NOTE(n), NOTE(n), dur || step * 1.6, vol, i * step));
  }
  sfx(name, opt = {}) {
    if (!this.ctx) return;
    if (this.samples[name]) {
      const s = this.ctx.createBufferSource(); s.buffer = this.samples[name]; s.connect(this.sfxBus); s.start(); return;
    }
    switch (name) {
      case 'blip': this._tone('square', 880, 1320, 0.06, 0.12); break;
      case 'select': this._arp([76, 83], 0.05, 'square', 0.14); break;
      case 'back': this._arp([72, 64], 0.05, 'square', 0.12); break;
      case 'coin': this._tone('square', NOTE(83), NOTE(83), 0.07, 0.18); this._tone('square', NOTE(88), NOTE(88), 0.28, 0.18, 0.07); break;
      case 'cash': this._noise(0.08, 0.25, 0, 5000, 'highpass'); this._arp([84, 88, 91, 96], 0.05, 'square', 0.15); this._tone('triangle', 2000, 2000, 0.4, 0.15, 0.22); break;
      case 'success': this._arp([72, 76, 79, 84, 79, 84, 88, 91], 0.075, 'square', 0.16); this._arp([48, 55, 60, 67], 0.15, 'triangle', 0.25, 0.3); this._noise(0.15, 0.1, 0.6, 6000, 'highpass'); break;
      case 'fail': this._arp([67, 63, 60, 55], 0.14, 'square', 0.16, 0.25); break;
      case 'quest': this._arp([67, 72, 76, 79], 0.07, 'square', 0.15); break;
      case 'talk': { const p = opt.pitch || 1; this._tone('square', 300 * p * (0.85 + Math.random() * 0.3), 320 * p, 0.045, 0.05); break; }
      case 'order': this._tone('triangle', 1568, 1568, 0.5, 0.2); this._tone('triangle', 2093, 2093, 0.6, 0.15, 0.12); break;
      case 'chop': this._noise(0.05, 0.25, 0, 3000, 'bandpass'); this._tone('square', 220, 110, 0.05, 0.08); break;
      case 'scoop': this._noise(0.08, 0.15, 0, 800); this._tone('sine', 300, 500, 0.08, 0.1); break;
      case 'wrap': this._noise(0.25, 0.2, 0, 4000, 'highpass'); this._arp([69, 74, 78], 0.06, 'square', 0.1); break;
      case 'burrito': this._arp([79, 83, 86, 91, 95], 0.05, 'square', 0.14); break;
      case 'wrong': this._tone('sawtooth', 160, 90, 0.3, 0.15); break;
      case 'purchase': this.sfx('cash'); this._arp([60, 64, 67, 72, 76, 79, 84], 0.06, 'square', 0.13); break;
      case 'start': this._tone('sawtooth', 60, 180, 0.35, 0.22); this._noise(0.4, 0.2, 0, 500); this._tone('sawtooth', 180, 110, 0.5, 0.18, 0.3); break;
      case 'rev': this._tone('sawtooth', 120, 320, 0.4, 0.15); break;
      case 'hop': this._tone('square', 300, 700, 0.12, 0.12); break;
      case 'jump': this._tone('square', 200, 600, 0.18, 0.14); this._noise(0.15, 0.15, 0, 900); break;
      case 'land': this._noise(0.2, 0.35, 0, 400); this._tone('sine', 120, 50, 0.2, 0.3); break;
      case 'thud': this._noise(0.18, 0.4, 0, 300); this._tone('sine', 90, 40, 0.2, 0.35); break;
      case 'crash': this._noise(0.6, 0.5, 0, 1500); this._tone('sawtooth', 300, 40, 0.5, 0.2); this._noise(0.4, 0.3, 0.15, 4000, 'highpass'); break;
      case 'skid': this._noise(0.25, 0.14, 0, 2400, 'bandpass'); break;
      case 'splash': this._noise(0.6, 0.4, 0, 1800); this._noise(0.4, 0.2, 0.1, 5000, 'highpass'); break;
      case 'honk': this._tone('square', 392, 392, 0.25, 0.12); this._tone('square', 494, 494, 0.25, 0.1); break;
      case 'checkpoint': this._arp([84, 91], 0.05, 'square', 0.16); break;
      case 'pickup': this._arp([72, 79, 84], 0.05, 'square', 0.14); break;
      case 'discover': this._arp([67, 71, 74, 79, 83, 86], 0.06, 'triangle', 0.2); break;
      case 'door': this._tone('triangle', 660, 660, 0.08, 0.12); this._tone('triangle', 880, 880, 0.12, 0.12, 0.08); break;
      case 'whoosh': this._noise(0.35, 0.18, 0, 1200, 'bandpass'); break;
      case 'stunt': this._arp([76, 79, 83, 88], 0.045, 'square', 0.12); break;
      default: this._tone('square', 600, 600, 0.05, 0.1);
    }
  }
  // ---------- engine ----------
  // Signal chain: saws -> lowpass -> tremolo (LFO wobble, centred on 1) -> level gain.
  // The level gain sits LAST, so at level 0 the engine is completely silent
  // (previously the LFO was added straight onto the output gain, which left a
  // constant low buzz even when the engine was "off").
  _setupEngine() {
    const c = this.ctx;
    const o1 = c.createOscillator(), o2 = c.createOscillator(), lfo = c.createOscillator();
    o1.type = 'sawtooth'; o2.type = 'square';
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600; f.Q.value = 4;
    const trem = c.createGain(); trem.gain.value = 1;
    const lfoG = c.createGain(); lfoG.gain.value = 0.25;
    lfo.frequency.value = 30;
    lfo.connect(lfoG); lfoG.connect(trem.gain);
    const g = c.createGain(); g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(trem); trem.connect(g); g.connect(this.sfxBus);
    o1.start(); o2.start(); lfo.start();
    this.engine = { o1, o2, f, g, lfo, on: false, level: 0 };
  }
  engineOn(on) {
    if (!this.engine) return;
    this.engine.on = on;
    if (!on) this.engine.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
  }
  updateEngine(rpm, throttle, dt, mute = false) {
    if (!this.engine) return;
    const e = this.engine, t = this.ctx.currentTime;
    const target = e.on && !mute ? 0.06 + throttle * 0.06 : 0;
    e.level += (target - e.level) * Math.min(1, dt * 8);
    if (e.level < 0.0008 && target === 0) {
      e.level = 0;
      e.g.gain.setTargetAtTime(0, t, 0.03);
      return;
    }
    const base = 38 + rpm * 120;
    e.o1.frequency.setTargetAtTime(base, t, 0.05);
    e.o2.frequency.setTargetAtTime(base * 0.5, t, 0.05);
    e.lfo.frequency.setTargetAtTime(18 + rpm * 40, t, 0.05);
    e.f.frequency.setTargetAtTime(350 + rpm * 1600 + throttle * 600, t, 0.05);
    e.g.gain.setTargetAtTime(e.level, t, 0.05);
  }

  // ---------- music: "Emerald City Throttle" (60 s loop, see themeSong.js) ----------
  _setupMusicFx() {
    const c = this.ctx;
    // dotted-eighth echo on the lead — a classic 80s sound
    this.echoIn = c.createGain(); this.echoIn.gain.value = 0.32;
    const d = c.createDelay(1); d.delayTime.value = (60 / BPM) * 0.75;
    const fb = c.createGain(); fb.gain.value = 0.33;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    this.echoIn.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(this.musicBus);
    // gentle glue compressor on the music
    this.musicIn = c.createDynamicsCompressor();
    this.musicIn.threshold.value = -16; this.musicIn.ratio.value = 3; this.musicIn.attack.value = 0.01; this.musicIn.release.value = 0.2;
    this.musicIn.connect(this.musicBus);
    // pulse waves (25% and 12.5% duty) for that NES/arcade timbre
    const pulse = (duty) => {
      const N = 32, re = new Float32Array(N), im = new Float32Array(N);
      for (let n = 1; n < N; n++) re[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
      return c.createPeriodicWave(re, im);
    };
    this.pulse25 = pulse(0.25); this.pulse12 = pulse(0.125);
  }
  _voice(inst, midi, t, dur, vel) {
    const c = this.ctx, f = NOTE(midi), out = this.musicIn;
    const env = (g, a, peak, sus, rel, end) => {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + a);
      g.gain.setTargetAtTime(peak * sus, t + a, 0.06);
      g.gain.setTargetAtTime(0.0001, end, rel);
    };
    const osc = (type, freq) => { const o = c.createOscillator(); if (type === 'p25') o.setPeriodicWave(this.pulse25); else if (type === 'p12') o.setPeriodicWave(this.pulse12); else o.type = type; o.frequency.value = freq; return o; };
    const end = t + dur;
    switch (inst) {
      case 'lead': case 'leadSoft': case 'harm': {
        const o = osc(inst === 'harm' ? 'p12' : inst === 'leadSoft' ? 'triangle' : 'p25', f), g = c.createGain();
        const peak = (inst === 'harm' ? 0.05 : inst === 'leadSoft' ? 0.16 : 0.11) * vel;
        env(g, 0.006, peak, 0.75, 0.04, end - 0.01);
        if (dur > 0.3 && inst !== 'harm') { // delayed vibrato on long notes
          const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 5.5;
          vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(0.5, dur));
          v.connect(vg); vg.connect(o.frequency); v.start(t); v.stop(end + 0.3);
        }
        o.connect(g); g.connect(out); if (inst !== 'harm') g.connect(this.echoIn);
        o.start(t); o.stop(end + 0.3);
        break;
      }
      case 'bass': {
        const o = osc('triangle', f), o2 = osc('p25', f), lp = c.createBiquadFilter(), g = c.createGain();
        lp.type = 'lowpass'; lp.frequency.value = 900;
        const g2 = c.createGain(); g2.gain.value = 0.25;
        env(g, 0.004, 0.3 * vel, 0.7, 0.03, end - 0.01);
        o.connect(g); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(out);
        o.start(t); o2.start(t); o.stop(end + 0.2); o2.stop(end + 0.2);
        break;
      }
      case 'arp': {
        const o = osc('p12', f), g = c.createGain();
        env(g, 0.003, 0.035 * vel, 0.5, 0.02, end);
        o.connect(g); g.connect(out); o.start(t); o.stop(end + 0.15);
        break;
      }
      case 'pad': {
        const g = c.createGain(), lp = c.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.linearRampToValueAtTime(1600, t + dur * 0.5); lp.frequency.linearRampToValueAtTime(900, end);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.022, t + 0.25); g.gain.setTargetAtTime(0.0001, end - 0.1, 0.12);
        for (const det of [-7, 7]) { const o = osc('sawtooth', f); o.detune.value = det; o.connect(lp); o.start(t); o.stop(end + 0.6); }
        lp.connect(g); g.connect(out);
        break;
      }
      case 'k': { // kick
        const o = osc('sine', 150), g = c.createGain();
        o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
        g.gain.setValueAtTime(0.55 * vel, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.25);
        break;
      }
      case 's': { // snare: noise burst + body tone
        this._noiseAt(t, 0.16, 0.26 * vel, 1900, 'bandpass', out);
        const o = osc('triangle', 190), g = c.createGain();
        o.frequency.exponentialRampToValueAtTime(130, t + 0.08);
        g.gain.setValueAtTime(0.18 * vel, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.12);
        break;
      }
      case 'h': this._noiseAt(t, 0.035, 0.05 * vel, 8000, 'highpass', out); break;
      case 'o': this._noiseAt(t, 0.16, 0.04 * vel, 7000, 'highpass', out); break;
      case 'crash': this._noiseAt(t, 1.4, 0.08 * vel, 5000, 'highpass', out); break;
      default: break;
    }
  }
  _noiseAt(t, dur, vol, filt, type, out) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = filt;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  startMusic() {
    if (!this.ctx || this.musicOn) return;
    if (!this.song) { this.song = arrange(); this._setupMusicFx(); }
    this.musicOn = true;
    const s16 = 60 / BPM / 4, { events, totalSteps } = this.song;
    let idx = 0, loopStart = this.ctx.currentTime + 0.15;
    const tick = () => {
      if (!this.musicOn) return;
      const horizon = this.ctx.currentTime + 0.35;
      for (;;) {
        if (idx >= events.length) { idx = 0; loopStart += totalSteps * s16; } // seamless loop
        const e = events[idx], t = loopStart + e.step * s16;
        if (t > horizon) break;
        if (t > this.ctx.currentTime - 0.05) this._voice(e.inst, e.midi, Math.max(t, this.ctx.currentTime), e.dur * s16, e.vel);
        idx++;
      }
      // if the tab was in the background for a while, jump ahead instead of playing catch-up
      if (loopStart + totalSteps * s16 < this.ctx.currentTime) { loopStart = this.ctx.currentTime + 0.1; idx = 0; }
      this.musicTimer = setTimeout(tick, 60);
    };
    tick();
  }
  stopMusic() { this.musicOn = false; clearTimeout(this.musicTimer); }
}
