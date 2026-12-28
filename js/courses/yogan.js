// 溶岩の城(テーマ: 溶岩の城)。書き方の説明は soyokaze.js の先頭にあります。
// 城門をくぐり、溶岩の堀にかかる柵のない石の橋をいくつもわたる
export default {
  id: 'yogan',
  name: '溶岩の城',
  theme: 'castle',
  seed: 151,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 6, 18],          // 0 スタート
    [0, 80, 6, 18],          // 1
    [-4, 144, 6, 17],          // 2
    [-40, 192, 7, 16],          // 3
    [-98, 202, 9, 16],          // 4
    [-142, 238, 10, 16],          // 5
    [-162, 292, 10, 16],          // 6
    [-216, 320, 10, 16],          // 7
    [-270, 292, 11, 16],          // 8
    [-286, 232, 12, 16],          // 9
    [-276, 168, 13, 16],          // 10
    [-304, 112, 13, 16],          // 11
    [-356, 76, 11, 16],          // 12
    [-368, 16, 9, 16],          // 13
    [-326, -26, 8, 16],          // 14
    [-264, -22, 8, 16],          // 15
    [-206, 2, 9, 16],          // 16
    [-150, -18, 9, 16],          // 17
    [-132, -76, 7, 16],          // 18
    [-106, -130, 6, 17],          // 19
    [-60, -158, 6, 18],          // 20
    [-16, -134, 6, 18],          // 21
    [0, -78, 6, 18],          // 22
  ],

  shoulder: 4,
  shoulders: [
    { from: 4.2, to: 6, side: 'both', width: 1.6 },
    { from: 9, to: 11, side: 'both', width: 1.6 },
    { from: 13.6, to: 16.6, side: 'both', width: 1.6 },
    { from: 18.6, to: 22, side: 'both', width: 7 },
  ],
  bridges: [
    { from: 14, to: 16.5 },
  ],
  edges: [
    { from: 4.5, to: 5.4, side: 'both', type: 'drop' },
    { from: 9.2, to: 10.6, side: 'both', type: 'drop' },
    { from: 14.4, to: 16.2, side: 'both', type: 'drop' },
    { from: 12.2, to: 13.6, side: 'L', type: 'drop' },
  ],
  dashPanels: [
    { at: 1.4, offset: 3 },
    { at: 4.3, offset: 0 },
    { at: 7.5, offset: -3 },
    { at: 9.3, offset: 3 },
    { at: 11.5, offset: 0 },
    { at: 14.3, offset: 0 },
    { at: 15.6, offset: -3 },
    { at: 18.6, offset: 4 },
  ],
  ramps: [
    { at: 9.6, length: 9, height: 2.1, width: 14 },
    { at: 14.7, length: 9, height: 2.2, width: 14 },
    { at: 1.5, length: 7, height: 1.4, width: 7, offset: -5 },
  ],
  forks: [
    {
      from: 2.54, to: 6.38, gap: 14, cpu: 0.5,
      L: { width: 13, sign: 'jump', up: 6, jump: true },
      R: { width: 16, sign: 'wide', dash: [0.68] },
      decor: [{ type: 'brazier', every: 15, scale: [1, 1.2] }, { type: 'spike', every: 19, scale: [1, 1.6] }],
    },
  ],
  gimmicks: [
    { type: 'iron', at: 7.7, dir: 1 },
    { type: 'fire', at: 19.27, dir: 1 },
  ],
  itemBoxes: [
    { at: 8.9 },
    { at: 12.8 },
    { at: 17 },
    { at: 21.2 },
  ],
  coins: [
    { at: 0.5, offset: 4, count: 3 },
    { at: 1.64, offset: -5, count: 3 },
    { at: 3.5, offset: 3, count: 3 },
    { at: 5.5, offset: 0, count: 3 },
    { at: 7.6, offset: 3, count: 3 },
    { at: 9, offset: -3, count: 3 },
    { at: 10.4, offset: 0, count: 3 },
    { at: 12.7, offset: 3, count: 3 },
    { at: 15.4, offset: 0, count: 3 },
    { at: 16.6, offset: 3, count: 3 },
    { at: 19.4, offset: -4, count: 3 },
    { at: 21.4, offset: 4, count: 3 },
  ],
  decor: [
    { type: 'brazier', from: 0, to: 23, side: 'both', every: 18, dist: [1.3, 1.3], scale: [1, 1] },
    { type: 'rampart', from: 0, to: 23, side: 'both', every: 17, dist: [7, 20], scale: [0.9, 1.3] },
    { type: 'spike', from: 0, to: 23, side: 'both', every: 18, dist: [2.6, 20], scale: [0.8, 1.7] },
    { type: 'lavarock', from: 0, to: 23, side: 'both', every: 30, dist: [2.6, 14], scale: [0.8, 1.5] },
  ],
  props: [
    { type: 'keep', x: -76, z: 98, scale: 1.9, rot: 0.8 },
    { type: 'keep', x: 58, z: 60, scale: 1.6, rot: -1.57 },
    { type: 'keep', x: -206, z: 232, scale: 1.6, rot: 0.4 },
    { type: 'keep', x: -206, z: 110, scale: 1.9, rot: 2 },
    { type: 'keep', x: -60, z: -60, scale: 1.4, rot: 1.2 },
    { type: 'keep', x: -70, z: 300, scale: 1.8, rot: 2.6 },
    { type: 'volcano', x: -440, z: 240, scale: 1.6, rot: 1 },
    { type: 'volcano', x: 160, z: 240, scale: 1.7, rot: 2 },
    { type: 'castlegate', x: 0, z: 46, y: 5.8, scale: 1, rot: 0 },
    { type: 'castlegate', x: -279, z: 195.2, y: 12.3, scale: 0.92, rot: -0.26 },
    { type: 'castlegate', x: -176.3, z: -2.8, y: 8.8, scale: 0.92, rot: -1.25 },
  ],
};
