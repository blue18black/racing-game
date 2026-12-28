// ゆうやけ遊園地(テーマ: 夕方の遊園地)。書き方の説明は soyokaze.js の先頭にあります。
// 観覧車のまわりを回る前半と、ジェットコースターのように上下する後半
export default {
  id: 'yuyake',
  name: 'ゆうやけ遊園地',
  theme: 'park',
  seed: 33,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 0, 18],          // 0 スタート
    [0, 78, 0, 18],
    [-18, 146, 0, 17],
    [-76, 182, 1, 16],      // 3 大きな右カーブ
    [-138, 158, 3, 16],
    [-160, 98, 5, 16],
    [-206, 58, 7, 16],      // 6 観覧車を左に見る
    [-268, 78, 9, 16],
    [-292, 142, 11, 16],
    [-276, 212, 13, 16],    // 9 てっぺん
    [-222, 262, 12, 16],
    [-154, 268, 5, 17],     // 11 コースターの下り
    [-86, 262, 10, 17],
    [-18, 262, 4, 17],
    [46, 238, 6, 16],       // 14
    [84, 182, 4, 16],
    [88, 108, 1, 21],
    [80, 34, 3, 17],        // 17 ゆるい上り下り
    [88, -40, 1, 17],
    [80, -105, 0, 17],
    [68, -133, 0, 18],      // 20 最終カーブ
    [40, -145, 0, 18],
    [12, -133, 0, 18],
    [0, -105, 0, 18],
  ],

  shoulder: 6,
  shoulders: [
    { from: 9.6, to: 13.6, side: 'both', width: 3 },
    { from: 18.4, to: 23.5, side: 'both', width: 8 },
  ],
  edges: [{ from: 10.6, to: 13.2, side: 'both', type: 'drop' }],

  dashPanels: [
    { at: 1.3, offset: 4 },
    { at: 5.5, offset: 0 },
    { at: 10.5, offset: 0 },
    { at: 12.4, offset: -4 },
    { at: 15.4, offset: 3 },
    { at: 18.2, offset: -3 },
  ],
  ramps: [
    { at: 12.0, length: 9, height: 1.8, width: 17 },
    { at: 17.0, length: 7, height: 1.4, width: 7, offset: 4 },
  ],
  forks: [
    {
      from: 10.14, to: 12.97, gap: 23, cpu: 0.5,
      L: { width: 13, sign: 'jump', ramp: [0.4], dash: [0.68] },
      R: { width: 12, sign: 'dash', dash: [0.33, 0.68] },
      decor: [{ type: 'carousel', every: 110, scale: [1, 1], from: 0.95 }, { type: 'balloons', every: 15, scale: [0.9, 1.2] }, { type: 'bulbs', every: 13, scale: [1, 1] }],
    },
  ],
  gimmicks: [
    { type: 'ship', at: 8.1, dir: 1 },
    { type: 'cups', at: 15.85, dir: -1 },
  ],
  itemBoxes: [{ at: 1.9 }, { at: 7.6 }, { at: 11.3 }, { at: 15.85, count: 1 }, { at: 19.5 }],
  coins: [
    { at: 0.5, offset: -4, count: 3 },
    { at: 2.8, offset: 4, count: 3 },
    { at: 4.4, offset: 3, count: 3 },
    { at: 6.3, offset: -4, count: 3 },
    { at: 8.4, offset: -3, count: 3, slide: 1 },
    { at: 9.8, offset: -3, count: 3 },
    { at: 11.6, offset: 0, count: 3 },
    { at: 14.3, offset: 4, count: 3 },
    { at: 17.18, offset: 4, count: 3 },
    { at: 19.3, offset: 4, count: 3 },
    { at: 21.2, offset: 3, count: 3 },
  ],

  decor: [
    { type: 'bulbs', from: 0, to: 24, side: 'both', every: 22, dist: [1.4, 1.4], scale: [1, 1] },
    { type: 'tent', from: 0, to: 24, side: 'both', every: 34, dist: [4, 14], scale: [0.8, 1.2] },
    { type: 'tree', from: 0, to: 24, side: 'both', every: 20, dist: [4, 26], scale: [0.8, 1.4] },
    { type: 'balloons', from: 0, to: 24, side: 'both', every: 30, dist: [1.6, 6], scale: [0.9, 1.3] },
    { type: 'bush', from: 0, to: 24, side: 'both', every: 14, dist: [1.5, 8], scale: [0.7, 1.2] },
    { type: 'flower', from: 0, to: 24, side: 'both', every: 8, dist: [1, 6], scale: [0.8, 1.4] },
    { type: 'flag', from: 22.9, to: 1.5, side: 'both', every: 12, dist: [2.4, 2.4], scale: [1, 1] },
  ],
  props: [
    { type: 'ferris', x: -218, z: 146, scale: 1.35, rot: 0.5 },
    { type: 'ferris', x: 160, z: 60, scale: 1.1, rot: -1.2 },
    { type: 'carousel', x: -74, z: 116, scale: 1.4 },
    { type: 'carousel', x: 44, z: 10, scale: 1.1 },
    { type: 'coaster', x: -86, z: 28, y: 3, scale: 1, rot: 0.35 },
    { type: 'coaster', x: -30, z: 345, y: 1, scale: 1.3, rot: -0.1 },
    { type: 'tent', x: -52, z: 72, scale: 1.7 },
    { type: 'tent', x: -110, z: 108, scale: 1.5 },
    { type: 'balloon', x: 60, z: 320, y: 44, scale: 1.5 },
    { type: 'balloon', x: -330, z: 20, y: 50, scale: 1.6 },
    { type: 'balloon', x: 190, z: 190, y: 60, scale: 1.4 },
  ],
};
