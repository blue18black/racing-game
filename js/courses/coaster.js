// きらめきコースター(テーマ: 夜の遊園地)。書き方の説明は soyokaze.js の先頭にあります。
// ジェットコースターのように、のぼっては一気に落ちるをくり返す
export default {
  id: 'coaster',
  name: 'きらめきコースター',
  theme: 'carnival',
  seed: 140,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 4, 18],          // 0 スタート
    [0, 80, 4, 18],          // 1
    [30, 142, 7, 17],          // 2
    [94, 162, 13, 16],          // 3
    [152, 128, 19, 16],          // 4
    [172, 66, 22, 16],          // 5
    [214, 16, 14, 16],          // 6
    [276, 14, 7, 16],          // 7
    [320, 58, 9, 16],          // 8
    [316, 122, 14, 16],          // 9
    [270, 164, 9, 16],          // 10
    [242, 218, 5, 16],          // 11
    [262, 280, 11, 16],          // 12
    [226, 332, 18, 16],          // 13
    [158, 336, 20, 17],          // 14
    [98, 304, 11, 17],          // 15
    [34, 296, 6, 17],          // 16
    [-30, 316, 12, 17],          // 17
    [-96, 298, 16, 16],          // 18
    [-124, 236, 11, 16],          // 19
    [-96, 176, 6, 16],          // 20
    [-98, 110, 4, 16],          // 21
    [-134, 54, 8, 16],          // 22
    [-134, -12, 10, 16],          // 23
    [-100, -68, 6, 17],          // 24
    [-86, -124, 4, 18],          // 25
    [-44, -152, 4, 18],          // 26
    [-6, -122, 4, 18],          // 27
    [0, -64, 4, 18],          // 28
  ],

  shoulder: 5,
  shoulders: [
    { from: 4, to: 6.5, side: 'both', width: 3 },
    { from: 14, to: 17.6, side: 'both', width: 2.5 },
    { from: 25, to: 28, side: 'both', width: 7 },
  ],
  edges: [
    { from: 5.2, to: 6.2, side: 'both', type: 'drop' },
    { from: 14.2, to: 15.4, side: 'both', type: 'drop' },
    { from: 16.4, to: 17.4, side: 'both', type: 'drop' },
  ],
  dashPanels: [
    { at: 1.4, offset: 0 },
    { at: 3.4, offset: -3 },
    { at: 5.1, offset: 0 },
    { at: 9, offset: 3 },
    { at: 12.3, offset: 0 },
    { at: 14.1, offset: -3 },
    { at: 16.3, offset: 0 },
    { at: 20.5, offset: 4 },
    { at: 23.3, offset: 0 },
  ],
  ramps: [
    { at: 5.35, length: 8, height: 1.7, width: 15 },
    { at: 14.4, length: 9, height: 2, width: 16 },
    { at: 16.65, length: 9, height: 2.2, width: 16 },
    { at: 22.4, length: 7, height: 1.4, width: 7, offset: -4 },
  ],
  forks: [
    {
      from: 20.08, to: 22.83, gap: 22, cpu: 0.5,
      L: { width: 12, sign: 'dash', dash: [0.33, 0.68] },
      R: { width: 13, sign: 'jump', up: 8, jump: true },
      decor: [{ type: 'tent', every: 62, scale: [1, 1.1], from: 0.7 }, { type: 'balloons', every: 13, scale: [1, 1.3] }, { type: 'bulbs', every: 16, scale: [1, 1] }],
    },
  ],
  gimmicks: [
    { type: 'coastercar', at: 9.9, dir: 1 },
    { type: 'mallet', at: 25.35, dir: 1 },
  ],
  itemBoxes: [
    { at: 1.8 },
    { at: 7.5 },
    { at: 15.5 },
    { at: 24.7 },
  ],
  coins: [
    { at: 0.5, offset: 4, count: 3 },
    { at: 2.6, offset: -4, count: 3 },
    { at: 4.4, offset: 3, count: 3 },
    { at: 6.4, offset: 0, count: 3 },
    { at: 8.3, offset: -3, count: 3 },
    { at: 10.6, offset: 3, count: 3 },
    { at: 12.7, offset: -3, count: 3 },
    { at: 15.6, offset: 0, count: 3 },
    { at: 17.6, offset: 0, count: 3 },
    { at: 20, offset: 3, count: 3 },
    { at: 22.55, offset: -4, count: 3 },
    { at: 25.6, offset: 4, count: 3 },
  ],
  decor: [
    { type: 'bulbs', from: 0, to: 29, side: 'both', every: 20, dist: [1.4, 1.4], scale: [1, 1] },
    { type: 'tent', from: 0, to: 29, side: 'both', every: 30, dist: [4, 16], scale: [0.8, 1.2] },
    { type: 'balloons', from: 0, to: 29, side: 'both', every: 28, dist: [1.6, 7], scale: [0.9, 1.4] },
    { type: 'tree', from: 0, to: 29, side: 'both', every: 30, dist: [4, 28], scale: [0.8, 1.3] },
    { type: 'neonlamp', from: 0, to: 29, side: 'both', every: 36, dist: [1.8, 5], scale: [1, 1] },
    { type: 'flag', from: 27.5, to: 1.4, side: 'both', every: 12, dist: [1.2, 1.2], scale: [1, 1] },
  ],
  props: [
    { type: 'ferris', x: 246, z: 94, scale: 1.3, rot: -0.8 },
    { type: 'ferris', x: -26, z: 212, scale: 1.4, rot: 0.3 },
    { type: 'ferris', x: 190, z: 250, scale: 1.1, rot: 1.2 },
    { type: 'carousel', x: 64, z: 70, scale: 1.5, rot: 0 },
    { type: 'carousel', x: -56, z: 40, scale: 1.3, rot: 0 },
    { type: 'carousel', x: 90, z: 230, scale: 1.5, rot: 0 },
    { type: 'tent', x: 110, z: 60, scale: 1.7, rot: 0 },
    { type: 'tent', x: -50, z: 96, scale: 1.5, rot: 0 },
    { type: 'coaster', x: 108, z: -20, y: 6, scale: 1.4, rot: 0.3 },
    { type: 'coaster', x: 360, z: 240, y: 4, scale: 1.5, rot: 1.2 },
    { type: 'coaster', x: -210, z: 140, y: 5, scale: 1.5, rot: 1.5 },
    { type: 'balloon', x: 40, z: 400, y: 56, scale: 1.5, rot: 0 },
    { type: 'balloon', x: 360, z: -40, y: 52, scale: 1.5, rot: 0 },
  ],
};
