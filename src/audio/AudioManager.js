// All audio is synthesised live with the Web Audio API — original, cartoony 1980s
// arcade-style chip sounds, so there are no licensing concerns. Replacement path:
// drop .ogg/.mp3 files in public/assets/audio and call audio.loadSample(name, url);
// sfx(name) prefers a loaded sample over the synth version when one exists.
import { arrange, SONGS, CITY_PLAYLIST, CONTEXT_SONG } from './songs.js';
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
      case 'whistle': { // referee whistle: a trilled high tone
        const c = this.ctx, t = c.currentTime, len = opt.long ? 0.9 : 0.35;
        const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
        o.type = 'sine'; o.frequency.value = 2900; l.frequency.value = 32; lg.gain.value = 140;
        l.connect(lg); lg.connect(o.frequency);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.02); g.gain.setValueAtTime(0.13, t + len - 0.05); g.gain.linearRampToValueAtTime(0.0001, t + len);
        o.connect(g); g.connect(this.sfxBus); o.start(t); l.start(t); o.stop(t + len + 0.05); l.stop(t + len + 0.05);
        break;
      }
      case 'kick': this._noise(0.06, 0.25, 0, 900); this._tone('sine', 180, 70, 0.08, 0.22); break;
      case 'cheer': { // crowd roar: a big filtered-noise swell, whoops and whistles
        const c = this.ctx, t = c.currentTime, dur = opt.dur || 4.5;
        for (const [f, q, v] of [[700, 0.6, 0.55], [1500, 0.8, 0.35], [3200, 1, 0.16]]) {
          const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
          const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
          const g = c.createGain();
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.35); g.gain.setTargetAtTime(v * 0.6, t + 0.8, 0.8); g.gain.setTargetAtTime(0.0001, t + dur - 1.2, 0.5);
          s.connect(bp); bp.connect(g); g.connect(this.sfxBus); s.start(t, Math.random()); s.stop(t + dur + 0.5);
        }
        for (let i = 0; i < 7; i++) { // scattered whoops
          const f0 = 330 + Math.random() * 300, d = 0.35 + Math.random() * 0.35, w = 0.2 + Math.random() * (dur - 1.5);
          this._tone('triangle', f0, f0 * 1.6, d, 0.05, w);
        }
        for (let i = 0; i < 3; i++) { const w = 0.3 + Math.random() * 2; this._tone('sine', 2000 + Math.random() * 600, 2600 + Math.random() * 400, 0.4, 0.05, w); }
        this._arp([72, 76, 79, 84], 0.09, 'square', 0.07);
        break;
      }
      case 'groan': { // disappointed crowd
        const c = this.ctx, t = c.currentTime;
        const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.linearRampToValueAtTime(350, t + 2);
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3, t + 0.3); g.gain.setTargetAtTime(0.0001, t + 1.2, 0.5);
        s.connect(lp); lp.connect(g); g.connect(this.sfxBus); s.start(t); s.stop(t + 3.5);
        for (let i = 0; i < 4; i++) this._tone('sawtooth', 240 + i * 23, 150 + i * 15, 1.4, 0.025, i * 0.06);
        break;
      }
      case 'countdown': this._tone('square', NOTE(72), NOTE(72), 0.25, 0.16); break;
      case 'go': this._tone('square', NOTE(84), NOTE(84), 0.6, 0.18); this._tone('square', NOTE(79), NOTE(79), 0.6, 0.1); break;
      case 'lap': this._arp([79, 84, 88, 91], 0.06, 'square', 0.15); break;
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

  // ---------- crowd ambience (Lumen Field) ----------
  /** Continuous crowd murmur; level 0 = silent. Call every frame. */
  setCrowd(level, dt = 0.016) {
    if (!this.ctx) return;
    const c = this.ctx;
    if (!this.crowd) {
      const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 750; bp.Q.value = 0.5;
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.23; lg.gain.value = 260;
      lfo.connect(lg); lg.connect(bp.frequency);
      const g = c.createGain(); g.gain.value = 0;
      s.connect(bp); bp.connect(g); g.connect(this.sfxBus); s.start(); lfo.start();
      this.crowd = { g, level: 0 };
    }
    const cr = this.crowd;
    cr.level += (level - cr.level) * Math.min(1, dt * 2);
    cr.g.gain.setTargetAtTime(cr.level * 0.12, c.currentTime, 0.1);
  }

  // ---------- music: city playlist + context themes (see songs.js) ----------
  _setupMusicFx() {
    const c = this.ctx;
    // master fade used to crossfade between songs
    this.musicFade = c.createGain(); this.musicFade.gain.value = 1; this.musicFade.connect(this.musicBus);
    // dotted-eighth echo on the lead — a classic 80s sound
    this.echoIn = c.createGain(); this.echoIn.gain.value = 0.32;
    const d = c.createDelay(1); d.delayTime.value = 0.375;
    this.echoDelay = d;
    const fb = c.createGain(); fb.gain.value = 0.33;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    this.echoIn.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(this.musicFade);
    // gentle glue compressor on the music
    this.musicIn = c.createDynamicsCompressor();
    this.musicIn.threshold.value = -16; this.musicIn.ratio.value = 3; this.musicIn.attack.value = 0.01; this.musicIn.release.value = 0.2;
    this.musicIn.connect(this.musicFade);
    // pulse waves (25% and 12.5% duty) for that NES/arcade timbre
    const pulse = (duty) => {
      const N = 32, re = new Float32Array(N), im = new Float32Array(N);
      for (let n = 1; n < N; n++) re[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
      return c.createPeriodicWave(re, im);
    };
    this.pulse25 = pulse(0.25); this.pulse12 = pulse(0.125);
  }
  _voice(inst, midi, t, dur, vel, wave = 'p25') {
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
      case 'lead': if (wave === 'brass' || wave === 'saw') { // fat detuned saws through a filter sweep
        const g = c.createGain(), lp = c.createBiquadFilter();
        lp.type = 'lowpass'; lp.Q.value = wave === 'brass' ? 2 : 6;
        const top = wave === 'brass' ? 2600 : 3400;
        lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(top, t + 0.06); lp.frequency.setTargetAtTime(top * 0.45, t + 0.08, 0.15);
        env(g, 0.012, 0.075 * vel, 0.8, 0.05, end - 0.01);
        for (const det of [-9, 9]) { const o = osc('sawtooth', f); o.detune.value = det; o.connect(lp); o.start(t); o.stop(end + 0.3); }
        if (dur > 0.3) { const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 5.5; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(14, t + Math.min(0.5, dur)); v.connect(vg); vg.connect(lp.detune); v.start(t); v.stop(end + 0.3); }
        lp.connect(g); g.connect(out); g.connect(this.echoIn);
        break;
      }
      // falls through for the chip-style leads
      case 'leadSoft': case 'harm': {
        const leadType = wave === 'tri' ? 'triangle' : wave === 'square' ? 'square' : wave === 'p12' ? 'p12' : 'p25';
        const o = osc(inst === 'harm' ? 'p12' : inst === 'leadSoft' ? 'triangle' : leadType, f), g = c.createGain();
        const peak = (inst === 'harm' ? 0.05 : inst === 'leadSoft' || leadType === 'triangle' ? 0.16 : leadType === 'square' ? 0.075 : 0.11) * vel;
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
      case 'c': for (const dt of [0, 0.012, 0.024]) this._noiseAt(t + dt, 0.09, 0.14 * vel, 1300, 'bandpass', out); break; // hand clap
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
  _arranged(id) {
    this._songCache = this._songCache || {};
    return this._songCache[id] || (this._songCache[id] = arrange(SONGS[id]));
  }
  /** Which song should play for the current context. */
  _wantedSong() {
    if (this.context !== 'city') return CONTEXT_SONG[this.context];
    return CITY_PLAYLIST[this.playlistIdx % CITY_PLAYLIST.length];
  }
  /** Start a song at time t0 (seconds on the audio clock). */
  _cue(id, t0) {
    const song = this._arranged(id);
    this.track = { id, song, idx: 0, loopStart: t0, s16: 60 / song.bpm / 4, stopAt: Infinity };
    this.echoDelay.delayTime.setValueAtTime((60 / song.bpm) * 0.75, t0);
    if (this.onTrack) this.onTrack(song.title, this.context);
  }
  /**
   * Set where the player is: 'city' (rotating playlist), 'stadium', 'race' or 'work'.
   * Changing context crossfades to that place's song.
   */
  setContext(ctx) {
    if (ctx === this.context) return;
    this.context = ctx;
    if (!this.musicOn || !this.track) return;
    const c = this.ctx, now = c.currentTime, F = this.musicFade.gain;
    // fade the current song out, then start the new one from its top
    this.track.stopAt = now + 0.6;
    F.cancelScheduledValues(now); F.setValueAtTime(F.value, now); F.linearRampToValueAtTime(0.0001, now + 0.6);
    const next = this._wantedSong();
    const t0 = now + 0.7;
    clearTimeout(this._cueTimer);
    this._cueTimer = setTimeout(() => {
      if (this._wantedSong() !== next) return; // context changed again meanwhile
      this._cue(next, Math.max(t0, this.ctx.currentTime + 0.05));
      const t = this.ctx.currentTime;
      F.cancelScheduledValues(t); F.setValueAtTime(0.0001, t); F.linearRampToValueAtTime(1, t + 0.5);
    }, 650);
  }
  startMusic() {
    if (!this.ctx || this.musicOn) return;
    if (!this.musicFade) this._setupMusicFx();
    if (this.context === undefined) this.context = 'city';
    if (this.playlistIdx === undefined) this.playlistIdx = 0;
    this.musicOn = true;
    this._cue(this._wantedSong(), this.ctx.currentTime + 0.15);
    const tick = () => {
      if (!this.musicOn) return;
      const T = this.track, now = this.ctx.currentTime, horizon = now + 0.35;
      if (T) {
        for (;;) {
          if (T.idx >= T.song.events.length) {
            // song finished: in the city move on to the next playlist song, elsewhere loop
            const end = T.loopStart + T.song.totalSteps * T.s16;
            if (this.context === 'city' && T.stopAt === Infinity) {
              this.playlistIdx = (this.playlistIdx + 1) % CITY_PLAYLIST.length;
              this._cue(this._wantedSong(), end);
              break;
            }
            T.idx = 0; T.loopStart = end;
          }
          const e = T.song.events[T.idx], t = T.loopStart + e.step * T.s16;
          if (t > horizon || t > T.stopAt) break;
          if (t > now - 0.05) this._voice(e.inst, e.midi, Math.max(t, now), e.dur * T.s16, e.vel, e.wave);
          T.idx++;
        }
        // if the tab was in the background for a while, jump ahead instead of playing catch-up
        if (this.track === T && T.loopStart + T.song.totalSteps * T.s16 < now) { T.loopStart = now + 0.1; T.idx = 0; }
      }
      this.musicTimer = setTimeout(tick, 60);
    };
    tick();
  }
  /** Skip to the next song in the city playlist. */
  nextSong() {
    if (!this.musicOn || this.context !== 'city') return;
    this.playlistIdx = (this.playlistIdx + 1) % CITY_PLAYLIST.length;
    this.context = null; this.setContext('city');
  }
  stopMusic() { this.musicOn = false; clearTimeout(this.musicTimer); }
}
