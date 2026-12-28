// ナイトハイウェイ(テーマ: 夜の高速道路)。書き方の説明は soyokaze.js の先頭にあります。
// 月夜の丘から、海をわたる長いつり橋へ。全コースで一番長い高速コース
export default {
  id: 'highway',
  name: 'ナイトハイウェイ',
  theme: 'highway',
  seed: 129,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 3, 18],          // 0 スタート
    [0, 100, 3, 18],          // 1
    [-10, 188, 3, 17],          // 2
    [-60, 242, 4, 16],          // 3
    [-130, 238, 5, 16],          // 4
    [-176, 184, 6, 16],          // 5
    [-172, 112, 6, 16],          // 6
    [-204, 52, 7, 16],          // 7
    [-264, 26, 9, 16],          // 8
    [-330, 46, 12, 16],          // 9
    [-370, 104, 14, 16],          // 10
    [-374, 180, 15, 16],          // 11
    [-360, 260, 15, 16],          // 12
    [-316, 322, 13, 16],          // 13
    [-240, 348, 11, 17],          // 14
    [-160, 350, 10, 17],          // 15
    [-80, 350, 9, 17],          // 16
    [0, 348, 8, 17],          // 17
    [76, 326, 7, 16],          // 18
    [122, 268, 6, 16],          // 19
    [116, 196, 5, 16],          // 20
    [84, 136, 4, 16],          // 21
    [88, 66, 4, 16],          // 22
    [108, 0, 4, 16],          // 23
    [100, -68, 3, 17],          // 24
    [72, -114, 3, 17],          // 25
    [36, -128, 3, 18],          // 26
    [6, -104, 3, 18],          // 27
    [0, -56, 3, 18],          // 28
  ],

  shoulder: 5,
  shoulders: [
    { from: 13.6, to: 17.6, side: 'both', width: 2 },
    { from: 24.5, to: 28, side: 'both', width: 7 },
  ],
  bridges: [
    { from: 13.6, to: 17.4 },
  ],
  edges: [
    { from: 14.4, to: 15.4, side: 'both', type: 'drop' },
    { from: 16, to: 16.9, side: 'both', type: 'drop' },
    { from: 9.3, to: 11.8, side: 'L', type: 'drop' },
  ],
  dashPanels: [
    { at: 1.3, offset: -4 },
    { at: 4.6, offset: 3 },
    { at: 8, offset: 0 },
    { at: 11.4, offset: -3 },
    { at: 13.9, offset: 0 },
    { at: 15.7, offset: 3 },
    { at: 17.3, offset: -3 },
    { at: 20.7, offset: 0 },
    { at: 23.4, offset: 4 },
  ],
  ramps: [
    { at: 14.6, length: 9, height: 2.3, width: 15 },
    { at: 16.2, length: 9, height: 2.3, width: 15 },
    { at: 22.4, length: 7, height: 1.4, width: 7, offset: -4 },
  ],
  forks: [
    {
      from: 21.2, to: 23.9, gap: 21, cpu: 0.5,
      L: { width: 16, sign: 'wide', dash: [0.68] },
      R: { width: 12, sign: 'dash', dash: [0.33, 0.68] },
      decor: [{ type: 'tower', every: 62, scale: [0.85, 0.95], from: 0.6 }, { type: 'neonlamp', every: 15, scale: [1, 1] }],
    },
  ],
  gimmicks: [
    { type: 'truck', at: 9.2, dir: 1 },
    { type: 'wreck', at: 20.7, dir: 1 },
  ],
  itemBoxes: [
    { at: 1.7 },
    { at: 7.4 },
    { at: 12.3 },
    { at: 18.6 },
    { at: 23.0 },
  ],
  coins: [
    { at: 0.4, offset: 4, count: 3 },
    { at: 2.6, offset: -3, count: 3 },
    { at: 5.4, offset: 3, count: 3 },
    { at: 9, offset: -3, count: 3 },
    { at: 10.6, offset: -3, count: 3 },
    { at: 13.3, offset: -3, count: 3 },
    { at: 15.45, offset: 0, count: 3 },
    { at: 17, offset: 0, count: 3 },
    { at: 19.4, offset: 3, count: 3 },
    { at: 22.52, offset: -4, count: 3 },
    { at: 24.6, offset: -4, count: 3 },
  ],
  decor: [
    { type: 'streetlight', from: 0, to: 29, side: 'both', every: 30, dist: [1.3, 1.3], scale: [1, 1] },
    { type: 'pine', from: 0, to: 29, side: 'both', every: 14, dist: [4, 32], scale: [0.9, 1.7] },
    { type: 'tree', from: 0, to: 29, side: 'both', every: 26, dist: [4, 28], scale: [0.9, 1.5] },
    { type: 'sign', from: 0, to: 29, side: 'both', every: 90, dist: [3, 5], scale: [0.9, 1.1] },
    { type: 'bush', from: 0, to: 29, side: 'both', every: 22, dist: [2, 12], scale: [0.7, 1.3] },
    { type: 'tower', from: 19, to: 2.4, side: 'both', every: 54, dist: [14, 34], scale: [0.8, 1.3] },
  ],
  props: [
    { type: 'pylon', x: -206, z: 349.5, y: 10.5, scale: 1.15, rot: 1.57 },
    { type: 'pylon', x: -122, z: 350, y: 9.5, scale: 1.15, rot: 1.57 },
    { type: 'pylon', x: -38, z: 349, y: 8.5, scale: 1.15, rot: 1.57 },
    { type: 'ship', x: -170, z: 450, y: -5, scale: 1.7, rot: 0.2 },
    { type: 'ship', x: -40, z: 250, y: -5, scale: 1.1, rot: 2.9 },
    { type: 'boat', x: -230, z: 290, y: -5, scale: 1.5, rot: 1 },
    { type: 'boat', x: 30, z: 410, y: -5, scale: 1.5, rot: 2 },
  ],
};
