// BGM。譜面(メロディーとコード)から、伴奏・ベース・ドラムを自動でつけて鳴らす。すべてオリジナルの曲。
//
// 【譜面の書き方】
// bars : [コード, メロディー] を1小節ずつ。メロディーは「音:長さ」を並べる(r は休み)。
//        長さは16分音符いくつ分か。1小節の合計は16(beat:3 の曲は12)。
// lead / comp / bass / drums : 下の INST と BASS / COMP / DRUMS から選ぶ。

const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const QUALITY = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], sus: [0, 5, 7], dim: [0, 3, 6] };
const midi = (s) => { const m = /^([a-g])([#b]?)(\d)$/.exec(s); return SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] ? -1 : 0) + (Number(m[3]) + 1) * 12; };
const chordOf = (s) => { const m = /^([A-G])([#b]?)(.*)$/.exec(s); return { root: (SEMI[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] ? 11 : 0)) % 12, tones: QUALITY[m[3]] }; };
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

// 音色。osc: [波形, 高さの倍率, 音量, 減る速さ(秒)]。sustain 0 なら、はじいて消える音
const INST = {
  whistle: { osc: [['triangle', 1, 0.8], ['sine', 2, 0.18], ['square', 1, 0.07]], attack: 0.015, release: 0.07, vibrato: 5, cut: 5000, vol: 0.2, echo: 0.3 },
  brass: { osc: [['sawtooth', 1, 0.5], ['sawtooth', 1.005, 0.4], ['square', 0.5, 0.12]], attack: 0.02, release: 0.07, cut: 2600, vol: 0.13, echo: 0.2 },
  organ: { osc: [['sine', 1, 0.6], ['sine', 2, 0.45], ['sine', 3, 0.22], ['sine', 6, 0.12], ['square', 1, 0.08]], attack: 0.01, release: 0.04, vibrato: 6.5, vol: 0.16, echo: 0.22 },
  pan: { osc: [['sine', 1, 0.8, 0.5], ['sine', 2.01, 0.5, 0.28], ['triangle', 3.02, 0.16, 0.12], ['sine', 4.1, 0.1, 0.08]], attack: 0.003, vol: 0.27, echo: 0.35 },
  sitar: { osc: [['sawtooth', 1, 0.5, 0.5], ['square', 2.004, 0.12, 0.3], ['sawtooth', 1.007, 0.35, 0.4]], attack: 0.004, cut: 2900, bend: 0.35, vol: 0.17, echo: 0.3 },
  bell: { osc: [['sine', 1, 0.7, 0.8], ['sine', 3.98, 0.2, 0.25], ['sine', 2, 0.25, 0.5]], attack: 0.003, vol: 0.17, echo: 0.4 },
  pluck: { osc: [['triangle', 1, 0.8, 0.22], ['square', 1, 0.12, 0.1]], attack: 0.003, vol: 0.09, echo: 0.1 },
  stab: { osc: [['sawtooth', 1, 0.4, 0.16], ['square', 1.003, 0.25, 0.14]], attack: 0.004, cut: 2300, vol: 0.06, echo: 0.1 },
  bass: { osc: [['triangle', 1, 0.9, 0.5], ['square', 1, 0.16, 0.2]], attack: 0.004, cut: 900, vol: 0.3 },
};
// 伴奏とベースの刻み。数字はコードの何番目の音か(ベースの 5 は五度、8 はオクターブ上)
const COMP = {
  offbeat: '..x...x...x...x.', samba: 'x..x..x...x..x..', arp: '0.1.2.1.0.1.2.1.', roll: '0121012101210121', waltz: '..x..x..x..x', march: '....x.......x...', desert: '..x..xx...x..x..', none: '',
};
const BASS = {
  drive: '1.1.1.1.1.1.5.8.', bounce: '1...5...1...5.8.', samba: '1..15...1..15.8.', waltz: '1..5..1..5..', desert: '1.....1.8...1...', slow: '1.......5.......', gallop: '1.118.111.118.11',
};
const DRUMS = {
  rock: { k: 'x...x...x..xx...', s: '....x.......x...', h: 'x.xxx.x.x.xxx.x.' },
  samba: { k: 'x..xx..xx..xx..x', s: '..x..x....x..x..', h: 'xxxxxxxxxxxxxxxx', rim: 1 },
  waltz: { k: 'x.....x.....', s: '...x.....x..', h: 'x.xx.xx.xx.x' },
  desert: { k: 'x.....x.x.......', s: '....x......xx...', h: 'x.x.xxx.x.x.x.xx', rim: 1 },
  light: { k: 'x.......x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', rim: 1 },
  star: { k: 'x...x...x...x...', s: '....x.......x.xx', h: 'x.x.x.x.x.x.x.x.' },
};

export const SONGS = {
  menu: {
    bpm: 118, lead: 'bell', comp: 'offbeat', compInst: 'pluck', bass: 'bounce', drums: 'light', order: 'ABAC',
    A: [['C', 'g5:3 e5:3 g5:2 c6:4 r:4'], ['Am', 'b5:3 a5:3 e5:2 a5:4 r:4'], ['F', 'a5:3 f5:3 a5:2 c6:3 d6:3 c6:2'], ['G', 'b5:4 g5:4 d5:4 r:4']],
    B: [['C', 'g5:3 e5:3 g5:2 c6:4 r:4'], ['Em', 'b5:3 g5:3 b5:2 e6:4 r:4'], ['F', 'd6:3 c6:3 a5:2 f5:4 a5:4'], ['G', 'g5:6 a5:2 b5:4 r:4']],
    C: [['F', 'a5:2 c6:2 f6:4 e6:2 c6:2 a5:4'], ['Em', 'g5:2 b5:2 e6:4 d6:2 b5:2 g5:4'], ['Dm', 'f5:2 a5:2 d6:4 c6:2 a5:2 f5:4'], ['G', 'g5:4 a5:4 b5:4 d6:4']],
  },
  meadow: {
    bpm: 152, lead: 'whistle', comp: 'offbeat', compInst: 'stab', bass: 'drive', drums: 'rock', order: 'ABAC',
    A: [['G', 'd5:2 g5:2 b5:4 a5:2 g5:2 d5:4'], ['C', 'e5:2 g5:2 c6:4 b5:2 g5:2 e5:4'], ['D', 'f#5:2 a5:2 d6:3 c6:1 b5:2 a5:2 f#5:4'], ['G', 'g5:6 r:2 d5:2 e5:2 f#5:2 g5:2'],
      ['Em', 'b5:4 g5:2 e5:4 g5:2 b5:4'], ['C', 'a5:2 g5:2 e5:4 c5:2 e5:2 g5:4'], ['D', 'a5:4 r:2 a5:2 b5:2 a5:2 g5:2 f#5:2'], ['G', 'g5:8 r:8']],
    B: [['C', 'e6:4 d6:2 c6:4 g5:2 c6:4'], ['D', 'd6:4 c6:2 a5:4 f#5:2 a5:4'], ['Bm', 'b5:3 d6:3 f#6:4 e6:2 d6:4'], ['Em', 'e6:6 r:2 b5:4 e6:4'],
      ['C', 'g5:2 c6:2 e6:4 d6:2 c6:2 g5:4'], ['G', 'b5:2 d6:2 g6:4 f#6:2 d6:2 b5:4'], ['Am', 'c6:4 b5:2 a5:4 e5:2 a5:4'], ['D', 'd6:4 a5:4 f#5:4 a5:4']],
    C: [['Em', 'e5:1 r:1 e5:1 r:1 g5:2 b5:4 a5:2 g5:4'], ['Bm', 'd5:1 r:1 d5:1 r:1 f#5:2 b5:4 a5:2 f#5:4'], ['C', 'e5:2 g5:2 c6:2 e6:6 d6:2 c6:2'], ['G', 'd6:8 b5:4 g5:4'],
      ['Em', 'e6:1 r:1 e6:1 r:1 d6:2 b5:4 g5:2 b5:4'], ['A7', 'c#6:4 a5:2 e5:4 a5:2 c#6:4'], ['D', 'd6:2 c6:2 b5:2 a5:2 f#5:2 a5:2 d6:4'], ['D7', 'c6:4 a5:4 f#5:4 d5:4']],
  },
  harbour: {
    bpm: 132, lead: 'pan', comp: 'samba', compInst: 'pluck', bass: 'samba', drums: 'samba', order: 'AABC',
    A: [['D', 'a5:3 f#5:3 a5:2 d6:3 a5:3 f#5:2'], ['G', 'b5:3 g5:3 b5:2 d6:6 r:2'], ['Em', 'g5:3 b5:3 e6:2 d6:3 b5:3 g5:2'], ['A7', 'c#6:3 a5:3 e5:2 a5:6 r:2'],
      ['D', 'f#6:3 e6:3 d6:2 a5:3 d6:3 e6:2'], ['Bm', 'f#6:3 d6:3 b5:2 f#5:6 r:2'], ['Em', 'g5:2 a5:2 b5:2 d6:4 b5:2 a5:2 g5:2'], ['A7', 'e5:3 g5:3 c#6:2 a5:4 r:4']],
    B: [['G', 'd6:3 b5:3 d6:2 g6:4 f#6:2 e6:2'], ['D', 'f#6:3 d6:3 a5:2 d6:6 r:2'], ['Em', 'e6:3 b5:3 e6:2 g6:4 f#6:2 e6:2'], ['Bm', 'd6:3 b5:3 f#5:2 b5:6 r:2'],
      ['G', 'b5:2 r:1 b5:2 r:1 d6:2 g6:4 e6:4'], ['D', 'a5:2 r:1 a5:2 r:1 d6:2 f#6:4 d6:4'], ['E7', 'g#5:3 b5:3 e6:2 d6:3 b5:3 g#5:2'], ['A7', 'a5:2 c#6:2 e6:2 g6:4 e6:2 c#6:2 a5:2']],
    C: [['Bm', 'd6:2 r:2 d6:2 c#6:2 b5:4 f#5:4'], ['F#m', 'c#6:2 r:2 c#6:2 b5:2 a5:4 f#5:4'], ['G', 'b5:2 r:2 b5:2 a5:2 g5:4 b5:4'], ['D', 'a5:6 r:2 f#5:3 a5:3 d6:2'],
      ['Em', 'e6:2 r:2 e6:2 d6:2 b5:4 g5:4'], ['F#m', 'f#6:2 r:2 e6:2 c#6:2 a5:4 c#6:4'], ['G', 'd6:3 e6:3 d6:2 b5:4 g5:4'], ['A7', 'a5:3 c#6:3 e6:2 a6:4 r:4']],
  },
  park: {
    bpm: 156, beat: 3, lead: 'organ', comp: 'waltz', compInst: 'pluck', bass: 'waltz', drums: 'waltz', order: 'ABAC',
    A: [['F', 'c6:2 a5:1 f5:2 a5:1 c6:3 f6:3'], ['Dm', 'e6:2 d6:1 a5:2 d6:1 f6:3 d6:3'], ['Bb', 'd6:2 bb5:1 f5:2 bb5:1 d6:2 e6:1 f6:3'], ['C7', 'e6:3 c6:3 g5:3 r:3'],
      ['F', 'a5:1 bb5:1 c6:1 f6:3 c6:2 a5:1 f5:3'], ['D7', 'f#5:1 a5:1 c6:1 d6:3 c6:2 a5:1 f#5:3'], ['Gm', 'g5:2 bb5:1 d6:3 c6:2 bb5:1 a5:3'], ['C7', 'g5:2 e5:1 g5:2 bb5:1 c6:3 r:3']],
    B: [['Bb', 'f6:3 d6:2 f6:1 bb6:3 f6:3'], ['F', 'f6:3 c6:2 f6:1 a6:3 f6:3'], ['Gm', 'g6:2 f6:1 d6:2 bb5:1 g5:3 bb5:3'], ['F', 'a5:2 c6:1 f6:6 r:3'],
      ['Bb', 'd6:3 bb5:2 d6:1 f6:3 d6:3'], ['Am', 'c6:3 a5:2 c6:1 e6:3 c6:3'], ['G7', 'b5:2 d6:1 g6:3 f6:2 d6:1 b5:3'], ['C7', 'c6:2 e6:1 g6:2 e6:1 c6:3 bb5:3']],
    C: [['Dm', 'a5:1 d6:1 a5:1 f6:3 e6:2 d6:1 a5:3'], ['A7', 'g5:1 c#6:1 g5:1 e6:3 d6:2 c#6:1 a5:3'], ['Dm', 'a5:1 d6:1 f6:1 a6:3 g6:2 f6:1 d6:3'], ['F', 'c6:3 a5:3 f5:3 r:3'],
      ['Bb', 'bb5:1 d6:1 f6:1 bb6:3 a6:2 f6:1 d6:3'], ['F', 'a5:1 c6:1 f6:1 a6:3 f6:2 c6:1 a5:3'], ['Gm', 'g5:2 a5:1 bb5:2 c6:1 d6:3 bb5:3'], ['C7', 'c6:2 d6:1 e6:2 g6:1 c7:3 r:3']],
  },
  desert: {
    bpm: 144, lead: 'sitar', comp: 'desert', compInst: 'pluck', bass: 'desert', drums: 'desert', order: 'AABC',
    A: [['E', 'e5:4 f5:2 g#5:2 a5:2 g#5:2 f5:2 e5:2'], ['E', 'b5:4 c6:2 b5:2 a5:2 g#5:2 b5:4'], ['F', 'c6:3 b5:1 a5:2 c6:4 a5:2 f5:4'], ['E', 'g#5:2 a5:1 g#5:1 f5:2 e5:6 r:4'],
      ['E', 'e6:4 d6:2 b5:2 c6:2 b5:2 a5:2 g#5:2'], ['Am', 'a5:4 c6:2 e6:4 c6:2 a5:4'], ['Dm', 'd6:2 c6:2 a5:2 f5:4 a5:2 d6:4'], ['E', 'b5:2 c6:1 b5:1 g#5:2 e5:6 r:4']],
    B: [['Am', 'e6:6 d6:2 c6:2 b5:2 a5:4'], ['G', 'd6:6 c6:2 b5:2 a5:2 g5:4'], ['F', 'c6:6 b5:2 a5:2 g5:2 f5:4'], ['E', 'e5:2 g#5:2 b5:2 e6:6 r:4'],
      ['Am', 'a5:2 r:1 a5:1 c6:2 e6:4 d6:2 c6:4'], ['G', 'g5:2 r:1 g5:1 b5:2 d6:4 c6:2 b5:4'], ['F', 'f5:2 a5:2 c6:2 f6:4 e6:2 c6:4'], ['E', 'b5:3 c6:1 b5:2 g#5:4 f5:2 e5:4']],
    C: [['E', 'e5:2 e5:1 r:1 e5:2 f5:4 e5:2 g#5:4'], ['F', 'f5:2 f5:1 r:1 f5:2 g5:4 f5:2 a5:4'], ['E', 'e6:2 d6:1 c6:1 b5:2 c6:2 b5:1 a5:1 g#5:2 b5:4'], ['E', 'e5:8 r:8'],
      ['Dm', 'f5:2 a5:2 d6:4 f6:2 e6:2 d6:4'], ['Am', 'e5:2 a5:2 c6:4 e6:2 d6:2 c6:4'], ['F', 'a5:2 c6:2 f6:2 e6:2 c6:2 a5:2 f5:4'], ['E', 'g#5:2 b5:2 d6:2 e6:6 r:4']],
  },
  snow: {
    bpm: 138, lead: 'bell', comp: 'arp', compInst: 'pluck', bass: 'bounce', drums: 'light', order: 'AABC',
    A: [['A', 'e6:2 c#6:2 a5:4 e6:2 f#6:2 e6:4'], ['E', 'd6:2 b5:2 g#5:4 b5:2 d6:2 e6:4'], ['F#m', 'c#6:2 a5:2 f#5:4 a5:2 c#6:2 f#6:4'], ['D', 'e6:2 d6:2 a5:4 f#5:4 r:4'],
      ['D', 'f#6:4 e6:2 d6:2 a5:4 d6:4'], ['A', 'e6:4 c#6:2 a5:2 e5:4 a5:4'], ['Bm', 'd6:2 c#6:2 b5:2 d6:2 f#6:4 d6:4'], ['E', 'e6:6 d6:2 b5:4 g#5:4']],
    B: [['F#m', 'a5:3 c#6:3 f#6:2 e6:4 c#6:4'], ['C#m', 'g#5:3 c#6:3 e6:2 d#6:4 c#6:4'], ['D', 'f#5:3 a5:3 d6:2 c#6:4 a5:4'], ['A', 'e5:3 a5:3 c#6:2 b5:4 a5:4'],
      ['Bm', 'b5:2 d6:2 f#6:4 g6:2 f#6:2 d6:4'], ['F#m', 'a5:2 c#6:2 f#6:4 g#6:2 f#6:2 c#6:4'], ['B7', 'd#6:4 b5:2 f#5:2 a5:4 b5:4'], ['E7', 'g#5:2 b5:2 d6:2 e6:6 r:4']],
    C: [['D', 'a6:4 f#6:4 d6:4 f#6:4'], ['E', 'g#6:4 e6:4 b5:4 e6:4'], ['C#m', 'e6:4 c#6:4 g#5:4 c#6:4'], ['F#m', 'f#6:6 e6:2 c#6:4 a5:4'],
      ['D', 'd6:2 f#6:2 a6:4 f#6:2 d6:2 a5:4'], ['A', 'c#6:2 e6:2 a6:4 e6:2 c#6:2 a5:4'], ['E', 'b5:2 c#6:2 d6:2 e6:2 f#6:2 e6:2 g#6:4'], ['A', 'a6:8 r:8']],
  },
  neon: {
    bpm: 146, lead: 'brass', comp: 'samba', compInst: 'stab', bass: 'gallop', drums: 'star', order: 'AABC',
    A: [['F#m', 'c#6:3 a5:3 c#6:2 f#6:2 e6:2 c#6:4'], ['D', 'd6:3 a5:3 d6:2 f#6:2 e6:2 d6:4'], ['E', 'b5:3 g#5:3 b5:2 e6:2 d6:2 b5:4'], ['F#m', 'a5:2 g#5:2 f#5:4 r:2 f#5:2 a5:2 b5:2'],
      ['F#m', 'c#6:3 a5:3 c#6:2 f#6:2 g#6:2 a6:4'], ['D', 'f#6:3 d6:3 a5:2 d6:4 f#6:4'], ['E', 'g#6:2 f#6:2 e6:2 b5:2 e6:4 g#6:4'], ['F#m', 'f#6:8 r:8']],
    B: [['Bm', 'd6:2 r:2 d6:2 f#6:2 d6:4 b5:4'], ['E', 'e6:2 r:2 e6:2 g#6:2 e6:4 b5:4'], ['A', 'c#6:2 r:2 c#6:2 e6:2 a6:4 e6:4'], ['F#m', 'f#6:3 e6:3 c#6:2 a5:8'],
      ['Bm', 'b5:2 d6:2 f#6:2 b6:2 a6:4 f#6:4'], ['C#7', 'g#6:2 f6:2 c#6:2 g#5:2 b5:4 c#6:4'], ['D', 'a5:3 d6:3 f#6:2 e6:4 d6:4'], ['C#7', 'c#6:3 f6:3 g#6:2 b6:4 g#6:4']],
    C: [['D', 'f#6:6 e6:2 d6:4 a5:4'], ['E', 'g#6:6 f#6:2 e6:4 b5:4'], ['C#m', 'e6:6 d#6:2 c#6:4 g#5:4'], ['F#m', 'a5:2 c#6:2 f#6:2 a6:2 g#6:4 f#6:4'],
      ['D', 'd6:1 r:1 d6:1 r:1 f#6:2 a6:4 f#6:2 d6:4'], ['E', 'e6:1 r:1 e6:1 r:1 g#6:2 b6:4 g#6:2 e6:4'], ['F#m', 'a6:4 g#6:2 f#6:4 c#6:2 f#6:4'], ['C#7', 'f6:4 g#6:4 c#6:4 r:4']],
  },
  highland: {
    bpm: 148, beat: 3, lead: 'whistle', comp: 'waltz', compInst: 'pluck', bass: 'waltz', drums: 'waltz', order: 'AABC',
    A: [['D', 'a5:1 d6:1 f#6:1 a6:2 f#6:1 d6:2 f#6:1 a5:3'], ['G', 'b5:1 d6:1 g6:1 b6:2 g6:1 d6:2 b5:1 g5:3'], ['D', 'f#6:2 e6:1 d6:2 a5:1 d6:2 e6:1 f#6:3'], ['A', 'e6:2 c#6:1 a5:2 c#6:1 e6:3 r:3'],
      ['Bm', 'd6:1 f#6:1 b6:1 a6:2 f#6:1 d6:2 b5:1 f#5:3'], ['G', 'g5:1 b5:1 d6:1 g6:2 f#6:1 e6:2 d6:1 b5:3'], ['A', 'c#6:2 e6:1 a6:2 g6:1 e6:2 c#6:1 a5:3'], ['D', 'd6:6 r:6']],
    B: [['G', 'd6:3 g6:2 f#6:1 g6:3 b6:3'], ['D', 'a6:3 f#6:2 d6:1 a5:3 d6:3'], ['Em', 'e6:2 g6:1 b6:2 a6:1 g6:2 f#6:1 e6:3'], ['A', 'c#6:2 e6:1 a6:6 r:3'],
      ['G', 'b5:3 d6:2 b5:1 g6:3 d6:3'], ['F#m', 'a5:3 c#6:2 a5:1 f#6:3 c#6:3'], ['Em', 'g5:2 b5:1 e6:2 g6:1 f#6:2 e6:1 b5:3'], ['A7', 'a5:2 c#6:1 e6:2 g6:1 e6:3 c#6:3']],
    C: [['Bm', 'f#6:2 r:1 f#6:2 e6:1 d6:3 b5:3'], ['A', 'e6:2 r:1 e6:2 d6:1 c#6:3 a5:3'], ['G', 'd6:2 r:1 d6:2 c#6:1 b5:3 g5:3'], ['D', 'a5:2 d6:1 f#6:2 a6:1 f#6:3 d6:3'],
      ['G', 'g6:2 f#6:1 g6:2 a6:1 b6:3 g6:3'], ['D', 'f#6:2 e6:1 f#6:2 g6:1 a6:3 f#6:3'], ['Em', 'e6:2 f#6:1 g6:2 f#6:1 e6:2 d6:1 b5:3'], ['A', 'c#6:3 e6:3 a5:6']],
  },
  volcano: {
    bpm: 164, lead: 'brass', comp: 'desert', compInst: 'stab', bass: 'gallop', drums: 'rock', order: 'AABC',
    A: [['Em', 'e5:2 g5:2 b5:4 a#5:2 b5:2 g5:4'], ['Em', 'e6:4 d6:2 b5:2 g5:4 b5:4'], ['C', 'c6:4 g5:2 e5:2 g5:4 c6:4'], ['B7', 'b5:2 a5:2 f#5:2 d#5:2 f#5:4 b5:4'],
      ['Em', 'e6:2 f#6:2 g6:4 f#6:2 e6:2 b5:4'], ['Am', 'c6:2 e6:2 a6:4 g6:2 e6:2 c6:4'], ['B7', 'd#6:4 f#6:4 a6:4 f#6:4'], ['Em', 'e6:8 r:8']],
    B: [['Am', 'e6:3 c6:3 a5:2 c6:4 e6:4'], ['D', 'f#6:3 d6:3 a5:2 d6:4 f#6:4'], ['G', 'g6:3 d6:3 b5:2 d6:4 g6:4'], ['C', 'e6:4 g6:2 e6:2 c6:4 g5:4'],
      ['Am', 'a5:2 c6:2 e6:2 a6:2 g6:4 e6:4'], ['Em', 'g5:2 b5:2 e6:2 g6:2 f#6:4 e6:4'], ['F', 'c6:3 a5:3 f5:2 a5:4 c6:4'], ['B7', 'b5:2 d#6:2 f#6:4 a6:4 f#6:4']],
    C: [['Em', 'e6:1 r:1 e6:1 r:1 e6:2 g6:4 e6:2 b5:4'], ['F', 'f6:1 r:1 f6:1 r:1 f6:2 a6:4 f6:2 c6:4'], ['Em', 'e6:1 r:1 e6:1 r:1 e6:2 b6:4 g6:2 e6:4'], ['D', 'd6:4 f#6:4 a6:4 f#6:4'],
      ['C', 'g6:6 e6:2 c6:4 e6:4'], ['D', 'a6:6 f#6:2 d6:4 f#6:4'], ['Em', 'b6:4 g6:4 e6:4 b5:4'], ['B7', 'd#6:2 f#6:2 b6:4 a6:2 f#6:2 d#6:4']],
  },
  dawn: {
    bpm: 128, lead: 'whistle', comp: 'arp', compInst: 'pluck', bass: 'bounce', drums: 'light', order: 'AABC',
    A: [['E', 'b5:6 g#5:2 b5:4 e6:4'], ['A', 'c#6:4 b5:2 a5:2 e5:4 a5:4'], ['F#m', 'a5:3 c#6:3 f#6:2 e6:4 c#6:4'], ['B', 'd#6:6 c#6:2 b5:4 r:4'],
      ['C#m', 'e6:4 d#6:2 c#6:2 g#5:4 c#6:4'], ['A', 'c#6:3 e6:3 a6:2 g#6:4 e6:4'], ['B7', 'f#6:4 d#6:2 b5:2 a5:4 b5:4'], ['E', 'g#5:4 b5:4 e6:6 r:2']],
    B: [['A', 'e6:3 c#6:3 a5:2 e6:4 f#6:4'], ['E', 'g#6:3 e6:3 b5:2 g#5:4 b5:4'], ['F#m', 'f#6:3 c#6:3 a5:2 f#6:4 a6:4'], ['C#m', 'g#6:6 e6:2 c#6:4 r:4'],
      ['A', 'a5:2 c#6:2 e6:4 f#6:2 e6:2 c#6:4'], ['E', 'b5:2 e6:2 g#6:4 f#6:2 e6:2 b5:4'], ['F#7', 'a#5:4 c#6:4 e6:4 f#6:4'], ['B7', 'd#6:4 f#6:4 a6:4 r:4']],
    C: [['C#m', 'g#6:2 r:2 g#6:2 f#6:2 e6:4 c#6:4'], ['G#m', 'd#6:2 r:2 d#6:2 e6:2 d#6:4 b5:4'], ['A', 'c#6:2 r:2 c#6:2 e6:2 a6:4 e6:4'], ['E', 'g#6:8 e6:4 b5:4'],
      ['F#m', 'a5:2 c#6:2 f#6:4 a6:2 f#6:2 c#6:4'], ['G#m', 'b5:2 d#6:2 g#6:4 b6:2 g#6:2 d#6:4'], ['A', 'a6:4 g#6:2 f#6:2 e6:4 c#6:4'], ['B', 'b5:3 d#6:3 f#6:2 b6:4 r:4']],
  },
  ruins: {
    bpm: 150, lead: 'sitar', comp: 'offbeat', compInst: 'stab', bass: 'desert', drums: 'desert', order: 'AABC',
    A: [['Dm', 'a5:3 a5:1 d6:4 c#6:2 d6:2 e6:4'], ['Dm', 'f6:4 e6:2 d6:2 c#6:2 d6:2 a5:4'], ['Bb', 'bb5:3 bb5:1 d6:4 f6:2 e6:2 d6:4'], ['A7', 'c#6:2 e6:2 g6:4 e6:2 c#6:2 a5:4'],
      ['Gm', 'g5:3 bb5:1 d6:4 g6:2 f6:2 d6:4'], ['Dm', 'f6:2 e6:2 d6:4 a5:2 d6:2 f6:4'], ['A7', 'e6:3 f6:1 e6:2 c#6:4 bb5:2 a5:4'], ['Dm', 'd6:8 r:8']],
    B: [['F', 'c6:3 a5:3 c6:2 f6:6 r:2'], ['C', 'e6:3 c6:3 g5:2 c6:6 r:2'], ['Gm', 'd6:3 bb5:3 d6:2 g6:4 f6:4'], ['A', 'e6:3 c#6:3 a5:2 e6:6 r:2'],
      ['Bb', 'f6:2 d6:2 bb5:4 d6:2 f6:2 bb6:4'], ['C', 'g6:2 e6:2 c6:4 e6:2 g6:2 c7:4'], ['Dm', 'a6:3 f6:3 d6:2 f6:4 a6:4'], ['A7', 'g6:4 e6:4 c#6:4 a5:4']],
    C: [['Dm', 'd6:1 r:1 d6:1 r:1 d6:2 e6:1 f6:1 e6:2 d6:2 a5:4'], ['Eb', 'eb6:1 r:1 eb6:1 r:1 eb6:2 f6:1 g6:1 f6:2 eb6:2 bb5:4'], ['Dm', 'f6:2 a6:4 f6:2 d6:2 f6:2 a5:4'], ['A7', 'g6:2 e6:4 c#6:2 e6:2 g6:2 a5:4'],
      ['Gm', 'bb5:2 d6:2 g6:4 bb6:4 g6:4'], ['Dm', 'a5:2 d6:2 f6:4 a6:4 f6:4'], ['Eb', 'g6:4 eb6:2 bb5:4 eb6:2 g6:4'], ['A7', 'e6:2 g6:2 bb6:2 a6:6 r:4']],
  },
  aurora: {
    bpm: 134, lead: 'pan', comp: 'roll', compInst: 'pluck', bass: 'bounce', drums: 'star', order: 'AABC',
    A: [['Em', 'b5:4 e6:4 g6:6 f#6:2'], ['C', 'e6:4 g5:4 c6:6 e6:2'], ['G', 'd6:4 b5:4 g5:6 b5:2'], ['D', 'a5:4 d6:4 f#6:6 e6:2'],
      ['Em', 'g6:4 f#6:2 e6:2 b5:4 e6:4'], ['C', 'c6:4 e6:2 g6:2 e6:4 c6:4'], ['Am', 'a5:3 c6:3 e6:2 a6:4 g6:4'], ['B', 'f#6:6 d#6:2 b5:4 r:4']],
    B: [['C', 'g6:3 e6:3 c6:2 e6:4 g6:4'], ['D', 'a6:3 f#6:3 d6:2 f#6:4 a6:4'], ['Bm', 'f#6:3 d6:3 b5:2 d6:4 f#6:4'], ['Em', 'g6:6 f#6:2 e6:4 b5:4'],
      ['C', 'e6:2 g6:2 e6:2 c6:2 g5:4 c6:4'], ['G', 'd6:2 g6:2 d6:2 b5:2 g5:4 b5:4'], ['Am', 'c6:2 e6:2 a6:4 e6:2 c6:2 a5:4'], ['B7', 'd#6:2 f#6:2 a6:4 f#6:4 b5:4']],
    C: [['G', 'b6:4 g6:4 d6:4 g6:4'], ['D', 'a6:4 f#6:4 d6:4 a5:4'], ['Em', 'g6:4 e6:4 b5:4 e6:4'], ['C', 'e6:4 c6:4 g5:4 c6:4'],
      ['G', 'd6:2 e6:2 g6:4 b6:4 g6:4'], ['D', 'f#6:2 g6:2 a6:4 f#6:4 d6:4'], ['C', 'e6:3 g6:3 c7:2 b6:4 g6:4'], ['B7', 'a6:4 f#6:4 d#6:4 b5:4']],
  },
  sky: {
    bpm: 156, lead: 'whistle', comp: 'offbeat', compInst: 'pluck', bass: 'drive', drums: 'rock', order: 'AABC',
    A: [['F', 'c6:4 f6:2 a6:6 g6:2 f6:2'], ['C', 'e6:4 g6:2 e6:4 c6:2 g5:4'], ['Dm', 'a5:4 d6:2 f6:6 e6:2 d6:2'], ['Bb', 'd6:4 f6:2 d6:4 bb5:2 f5:4'],
      ['F', 'a5:2 c6:2 f6:2 g6:2 a6:4 f6:4'], ['C', 'g6:2 e6:2 c6:4 e6:2 g6:2 c7:4'], ['Bb', 'bb6:4 a6:2 f6:4 d6:2 f6:4'], ['C', 'g6:8 e6:4 r:4']],
    B: [['Dm', 'f6:3 e6:3 d6:2 a5:4 d6:4'], ['Am', 'e6:3 c6:3 a5:2 e5:4 a5:4'], ['Bb', 'd6:3 bb5:3 d6:2 f6:4 bb6:4'], ['F', 'a6:6 g6:2 f6:4 c6:4'],
      ['Gm', 'bb5:2 d6:2 g6:4 f6:2 d6:2 bb5:4'], ['Dm', 'a5:2 d6:2 f6:4 e6:2 d6:2 a5:4'], ['G7', 'b5:4 d6:2 f6:2 g6:4 b6:4'], ['C7', 'bb6:2 g6:2 e6:4 c6:4 r:4']],
    C: [['Bb', 'f6:2 bb6:4 a6:2 g6:2 f6:2 d6:4'], ['C', 'g6:2 c7:4 bb6:2 a6:2 g6:2 e6:4'], ['Am', 'e6:2 a6:4 g6:2 e6:2 c6:2 a5:4'], ['Dm', 'd6:2 f6:4 a6:2 f6:2 d6:2 a5:4'],
      ['Bb', 'd6:4 f6:4 bb6:4 f6:4'], ['C', 'e6:4 g6:4 c7:4 g6:4'], ['F', 'a6:2 f6:2 c6:2 f6:2 a6:4 c7:4'], ['C7', 'bb6:4 g6:4 e6:4 c6:4']],
  },
  highway: {
    bpm: 154, lead: 'whistle', comp: 'samba', compInst: 'stab', bass: 'drive', drums: 'rock', order: 'AABC',
    A: [['Am', 'e6:3 c6:3 a5:2 c6:2 d6:2 e6:4'], ['F', 'c6:3 a5:3 f5:2 a5:4 c6:4'], ['G', 'd6:3 b5:3 g5:2 b5:2 c6:2 d6:4'], ['Em', 'b5:3 g5:3 e5:2 g5:4 b5:4'],
      ['F', 'a5:2 c6:2 f6:4 e6:2 c6:2 a5:4'], ['G', 'b5:2 d6:2 g6:4 f6:2 d6:2 b5:4'], ['Am', 'e6:4 a6:4 g6:2 e6:2 c6:4'], ['E7', 'g#5:3 b5:3 d6:2 e6:4 r:4']],
    B: [['Dm', 'f6:4 e6:2 d6:4 a5:2 d6:4'], ['G', 'g6:4 f6:2 d6:4 b5:2 d6:4'], ['C', 'e6:4 g6:2 e6:4 c6:2 g5:4'], ['F', 'a5:4 c6:2 f6:4 c6:2 a5:4'],
      ['Dm', 'd6:2 f6:2 a6:4 f6:4 d6:4'], ['Am', 'c6:2 e6:2 a6:4 e6:4 c6:4'], ['B7', 'b5:3 d#6:3 f#6:2 a6:4 f#6:4'], ['E7', 'g#6:4 e6:4 d6:4 b5:4']],
    C: [['F', 'a6:6 g6:2 f6:4 c6:4'], ['G', 'b6:6 a6:2 g6:4 d6:4'], ['Am', 'c7:4 b6:2 a6:2 e6:4 a6:4'], ['Am', 'g6:2 e6:2 c6:2 a5:2 c6:4 e6:4'],
      ['F', 'f6:2 a6:2 f6:2 c6:2 a5:4 c6:4'], ['G', 'g6:2 b6:2 g6:2 d6:2 b5:4 d6:4'], ['C', 'e6:2 g6:2 c7:4 g6:4 e6:4'], ['E7', 'd6:4 e6:4 g#6:4 b6:4']],
  },
  coaster: {
    bpm: 170, beat: 3, lead: 'organ', comp: 'waltz', compInst: 'stab', bass: 'waltz', drums: 'waltz', order: 'AABC',
    A: [['Gm', 'd6:1 bb5:1 g5:1 d6:2 eb6:1 d6:3 bb5:3'], ['Cm', 'eb6:1 c6:1 g5:1 eb6:2 f6:1 eb6:3 c6:3'], ['D7', 'f#6:1 d6:1 a5:1 f#6:2 g6:1 a6:3 f#6:3'], ['Gm', 'g6:3 d6:2 bb5:1 g5:3 r:3'],
      ['Eb', 'bb5:1 eb6:1 g6:1 bb6:3 g6:2 eb6:1 bb5:3'], ['Bb', 'bb5:1 d6:1 f6:1 bb6:3 f6:2 d6:1 bb5:3'], ['Cm', 'c6:2 eb6:1 g6:2 f6:1 eb6:3 c6:3'], ['D7', 'd6:2 f#6:1 a6:2 c7:1 a6:3 f#6:3']],
    B: [['Bb', 'f6:3 bb6:2 a6:1 bb6:3 f6:3'], ['F', 'c6:3 f6:2 e6:1 f6:3 a6:3'], ['Gm', 'g6:2 a6:1 bb6:2 a6:1 g6:3 d6:3'], ['Eb', 'eb6:3 g6:2 f6:1 eb6:3 bb5:3'],
      ['Bb', 'd6:2 f6:1 bb6:2 f6:1 d6:3 bb5:3'], ['F', 'c6:2 f6:1 a6:2 f6:1 c6:3 a5:3'], ['Cm', 'g6:3 eb6:3 c6:3 eb6:3'], ['D7', 'd6:3 f#6:3 a6:3 r:3']],
    C: [['Eb', 'g6:1 f6:1 eb6:1 bb5:3 eb6:3 g6:3'], ['F', 'a6:1 g6:1 f6:1 c6:3 f6:3 a6:3'], ['Bb', 'bb6:2 a6:1 bb6:3 f6:3 d6:3'], ['Gm', 'd6:2 c#6:1 d6:3 g6:3 bb6:3'],
      ['Cm', 'c7:1 bb6:1 g6:1 eb6:3 g6:3 c6:3'], ['Gm', 'bb6:1 a6:1 g6:1 d6:3 g6:3 bb5:3'], ['A7', 'c#6:2 e6:1 g6:2 e6:1 a6:3 g6:3'], ['D7', 'f#6:2 a6:1 c7:2 a6:1 f#6:3 d6:3']],
  },
  castle: {
    bpm: 158, lead: 'organ', comp: 'roll', compInst: 'stab', bass: 'gallop', drums: 'rock', order: 'AABC',
    A: [['Cm', 'c6:4 g5:2 c6:2 eb6:4 d6:2 c6:2'], ['Ab', 'c6:4 ab5:2 c6:2 eb6:6 r:2'], ['Fm', 'f6:4 eb6:2 c6:2 ab5:4 c6:4'], ['G7', 'b5:4 d6:2 f6:2 g6:4 f6:4'],
      ['Cm', 'eb6:2 d6:2 c6:4 g6:2 f6:2 eb6:4'], ['Bb', 'd6:2 c6:2 bb5:4 f6:2 eb6:2 d6:4'], ['Ab', 'c6:2 eb6:2 ab6:4 g6:2 eb6:2 c6:4'], ['G7', 'd6:4 b5:4 g5:4 r:4']],
    B: [['Fm', 'ab6:3 f6:3 c6:2 f6:4 ab6:4'], ['Cm', 'g6:3 eb6:3 c6:2 eb6:4 g6:4'], ['Db', 'f6:3 db6:3 ab5:2 db6:4 f6:4'], ['G', 'g6:6 d6:2 b5:4 g5:4'],
      ['Fm', 'c6:2 f6:2 ab6:2 f6:2 c7:4 ab6:4'], ['Cm', 'c6:2 eb6:2 g6:2 eb6:2 c7:4 g6:4'], ['D7', 'f#6:3 a6:3 c7:2 a6:4 f#6:4'], ['G7', 'g6:4 f6:4 d6:4 b5:4']],
    C: [['Cm', 'c6:1 r:1 c6:1 r:1 c6:2 eb6:4 d6:2 c6:4'], ['Db', 'db6:1 r:1 db6:1 r:1 db6:2 f6:4 eb6:2 db6:4'], ['Cm', 'g6:1 r:1 g6:1 r:1 g6:2 c7:4 bb6:2 g6:4'], ['Bb', 'f6:4 d6:4 bb5:4 d6:4'],
      ['Ab', 'eb6:4 c6:2 eb6:2 ab6:4 eb6:4'], ['Bb', 'f6:4 d6:2 f6:2 bb6:4 f6:4'], ['Cm', 'g6:2 eb6:2 c6:2 eb6:2 g6:4 c7:4'], ['G7', 'b6:4 g6:4 f6:4 d6:4']],
  },
  corridor: {
    bpm: 162, lead: 'brass', comp: 'offbeat', compInst: 'pluck', bass: 'gallop', drums: 'rock', order: 'AABC',
    A: [['Bm', 'f#6:4 d6:2 b5:2 f#6:4 e6:2 d6:2'], ['G', 'd6:4 b5:2 g5:2 d6:4 g6:4'], ['A', 'e6:4 c#6:2 a5:2 e6:4 a6:4'], ['F#7', 'c#6:3 e6:3 f#6:2 a#6:4 f#6:4'],
      ['Bm', 'b6:4 a6:2 f#6:2 d6:4 f#6:4'], ['G', 'g6:4 f#6:2 d6:2 b5:4 d6:4'], ['A', 'c#6:2 e6:2 a6:4 g6:2 e6:2 c#6:4'], ['D', 'd6:4 f#6:4 a6:6 r:2']],
    B: [['G', 'b6:6 a6:2 g6:4 d6:4'], ['A', 'a6:6 g6:2 e6:4 c#6:4'], ['D', 'f#6:4 a6:4 d7:4 a6:4'], ['Bm', 'f#6:6 e6:2 d6:4 b5:4'],
      ['G', 'g6:2 b6:2 g6:2 d6:2 b5:4 d6:4'], ['D', 'f#6:2 a6:2 f#6:2 d6:2 a5:4 d6:4'], ['E7', 'e6:3 g#6:3 b6:2 d7:4 b6:4'], ['F#7', 'a#6:4 f#6:4 e6:4 c#6:4']],
    C: [['D', 'a6:3 f#6:3 d6:2 a6:4 b6:4'], ['A', 'c#7:3 a6:3 e6:2 a6:4 e6:4'], ['Bm', 'd7:3 b6:3 f#6:2 b6:4 f#6:4'], ['G', 'g6:4 b6:2 a6:2 g6:4 d6:4'],
      ['D', 'f#6:2 g6:2 a6:4 d6:2 f#6:2 a6:4'], ['A', 'e6:2 f#6:2 a6:4 c#6:2 e6:2 a6:4'], ['G', 'b5:2 d6:2 g6:2 b6:2 a6:4 g6:4'], ['F#7', 'f#6:4 a#6:4 c#7:4 r:4']],
  },
  star: {
    bpm: 178, lead: 'brass', comp: 'roll', compInst: 'pluck', bass: 'gallop', drums: 'star', order: 'A',
    A: [['D', 'd6:2 a5:2 d6:2 f#6:4 e6:2 d6:4'], ['E', 'e6:2 b5:2 e6:2 g#6:4 f#6:2 e6:4'], ['F#m', 'f#6:2 c#6:2 f#6:2 a6:4 g#6:2 f#6:4'], ['E', 'g#6:4 e6:2 b5:4 e6:2 g#6:4']],
  },
  result: {
    bpm: 108, lead: 'bell', comp: 'arp', compInst: 'pluck', bass: 'slow', drums: 'light', order: 'A',
    A: [['F', 'a5:4 c6:4 f6:6 r:2'], ['C', 'e6:4 c6:4 g5:6 r:2'], ['Dm', 'f5:4 a5:4 d6:4 e6:4'], ['Bb', 'd6:4 bb5:4 f5:6 r:2'], ['Gm', 'g5:4 bb5:4 d6:4 f6:4'], ['C', 'e6:6 d6:2 c6:4 g5:4'], ['F', 'a5:4 c6:4 a5:4 f5:4'], ['C7', 'g5:4 bb5:4 c6:6 r:2']],
  },
  podium: {
    bpm: 126, lead: 'brass', comp: 'march', compInst: 'stab', bass: 'bounce', drums: 'rock', order: 'A',
    A: [['Bb', 'f5:3 f5:1 bb5:4 d6:4 f6:4'], ['Eb', 'eb6:3 d6:1 c6:4 bb5:4 g5:4'], ['F', 'a5:3 c6:1 f6:4 eb6:4 c6:4'], ['Bb', 'd6:6 c6:2 bb5:4 r:4'],
      ['Gm', 'd6:3 d6:1 g6:4 f6:4 d6:4'], ['Eb', 'g6:3 f6:1 eb6:4 bb5:4 g5:4'], ['F7', 'a5:4 c6:4 eb6:4 f6:4'], ['Bb', 'bb5:4 f6:4 bb6:4 r:4']],
  },
  // 短い合図
  intro: { bpm: 140, once: true, lead: 'brass', comp: 'offbeat', compInst: 'stab', bass: 'drive', drums: 'rock', order: 'A', A: [['C', 'g5:2 c6:2 e6:4 d6:2 e6:2 g6:4'], ['F', 'f6:3 e6:3 d6:2 c6:4 a5:4'], ['G', 'b5:4 d6:4 g6:8']] },
  final: { bpm: 176, once: true, lead: 'brass', comp: 'none', bass: 'gallop', drums: 'none', order: 'A', A: [['A', 'a5:1 r:1 a5:1 r:1 c#6:2 e6:2 a6:2 g#6:2 a6:4']] },
  win: { bpm: 144, once: true, lead: 'brass', comp: 'offbeat', compInst: 'stab', bass: 'drive', drums: 'rock', order: 'A', A: [['C', 'c6:2 e6:2 g6:4 e6:2 g6:2 c7:4'], ['F', 'a6:4 f6:2 a6:4 f6:2 c6:4'], ['C', 'e6:2 g6:2 c7:12']] },
  lose: { bpm: 112, once: true, lead: 'bell', comp: 'arp', compInst: 'pluck', bass: 'slow', drums: 'none', order: 'A', A: [['Am', 'e6:4 c6:4 a5:4 c6:4'], ['F', 'a5:4 g5:4 f5:8'], ['C', 'e5:4 g5:4 c6:8']] },
};

/** 譜面を、1刻みごとに鳴らす音の一覧に直す */
const ready = new Map();
export function compile(name) {
  if (ready.has(name)) return ready.get(name);
  const S = SONGS[name], per = S.beat === 3 ? 12 : 16, steps = [];
  const bars = [...S.order].flatMap((k) => S[k].map((b, i) => ({ chord: chordOf(b[0]), tune: b[1], fill: i === S[k].length - 1, first: i === 0 })));
  const put = (at, inst, note, len, vel = 1) => (steps[at].notes.push({ inst, note, len, vel }));
  for (let i = 0; i < bars.length * per; i++) steps.push({ notes: [], hits: [] });
  bars.forEach((b, n) => {
    const base = n * per, { root, tones } = b.chord;
    let at = 0;
    for (const t of b.tune.split(' ')) {
      const [p, l] = t.split(':'), len = Number(l);
      if (p !== 'r') put(base + at, S.lead, midi(p), len, at % (per / 4) ? 0.9 : 1);
      at += len;
    }
    if (at !== per) console.warn(`[曲 ${name}] ${n + 1}小節目の長さが ${at} です`);
    const low = 36 + ((root + 3) % 12) - 3, mid = 60 + ((root + 5) % 12) - 5;      // 音域をそろえる
    const comp = COMP[S.comp], bass = BASS[S.bass], drum = DRUMS[S.drums];
    for (let i = 0; i < per; i++) {
      const c = comp[i], g = bass[i];
      if (c === 'x') for (const t of tones) put(base + i, S.compInst, mid + t, 2, 0.8);
      else if (c >= '0') put(base + i, S.compInst, mid + 12 + tones[Number(c)], 2);
      if (g > '0') put(base + i, 'bass', low + { 1: 0, 5: 7, 8: 12 }[g], 2);
      if (!drum) continue;
      const hits = steps[base + i].hits, fill = b.fill && !S.once && i >= per * 0.75;
      if (drum.k[i] === 'x') hits.push('kick');
      if (fill || drum.s[i] === 'x') hits.push(drum.rim && !fill ? 'rim' : 'snare');
      if (drum.h[i] === 'x') hits.push('hat');
      if (b.first && i === 0 && !S.once) hits.push('crash');
    }
  });
  const song = { steps, stepTime: 60 / S.bpm / (S.beat === 3 ? 3 : 4), once: !!S.once };
  ready.set(name, song);
  return song;
}

// ---------- 波形づくり ----------
// 曲は、鳴らす前に1本の波形にしておく。演奏中は再生するだけなので、スマホでも重くならない。
export const RATE = 32000;
const TAU = Math.PI * 2;
/** 角のある波形のざらつきを消す補正(PolyBLEP) */
const blep = (p, d) => (p < d ? (p /= d, p + p - p * p - 1) : p > 1 - d ? (p = (p - 1) / d, p * p + p + p + 1) : 0);
const WAVES = {
  sine: (p) => Math.sin(p * TAU),
  triangle: (p) => 1 - 4 * Math.abs(p - 0.5),
  sawtooth: (p, d) => 2 * p - 1 - blep(p, d),
  square: (p, d) => (p < 0.5 ? 1 : -1) + blep(p, d) - blep((p + 0.5) % 1, d),
};
/** 音の高い所(high なら低い所)をけずる */
function filter(a, freq, q, high = false) {
  const w = (TAU * Math.min(freq, RATE * 0.45)) / RATE, cs = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
  const b1 = (high ? -(1 + cs) : 1 - cs) / a0, b0 = Math.abs(b1) / 2, a1 = (-2 * cs) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i], y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y; a[i] = y;
  }
  return a;
}

function makeNote(I, freq, dur) {
  const pluck = !!I.osc[0][3], hold = dur * 0.92, len = pluck ? Math.max(...I.osc.map((o) => o[3])) * 1.7 : hold + I.release * 2;
  const n = Math.ceil(len * RATE), a = new Float32Array(n);
  for (const [type, ratio, gain, decay] of I.osc) {
    const wave = WAVES[type], step = (freq * ratio) / RATE, fade = decay ? Math.exp(-3 / (decay * RATE)) : 1;
    if (step > 0.45) continue;
    let p = 0, g = gain;
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      let d = step;
      if (I.bend && t < 0.05) d *= 2 ** ((-I.bend * (1 - t / 0.05)) / 12);
      if (I.vibrato && dur > 0.25 && t > 0.12) d *= 1 + 0.008 * Math.min(1, (t - 0.12) / 0.18) * Math.sin(t * I.vibrato * TAU);   // 長い音だけ、後からゆらす
      p += d; if (p >= 1) p -= 1;
      a[i] += wave(p, d) * g;
      g *= fade;
    }
  }
  if (I.cut) filter(a, I.cut, 0.8);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    let e = I.vol * Math.min(1, t / I.attack);
    if (!pluck) e *= (0.75 + 0.25 * Math.exp(-t / 0.12)) * (t > hold ? Math.exp((-(t - hold) * 3) / I.release) : 1);
    a[i] *= e * Math.min(1, (n - i) / 160);
  }
  return a;
}

const HITS = {
  kick: () => drum(0.22, 0.5, 0.2, (t) => 44 + 106 * Math.exp(-t / 0.035)),
  rim: () => drum(0.07, 0.16, 0.06, (t) => 420 + 400 * Math.exp(-t / 0.012)),
  snare: () => filter(filter(burst(0.17, 0.42, 0.15), 900, 0.7, true), 4200, 0.7),
  hat: () => filter(burst(0.06, 0.16, 0.045), 8000, 0.7, true),
  crash: () => filter(burst(0.95, 0.2, 0.9), 5200, 0.7, true),
};
const shape = (len, vol, fade, f) => Float32Array.from({ length: Math.ceil(len * RATE) }, (_, i) => f(i / RATE) * vol * Math.exp((-6.4 * i) / RATE / fade) * Math.min(1, i / 40));
function drum(len, vol, fade, freq) { let p = 0; return shape(len, vol, fade, (t) => Math.sin((p += (freq(t) * TAU) / RATE))); }
const burst = (len, vol, fade) => shape(len, vol, fade, () => Math.random() * 2 - 1);

const rest = () => new Promise((r) => setTimeout(r));
const hits = {};
/** 曲を波形にする。画面が止まらないよう、少しずつ作る。{ data, length(秒), once } */
export async function bake(name, { tempo = 1, shift = 0 } = {}) {
  const song = compile(name), dt = song.stepTime / tempo, span = Math.round(song.steps.length * dt * RATE), total = song.once ? span + RATE : span;
  const dry = new Float32Array(total), wet = new Float32Array(total), notes = new Map();
  let since = performance.now();
  const breathe = async () => { if (performance.now() - since > 5) { await rest(); since = performance.now(); } };
  const mix = (to, a, at, v) => { for (let i = 0, k = at; i < a.length; i++, k++) { if (k >= total) { if (song.once) return; k -= total; } to[k] += a[i] * v; } };   // 終わりからはみ出た分は、曲の頭へ重ねる
  for (let i = 0; i < song.steps.length; i++) {
    const s = song.steps[i], at = Math.round(i * dt * RATE);
    for (const n of s.notes) {
      const key = `${n.inst} ${n.note} ${n.len}`, I = INST[n.inst];
      let a = notes.get(key);
      if (!a) { notes.set(key, (a = makeNote(I, hz(n.note + shift), n.len * dt))); await breathe(); }
      mix(dry, a, at, n.vel);
      if (I.echo) mix(wet, a, at, n.vel * I.echo);
    }
    for (const h of s.hits) mix(dry, (hits[h] ||= HITS[h]()), at, 1);
    if (!(i & 15)) await breathe();
  }
  const back = Math.round(dt * 3 * RATE);                              // やまびこ
  for (let r = 1, v = 0.7; r <= 4; r++, v *= 0.3) { mix(dry, wet, (back * r) % total, v); await breathe(); }
  let peak = 0;
  for (const v of dry) if (Math.abs(v) > peak) peak = Math.abs(v);
  const k = peak > 0.95 ? 0.95 / peak : 1;
  if (k < 1) for (let i = 0; i < total; i++) dry[i] *= k;
  return { data: dry, length: span / RATE, once: song.once };
}
