// ネオンシティ(テーマ: 夜の都市)。書き方の説明は soyokaze.js の先頭にあります。
// ビルの谷間を直角に曲がりながら、光る高架道路へのぼっていく
export default {
  id: 'neon',
  name: 'ネオンシティ',
  theme: 'neon',
  seed: 52,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 0, 18],          // 0 スタート
    [0, 90, 0, 18],          // 1
    [0, 156, 0, 18],          // 2
    [14, 198, 0, 17],          // 3
    [56, 214, 0, 17],          // 4
    [116, 216, 1, 17],          // 5
    [158, 232, 2, 17],          // 6
    [176, 272, 3, 17],          // 7
    [196, 312, 4, 17],          // 8
    [238, 326, 5, 17],          // 9
    [284, 310, 6, 17],          // 10
    [302, 268, 7, 17],          // 11
    [304, 196, 8.5, 17],          // 12
    [304, 116, 10, 16],          // 13
    [288, 72, 10, 16],          // 14
    [246, 56, 10, 16],          // 15
    [170, 54, 10, 16],          // 16
    [80, 54, 10, 16],          // 17
    [0, 54, 10, 16],          // 18
    [-74, 52, 9, 16],          // 19
    [-116, 34, 7, 17],          // 20
    [-132, -8, 5, 17],          // 21
    [-132, -76, 2, 17],          // 22
    [-118, -122, 0.5, 17],          // 23
    [-66, -142, 0, 18],          // 24
    [-14, -124, 0, 18],          // 25
    [0, -76, 0, 18],          // 26
  ],

  shoulder: 4,
  shoulders: [
    { from: 12.4, to: 20, side: 'both', width: 1.5 },
  ],
  bridges: [
    { from: 12.4, to: 20 },
  ],
  dashPanels: [
    { at: 1.4, offset: 4 },
    { at: 5.2, offset: 0 },
    { at: 8.6, offset: -3 },
    { at: 12.5, offset: 3 },
    { at: 16.4, offset: -3 },
    { at: 17.6, offset: 3 },
    { at: 21.6, offset: 0 },
  ],
  ramps: [
    { at: 16.7, length: 8, height: 1.8, width: 8, offset: 3 },
    { at: 22.3, length: 7, height: 1.4, width: 12 },
  ],
  forks: [
    {
      from: 15, to: 18.2, gap: 18, cpu: 0.5, hole: true,
      L: { width: 13, sign: 'jump', up: 6, jump: true },
      R: { width: 16, sign: 'wide', dash: [0.68] },
    },
  ],
  gimmicks: [
    { type: 'taxi', at: 12.3, dir: 1 },
  ],
  itemBoxes: [
    { at: 1.85 },
    { at: 6.7 },
    { at: 11.6 },
    { at: 20.1 },
  ],
  coins: [
    { at: 0.5, offset: -4, count: 3 },
    { at: 3.5, offset: 4, count: 3 },
    { at: 5.6, offset: -4, count: 3 },
    { at: 7.5, offset: -3, count: 3 },
    { at: 9.5, offset: 4, count: 3 },
    { at: 12.2, offset: -4, count: 3 },
    { at: 14.5, offset: 3, count: 3 },
    { at: 16.76, offset: 3, count: 3 },
    { at: 18.3, offset: -4, count: 3 },
    { at: 20.5, offset: 4, count: 3 },
    { at: 24.4, offset: 4, count: 3 },
  ],
  decor: [
    { type: 'tower', from: 0, to: 27, side: 'both', every: 40, dist: [9, 34], scale: [0.8, 1.5] },
    { type: 'block', from: 0, to: 27, side: 'both', every: 27, dist: [4.5, 12], scale: [0.8, 1.2] },
    { type: 'sign', from: 0, to: 27, side: 'both', every: 46, dist: [2.5, 5], scale: [0.8, 1.1] },
    { type: 'neonlamp', from: 0, to: 27, side: 'both', every: 26, dist: [1.3, 1.3], scale: [1, 1] },
  ],
  props: [
    { type: 'tower', x: 60, z: 130, scale: 1.7, rot: 0.2 },
    { type: 'tower', x: 95, z: 150, scale: 1.5, rot: 0 },
    { type: 'tower', x: 150, z: 130, scale: 1.9, rot: 0.4 },
    { type: 'tower', x: 225, z: 130, scale: 1.7, rot: 0 },
    { type: 'tower', x: 240, z: 230, scale: 1.4, rot: 0.6 },
    { type: 'tower', x: -55, z: 150, scale: 1.7, rot: 0.1 },
    { type: 'tower', x: -70, z: -50, scale: 1.6, rot: 0.3 },
    { type: 'tower', x: 90, z: -40, scale: 1.8, rot: 0.2 },
    { type: 'tower', x: 190, z: -20, scale: 1.7, rot: 0.5 },
  ],
};
