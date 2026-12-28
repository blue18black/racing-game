// サボテン砂漠(テーマ: 砂漠)。書き方の説明は soyokaze.js の先頭にあります。
// 外側の砂地が広い高速コース。後半に、谷を飛びこえる大ジャンプがある
export default {
  id: 'saboten',
  name: 'サボテン砂漠',
  theme: 'desert',
  seed: 12,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 2, 19],          // 0 スタート
    [0, 80, 2, 19],
    [30, 148, 2, 18],
    [98, 176, 3, 17],       // 3 左、すぐ右
    [162, 148, 5, 17],
    [190, 84, 7, 17],
    [240, 38, 8, 17],       // 6 ピラミッドを回る
    [306, 48, 7, 17],
    [342, 108, 5, 17],
    [330, 180, 3, 17],      // 9
    [280, 232, 4, 17],
    [208, 254, 7, 17],
    [132, 262, 9, 18],      // 12 谷の大ジャンプ
    [56, 262, 7, 18],
    [-16, 244, 5, 17],
    [-66, 194, 3, 17],      // 15
    [-82, 126, 3, 17],
    [-128, 74, 4, 17],
    [-136, 4, 5, 17],       // 18 遺跡のS字
    [-98, -52, 4, 17],
    [-92, -125, 3, 17],
    [-78, -158, 2, 18],     // 21 最終カーブ
    [-46, -171, 2, 18],
    [-14, -158, 2, 18],
    [0, -125, 2, 19],
  ],

  shoulder: 9,
  shoulders: [
    { from: 11.2, to: 13.4, side: 'both', width: 3 },
    { from: 6, to: 9.4, side: 'both', width: 11 },
  ],
  edges: [{ from: 11.6, to: 13.1, side: 'both', type: 'drop' }],

  dashPanels: [
    { at: 1.4, offset: 0 },
    { at: 4.6, offset: 4 },
    { at: 8.4, offset: -4 },
    { at: 11.65, offset: 0 },
    { at: 16.5, offset: 0 },
    { at: 19.5, offset: 4 },
  ],
  ramps: [
    { at: 12.05, length: 11, height: 3, width: 16 },
    { at: 5.6, length: 7, height: 1.4, width: 7, offset: -5 },
    { at: 18.6, length: 7, height: 1.4, width: 8, offset: 3 },
  ],
  forks: [
    {
      from: 10.37, to: 12.77, gap: 24, cpu: 0.5,
      L: { width: 12, sign: 'dash', dash: [0.33, 0.68] },
      R: { width: 16, sign: 'wide', dash: [0.68] },
      decor: [{ type: 'mesa', every: 110, scale: [0.72, 0.72], from: 0.95 }, { type: 'redrock', every: 16, scale: [0.8, 1.2] }, { type: 'cactus', every: 12, scale: [0.8, 1.2] }],
    },
  ],
  gimmicks: [
    { type: 'boulder', at: 8.55, dir: 1 },
    { type: 'boulder', at: 8.95, dir: -1, phase: 1 },
    { type: 'train', at: 15.6, dir: 1 },
  ],
  itemBoxes: [{ at: 2.0 }, { at: 7.4 }, { at: 11.0 }, { at: 17.4 }],
  coins: [
    { at: 0.5, offset: 4, count: 3 },
    { at: 3.0, offset: -4, count: 3 },
    { at: 4.2, offset: 4, count: 3 },
    { at: 5.76, offset: -5, count: 3 },
    { at: 7.0, offset: -4, count: 3 },
    { at: 9.6, offset: -3, count: 3, slide: 1 },
    { at: 13.3, offset: 0, count: 3 },
    { at: 15.2, offset: -4, count: 3 },
    { at: 16.9, offset: 4, count: 3 },
    { at: 18.8, offset: 3, count: 3 },
    { at: 22.2, offset: 4, count: 3 },
  ],

  decor: [
    { type: 'cactus', from: 0, to: 25, side: 'both', every: 13, dist: [2, 30], scale: [0.8, 1.7] },
    { type: 'ballcactus', from: 0, to: 25, side: 'both', every: 13, dist: [1.2, 10], scale: [0.8, 1.6] },
    { type: 'redrock', from: 0, to: 25, side: 'both', every: 22, dist: [2.5, 20], scale: [0.7, 1.9] },
    { type: 'ruin', from: 17, to: 20.4, side: 'both', every: 34, dist: [4, 12], scale: [0.9, 1.3] },
    { type: 'flag', from: 23.9, to: 1.4, side: 'both', every: 12, dist: [1.2, 1.2], scale: [1, 1] },
  ],
  props: [
    { type: 'pyramid', x: 262, z: 132, scale: 1.7, rot: 0.6 },
    { type: 'pyramid', x: 78, z: 72, scale: 1.4, rot: 0.3 },
    { type: 'pyramid', x: 118, z: -10, scale: 1.0, rot: 0.9 },
    { type: 'mesa', x: 200, z: -40, scale: 1.5, rot: 0.6 },
    { type: 'mesa', x: 18, z: 206, scale: 0.9, rot: 2 },
    { type: 'mesa', x: -110, z: 268, scale: 1.7, rot: 1 },
    { type: 'mesa', x: -215, z: 60, scale: 1.6, rot: 2.4 },
    { type: 'mesa', x: 392, z: 210, scale: 1.8, rot: 4 },
    { type: 'mesa', x: 80, z: -120, scale: 1.6, rot: 3 },
    { type: 'mesa', x: -185, z: -110, scale: 1.4, rot: 5 },
    { type: 'palm', x: -44, z: 34, scale: 1.4 },
    { type: 'palm', x: -50, z: 52, scale: 1.2, rot: 2 },
    { type: 'palm', x: -58, z: 28, scale: 1.3, rot: 4 },
    { type: 'balloon', x: 20, z: 330, y: 52, scale: 1.6 },
    { type: 'balloon', x: 330, z: -40, y: 56, scale: 1.5 },
  ],
};
