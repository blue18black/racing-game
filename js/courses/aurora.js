// オーロラ雪原(テーマ: 夜の雪原)。書き方の説明は soyokaze.js の先頭にあります。
// オーロラの下、水晶の光る氷の道をすべるように走る
export default {
  id: 'aurora',
  name: 'オーロラ雪原',
  theme: 'aurora',
  seed: 107,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 2, 19],          // 0 スタート
    [0, 80, 2, 19],          // 1
    [6, 148, 2, 18],          // 2
    [42, 204, 3, 17],          // 3
    [106, 214, 5, 17],          // 4
    [160, 176, 7, 17],          // 5
    [220, 156, 8, 17],          // 6
    [280, 184, 8, 17],          // 7
    [304, 244, 7, 17],          // 8
    [278, 304, 5, 17],          // 9
    [218, 330, 4, 18],          // 10
    [150, 318, 5, 18],          // 11
    [86, 306, 8, 18],          // 12
    [20, 314, 10, 18],          // 13
    [-48, 298, 11, 17],          // 14
    [-88, 248, 10, 17],          // 15
    [-86, 184, 8, 17],          // 16
    [-118, 128, 6, 17],          // 17
    [-174, 92, 5, 17],          // 18
    [-188, 30, 4, 17],          // 19
    [-152, -24, 3, 17],          // 20
    [-104, -68, 2, 17],          // 21
    [-90, -126, 2, 18],          // 22
    [-46, -154, 2, 18],          // 23
    [-8, -126, 2, 18],          // 24
    [0, -68, 2, 19],          // 25
  ],

  shoulder: 7,
  shoulders: [
    { from: 10.5, to: 13.8, side: 'both', width: 3 },
    { from: 21.5, to: 25, side: 'both', width: 8 },
  ],
  edges: [
    { from: 11.3, to: 13.3, side: 'both', type: 'drop' },
  ],
  dashPanels: [
    { at: 1.4, offset: 4 },
    { at: 4.4, offset: 0 },
    { at: 6.6, offset: -3 },
    { at: 11.4, offset: 0 },
    { at: 12.6, offset: -4 },
    { at: 16.5, offset: 3 },
    { at: 20.6, offset: 0 },
  ],
  ramps: [
    { at: 11.8, length: 10, height: 2.5, width: 16 },
    { at: 5.6, length: 7, height: 1.4, width: 7, offset: 4 },
    { at: 18.5, length: 7, height: 1.4, width: 7, offset: -4 },
  ],
  forks: [
    {
      from: 10.9, to: 14, gap: 20, cpu: 0.5,
      L: { width: 12, sign: 'danger', dash: [0.3, 0.68] },
      R: { width: 16, sign: 'wide', dash: [0.68] },
      decor: [{ type: 'igloo', every: 70, scale: [1, 1], from: 0.75 }, { type: 'crystal', every: 19, scale: [1, 1.6] }, { type: 'penguin', every: 8, scale: [1, 1.2] }],
    },
  ],
  gimmicks: [
    { type: 'ice', at: 9.4, dir: 1 },
    { type: 'ice', at: 9.75, dir: -1, phase: 1.9 },
    { type: 'icicle', at: 21.8, dir: 1 },
    { type: 'icicle', at: 12.45, lane: 'L' },
  ],
  itemBoxes: [
    { at: 1.8 },
    { at: 7.5 },
    { at: 13.7 },
    { at: 19.4 },
  ],
  coins: [
    { at: 0.5, offset: 4, count: 3 },
    { at: 2.6, offset: 4, count: 3 },
    { at: 5.76, offset: 4, count: 3 },
    { at: 6.9, offset: -4, count: 3 },
    { at: 9.4, offset: -4, count: 3 },
    { at: 11, offset: 3, count: 3 },
    { at: 12.5, offset: 0, count: 3 },
    { at: 14.6, offset: 3, count: 3 },
    { at: 17.4, offset: -4, count: 3 },
    { at: 18.65, offset: -4, count: 3 },
    { at: 21.4, offset: 3, count: 3 },
    { at: 24.4, offset: 4, count: 3 },
  ],
  decor: [
    { type: 'crystal', from: 0, to: 26, side: 'both', every: 15, dist: [1.8, 16], scale: [0.8, 1.8] },
    { type: 'snowpine', from: 0, to: 26, side: 'both', every: 13, dist: [4, 34], scale: [0.8, 1.7] },
    { type: 'ice', from: 0, to: 26, side: 'both', every: 30, dist: [2, 12], scale: [0.7, 1.6] },
    { type: 'penguin', from: 0, to: 26, side: 'both', every: 28, dist: [1.6, 7], scale: [0.9, 1.3] },
    { type: 'flag', from: 25, to: 1.4, side: 'both', every: 12, dist: [1.2, 1.2], scale: [1, 1] },
  ],
  props: [
    { type: 'igloo', x: 50, z: 40, scale: 1.5, rot: -1.4 },
    { type: 'igloo', x: 54, z: 70, scale: 1.3, rot: -1.8 },
    { type: 'igloo', x: 60, z: 20, scale: 1.2, rot: -1 },
    { type: 'igloo', x: -50, z: 20, scale: 1.4, rot: 1.4 },
    { type: 'igloo', x: 214, z: 240, scale: 1.8, rot: 1 },
    { type: 'igloo', x: 190, z: 236, scale: 1.4, rot: 2 },
    { type: 'cabin', x: -50, z: 60, scale: 1.3, rot: 1.6 },
    { type: 'peak', x: 90, z: 110, scale: 0.8, rot: 1 },
    { type: 'peak', x: 400, z: 230, scale: 2.2, rot: 1 },
    { type: 'peak', x: 200, z: 450, scale: 2, rot: 3 },
    { type: 'peak', x: -210, z: 280, scale: 2.1, rot: 5 },
    { type: 'peak', x: -310, z: 60, scale: 1.9, rot: 2 },
    { type: 'peak', x: 150, z: -60, scale: 1.8, rot: 4 },
  ],
};
