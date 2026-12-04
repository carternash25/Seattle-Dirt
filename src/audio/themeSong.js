// "Emerald City Throttle" — original 60-second 80s arcade theme for Seattle Dirt Life.
// 120 BPM, 4/4, 30 bars = exactly 60 s, then the city playlist moves to the next song.
// Melodies are written as "NOTE:length" tokens where length is in 16th notes
// ("-" is a rest). Every bar must add up to 16. See songs.js for the format.

export const THEME = {
  id: 'theme', title: 'Emerald City Throttle', bpm: 120,
  drums: {
    intro:  { k: 'x.......x.......', s: '................', h: '..x...x...x...x.', o: '..............x.' },
    verse:  { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', o: '................' },
    pre:    { k: 'x...x...x...x...', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx', o: '................' },
    chorus: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', o: '..x...x...x...x.' },
    bridge: { k: 'x.........x.....', s: '........x.......', h: 'x...x...x...x...', o: '................' },
  },
  sections: [
    { name: 'intro', chords: ['Am', 'G'], drums: 'intro', bass: 'pulse',
      lead: ['A4:2 C5:2 E5:2 A5:2 G5:2 E5:2 C5:2 E5:2', 'G4:2 B4:2 D5:2 G5:2 F5:2 D5:2 B4:2 D5:2'] },
    { name: 'verse', chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E'], drums: 'verse', arp: true, bass: 'octave', crash: true,
      lead: [
        'A4:3 C5:1 E5:4 D5:2 C5:2 A4:4', 'F4:2 A4:2 C5:4 A4:2 C5:2 D5:4', 'E5:3 D5:1 C5:4 G4:4 C5:4', 'B4:4 D5:4 G5:6 -:2',
        'A4:3 C5:1 E5:4 G5:2 E5:2 C5:4', 'F5:4 E5:2 D5:2 C5:4 A4:4', 'B4:2 C5:2 D5:4 G5:4 F5:2 E5:2', 'E5:8 G#4:4 B4:4',
      ] },
    { name: 'pre', chords: ['Dm', 'Em', 'F', 'G'], drums: 'pre', arp: true, pad: true, bass: 'eighths',
      lead: ['D5:2 F5:2 A5:4 F5:2 D5:2 A4:4', 'E5:2 G5:2 B5:4 G5:2 E5:2 B4:4', 'F5:2 A5:2 C6:4 A5:2 F5:2 C5:4', 'D5:2 G5:2 B5:2 D6:2 B5:2 G5:2 D5:4'] },
    { name: 'chorus', chords: ['F', 'G', 'C', 'Am', 'F', 'G', 'E', 'Am'], drums: 'chorus', arp: true, pad: true, bass: 'octave', double: true, crash: true,
      lead: [
        'C6:4 A5:2 C6:2 A5:4 G5:4', 'B5:4 G5:2 B5:2 D6:6 -:2', 'E6:4 D6:2 C6:2 G5:4 E5:4', 'A5:6 G5:2 E5:4 C5:4',
        'C6:4 A5:2 C6:2 D6:4 C6:4', 'B5:2 C6:2 D6:4 G6:4 F6:2 E6:2', 'E6:4 D6:2 B5:2 G#5:4 E5:4', 'A5:12 -:4',
      ] },
    { name: 'bridge', chords: ['F', 'G', 'Em', 'Am'], drums: 'bridge', pad: true, bass: 'long', soft: true,
      lead: ['A5:8 C6:8', 'B5:8 D6:8', 'G5:8 B5:4 E6:4', 'E6:4 C6:4 A5:4 E5:4'] },
    { name: 'outro', chords: ['F', 'G', 'E', 'Am'], drums: 'chorus', arp: true, pad: true, bass: 'octave', double: true, crash: true,
      lead: ['C6:4 A5:2 C6:2 A5:4 G5:4', 'B5:4 G5:2 B5:2 D6:6 -:2', 'E6:4 D6:2 B5:2 G#5:4 B5:4', 'A5:8 E5:4 A4:4'] },
  ],
};
