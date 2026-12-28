// こなゆき峠(テーマ: 雪山)。書き方の説明は soyokaze.js の先頭にあります。
// 雪の山道をつづら折りでのぼり、尾根の大ジャンプから一気にくだる
export default {
  id: 'konayuki',
  name: 'こなゆき峠',
  theme: 'snow',
  seed: 41,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 0, 18],          // 0 スタート
    [0, 80, 0, 18],          // 1
    [-28, 144, 2, 17],          // 2
    [-92, 166, 5, 16],          // 3
    [-150, 136, 8, 16],          // 4
    [-168, 74, 11, 16],          // 5
    [-206, 26, 13, 16],          // 6
    [-264, 28, 15, 16],          // 7
    [-302, 76, 17, 16],          // 8
    [-304, 142, 19, 16],          // 9
    [-276, 200, 21, 16],          // 10
    [-256, 258, 20, 17],          // 11
    [-204, 298, 17, 17],          // 12
    [-134, 298, 13, 17],          // 13
    [-70, 266, 9, 17],          // 14
    [-2, 256, 6, 17],          // 15
    [62, 226, 4, 17],          // 16
    [88, 162, 3, 17],          // 17
    [78, 90, 2, 17],          // 18
    [92, 18, 1, 17],          // 19
    [86, -50, 0, 17],          // 20
    [74, -94, 0, 18],          // 21
    [43, -110, 0, 18],          // 22
    [12, -94, 0, 18],          // 23
    [0, -50, 0, 18],          // 24
  ],

  shoulder: 6,
  shoulders: [
    { from: 20, to: 24, side: 'both', width: 8 },
    { from: 8, to: 13.6, side: 'both', width: 3 },
  ],
  edges: [
    { from: 8.6, to: 10.4, side: 'R', type: 'drop' },
    { from: 12.2, to: 13.6, side: 'both', type: 'drop' },
  ],
  dashPanels: [
    { at: 1.3, offset: -4 },
    { at: 4.6, offset: 3 },
    { at: 7.4, offset: 0 },
    { at: 12.05, offset: 0 },
    { at: 15.3, offset: -4 },
    { at: 18.4, offset: 4 },
  ],
  ramps: [
    { at: 12.4, length: 10, height: 2.6, width: 15 },
    { at: 17.5, length: 7, height: 1.4, width: 7, offset: -4 },
  ],
  forks: [
    {
      from: 12.26, to: 14.89, gap: 20, cpu: 0.5,
      L: { width: 16, sign: 'wide', dash: [0.68] },
      R: { width: 13, sign: 'jump', ramp: [0.52], dash: [0.3, 0.76] },
      decor: [{ type: 'cabin', every: 90, scale: [1, 1], from: 0.95 }, { type: 'snowpine', every: 12, scale: [0.8, 1.3] }, { type: 'snowman', every: 37, scale: [1, 1.1] }],
    },
  ],
  gimmicks: [
    { type: 'snowball', at: 7.67, dir: 1 },
    { type: 'plow', at: 19.87, dir: 1 },
  ],
  itemBoxes: [
    { at: 1.75 },
    { at: 6.4 },
    { at: 17.3 },
  ],
  coins: [
    { at: 0.5, offset: 4, count: 3 },
    { at: 3.3, offset: 4, count: 3 },
    { at: 5.5, offset: -3, count: 3 },
    { at: 7, offset: 3, count: 3 },
    { at: 9.4, offset: 3, count: 3 },
    { at: 10.7, offset: -3, count: 3 },
    { at: 13.4, offset: 0, count: 3 },
    { at: 14.6, offset: 3, count: 3 },
    { at: 17.68, offset: -4, count: 3 },
    { at: 19.4, offset: -4, count: 3 },
    { at: 22.6, offset: 4, count: 3 },
  ],
  decor: [
    { type: 'snowpine', from: 0, to: 25, side: 'both', every: 9, dist: [3, 34], scale: [0.8, 1.8] },
    { type: 'ice', from: 0, to: 25, side: 'both', every: 34, dist: [1.6, 9], scale: [0.7, 1.5] },
    { type: 'snowman', from: 0, to: 25, side: 'both', every: 44, dist: [2, 8], scale: [0.9, 1.3] },
    { type: 'rock', from: 0, to: 25, side: 'both', every: 34, dist: [2.5, 14], scale: [0.7, 1.6] },
    { type: 'flag', from: 23.4, to: 1.4, side: 'both', every: 12, dist: [1.2, 1.2], scale: [1, 1] },
  ],
  props: [
    { type: 'cabin', x: 46, z: 24, scale: 1.4, rot: -1.2 },
    { type: 'cabin', x: 44, z: 72, scale: 1.2, rot: -1.8 },
    { type: 'cabin', x: -46, z: 28, scale: 1.3, rot: 1.4 },
    { type: 'cabin', x: -226, z: 120, scale: 1.5, rot: 0.4 },
    { type: 'peak', x: -215, z: 190, scale: 0.9, rot: 1 },
    { type: 'peak', x: -390, z: 190, scale: 2, rot: 0.4 },
    { type: 'peak', x: -350, z: -70, scale: 1.8, rot: 2 },
    { type: 'peak', x: -120, z: 20, scale: 1, rot: 3 },
    { type: 'peak', x: -120, z: 410, scale: 2.2, rot: 4 },
    { type: 'peak', x: 190, z: 280, scale: 1.9, rot: 1.4 },
    { type: 'peak', x: 210, z: 30, scale: 1.7, rot: 5 },
    { type: 'peak', x: -30, z: -190, scale: 1.5, rot: 2.4 },
  ],
};
