// マグマ火山(テーマ: 火山)。書き方の説明は soyokaze.js の先頭にあります。
// 火口のまわりをのぼり、溶岩の海の上を柵なしで飛びこえる
export default {
  id: 'maguma',
  name: 'マグマ火山',
  theme: 'volcano',
  seed: 74,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 3, 18],          // 0 スタート
    [0, 75, 3, 18],          // 1
    [24, 140, 4, 17],          // 2
    [84, 168, 6, 16],          // 3
    [140, 134, 8, 16],          // 4
    [148, 66, 10, 16],          // 5
    [190, 16, 12, 16],          // 6
    [256, 10, 13, 16],          // 7
    [308, 50, 12, 16],          // 8
    [322, 118, 10, 16],          // 9
    [290, 178, 8, 16],          // 10
    [256, 232, 8, 16],          // 11
    [204, 282, 9, 16],          // 12
    [134, 296, 9, 16],          // 13
    [62, 288, 7, 16],          // 14
    [-8, 294, 6, 16],          // 15
    [-76, 276, 6, 16],          // 16
    [-110, 220, 8, 16],          // 17
    [-96, 152, 9, 16],          // 18
    [-108, 80, 7, 16],          // 19
    [-114, 4, 5, 17],          // 20
    [-110, -66, 3, 17],          // 21
    [-94, -106, 2, 18],          // 22
    [-54, -124, 2, 18],          // 23
    [-14, -106, 2, 18],          // 24
    [0, -60, 3, 18],          // 25
  ],

  shoulder: 5,
  shoulders: [
    { from: 21, to: 25, side: 'both', width: 8 },
    { from: 11.4, to: 15.6, side: 'both', width: 2.5 },
  ],
  edges: [
    { from: 12.3, to: 15.4, side: 'both', type: 'drop' },
    { from: 7.3, to: 8.7, side: 'R', type: 'drop' },
  ],
  dashPanels: [
    { at: 1.35, offset: 0 },
    { at: 4.5, offset: -3 },
    { at: 6.7, offset: 3 },
    { at: 12.5, offset: 0 },
    { at: 14.2, offset: -3 },
    { at: 19.5, offset: 4 },
  ],
  ramps: [
    { at: 12.9, length: 9, height: 2.2, width: 14 },
    { at: 14.6, length: 9, height: 2.2, width: 14 },
    { at: 19.9, length: 7, height: 1.4, width: 7, offset: -4 },
  ],
  forks: [
    {
      from: 9.13, to: 11.82, gap: 20, cpu: 0.5,
      L: { width: 16, sign: 'wide', dash: [0.68] },
      R: { width: 14, sign: 'danger', dash: [0.3, 0.68] },
      decor: [{ type: 'spike', every: 11, scale: [1.2, 2.2] }, { type: 'lavarock', every: 13, scale: [1, 1.8] }, { type: 'deadtree', every: 29, scale: [1, 1.4] }],
    },
  ],
  gimmicks: [
    { type: 'lavaball', at: 7.5, dir: 1 },
    { type: 'fire', at: 19.0, dir: 1 },
    { type: 'pillar', at: 10.48, lane: 'R' },
  ],
  itemBoxes: [
    { at: 1.7 },
    { at: 5.5 },
    { at: 10.6 },
    { at: 17.4 },
  ],
  coins: [
    { at: 0.5, offset: 4, count: 3 },
    { at: 2.6, offset: -4, count: 3 },
    { at: 4.2, offset: -3, count: 3 },
    { at: 6.4, offset: -3, count: 3 },
    { at: 8.5, offset: -3, count: 3 },
    { at: 9.7, offset: 3, count: 3 },
    { at: 11.5, offset: 3, count: 3 },
    { at: 13.7, offset: 0, count: 3 },
    { at: 15.4, offset: 0, count: 3 },
    { at: 18.5, offset: -3, count: 3 },
    { at: 20.1, offset: -4, count: 3 },
    { at: 23.4, offset: 4, count: 3 },
  ],
  decor: [
    { type: 'spike', from: 0, to: 26, side: 'both', every: 14, dist: [2.4, 24], scale: [0.8, 2] },
    { type: 'lavarock', from: 0, to: 26, side: 'both', every: 19, dist: [2.4, 14], scale: [0.8, 1.7] },
    { type: 'deadtree', from: 0, to: 26, side: 'both', every: 30, dist: [2, 14], scale: [0.9, 1.5] },
    { type: 'brazier', from: 0, to: 26, side: 'both', every: 30, dist: [1.4, 1.4], scale: [1, 1] },
  ],
  props: [
    { type: 'volcano', x: 226, z: 102, scale: 1.05, rot: 0.6 },
    { type: 'volcano', x: -280, z: 120, scale: 2.4, rot: 1 },
    { type: 'volcano', x: 160, z: -170, scale: 2, rot: 2.4 },
    { type: 'mesa', x: -52, z: 200, scale: 1, rot: 1 },
  ],
};
