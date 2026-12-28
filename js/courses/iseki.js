// すなあらし遺跡(テーマ: 砂あらしの遺跡)。書き方の説明は soyokaze.js の先頭にあります。
// 砂あらしで先が見えにくい中、神殿と石像のあいだをぬけ、くずれた橋を飛びこえる
export default {
  id: 'iseki',
  name: 'すなあらし遺跡',
  theme: 'ruins',
  seed: 96,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 3, 18],          // 0 スタート
    [0, 85, 3, 18],          // 1
    [-16, 150, 3, 17],          // 2
    [-66, 186, 4, 16],          // 3
    [-128, 184, 6, 16],          // 4
    [-176, 220, 8, 16],          // 5
    [-188, 284, 9, 16],          // 6
    [-240, 322, 9, 16],          // 7
    [-300, 296, 8, 16],          // 8
    [-314, 232, 6, 16],          // 9
    [-300, 168, 5, 16],          // 10
    [-324, 106, 5, 16],          // 11
    [-316, 40, 6, 17],          // 12
    [-258, 10, 8, 17],          // 13
    [-192, 18, 9, 17],          // 14
    [-144, -22, 8, 17],          // 15
    [-140, -88, 5, 17],          // 16
    [-126, -134, 4, 18],          // 17
    [-82, -158, 3, 18],          // 18
    [-36, -148, 3, 18],          // 19
    [-4, -112, 3, 18],          // 20
    [0, -56, 3, 18],          // 21
  ],

  shoulder: 7,
  shoulders: [
    { from: 12.4, to: 14.4, side: 'both', width: 2 },
  ],
  bridges: [
    { from: 12.7, to: 14 },
  ],
  edges: [
    { from: 12.8, to: 13.9, side: 'both', type: 'drop' },
  ],
  dashPanels: [
    { at: 1.4, offset: 0 },
    { at: 4.4, offset: -3 },
    { at: 6.5, offset: 0 },
    { at: 10, offset: 3 },
    { at: 12.5, offset: 0 },
    { at: 15.5, offset: -4 },
    { at: 18.5, offset: 0 },
  ],
  ramps: [
    { at: 13.1, length: 9, height: 2.3, width: 15 },
    { at: 1.95, length: 7, height: 1.4, width: 7, offset: 5 },
    { at: 9.5, length: 7, height: 1.4, width: 7, offset: -4 },
  ],
  forks: [
    {
      from: 9.1, to: 12.16, gap: 14, cpu: 0.5,
      L: { width: 14, sign: 'danger', dash: [0.3, 0.62, 0.74] },
      R: { width: 16, sign: 'wide', dash: [0.68] },
      decor: [{ type: 'guardian', every: 60, scale: [0.95, 0.95], from: 0.8 }, { type: 'obelisk', every: 21, scale: [0.9, 1.1] }],
    },
  ],
  gimmicks: [
    { type: 'axe', at: 7.7, dir: 1 },
    { type: 'pillar', at: 19.44, dir: 1 },
    { type: 'pillar', at: 10.63, lane: 'L' },
  ],
  itemBoxes: [
    { at: 1.65 },
    { at: 5.6 },
    { at: 11.3 },
    { at: 16.4 },
  ],
  coins: [
    { at: 0.5, offset: -4, count: 3 },
    { at: 2.12, offset: 5, count: 3 },
    { at: 3.5, offset: 4, count: 3 },
    { at: 5.2, offset: -3, count: 3 },
    { at: 7.5, offset: -3, count: 3 },
    { at: 9.66, offset: -4, count: 3 },
    { at: 12.1, offset: 3, count: 3 },
    { at: 13.8, offset: 0, count: 3 },
    { at: 15.2, offset: 4, count: 3 },
    { at: 17.4, offset: -4, count: 3 },
    { at: 20.4, offset: 4, count: 3 },
  ],
  decor: [
    { type: 'ruin', from: 0, to: 22, side: 'both', every: 30, dist: [4, 18], scale: [0.8, 1.3] },
    { type: 'obelisk', from: 0, to: 22, side: 'both', every: 34, dist: [2, 7], scale: [0.8, 1.2] },
    { type: 'redrock', from: 0, to: 22, side: 'both', every: 22, dist: [2.5, 20], scale: [0.7, 1.7] },
    { type: 'cactus', from: 0, to: 22, side: 'both', every: 26, dist: [3, 24], scale: [0.8, 1.4] },
    { type: 'ballcactus', from: 0, to: 22, side: 'both', every: 22, dist: [1.2, 10], scale: [0.8, 1.4] },
    { type: 'flag', from: 21, to: 1.4, side: 'both', every: 12, dist: [1.2, 1.2], scale: [1, 1] },
  ],
  props: [
    { type: 'temple', x: -66, z: 108, scale: 1.6, rot: 2.6 },
    { type: 'temple', x: -244, z: 236, scale: 1.6, rot: 0.3 },
    { type: 'temple', x: 56, z: 40, scale: 1.4, rot: -1.57 },
    { type: 'guardian', x: -34, z: 44, scale: 1.6, rot: 1.57 },
    { type: 'guardian', x: -36, z: 84, scale: 1.6, rot: 1.57 },
    { type: 'guardian', x: 40, z: 96, scale: 1.5, rot: -1.8 },
    { type: 'guardian', x: -240, z: 72, scale: 2, rot: 0.3 },
    { type: 'guardian', x: -210, z: 140, scale: 1.8, rot: 1.2 },
    { type: 'guardian', x: -150, z: 120, scale: 1.8, rot: -0.4 },
    { type: 'guardian', x: -100, z: -60, scale: 1.7, rot: 1 },
    { type: 'pyramid', x: -410, z: 170, scale: 1.6, rot: 0.4 },
    { type: 'pyramid', x: -90, z: 280, scale: 1.4, rot: 0.8 },
    { type: 'mesa', x: -230, z: -110, scale: 1.3, rot: 2 },
  ],
};
