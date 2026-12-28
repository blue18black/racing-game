// ふうしゃ高原(テーマ: 高原)。書き方の説明は soyokaze.js の先頭にあります。
// 風車のならぶ丘を大きく波うちながら走る、道の広い高速コース
export default {
  id: 'fusha',
  name: 'ふうしゃ高原',
  theme: 'highland',
  seed: 63,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 4, 20],          // 0 スタート
    [0, 85, 4, 20],          // 1
    [34, 150, 7, 19],          // 2
    [32, 222, 11, 18],          // 3
    [-18, 272, 12, 18],          // 4
    [-88, 282, 7, 18],          // 5
    [-150, 246, 5, 18],          // 6
    [-168, 180, 8, 18],          // 7
    [-214, 134, 12, 18],          // 8
    [-284, 132, 14, 18],          // 9
    [-336, 86, 9, 18],          // 10
    [-338, 14, 5, 18],          // 11
    [-292, -36, 3, 18],          // 12
    [-222, -38, 7, 18],          // 13
    [-160, -42, 9, 18],          // 14
    [-128, -92, 6, 18],          // 15
    [-122, -152, 3, 19],          // 16
    [-84, -196, 2, 19],          // 17
    [-30, -190, 3, 14],          // 18 風車の中を通るので、ここだけ細い
    [0, -140, 4, 14.5],          // 19
    [0, -70, 4, 20],          // 20
  ],

  shoulder: 9,
  shoulders: [
    { from: 8, to: 9.6, side: 'both', width: 4 },
    { from: 18.35, to: 19.25, side: 'both', width: 1.6 },
  ],
  edges: [
    { from: 8.6, to: 9.6, side: 'both', type: 'drop' },
  ],
  dashPanels: [
    { at: 1.3, offset: 0 },
    { at: 4.6, offset: 4 },
    { at: 8.3, offset: 0 },
    { at: 11.4, offset: -5 },
    { at: 14.3, offset: 4 },
    { at: 19.4, offset: -5 },
  ],
  ramps: [
    { at: 8.75, length: 11, height: 2.8, width: 17 },
    { at: 3.3, length: 7, height: 1.4, width: 8, offset: -5 },
    { at: 13.3, length: 8, height: 1.6, width: 9, offset: 4 },
  ],
  forks: [
    {
      from: 11.47, to: 14.28, gap: 20, cpu: 0.5,
      L: { width: 16, sign: 'wide', dash: [0.33, 0.68] },
      R: { width: 13, sign: 'jump', up: 5.5, jump: true },
      decor: [{ type: 'windmill', every: 80, scale: [0.9, 1], from: 0.9 }, { type: 'sheep', every: 19, scale: [1, 1.2] }, { type: 'tulip', every: 5, scale: [1, 1.4] }],
    },
  ],
  gimmicks: [
    { type: 'cheese', at: 7.27, dir: 1 },
    { type: 'mill', at: 18.77, dir: 1, look: 'blue' },
  ],
  itemBoxes: [
    { at: 1.8 },
    { at: 5.6 },
    { at: 16.4 },
  ],
  coins: [
    { at: 0.5, offset: -5, count: 3 },
    { at: 2.5, offset: 4, count: 3 },
    { at: 3.46, offset: -5, count: 3 },
    { at: 6.5, offset: 4, count: 3 },
    { at: 7.6, offset: -4, count: 3 },
    { at: 9.6, offset: 0, count: 3 },
    { at: 11.6, offset: 4, count: 3 },
    { at: 13.44, offset: 4, count: 3 },
    { at: 15.5, offset: -4, count: 3 },
    { at: 17.5, offset: 4, count: 3 },
    { at: 19.7, offset: 5, count: 3 },
  ],
  decor: [
    { type: 'tulip', from: 0, to: 21, side: 'both', every: 3.2, dist: [1, 11], scale: [0.9, 1.7] },
    { type: 'tree', from: 0, to: 21, side: 'both', every: 26, dist: [6, 34], scale: [0.8, 1.5] },
    { type: 'hay', from: 0, to: 21, side: 'both', every: 34, dist: [2.5, 16], scale: [0.9, 1.4] },
    { type: 'sheep', from: 0, to: 21, side: 'both', every: 26, dist: [2, 16], scale: [0.9, 1.3] },
    { type: 'bush', from: 0, to: 21, side: 'both', every: 22, dist: [2, 14], scale: [0.7, 1.3] },
    { type: 'flag', from: 19.8, to: 1.4, side: 'both', every: 12, dist: [1.2, 1.2], scale: [1, 1] },
  ],
  props: [
    { type: 'windmill', x: -55, z: 60, scale: 1.9, rot: 0.8 },
    { type: 'windmill', x: -95, z: 95, scale: 1.6, rot: 0.4 },
    { type: 'windmill', x: -90, z: 175, scale: 1.8, rot: 1.4 },
    { type: 'windmill', x: -55, z: 215, scale: 1.5, rot: 2 },
    { type: 'windmill', x: -270, z: 60, scale: 1.9, rot: 0.4 },
    { type: 'windmill', x: -215, z: 40, scale: 1.6, rot: -0.5 },
    { type: 'windmill', x: 85, z: 60, scale: 1.9, rot: -1.4 },
    { type: 'windmill', x: 95, z: 185, scale: 2, rot: -2 },
    { type: 'windmill', x: -60, z: -110, scale: 1.8, rot: 0.3 },
    { type: 'windmill', x: -250, z: 210, scale: 2, rot: 2.6 },
    { type: 'windmill', x: 60, z: -120, scale: 1.7, rot: -1 },
    { type: 'house', x: -70, z: 10, scale: 1.3, rot: 1.4 },
    { type: 'house', x: -60, z: -30, scale: 1.2, rot: 1.7 },
    { type: 'house', x: 60, z: 10, scale: 1.3, rot: -1.4 },
  ],
};
