// かもめ港(テーマ: 港町)。書き方の説明は soyokaze.js の先頭にあります。
// 岸壁の直線 → コンテナ置き場 → 直線の上をまたぐ橋 → 柵のない長い桟橋
export default {
  id: 'kamome',
  name: 'かもめ港',
  theme: 'harbour',
  seed: 21,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 1, 18],          // 0 スタート
    [0, 75, 1, 18],
    [0, 150, 1, 18],
    [32, 212, 1, 17],       // 3 コンテナ置き場
    [98, 232, 1, 16],
    [158, 200, 1, 16],
    [172, 138, 2, 16],      // 6 橋へのぼる
    [132, 92, 5, 15],
    [70, 78, 8.6, 15],
    [0, 78, 10, 15],        // 9 橋の頂上(スタートの直線をまたぐ)
    [-70, 80, 8.4, 15],
    [-136, 98, 5, 16],
    [-196, 78, 2.5, 16],    // 12
    [-222, 18, 1.5, 15],    // 13 桟橋
    [-222, -60, 1.5, 15],
    [-196, -122, 1.5, 15],
    [-136, -140, 1.5, 16],  // 16 倉庫のS字
    [-92, -182, 1, 16],
    [-36, -190, 1, 17],
    [0, -146, 1, 18],       // 19 最終カーブ
    [0, -78, 1, 18],
  ],

  shoulder: 5,
  shoulders: [
    { from: 3, to: 5.6, side: 'both', width: 8 },
    { from: 7.4, to: 11, side: 'both', width: 1.2 },
    { from: 12.8, to: 15.4, side: 'both', width: 2.5 },
  ],
  bridges: [{ from: 7.4, to: 11 }],
  edges: [{ from: 13, to: 15.2, side: 'both', type: 'drop' }],

  dashPanels: [
    { at: 1.7, offset: -4 },
    { at: 7.0, offset: 0 },
    { at: 11.2, offset: 3 },
    { at: 13.6, offset: 0 },
    { at: 18.4, offset: 4 },
  ],
  ramps: [
    { at: 14.05, length: 9, height: 2.1, width: 13 },
    { at: 4.5, length: 7, height: 1.4, width: 6, offset: -5 },
  ],
  forks: [
    {
      from: 8.05, to: 11.47, gap: 17, cpu: 0.5,
      L: { width: 13, sign: 'jump', up: 5, jump: true, dash: [0.32] },
      R: { width: 16, sign: 'wide', dash: [0.68] },
      decor: [{ type: 'container', every: 22, scale: [0.9, 1] }, { type: 'crate', every: 9, scale: [0.9, 1.3] }],
    },
  ],
  gimmicks: [
    { type: 'container', at: 3.35, dir: 1 },
    { type: 'container', at: 3.8, dir: -1, phase: 1.5 },
    { type: 'forklift', at: 17.3, dir: 1 },
    { type: 'forklift', at: 17.7, dir: -1, phase: 1.2 },
  ],
  itemBoxes: [{ at: 2.0 }, { at: 5.6 }, { at: 10.4 }, { at: 16.4 }],
  coins: [
    { at: 0.4, offset: 4, count: 3 },
    { at: 3.2, offset: 4, count: 3 },
    { at: 4.7, offset: -5, count: 3 },
    { at: 6.4, offset: -3, count: 3, slide: 1 },
    { at: 8.4, offset: 3, count: 3 },
    { at: 9.4, offset: -3, count: 3 },
    { at: 12.2, offset: 4, count: 3 },
    { at: 14.5, offset: 0, count: 3 },
    { at: 15.6, offset: -3, count: 3 },
    { at: 17.4, offset: -4, count: 3 },
    { at: 19.6, offset: 4, count: 3 },
  ],

  decor: [
    { type: 'lamp', from: 16, to: 2.6, side: 'both', every: 30, dist: [1.4, 1.4], scale: [1, 1] },
    { type: 'palm', from: 0, to: 21, side: 'both', every: 21, dist: [3, 16], scale: [0.9, 1.4] },
    { type: 'container', from: 2.4, to: 6.6, side: 'both', every: 13, dist: [4, 22], scale: [0.9, 1.1] },
    { type: 'crate', from: 0, to: 21, side: 'both', every: 24, dist: [1.8, 9], scale: [0.9, 1.4] },
    { type: 'warehouse', from: 15.6, to: 18.6, side: 'both', every: 27, dist: [6, 13], scale: [1, 1.25] },
    { type: 'flag', from: 19.6, to: 1.4, side: 'both', every: 14, dist: [1.2, 1.2], scale: [1, 1] },
  ],
  props: [
    { type: 'crane', x: 58, z: 170, scale: 1.25, rot: 0.5 },
    { type: 'crane', x: 98, z: 145, scale: 1.25, rot: 0.3 },
    { type: 'warehouse', x: 52, z: 20, scale: 1.3, rot: -1.57 },
    { type: 'warehouse', x: 52, z: -14, scale: 1.3, rot: -1.57 },
    { type: 'warehouse', x: 52, z: -48, scale: 1.3, rot: -1.57 },
    { type: 'house', x: -52, z: 10, scale: 1.3, rot: 1.5 },
    { type: 'house', x: -54, z: -26, scale: 1.2, rot: 1.7 },
    { type: 'house', x: -56, z: -60, scale: 1.3, rot: 1.4 },
    { type: 'lighthouse', x: -150, z: -20, scale: 1.5, rot: -1.6 },
    { type: 'ship', x: -285, z: -20, y: -3.2, scale: 1.7, rot: 1.5 },
    { type: 'ship', x: 262, z: 175, y: -3.2, scale: 1.5, rot: 1.2 },
    { type: 'boat', x: -258, z: -110, y: -3.2, scale: 1.5, rot: 0.5 },
    { type: 'boat', x: -248, z: -175, y: -3.2, scale: 1.3, rot: 2 },
    { type: 'boat', x: -276, z: 90, y: -3.2, scale: 1.4, rot: -0.7 },
    { type: 'boat', x: -190, z: -205, y: -3.2, scale: 1.4, rot: 1.1 },
  ],
};
