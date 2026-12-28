// 天空回廊(テーマ: 夕暮れの空)。書き方の説明は soyokaze.js の先頭にあります。
// 夕暮れの空にうかぶ大理石の回廊。自分の通る道の上をまたぎ、柵のない橋がつづく最終コース
export default {
  id: 'tenku',
  name: '天空回廊',
  theme: 'corridor',
  seed: 162,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 12, 18],          // 0 スタート
    [0, 90, 12, 18],          // 1
    [26, 154, 14, 17],          // 2
    [88, 182, 17, 16],          // 3
    [150, 156, 20, 16],          // 4
    [178, 98, 22, 16],          // 5
    [146, 46, 23, 16],          // 6
    [80, 34, 24, 16],          // 7
    [0, 38, 24, 16],          // 8
    [-80, 34, 23, 16],          // 9
    [-142, 58, 21, 16],          // 10
    [-172, 116, 19, 16],          // 11
    [-156, 180, 18, 16],          // 12
    [-176, 240, 19, 16],          // 13
    [-232, 274, 20, 16],          // 14
    [-292, 250, 20, 16],          // 15
    [-314, 190, 18, 16],          // 16
    [-300, 126, 17, 16],          // 17
    [-318, 64, 16, 16],          // 18
    [-300, 2, 15, 16],          // 19
    [-242, -26, 14, 17],          // 20
    [-180, -30, 14, 17],          // 21
    [-128, -64, 13, 17],          // 22
    [-104, -120, 12, 17],          // 23
    [-58, -154, 12, 18],          // 24
    [-14, -132, 12, 18],          // 25
    [0, -76, 12, 18],          // 26
  ],

  shoulder: 2.5,
  shoulders: [
    { from: 22.5, to: 26, side: 'both', width: 5 },
  ],
  bridges: [
    { from: 0, to: 27 },
  ],
  edges: [
    { from: 4, to: 4.8, side: 'L', type: 'drop' },
    { from: 6.8, to: 9.2, side: 'both', type: 'drop' },
    { from: 12.2, to: 13, side: 'both', type: 'drop' },
    { from: 14.4, to: 16.2, side: 'L', type: 'drop' },
    { from: 19.8, to: 21.8, side: 'both', type: 'drop' },
  ],
  dashPanels: [
    { at: 1.4, offset: 0 },
    { at: 3.4, offset: -3 },
    { at: 6.7, offset: 0 },
    { at: 8.5, offset: 3 },
    { at: 11.4, offset: -3 },
    { at: 16.6, offset: 0 },
    { at: 19.8, offset: -3 },
    { at: 21.3, offset: 3 },
    { at: 23.4, offset: 0 },
  ],
  ramps: [
    { at: 7.3, length: 9, height: 2.2, width: 14 },
    { at: 20.3, length: 9, height: 2.3, width: 15 },
    { at: 12.4, length: 8, height: 1.6, width: 13 },
  ],
  forks: [
    {
      from: 9.83, to: 13.42, gap: 18, cpu: 0.5, hole: true,
      L: { width: 16, sign: 'wide', dash: [0.33, 0.68] },
      R: { width: 12, sign: 'danger', dash: [0.3, 0.68] },
    },
  ],
  gimmicks: [
    { type: 'statue', at: 4.33, dir: 1 },
    { type: 'bell', at: 25.3, dir: 1 },
    { type: 'statue', at: 11.62, lane: 'R' },
  ],
  itemBoxes: [
    { at: 1.8 },
    { at: 5.5 },
    { at: 10.6 },
    { at: 17.3 },
    { at: 22.6 },
  ],
  coins: [
    { at: 0.5, offset: -4, count: 3 },
    { at: 2.5, offset: 3, count: 3 },
    { at: 4.5, offset: 3, count: 3 },
    { at: 6.2, offset: -3, count: 3 },
    { at: 8, offset: 0, count: 3 },
    { at: 9.6, offset: 3, count: 3 },
    { at: 11.7, offset: 3, count: 3 },
    { at: 13.6, offset: -3, count: 3 },
    { at: 15.4, offset: 3, count: 3 },
    { at: 18.4, offset: -3, count: 3 },
    { at: 21, offset: 0, count: 3 },
    { at: 23.6, offset: 4, count: 3 },
    { at: 25.4, offset: 4, count: 3 },
  ],
  decor: [
    { type: 'column', from: 0, to: 27, side: 'both', every: 19, dist: [1.3, 1.3], scale: [1, 1], onRoad: true },
  ],
  props: [
    { type: 'portico', x: 6.8, z: 117.9, y: 12.3, scale: 0.95, rot: 0.3 },
    { type: 'portico', x: -314, z: 190, y: 18, scale: 0.92, rot: 0.06 },
    { type: 'portico', x: -104, z: -120, y: 12, scale: 0.95, rot: -0.66 },
    { type: 'skyhall', x: 84, z: 104, y: 8, scale: 1.5, rot: 0 },
    { type: 'skyhall', x: -240, z: 196, y: 10, scale: 1.3, rot: 0 },
    { type: 'skyhall', x: -90, z: 120, y: 4, scale: 1.1, rot: 0 },
    { type: 'skyhall', x: -240, z: 60, y: 6, scale: 1.2, rot: 0 },
    { type: 'skyhall', x: 130, z: -90, y: 14, scale: 2, rot: 0 },
    { type: 'skyhall', x: -420, z: 0, y: 20, scale: 2.2, rot: 0 },
    { type: 'skyhall', x: 40, z: 300, y: 20, scale: 2, rot: 0 },
    { type: 'island', x: -80, z: 250, y: 14, scale: 1.8, rot: 1 },
    { type: 'island', x: -400, z: 250, y: 18, scale: 2, rot: 3 },
    { type: 'island', x: 90, z: -20, y: 6, scale: 1.4, rot: 2 },
    { type: 'island', x: -190, z: -120, y: 10, scale: 1.7, rot: 5 },
    { type: 'balloon', x: -60, z: 200, y: 48, scale: 1.4, rot: 0 },
    { type: 'balloon', x: -330, z: -80, y: 50, scale: 1.5, rot: 0 },
    { type: 'balloon', x: 220, z: 190, y: 54, scale: 1.5, rot: 0 },
  ],
};
