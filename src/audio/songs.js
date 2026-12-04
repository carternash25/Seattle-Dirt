// Every piece of music in the game: the city playlist plus the stadium, race and
// work themes. All songs are original compositions written for this game.
//
// Song format
//   bpm, lead ('p25' | 'p12' | 'square' | 'saw' | 'tri' | 'brass'), drums: { patternName: {k,s,h,o,c} }
//   sections: [{ name, chords: ['Am','F',...], lead: ['NOTE:len ...' per bar], drums, arp, pad,
//                bass ('octave'|'eighths'|'pulse'|'long'|'gallop'|'walk'|'sixteenth'), double, soft, crash }]
// Drum lanes, one character per 16th note: k kick, s snare, h closed hat, o open hat, c hand clap.
// Lead tokens are "NOTE:length" with length in 16th notes ("-" = rest); each bar adds up to 16.
import { THEME } from './themeSong.js';

export const STEPS_PER_BAR = 16;

const DEFAULT_DRUMS = {
  intro:  { k: 'x.......x.......', s: '................', h: '..x...x...x...x.', o: '................' },
  verse:  { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', o: '................' },
  chorus: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', o: '..x...x...x...x.' },
  bridge: { k: 'x.........x.....', s: '........x.......', h: 'x...x...x...x...', o: '................' },
  fill:   { k: 'x.....x.........', s: '....x...xxxxxxxx', h: 'x.x.x.x.........', o: '................' },
};

// ------------------------------------------------------------------ city playlist
const PUGET = {
  id: 'puget', title: 'Puget Sound Cruise', bpm: 104, lead: 'tri',
  drums: {
    verse: { k: 'x.......x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', o: '................' },
  },
  sections: [
    { name: 'intro', chords: ['C', 'Am'], drums: 'intro', bass: 'long', pad: true,
      lead: ['E5:2 G5:2 C6:4 G5:2 E5:2 C5:4', 'A4:2 C5:2 E5:4 C5:2 A4:2 E4:4'] },
    { name: 'verse', chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G'], drums: 'verse', bass: 'pulse', arp: true, crash: true,
      lead: ['G4:4 C5:2 D5:2 E5:6 -:2', 'D5:2 E5:2 D5:4 B4:4 G4:4', 'C5:4 E5:2 A5:2 G5:4 E5:4', 'F5:3 E5:1 D5:4 C5:4 A4:4',
        'G4:4 C5:2 D5:2 E5:4 G5:4', 'B5:4 A5:2 G5:2 D5:8', 'A5:4 G5:2 F5:2 E5:4 C5:4', 'D5:8 -:4 G4:4'] },
    { name: 'chorus', chords: ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'], drums: 'chorus', bass: 'octave', arp: true, pad: true, double: true, crash: true,
      lead: ['C6:4 A5:4 F5:4 A5:4', 'B5:4 G5:4 D6:6 -:2', 'B5:4 G5:2 E5:2 G5:4 B5:4', 'C6:6 B5:2 A5:8',
        'A5:2 C6:2 F6:4 E6:2 C6:2 A5:4', 'B5:2 D6:2 G6:4 F6:2 D6:2 B5:4', 'C6:4 G5:4 E5:4 G5:4', 'C6:12 -:4'] },
    { name: 'bridge', chords: ['Am', 'Em', 'F', 'G'], drums: 'bridge', bass: 'long', pad: true, soft: true,
      lead: ['E5:8 A5:8', 'G5:8 B5:8', 'A5:8 C6:4 A5:4', 'B5:4 D6:4 G5:8'] },
    { name: 'outro', chords: ['F', 'C'], drums: 'verse', bass: 'eighths', pad: true,
      lead: ['A5:4 G5:4 F5:4 E5:4', 'C5:12 -:4'] },
  ],
};

const RAIN = {
  id: 'rain', title: 'Rain City Nights', bpm: 112, lead: 'saw',
  drums: {
    verse:  { k: 'x.......x.......', s: '....x.......x...', h: 'x.xxx.xxx.xxx.xx', o: '................' },
    chorus: { k: 'x...x...x...x...', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx', o: '......x.......x.' },
  },
  sections: [
    { name: 'intro', chords: ['Dm', 'Bb', 'F', 'C'], drums: 'intro', bass: 'long', pad: true, soft: true,
      lead: ['D5:4 F5:4 A5:4 F5:4', 'D5:4 F5:4 Bb5:8', 'C5:4 F5:4 A5:4 C6:4', 'E5:4 G5:4 C6:6 -:2'] },
    { name: 'verse', chords: ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A'], drums: 'verse', bass: 'eighths', arp: true, crash: true,
      lead: ['A4:3 D5:1 F5:4 E5:2 D5:2 A4:4', 'Bb4:4 D5:2 F5:2 F5:4 E5:4', 'F5:3 E5:1 F5:4 A5:4 G5:4', 'E5:6 D5:2 C5:8',
        'A4:3 D5:1 F5:4 A5:2 G5:2 F5:4', 'G5:4 F5:2 D5:2 Bb4:4 D5:4', 'D5:4 G5:4 Bb5:4 A5:2 G5:2', 'A5:8 C#5:4 E5:4'] },
    { name: 'chorus', chords: ['Bb', 'C', 'Dm', 'Dm', 'Bb', 'C', 'A', 'A'], drums: 'chorus', bass: 'octave', arp: true, pad: true, double: true, crash: true,
      lead: ['D6:4 C6:2 Bb5:2 A5:4 F5:4', 'E5:4 G5:2 C6:2 E6:6 -:2', 'F6:4 E6:2 D6:2 A5:4 D6:4', 'D6:12 -:4',
        'D6:4 C6:2 Bb5:2 A5:4 Bb5:4', 'C6:4 D6:2 E6:2 G6:4 E6:4', 'E6:4 C#6:4 A5:4 E5:4', 'A5:8 -:8'] },
    { name: 'bridge', chords: ['Gm', 'Bb', 'Dm', 'C'], drums: 'bridge', bass: 'long', pad: true, soft: true,
      lead: ['Bb5:8 D6:8', 'D6:8 F6:8', 'F6:4 E6:4 D6:4 A5:4', 'G5:8 E5:8'] },
    { name: 'outro', chords: ['Bb', 'C', 'Dm', 'Dm'], drums: 'chorus', bass: 'octave', arp: true, pad: true, crash: true,
      lead: ['D6:4 C6:2 Bb5:2 A5:4 F5:4', 'E5:4 G5:4 C6:8', 'D6:4 A5:4 F5:4 A5:4', 'D5:12 -:4'] },
  ],
};

const FERRY_A = ['C5:2 F5:2 -:2 F5:2 G5:2 A5:2 -:4', 'A5:2 G5:2 F5:2 D5:2 -:4 F5:4', 'D5:2 F5:2 -:2 Bb5:2 A5:2 G5:2 -:4', 'G5:6 E5:2 C5:4 -:4',
  'C5:2 F5:2 -:2 F5:2 G5:2 A5:2 C6:4', 'D6:2 C6:2 A5:2 F5:2 -:4 A5:4', 'Bb5:2 A5:2 G5:2 D5:2 -:2 G5:2 Bb5:4', 'C6:8 E5:4 G5:4'];
const FERRY = {
  id: 'ferry', title: 'Ferry Boat Funk', bpm: 124, lead: 'square',
  drums: {
    verse:  { k: 'x..x..x...x.....', s: '....x.......x..x', h: 'x.xxx.xxx.xxx.xx', o: '................', c: '................' },
    chorus: { k: 'x..x..x...x..x..', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', o: '..x...x...x...x.', c: '....x.......x...' },
  },
  sections: [
    { name: 'intro', chords: ['F', 'Dm', 'Bb', 'C'], drums: 'intro', bass: 'walk',
      lead: ['F5:2 -:2 F5:2 A5:2 C6:2 -:2 A5:4', 'D5:2 -:2 D5:2 F5:2 A5:2 -:2 F5:4', 'Bb4:2 -:2 Bb4:2 D5:2 F5:2 -:2 D5:4', 'C5:2 E5:2 G5:2 C6:2 E6:4 -:4'] },
    { name: 'verse', chords: ['F', 'Dm', 'Bb', 'C', 'F', 'Dm', 'Gm', 'C'], drums: 'verse', bass: 'walk', crash: true, lead: FERRY_A },
    { name: 'chorus', chords: ['Bb', 'C', 'Am', 'Dm', 'Gm', 'C', 'F', 'F'], drums: 'chorus', bass: 'octave', arp: true, pad: true, double: true, crash: true,
      lead: ['F5:4 Bb5:4 D6:4 Bb5:4', 'G5:4 C6:4 E6:4 C6:4', 'E6:4 C6:2 A5:2 E5:4 A5:4', 'F5:4 A5:2 D6:2 F6:8',
        'D6:2 Bb5:2 G5:4 D6:2 Bb5:2 G5:4', 'E6:2 C6:2 G5:4 E6:2 C6:2 G5:4', 'F6:4 E6:2 C6:2 A5:4 C6:4', 'F6:8 -:8'] },
    { name: 'verse2', chords: ['F', 'Dm', 'Bb', 'C', 'F', 'Dm', 'Gm', 'C'], drums: 'verse', bass: 'walk', arp: true, double: true, crash: true, lead: FERRY_A },
    { name: 'outro', chords: ['Bb', 'C', 'F', 'F'], drums: 'chorus', bass: 'octave', pad: true, crash: true,
      lead: ['D6:4 C6:4 Bb5:4 A5:4', 'G5:4 E5:4 C5:4 E5:4', 'F5:2 A5:2 C6:2 F6:2 A6:4 -:4', 'F6:12 -:4'] },
  ],
};

// ------------------------------------------------------------------ context themes
// Lumen Field: brassy stadium fanfare with crowd-style hand claps.
const STADIUM = {
  id: 'stadium', title: 'Lumen Field Anthem', bpm: 132, lead: 'brass',
  drums: {
    intro:  { k: 'x.......x.......', s: '................', h: '................', o: '................', c: '....x.......x...' },
    verse:  { k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', o: '................', c: '................' },
    chant:  { k: 'x...x...x...x...', s: '................', h: '................', o: '................', c: '..x.x...x.x.x...' },
    chorus: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', o: '..x...x...x...x.', c: '....x.......x...' },
  },
  sections: [
    { name: 'intro', chords: ['D', 'G', 'A', 'D'], drums: 'intro', bass: 'long', pad: true, crash: true,
      lead: ['D5:2 D5:2 A5:4 F#5:2 A5:2 D6:4', 'B5:2 B5:2 D6:4 B5:2 G5:2 D5:4', 'C#6:2 C#6:2 E6:4 C#6:2 A5:2 E5:4', 'D6:8 A5:4 D6:4'] },
    { name: 'verse', chords: ['D', 'Bm', 'G', 'A', 'D', 'Bm', 'G', 'A'], drums: 'verse', bass: 'octave', arp: true, crash: true,
      lead: ['A5:4 F#5:2 A5:2 D6:4 A5:4', 'B5:4 F#5:2 B5:2 D6:4 B5:4', 'G5:4 B5:2 D6:2 E6:4 D6:4', 'C#6:4 B5:2 A5:2 E5:8',
        'A5:4 F#5:2 A5:2 D6:4 F#6:4', 'F#6:4 E6:2 D6:2 B5:8', 'G5:2 A5:2 B5:4 D6:2 E6:2 G6:4', 'E6:8 C#6:4 A5:4'] },
    { name: 'chant', chords: ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'A', 'A'], drums: 'chant', bass: 'pulse', pad: true,
      lead: ['F#5:4 F#5:4 F#5:2 D5:2 F#5:4', 'G5:4 G5:4 G5:2 E5:2 G5:4', 'A5:4 A5:4 A5:2 F#5:2 A5:4', 'E5:4 A5:4 C#6:8',
        'F#5:4 F#5:4 F#5:2 D5:2 F#5:4', 'G5:4 G5:4 G5:2 E5:2 G5:4', 'A5:2 B5:2 C#6:2 E6:2 A6:8', 'A6:8 -:8'] },
    { name: 'chorus', chords: ['G', 'A', 'F#m', 'Bm', 'G', 'A', 'D', 'D'], drums: 'chorus', bass: 'octave', arp: true, pad: true, double: true, crash: true,
      lead: ['D6:4 B5:4 G5:4 B5:4', 'C#6:4 A5:4 E6:6 -:2', 'C#6:4 A5:2 F#5:2 A5:4 C#6:4', 'D6:6 C#6:2 B5:8',
        'B5:2 D6:2 G6:4 F#6:2 E6:2 D6:4', 'C#6:2 E6:2 A6:4 G6:2 E6:2 C#6:4', 'D6:4 F#6:4 A6:4 F#6:4', 'D6:12 -:4'] },
    { name: 'outro', chords: ['G', 'A', 'D', 'D'], drums: 'chorus', bass: 'octave', pad: true, crash: true,
      lead: ['B5:2 B5:2 D6:4 B5:2 G5:2 D5:4', 'C#6:2 C#6:2 E6:4 C#6:2 A5:2 E5:4', 'D5:2 F#5:2 A5:2 D6:2 F#6:4 -:4', 'D6:12 -:4'] },
  ],
};

// Dirt-track race: fast, driving, galloping bass.
const RACE_CHORUS = ['G6:4 E6:2 C6:2 E6:4 G6:4', 'F#6:4 D6:2 A5:2 D6:4 F#6:4', 'G6:6 F#6:2 D6:4 B5:4', 'E6:4 B5:4 G5:4 B5:4',
  'E6:2 G6:2 C7:4 B6:2 G6:2 E6:4', 'D6:2 F#6:2 A6:4 G6:2 F#6:2 D6:4', 'D#6:4 F#6:4 B6:4 A6:4', 'G6:2 F#6:2 E6:12'];
const RACE = {
  id: 'race', title: 'Mud & Thunder', bpm: 150, lead: 'saw',
  drums: {
    intro:  { k: 'x...x...x...x...', s: '................', h: 'x.x.x.x.x.x.x.x.', o: '................' },
    verse:  { k: 'x...x...x...x...', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx', o: '................' },
    pre:    { k: 'x.x.x.x.x.x.x.x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', o: '..............x.' },
    chorus: { k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', o: '..x...x...x...x.' },
  },
  sections: [
    { name: 'intro', chords: ['Em', 'Em', 'C', 'D'], drums: 'intro', bass: 'gallop',
      lead: ['E5:1 E5:1 G5:2 E5:1 E5:1 A5:2 E5:1 E5:1 B5:2 A5:2 G5:2', 'E5:1 E5:1 G5:2 E5:1 E5:1 A5:2 E5:1 E5:1 B5:2 A5:2 G5:2',
        'E5:1 E5:1 G5:2 E5:1 E5:1 C6:2 B5:2 G5:2 E5:4', 'F#5:2 A5:2 D6:2 A5:2 F#5:2 D5:2 F#5:4'] },
    { name: 'verse', chords: ['Em', 'C', 'D', 'Em', 'Em', 'C', 'D', 'B'], drums: 'verse', bass: 'gallop', arp: true, crash: true,
      lead: ['B4:2 E5:2 G5:2 B5:4 A5:2 G5:4', 'C5:2 E5:2 G5:2 C6:4 B5:2 G5:4', 'D5:2 F#5:2 A5:2 D6:4 C6:2 A5:4', 'B5:6 A5:2 G5:4 E5:4',
        'B4:2 E5:2 G5:2 B5:4 D6:2 E6:4', 'E6:4 D6:2 C6:2 G5:4 C6:4', 'D6:4 C6:2 A5:2 F#5:4 A5:4', 'B5:8 D#5:4 F#5:4'] },
    { name: 'pre', chords: ['Am', 'C', 'D', 'B'], drums: 'pre', bass: 'sixteenth', pad: true,
      lead: ['A5:2 A5:2 C6:2 A5:2 E6:4 C6:4', 'G5:2 G5:2 C6:2 G5:2 E6:4 C6:4', 'A5:2 A5:2 D6:2 A5:2 F#6:4 D6:4', 'F#6:2 D#6:2 B5:2 F#5:2 B5:2 D#6:2 F#6:4'] },
    { name: 'chorus', chords: ['C', 'D', 'G', 'Em', 'C', 'D', 'B', 'Em'], drums: 'chorus', bass: 'gallop', arp: true, pad: true, crash: true, lead: RACE_CHORUS },
    { name: 'bridge', chords: ['Am', 'Em', 'C', 'D'], drums: 'verse', bass: 'eighths', pad: true,
      lead: ['A5:4 C6:4 E6:8', 'G5:4 B5:4 E6:8', 'G5:4 C6:4 E6:8', 'F#6:2 E6:2 D6:2 C6:2 B5:2 A5:2 F#5:4'] },
    { name: 'chorus2', chords: ['C', 'D', 'G', 'Em', 'C', 'D', 'B', 'Em'], drums: 'chorus', bass: 'gallop', arp: true, pad: true, double: true, crash: true, lead: RACE_CHORUS },
  ],
};

// Tony's kitchen: bouncy, busy, a little bit mariachi.
const WORK_A = ['D5:2 G5:2 G5:2 A5:2 B5:4 G5:4', 'E5:2 G5:2 C6:2 B5:2 A5:4 G5:4', 'F#5:2 A5:2 D6:2 C6:2 B5:2 A5:2 F#5:4', 'G5:4 B5:2 D6:2 G6:6 -:2',
  'D5:2 G5:2 G5:2 A5:2 B5:4 D6:4', 'E6:2 D6:2 C6:2 B5:2 A5:4 C6:4', 'B5:2 A5:2 F#5:2 A5:2 D6:4 F#6:4', 'G6:8 D6:4 B5:4'];
const WORK = {
  id: 'work', title: 'Burrito Rush Hour', bpm: 140, lead: 'square',
  drums: {
    verse:  { k: 'x...x...x...x...', s: '..x...x...x...x.', h: 'x.x.x.x.x.x.x.x.', o: '................' },
    chorus: { k: 'x...x...x...x...', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx', o: '................', c: '..x...x...x...x.' },
  },
  sections: [
    { name: 'intro', chords: ['G', 'D', 'G', 'D'], drums: 'intro', bass: 'pulse',
      lead: ['G5:2 B5:2 D6:2 B5:2 G5:2 B5:2 D6:4', 'F#5:2 A5:2 D6:2 A5:2 F#5:2 A5:2 D6:4', 'G5:2 B5:2 D6:2 B5:2 G5:2 B5:2 D6:4', 'D6:2 C6:2 B5:2 A5:2 G5:2 F#5:2 G5:4'] },
    { name: 'verse', chords: ['G', 'C', 'D', 'G', 'G', 'C', 'D', 'G'], drums: 'verse', bass: 'octave', arp: true, crash: true, lead: WORK_A },
    { name: 'chorus', chords: ['Em', 'C', 'D', 'G', 'Em', 'C', 'A', 'D'], drums: 'chorus', bass: 'octave', arp: true, pad: true, crash: true,
      lead: ['E6:3 D6:1 B5:4 G5:4 B5:4', 'C6:3 B5:1 A5:4 E5:4 A5:4', 'D6:3 C6:1 A5:4 F#5:4 A5:4', 'G5:2 B5:2 D6:2 G6:2 D6:8',
        'E6:3 D6:1 B5:4 G5:4 E6:4', 'G6:3 F#6:1 E6:4 C6:4 E6:4', 'C#6:2 E6:2 A6:4 E6:2 C#6:2 A5:4', 'D6:2 E6:2 F#6:2 A6:2 F#6:8'] },
    { name: 'verse2', chords: ['G', 'C', 'D', 'G', 'G', 'C', 'D', 'G'], drums: 'chorus', bass: 'octave', arp: true, double: true, crash: true, lead: WORK_A },
    { name: 'outro', chords: ['C', 'D', 'G', 'G'], drums: 'chorus', bass: 'eighths', pad: true, crash: true,
      lead: ['E6:2 D6:2 C6:2 B5:2 A5:4 G5:4', 'F#5:2 G5:2 A5:2 B5:2 C6:2 D6:2 F#6:4', 'G6:4 D6:4 B5:4 D6:4', 'G6:12 -:4'] },
  ],
};

export const SONGS = { theme: THEME, puget: PUGET, rain: RAIN, ferry: FERRY, stadium: STADIUM, race: RACE, work: WORK };
/** Songs that rotate in the background while you explore the city. */
export const CITY_PLAYLIST = ['theme', 'puget', 'rain', 'ferry'];
/** Which song plays in each special place. */
export const CONTEXT_SONG = { stadium: 'stadium', race: 'race', work: 'work' };

// ------------------------------------------------------------------ score -> events
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function noteToMidi(n) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(n);
  if (!m) throw new Error('bad note ' + n);
  return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
/** "F#m" -> { tones (a triad around middle C), root (bass register), third } */
function chord(name) {
  const m = /^([A-G])(#|b)?(m)?$/.exec(name);
  if (!m) throw new Error('bad chord ' + name);
  const pc = (PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
  const minor = !!m[3];
  const r = 60 + pc + (pc < 2 ? 12 : 0);
  const third = minor ? 3 : 4;
  return { tones: [r, r + third, r + 7], root: 36 + pc + (pc < 2 ? 12 : 0), third };
}

/** Flatten a song into a sorted event list: {step, dur, inst, midi, vel, wave} (step/dur in 16ths). */
export function arrange(song) {
  const ev = [];
  const drums = { ...DEFAULT_DRUMS, ...(song.drums || {}) };
  const wave = song.lead || 'p25';
  let bar0 = 0;
  for (const sec of song.sections) {
    sec.chords.forEach((ch, bi) => {
      const s0 = (bar0 + bi) * STEPS_PER_BAR;
      const C = chord(ch), tones = C.tones, root = C.root;
      const lastBar = bi === sec.chords.length - 1;
      // ---- lead melody
      let t = 0;
      for (const tok of sec.lead[bi].trim().split(/\s+/)) {
        const [n, l] = tok.split(':'); const len = +l;
        if (n !== '-') {
          const midi = noteToMidi(n);
          ev.push({ step: s0 + t, dur: len, inst: sec.soft ? 'leadSoft' : 'lead', midi, vel: 1, wave });
          if (sec.double) ev.push({ step: s0 + t, dur: len, inst: 'harm', midi: midi - 12, vel: 1 });
        }
        t += len;
      }
      if (t !== STEPS_PER_BAR) console.warn(`song ${song.id}: ${sec.name} bar ${bi + 1} has ${t}/16 steps`);
      // ---- bass
      for (let i = 0; i < 16; i++) {
        const b = sec.bass;
        if (b === 'octave' && i % 2 === 0) ev.push({ step: s0 + i, dur: 1.6, inst: 'bass', midi: root + (i % 4 === 2 ? 12 : 0), vel: i % 4 === 0 ? 1 : 0.8 });
        if (b === 'eighths' && i % 2 === 0) ev.push({ step: s0 + i, dur: 1.6, inst: 'bass', midi: root, vel: i % 4 === 0 ? 1 : 0.75 });
        if (b === 'pulse' && (i === 0 || i === 6 || i === 8 || i === 14)) ev.push({ step: s0 + i, dur: 2, inst: 'bass', midi: root, vel: 1 });
        if (b === 'long' && (i === 0 || i === 8)) ev.push({ step: s0 + i, dur: 7, inst: 'bass', midi: root, vel: 0.9 });
        if (b === 'gallop' && i % 4 !== 1) ev.push({ step: s0 + i, dur: 0.85, inst: 'bass', midi: root + (i === 14 ? 12 : 0), vel: i % 4 === 0 ? 1 : 0.7 });
        if (b === 'sixteenth') ev.push({ step: s0 + i, dur: 0.8, inst: 'bass', midi: root, vel: i % 4 === 0 ? 1 : 0.6 });
        if (b === 'walk') {
          const walk = [0, C.third, 7, 9];
          if (i % 4 === 0) ev.push({ step: s0 + i, dur: 2.6, inst: 'bass', midi: root + walk[i / 4], vel: 1 });
          if (i === 6 || i === 14) ev.push({ step: s0 + i, dur: 1.2, inst: 'bass', midi: root + 12, vel: 0.7 });
        }
      }
      // ---- arpeggio (up-down through the chord, 16ths)
      if (sec.arp) {
        const pat = [0, 1, 2, 4, 2, 1, 0, 1];
        for (let i = 0; i < 16; i++) { const k = pat[i % 8]; ev.push({ step: s0 + i, dur: 0.7, inst: 'arp', midi: k > 2 ? tones[k - 3] + 12 : tones[k], vel: 1 }); }
      }
      // ---- pad chord
      if (sec.pad) for (const m of tones) ev.push({ step: s0, dur: 16, inst: 'pad', midi: m - 12, vel: 1 });
      // ---- drums (last bar of a longer section gets a fill)
      const D = drums[lastBar && sec.chords.length > 2 ? 'fill' : (sec.drums || 'verse')] || DEFAULT_DRUMS.verse;
      for (const [kind, pattern] of Object.entries(D)) {
        for (let i = 0; i < 16; i++) if (pattern[i] === 'x') ev.push({ step: s0 + i, dur: 1, inst: kind, midi: 0, vel: kind === 's' && lastBar && i > 8 ? 0.45 + (i - 8) * 0.07 : 1 });
      }
      if (bi === 0 && sec.crash) ev.push({ step: s0, dur: 8, inst: 'crash', midi: 0, vel: 1 });
    });
    bar0 += sec.chords.length;
  }
  ev.sort((a, b) => a.step - b.step);
  return { events: ev, totalSteps: bar0 * STEPS_PER_BAR, bars: bar0, bpm: song.bpm, title: song.title, id: song.id };
}
