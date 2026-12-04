// "Emerald City Throttle" — original 60-second 80s arcade theme for Seattle Dirt Life.
// 120 BPM, 4/4, 30 bars = exactly 60 s, then loops seamlessly back to the intro.
// Melodies are written as "NOTE:length" tokens where length is in 16th notes
// ("-" is a rest). arrange() turns the score into a flat, sorted event list.

export const BPM = 120;
export const STEPS_PER_BAR = 16;

const CHORDS = {
  Am: [69, 72, 76], F: [65, 69, 72], C: [72, 76, 79], G: [67, 71, 74],
  E: [64, 68, 71], Dm: [62, 65, 69], Em: [64, 67, 71],
};
const BASS_ROOT = { Am: 45, F: 41, C: 48, G: 43, E: 40, Dm: 38, Em: 40 };

// drums: k = kick, s = snare, h = closed hat, o = open hat, one char per 16th
const DRUMS = {
  intro:  { k: 'x.......x.......', s: '................', h: '..x...x...x...x.', o: '..............x.' },
  verse:  { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', o: '................' },
  pre:    { k: 'x...x...x...x...', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx', o: '................' },
  chorus: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', o: '..x...x...x...x.' },
  bridge: { k: 'x.........x.....', s: '........x.......', h: 'x...x...x...x...', o: '................' },
  fill:   { k: 'x.....x.........', s: '....x...xxxxxxxx', h: 'x.x.x.x.........', o: '................' },
};

export const SONG = [
  { name: 'intro', chords: ['Am', 'G'], drums: 'intro', arp: false, pad: false, bass: 'pulse',
    lead: ['A4:2 C5:2 E5:2 A5:2 G5:2 E5:2 C5:2 E5:2', 'G4:2 B4:2 D5:2 G5:2 F5:2 D5:2 B4:2 D5:2'] },
  { name: 'verse', chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E'], drums: 'verse', arp: true, pad: false, bass: 'octave',
    lead: [
      'A4:3 C5:1 E5:4 D5:2 C5:2 A4:4', 'F4:2 A4:2 C5:4 A4:2 C5:2 D5:4', 'E5:3 D5:1 C5:4 G4:4 C5:4', 'B4:4 D5:4 G5:6 -:2',
      'A4:3 C5:1 E5:4 G5:2 E5:2 C5:4', 'F5:4 E5:2 D5:2 C5:4 A4:4', 'B4:2 C5:2 D5:4 G5:4 F5:2 E5:2', 'E5:8 G#4:4 B4:4',
    ] },
  { name: 'pre', chords: ['Dm', 'Em', 'F', 'G'], drums: 'pre', arp: true, pad: true, bass: 'eighths',
    lead: ['D5:2 F5:2 A5:4 F5:2 D5:2 A4:4', 'E5:2 G5:2 B5:4 G5:2 E5:2 B4:4', 'F5:2 A5:2 C6:4 A5:2 F5:2 C5:4', 'D5:2 G5:2 B5:2 D6:2 B5:2 G5:2 D5:4'] },
  { name: 'chorus', chords: ['F', 'G', 'C', 'Am', 'F', 'G', 'E', 'Am'], drums: 'chorus', arp: true, pad: true, bass: 'octave', double: true,
    lead: [
      'C6:4 A5:2 C6:2 A5:4 G5:4', 'B5:4 G5:2 B5:2 D6:6 -:2', 'E6:4 D6:2 C6:2 G5:4 E5:4', 'A5:6 G5:2 E5:4 C5:4',
      'C6:4 A5:2 C6:2 D6:4 C6:4', 'B5:2 C6:2 D6:4 G6:4 F6:2 E6:2', 'E6:4 D6:2 B5:2 G#5:4 E5:4', 'A5:12 -:4',
    ] },
  { name: 'bridge', chords: ['F', 'G', 'Em', 'Am'], drums: 'bridge', arp: false, pad: true, bass: 'long', soft: true,
    lead: ['A5:8 C6:8', 'B5:8 D6:8', 'G5:8 B5:4 E6:4', 'E6:4 C6:4 A5:4 E5:4'] },
  { name: 'outro', chords: ['F', 'G', 'E', 'Am'], drums: 'chorus', arp: true, pad: true, bass: 'octave', double: true,
    lead: ['C6:4 A5:2 C6:2 A5:4 G5:4', 'B5:4 G5:2 B5:2 D6:6 -:2', 'E6:4 D6:2 B5:2 G#5:4 B5:4', 'A5:8 E5:4 A4:4'] },
];

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function noteToMidi(n) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(n);
  if (!m) throw new Error('bad note ' + n);
  return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

/** Flatten the score into events: {step, dur, inst, midi, vel} (step/dur in 16ths). */
export function arrange() {
  const ev = [];
  let bar0 = 0;
  for (const sec of SONG) {
    sec.chords.forEach((ch, bi) => {
      const s0 = (bar0 + bi) * STEPS_PER_BAR;
      const tones = CHORDS[ch], root = BASS_ROOT[ch];
      const lastBar = bi === sec.chords.length - 1;
      // ---- lead melody
      let t = 0;
      for (const tok of sec.lead[bi].trim().split(/\s+/)) {
        const [n, l] = tok.split(':'); const len = +l;
        if (n !== '-') {
          const midi = noteToMidi(n);
          ev.push({ step: s0 + t, dur: len, inst: sec.soft ? 'leadSoft' : 'lead', midi, vel: 1 });
          if (sec.double) ev.push({ step: s0 + t, dur: len, inst: 'harm', midi: midi - 12, vel: 1 });
        }
        t += len;
      }
      if (t !== STEPS_PER_BAR) console.warn(`themeSong: ${sec.name} bar ${bi + 1} has ${t}/16 steps`);
      // ---- bass
      for (let i = 0; i < 16; i++) {
        if (sec.bass === 'octave' && i % 2 === 0) ev.push({ step: s0 + i, dur: 1.6, inst: 'bass', midi: root + (i % 4 === 2 ? 12 : 0), vel: i % 4 === 0 ? 1 : 0.8 });
        if (sec.bass === 'eighths' && i % 2 === 0) ev.push({ step: s0 + i, dur: 1.6, inst: 'bass', midi: root, vel: i % 4 === 0 ? 1 : 0.75 });
        if (sec.bass === 'pulse' && (i === 0 || i === 6 || i === 8 || i === 14)) ev.push({ step: s0 + i, dur: 2, inst: 'bass', midi: root, vel: 1 });
        if (sec.bass === 'long' && (i === 0 || i === 8)) ev.push({ step: s0 + i, dur: 7, inst: 'bass', midi: root, vel: 0.9 });
      }
      // ---- arpeggio (up-down through the chord, 16ths)
      if (sec.arp) {
        const pat = [0, 1, 2, 1 + 3, 2, 1, 0, 1];
        for (let i = 0; i < 16; i++) { const k = pat[i % 8]; ev.push({ step: s0 + i, dur: 0.7, inst: 'arp', midi: k > 2 ? tones[k - 3] + 12 : tones[k], vel: 1 }); }
      }
      // ---- pad chord
      if (sec.pad) for (const m of tones) ev.push({ step: s0, dur: 16, inst: 'pad', midi: m - 12, vel: 1 });
      // ---- drums (last bar of each section gets a fill, except the very short intro)
      const D = DRUMS[lastBar && sec.chords.length > 2 ? 'fill' : sec.drums];
      for (const [kind, pattern] of Object.entries(D)) {
        for (let i = 0; i < 16; i++) if (pattern[i] === 'x') ev.push({ step: s0 + i, dur: 1, inst: kind, midi: 0, vel: kind === 's' && lastBar && i > 8 ? 0.45 + (i - 8) * 0.07 : 1 });
      }
      // crash cymbal at the top of the chorus and outro
      if (bi === 0 && (sec.name === 'chorus' || sec.name === 'outro' || sec.name === 'verse')) ev.push({ step: s0, dur: 8, inst: 'crash', midi: 0, vel: 1 });
    });
    bar0 += sec.chords.length;
  }
  ev.sort((a, b) => a.step - b.step);
  return { events: ev, totalSteps: bar0 * STEPS_PER_BAR, bars: bar0 };
}
