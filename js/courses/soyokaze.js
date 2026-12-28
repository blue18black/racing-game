// そよかぜ岬サーキット(テーマ: 草原)
//
// 【コースデータの書き方】
// points : 中心線の点 [x, z, 高さ, 道幅]。最後の点は自動で最初の点につながる。
//          点0がスタートライン、点0→点1が進行方向。
// 位置の指定(from / to / at)は「点の番号」。3.5 なら点3と点4の中間。
//          from > to にすると、スタートラインをまたぐ区間になる。
// side   : 'L' 左 / 'R' 右 / 'both' 両方(進行方向から見て)
// edges  : 指定しない区間は柵(壁)。type:'drop' は柵なしで、出ると落下。
// forks  : 左右に分かれる道。L と R に幅、高さ、ダッシュ板などを書く(くわしくは track.js の _buildForks)。
//          この区間にある dashPanels / ramps / itemBoxes / coins は置かれず、forks に書いた物だけになる。
//          アイテムの箱(box)とコイン(coin)は、不公平にならないよう、必ず両方の道に同じだけ置かれる。
// shoulders : 道の外側の草地の幅。急カーブの内側は自動で狭くなる。
export default {
  id: 'soyokaze',
  name: 'そよかぜ岬サーキット',
  theme: 'meadow',
  seed: 7,
  rev: 2,                 // 仕掛けなどを足してタイムが変わったら増やす。タイムアタックの記録を、前の形の分と分ける

  points: [
    [0, 0, 0, 18],        // 0 スタート
    [0, 70, 0, 18],
    [10, 140, 0, 17],
    [52, 187, 2, 17],     // 3 最初の大きな左カーブ
    [117, 182, 5, 16],
    [147, 139, 8, 12.5],  // 5 丘の頂上へ。風車の中を通るので、ここだけ細い
    [155, 61, 9, 12.5],
    [184, 28, 7, 16],     // 7 切り返し
    [240, 28, 4, 16],
    [272, 76, 2, 16],
    [272, 138, 2, 16],    // 10
    [308, 184, 3, 16],
    [360, 166, 5, 16],    // 12 岬の先端(左回り)
    [376, 102, 6, 15],
    [350, 32, 5, 15],     // 14 海沿いの下り
    [302, -34, 3, 17],
    [226, -62, 3, 18],    // 16 ジャンプ台の直線
    [150, -62, 1, 18],
    [92, -86, 0, 17],     // 18
    [36, -102, 0, 17],
    [2, -62, 0, 18],      // 20 最終カーブ
  ],

  shoulder: 6,
  shoulders: [
    { from: 0, to: 2, side: 'both', width: 5 },
    { from: 3, to: 4.7, side: 'both', width: 8 },
    { from: 5.1, to: 5.9, side: 'both', width: 1.6 },
    { from: 11.5, to: 15.2, side: 'both', width: 3.5 },
    { from: 18, to: 20.5, side: 'both', width: 8 },
  ],

  edges: [
    { from: 12.4, to: 14.8, side: 'R', type: 'drop' },
    { from: 16.2, to: 17.2, side: 'both', type: 'drop' },
  ],

  dashPanels: [
    { at: 1.0, offset: 3.5 },
    { at: 6.4, offset: -3 },
    { at: 10.2, offset: 0 },
    { at: 14.4, offset: 3 },
    { at: 15.75, offset: 0 },
  ],

  ramps: [
    { at: 16.3, length: 9, height: 2.2, width: 14 },
    { at: 9.4, length: 7, height: 1.3, width: 7, offset: 4 },
  ],

  // 動く仕掛け。書き方は gimmicks.js
  forks: [
    {
      from: 14.93, to: 18.13, gap: 20, cpu: 0.5,
      L: { width: 16, sign: 'wide', dash: [0.33, 0.68] },
      R: { width: 12, sign: 'dash', dash: [0.33, 0.68] },
      decor: [{ type: 'windmill', every: 95, scale: [0.9, 1], from: 0.5 }, { type: 'tree', every: 17, scale: [0.8, 1.2] }, { type: 'flower', every: 7, scale: [0.9, 1.4] }],
    },
  ],
  gimmicks: [
    { type: 'mill', at: 5.45, dir: 1 },
    { type: 'hay', at: 13.75, dir: 1 },          // 右は海。左の山から転がって、がけの下へ落ちる
  ],

  // アイテムの箱。道の幅いっぱいに自動で並ぶ(count で個数も決められる)
  itemBoxes: [
    { at: 1.75 },
    { at: 7.5 },
    { at: 11.8 },
  ],

  // コイン。at から count 枚が縦に並ぶ。offset: 横位置、slide: 1枚ごとに横へずれる量
  coins: [
    { at: 0.35, offset: -4, count: 3 },
    { at: 2.9, offset: -4, count: 3 },
    { at: 4.6, offset: -3, count: 3, slide: 0.8 },
    { at: 6.6, offset: 4, count: 3 },
    { at: 8.4, offset: -2, count: 3, slide: 1.2 },
    { at: 9.62, offset: 4, count: 3 },
    { at: 10.9, offset: 3, count: 3 },
    { at: 13.1, offset: 5, count: 3 },
    { at: 15.1, offset: -3, count: 3 },
    { at: 17.2, offset: 0, count: 3, slide: -0.8 },
    { at: 19.4, offset: 4, count: 3 },
  ],

  // 道沿いの飾り。dist は柵の外側からの距離
  decor: [
    { type: 'tree', from: 0, to: 21, side: 'both', every: 13, dist: [4, 26], scale: [0.8, 1.5] },
    { type: 'pine', from: 3, to: 8, side: 'both', every: 9, dist: [3, 30], scale: [0.8, 1.6] },
    { type: 'bush', from: 0, to: 21, side: 'both', every: 9, dist: [1.5, 9], scale: [0.7, 1.4] },
    { type: 'flower', from: 0, to: 21, side: 'both', every: 5, dist: [1, 7], scale: [0.8, 1.5] },
    { type: 'rock', from: 11, to: 18, side: 'both', every: 15, dist: [2, 12], scale: [0.7, 1.8] },
    { type: 'flag', from: 20.2, to: 1.4, side: 'both', every: 12, dist: [1.2, 1.2], scale: [1, 1] },
  ],

  // 置く場所を直接決める飾り
  props: [
    { type: 'windmill', x: 95, z: 110, scale: 1.5, rot: 2.6 },
    { type: 'windmill', x: 205, z: 95, scale: 1.2, rot: 3.6 },
    { type: 'house', x: 66, z: 95, scale: 1.1, rot: 1.2 },
    { type: 'house', x: 78, z: 20, scale: 1.2, rot: -1.2 },
    { type: 'house', x: 58, z: -12, scale: 1.0, rot: -0.6 },
    { type: 'balloon', x: 60, z: 240, y: 46, scale: 1.4 },
    { type: 'balloon', x: 215, z: 170, y: 58, scale: 1.7 },
    { type: 'balloon', x: 250, z: -140, y: 42, scale: 1.5 },
  ],
};
