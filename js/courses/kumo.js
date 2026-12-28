// くもの上の道(テーマ: 空)。書き方の説明は soyokaze.js の先頭にあります。
// 雲の上にうかぶ道。柵の切れた所が多く、2つの大ジャンプで雲の谷をこえる
export default {
  id: 'kumo',
  name: 'くもの上の道',
  theme: 'cloud',
  seed: 118,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 10, 19],          // 0 スタート
    [0, 85, 10, 19],          // 1
    [-30, 150, 12, 18],          // 2
    [-92, 178, 15, 17],          // 3
    [-152, 150, 18, 17],          // 4
    [-212, 120, 20, 17],          // 5
    [-272, 148, 20, 17],          // 6
    [-292, 210, 18, 17],          // 7
    [-254, 266, 16, 17],          // 8
    [-190, 284, 14, 18],          // 9
    [-120, 276, 15, 18],          // 10
    [-50, 284, 17, 18],          // 11
    [14, 268, 19, 17],          // 12
    [62, 220, 18, 17],          // 13
    [76, 154, 15, 17],          // 14
    [114, 96, 12, 17],          // 15
    [168, 58, 10, 17],          // 16
    [178, -6, 9, 17],          // 17
    [132, -52, 9, 17],          // 18
    [92, -100, 10, 17],          // 19
    [72, -142, 10, 18],          // 20
    [34, -156, 10, 18],          // 21
    [4, -128, 10, 18],          // 22
    [0, -70, 10, 19],          // 23
  ],

  shoulder: 3,
  shoulders: [
    { from: 19, to: 23, side: 'both', width: 6 },
  ],
  bridges: [
    { from: 0, to: 24 },
  ],
  edges: [
    { from: 3.4, to: 5, side: 'L', type: 'drop' },
    { from: 8.9, to: 11.3, side: 'both', type: 'drop' },
    { from: 14.4, to: 15.7, side: 'both', type: 'drop' },
  ],
  dashPanels: [
    { at: 1.4, offset: 0 },
    { at: 4.6, offset: 3 },
    { at: 9.1, offset: 0 },
    { at: 10.4, offset: -4 },
    { at: 13.4, offset: 3 },
    { at: 14.2, offset: 0 },
    { at: 18.5, offset: -3 },
  ],
  ramps: [
    { at: 9.4, length: 10, height: 2.6, width: 16 },
    { at: 10.7, length: 9, height: 2.2, width: 15 },
    { at: 14.6, length: 9, height: 2.2, width: 15 },
  ],
  forks: [
    {
      from: 12.25, to: 15.22, gap: 18, cpu: 0.5, hole: true,
      L: { width: 13, sign: 'jump', up: 7, jump: true },
      R: { width: 12, sign: 'dash', dash: [0.33, 0.68] },
    },
  ],
  gimmicks: [
    { type: 'cloud', at: 3.9, dir: 1 },
    { type: 'propeller', at: 18.4, dir: 1 },
  ],
  itemBoxes: [
    { at: 1.8 },
    { at: 6.5 },
    { at: 12.2 },
    { at: 17.4 },
  ],
  coins: [
    { at: 0.5, offset: -4, count: 3 },
    { at: 2.6, offset: -4, count: 3 },
    { at: 4.2, offset: 3, count: 3 },
    { at: 5.6, offset: -4, count: 3 },
    { at: 7.6, offset: -3, count: 3 },
    { at: 8.7, offset: 0, count: 3 },
    { at: 10.2, offset: 0, count: 3 },
    { at: 11.5, offset: 0, count: 3 },
    { at: 13.2, offset: -3, count: 3 },
    { at: 16.2, offset: 3, count: 3 },
    { at: 18.4, offset: 4, count: 3 },
    { at: 21.4, offset: 4, count: 3 },
  ],
  decor: [
  ],
  props: [
    { type: 'arch', x: 0, z: 46, y: 9, scale: 1, rot: 0 },
    { type: 'arch', x: -190, z: 284, y: 13, scale: 1.02, rot: 1.6 },
    { type: 'arch', x: 176, z: 24, y: 8, scale: 1, rot: 0.1 },
    { type: 'skycastle', x: -180, z: 216, y: 16, scale: 1.1, rot: 0.4 },
    { type: 'skycastle', x: 90, z: 20, y: 2, scale: 0.7, rot: 1 },
    { type: 'skycastle', x: 150, z: 260, y: 6, scale: 1.6, rot: 2 },
    { type: 'island', x: -60, z: 70, y: 12, scale: 1.5, rot: 1 },
    { type: 'island', x: -90, z: 110, y: 4, scale: 1, rot: 3 },
    { type: 'island', x: 60, z: 90, y: 16, scale: 1.1, rot: 2 },
    { type: 'island', x: -350, z: 130, y: 20, scale: 2, rot: 4 },
    { type: 'island', x: -130, z: 360, y: 12, scale: 2, rot: 2 },
    { type: 'island', x: 20, z: 350, y: 24, scale: 1.6, rot: 0 },
    { type: 'island', x: 250, z: 90, y: 14, scale: 1.9, rot: 1 },
    { type: 'island', x: -90, z: -60, y: 8, scale: 2, rot: 5 },
    { type: 'island', x: 110, z: -190, y: 14, scale: 1.6, rot: 3 },
    { type: 'island', x: -120, z: 220, y: 8, scale: 1.1, rot: 3 },
    { type: 'balloon', x: -60, z: 230, y: 40, scale: 1.3, rot: 0 },
    { type: 'balloon', x: 130, z: 150, y: 46, scale: 1.4, rot: 0 },
    { type: 'balloon', x: -320, z: 300, y: 48, scale: 1.5, rot: 0 },
    { type: 'balloon', x: 240, z: -80, y: 44, scale: 1.5, rot: 0 },
  ],
};
