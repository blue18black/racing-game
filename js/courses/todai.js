// 夜明けの灯台(テーマ: 夜明けの海辺)。書き方の説明は soyokaze.js の先頭にあります。
// 岬の先の灯台をぐるりと回り、海ぞいの崖をくだって戻ってくる
export default {
  id: 'todai',
  name: '夜明けの灯台',
  theme: 'dawn',
  seed: 85,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 2, 18],          // 0 スタート
    [0, 78, 2, 18],          // 1
    [24, 142, 3, 17],          // 2
    [80, 176, 5, 16],          // 3
    [146, 182, 8, 16],          // 4
    [196, 222, 10, 16],          // 5
    [212, 284, 12, 16],          // 6
    [268, 322, 13, 16],          // 7
    [326, 292, 13, 16],          // 8
    [340, 228, 12, 16],          // 9
    [312, 170, 10, 16],          // 10
    [302, 104, 7, 16],          // 11
    [334, 50, 5, 16],          // 12
    [326, -14, 4, 16],          // 13
    [270, -46, 3, 17],          // 14
    [206, -34, 2, 17],          // 15
    [152, -6, 3, 17],          // 16
    [104, -38, 4, 17],          // 17
    [90, -98, 3, 17],          // 18
    [78, -138, 2, 18],          // 19
    [46, -154, 2, 18],          // 20
    [14, -138, 2, 18],          // 21
    [0, -92, 2, 18],          // 22
  ],

  shoulder: 6,
  shoulders: [
    { from: 18, to: 22, side: 'both', width: 8 },
    { from: 6, to: 13.4, side: 'both', width: 3.5 },
  ],
  edges: [
    { from: 8.4, to: 10, side: 'L', type: 'drop' },
    { from: 11.5, to: 13.2, side: 'L', type: 'drop' },
    { from: 14.3, to: 15.3, side: 'both', type: 'drop' },
  ],
  dashPanels: [
    { at: 1.4, offset: -4 },
    { at: 4.5, offset: 3 },
    { at: 7, offset: 0 },
    { at: 10.5, offset: -3 },
    { at: 14.2, offset: 0 },
    { at: 17.6, offset: 4 },
  ],
  ramps: [
    { at: 14.5, length: 9, height: 2.3, width: 15 },
    { at: 10.9, length: 7, height: 1.4, width: 7, offset: 3 },
  ],
  forks: [
    {
      from: 8.33, to: 11.3, gap: 19, cpu: 0.5,
      L: { width: 13, sign: 'jump', ramp: [0.52] },
      R: { width: 16, sign: 'wide', dash: [0.68] },
      decor: [{ type: 'lighthouse', every: 190, scale: [0.9, 0.9], from: 0.5 }, { type: 'palm', every: 13, scale: [0.8, 1.1] }, { type: 'rock', every: 19, scale: [0.8, 1.4] }],
    },
  ],
  gimmicks: [
    { type: 'barrel', at: 7.61, dir: 1 },
    { type: 'anchor', at: 17.75, dir: 1 },
  ],
  itemBoxes: [
    { at: 1.8 },
    { at: 6 },
    { at: 16.4 },
  ],
  coins: [
    { at: 0.5, offset: 4, count: 3 },
    { at: 3.4, offset: -4, count: 3 },
    { at: 5.4, offset: 3, count: 3 },
    { at: 7.5, offset: 3, count: 3 },
    { at: 9.3, offset: -3, count: 3 },
    { at: 11.05, offset: 3, count: 3 },
    { at: 12.8, offset: -3, count: 3 },
    { at: 15.2, offset: 0, count: 3 },
    { at: 16.8, offset: -4, count: 3 },
    { at: 18.4, offset: 4, count: 3 },
    { at: 20.6, offset: 4, count: 3 },
  ],
  decor: [
    { type: 'tree', from: 0, to: 23, side: 'both', every: 20, dist: [5, 30], scale: [0.8, 1.4] },
    { type: 'bush', from: 0, to: 23, side: 'both', every: 13, dist: [1.5, 10], scale: [0.7, 1.4] },
    { type: 'flower', from: 0, to: 23, side: 'both', every: 8, dist: [1, 7], scale: [0.8, 1.5] },
    { type: 'rock', from: 0, to: 23, side: 'both', every: 20, dist: [2, 14], scale: [0.7, 1.7] },
    { type: 'lamp', from: 0, to: 23, side: 'both', every: 34, dist: [1.4, 1.4], scale: [1, 1] },
    { type: 'flag', from: 22, to: 1.4, side: 'both', every: 12, dist: [1.2, 1.2], scale: [1, 1] },
  ],
  props: [
    { type: 'lighthouse', x: 270, z: 250, scale: 2.6, rot: 2.6 },
    { type: 'house', x: 50, z: 30, scale: 1.3, rot: -1.4 },
    { type: 'house', x: 52, z: 66, scale: 1.2, rot: -1.8 },
    { type: 'house', x: 46, z: -30, scale: 1.2, rot: -1.2 },
    { type: 'house', x: 236, z: 60, scale: 1.3, rot: 0.6 },
    { type: 'house', x: 200, z: 100, scale: 1.2, rot: 2 },
    { type: 'windmill', x: 90, z: 80, scale: 1.6, rot: -0.6 },
    { type: 'boat', x: 420, z: 180, y: -5, scale: 1.6, rot: 0.4 },
    { type: 'boat', x: 430, z: 60, y: -5, scale: 1.4, rot: 2 },
    { type: 'boat', x: 300, z: -150, y: -5, scale: 1.6, rot: 1.2 },
    { type: 'boat', x: 180, z: -150, y: -5, scale: 1.4, rot: 2.7 },
    { type: 'ship', x: 470, z: 320, y: -5, scale: 1.6, rot: 0.9 },
    { type: 'balloon', x: 60, z: 280, y: 50, scale: 1.5, rot: 0 },
    { type: 'balloon', x: 380, z: -90, y: 54, scale: 1.5, rot: 0 },
  ],
};
