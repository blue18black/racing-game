// 動く仕掛けの見た目。形は shapes.js の部品で作り、位置は gimmicks.js の計算をそのまま使う(当たり判定とずれない)。
import {
  BoxGeometry, CanvasTexture, CircleGeometry, ConeGeometry, CylinderGeometry, DodecahedronGeometry, Euler, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Path, PlaneGeometry, Quaternion,
  SRGBColorSpace, Shape, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { OUTSIDE, SIZE, burst, cloudAt, pressAt, ringing, shuttle, trainAt } from './gimmicks.js';
import { FINE } from './models.js';
import { PROPS } from './props.js';
import { atDetail, part } from './shapes.js';

const TAU = Math.PI * 2;
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const box = (w, h, d, c, at, rot) => part(new BoxGeometry(w, h, d), c, at, rot);
const cyl = (a, b, h, c, at, rot, n = 16) => part(new CylinderGeometry(a, b, h, n), c, at, rot);
const ball = (r, c, at, scale) => part(new SphereGeometry(r, 12, 9), c, at, [0, 0, 0], scale);
const ring = (r, t, c, at, rot = [Math.PI / 2, 0, 0], arc = TAU) => part(new TorusGeometry(r, t, 8, 28, arc), c, at, rot);
const make = (f) => atDetail(FINE ? 3 : 2, () => mergeGeometries(f().flat(9)));
const mod1 = (a, n) => ((a % n) + n) % n;
const WOOD = 0xb8763f, DARK = 0x8b5a34, CREAM = 0xfff3dc, RED = 0xff5f4a, YELLOW = 0xffc53d;

/** 道をまたぐ門の足。side=道のまん中から足まで */
const legs = (side, h, c, base) => [-1, 1].flatMap((k) => [-1.7, 1.7].map((z) => [box(0.9, h, 0.9, c, [k * side, h / 2, z]), box(1.6, 0.8, 1.6, base, [k * side, 0.4, z])]).concat([box(0.5, 0.5, 3.4, c, [k * side, h * 0.35, 0]), box(0.5, 0.5, 3.4, c, [k * side, h * 0.7, 0])]));

// ---------- 形 ----------
const MODELS = {
  millHub: () => [cyl(0.8, 0.8, 3, DARK, [0, 0, 1.3], [Math.PI / 2, 0, 0]), ball(1.25, YELLOW, [0, 0, -0.4], [1, 1, 0.7]), ring(1.2, 0.16, 0xffffff, [0, 0, -0.3], [0, 0, 0])],
  /** 羽根4枚。まん中が軸で、下向きが1枚目 */
  millBlades: () => range(4, (i) => {
    const a = (i * TAU) / 4, R = SIZE.mill.R, at = (r, o, z = 0) => [Math.sin(a) * r + Math.cos(a) * o, -Math.cos(a) * r + Math.sin(a) * o, z], q = [0, 0, a], from = 4.2, mid = (R + from) / 2, len = R - from;
    return [box(0.5, R, 0.4, DARK, at(R / 2, 0), q), box(2.6, len, 0.1, i & 1 ? 0xffffff : 0xffb3a6, at(mid, 0, 0.08), q), ...[-1.3, 1.3].map((o) => box(0.2, len, 0.26, RED, at(mid, o), q)), ...range(8, (k) => box(2.7, 0.18, 0.24, RED, at(from + 0.09 + (k * (len - 0.18)) / 7, 0), q))];
  }),
  hay: () => {
    const { r } = SIZE.hay, c = 0xe9bd4c, d = 0xc9942f;
    return [cyl(r, r, 2.9, c, [0, 0, 0], [Math.PI / 2, 0, 0], 26), ...[-1.46, 1.46].flatMap((z) => [0.35, 0.75, 1.15, 1.5].map((q) => ring(q, 0.07, d, [0, 0, z], [0, 0, 0]))), ...[-0.8, 0, 0.8].map((z) => ring(r + 0.01, 0.09, 0xf7dc8a, [0, 0, z], [0, 0, 0])), ...range(26, (i) => box(0.07, 0.1, 1 + (i % 3) * 0.7, i & 1 ? d : 0xffe08a, [Math.cos(i * 2.4) * r, Math.sin(i * 2.4) * r, ((i * 0.37) % 1.6) - 0.8], [0, 0, i * 2.4]))];
  },
  /** 干し草の山。ここから転がり出る */
  hayPile: () => [[-1.9, 1.7, -1.6], [1.6, 1.7, -1.7], [-1.8, 1.7, 1.8], [1.9, 1.7, 1.6], [0, 4.4, -1.4], [0, 4.4, 1.5], [0, 6.6, 0]].map(([x, y, z], i) => [cyl(1.7, 1.7, 3, i & 1 ? 0xe9bd4c : 0xdcae3e, [x, y, z], [Math.PI / 2, 0, 0], 24), ring(1.71, 0.09, 0xf7dc8a, [x, y, z], [0, 0, 0])]),
  boulder: () => [part(new DodecahedronGeometry(SIZE.boulder.r * 1.06), 0xc47a45)],
  boulderPile: () => [[-2.6, 2.2, 0, 3.6], [2.4, 1.9, -1.4, 3.3], [1.2, 2, 3, 3], [0, 5.4, 0.4, 3.1], [-2, 1.2, -3.4, 2.4]].map(([x, y, z, r], i) => part(new DodecahedronGeometry(r), [0xc9703f, 0xb86236, 0xd58450][i % 3], [x, y, z], [i, i * 2, i])),
  forklift: () => [
    box(2.6, 0.9, 1.9, 0xffb01f, [-0.9, 0.85, 0]), box(0.9, 1.1, 1.95, 0x39435a, [-2, 1.05, 0]), box(0.8, 0.25, 1.2, 0x2c3446, [-0.9, 1.4, 0]), box(0.25, 0.9, 1.2, 0x2c3446, [-1.4, 1.8, 0]),
    ...[-0.85, 0.85].flatMap((z) => [box(0.12, 1.5, 0.12, 0x39435a, [0.1, 2, z]), box(0.12, 1.5, 0.12, 0x39435a, [-1.9, 2, z]), ...[-1.8, 0].map((x) => cyl(0.46, 0.46, 0.36, 0x22283a, [x, 0.46, z * 1.05], [Math.PI / 2, 0, 0]))]), box(2.3, 0.14, 1.95, 0xffb01f, [-0.9, 2.8, 0]), ball(0.2, 0xff6a2a, [-0.9, 3, 0]),
    ...[-0.4, 0.4].map((z) => [box(0.16, 2.6, 0.16, 0x5a6478, [0.55, 1.5, z]), box(1.9, 0.1, 0.24, 0x5a6478, [1.5, 0.35, z])]), box(1.7, 1.5, 1.8, 0xc98d4e, [1.55, 1.15, 0]), ...[0.45, 1.85].map((y) => box(1.76, 0.16, 1.86, 0xa86f38, [1.55, y, 0])),
  ],
  /** コーヒーカップ。c=色。受け皿、大きな取っ手、水玉、中のお茶とスプーン */
  ...Object.fromEntries([0xff5f8f, 0x2fa4ec, 0xffb21f, 0x35bf7a].map((c, n) => [`cup${n}`, () => {
    const { r, tall } = SIZE.cups, wall = (y) => r * (0.62 + 0.36 * ((y - 0.3) / (tall - 0.3)) ** 0.6);
    return [
      cyl(r * 1.08, r * 0.7, 0.26, 0xffffff, [0, 0.13, 0], [0, 0, 0], 40), ring(r * 1.05, 0.1, c, [0, 0.26, 0]),
      ...range(6, (i) => { const y = 0.3 + (i * (tall - 0.3)) / 6, u = y + (tall - 0.3) / 6; return part(new CylinderGeometry(wall(u), wall(y), u - y + 0.01, 40, 1, true), i === 4 ? 0xffffff : c, [0, (y + u) / 2, 0]); }),
      cyl(wall(tall) - 0.02, wall(tall) - 0.02, 0.05, 0x7a3d1d, [0, tall - 0.22, 0], [0, 0, 0], 40), ring(wall(tall), 0.15, 0xffffff, [0, tall, 0]),
      ring(0.82, 0.24, 0xffffff, [r * 0.98, tall * 0.55, 0], [0, 0, 0]),
      ...range(8, (i) => { const a = (i * TAU) / 8 + 0.4, y = 0.95, k = wall(y) - 0.03; return part(new SphereGeometry(0.36, 14, 10), 0xffffff, [Math.cos(a) * k, y, Math.sin(a) * k], [0, -a, 0], [0.25, 1, 1]); }),
      cyl(0.09, 0.09, 2.6, 0xe8edf4, [-r * 0.45, tall + 0.35, 0.3], [0, 0, 0.55], 8), ball(0.3, 0xe8edf4, [-r * 0.45 - 0.7, tall + 1.45, 0.3], [1, 1.3, 0.5]),
    ];
  }])),
  /** カップが回る道すじのレール */
  disk: () => [-0.75, 0.75].flatMap((k) => [ring(SIZE.cups.orbit + k, 0.085, 0xffd257, [0, 0.05, 0])]),
  /** 門からつるす大きなティーポット。遠くからの目印 */
  teapot: () => {
    const y = 0, w = 0xffffff, c = 0xff5f8f;
    return [
      cyl(2.3, 0.8, 0.5, YELLOW, [0, y - 2.2, 0], [0, 0, 0], 28),
      ball(2.35, w, [0, y, 0], [1, 0.88, 1]), ring(2.33, 0.17, c, [0, y - 0.1, 0]), cyl(1.25, 1.45, 0.24, c, [0, y + 1.85, 0], [0, 0, 0], 28), ball(1.2, w, [0, y + 1.9, 0], [1, 0.55, 1]), ball(0.4, YELLOW, [0, y + 2.75, 0]),
      ring(1.15, 0.26, c, [-2.5, y + 0.15, 0], [0, 0, 0]), cyl(0.33, 0.68, 2.6, w, [2.75, y + 0.45, 0], [0, 0, -0.75], 18), ring(0.36, 0.1, YELLOW, [3.63, y + 1.4, 0], [Math.PI / 2, 0.75, 0]),
      ...range(6, (i) => { const a = (i * TAU) / 6 + 0.5; return ball(0.42, c, [Math.cos(a) * 1.98, y + 0.95, Math.sin(a) * 1.98], [1, 1, 1]); }),
    ];
  },
  /** 機関車。+X が前 */
  loco: () => {
    const K = 0x2c3140, R = 0xd63a2c, G = 0xffc531, w = (x, r) => [-1, 1].flatMap((z) => [cyl(r, r, 0.24, R, [x, r + 0.1, z * 0.95], [Math.PI / 2, 0, 0], 22), cyl(r * 0.35, r * 0.35, 0.34, G, [x, r + 0.1, z * 0.95], [Math.PI / 2, 0, 0], 12)]);
    return [
      cyl(0.92, 0.92, 3.5, K, [0.85, 1.75, 0], [0, 0, Math.PI / 2], 28), cyl(0.97, 0.97, 0.3, R, [2.62, 1.75, 0], [0, 0, Math.PI / 2], 28), cyl(0.62, 0.62, 0.36, K, [2.68, 1.75, 0], [0, 0, Math.PI / 2], 24), ...[-0.4, 0.7, 1.8].map((x) => ring(0.94, 0.07, G, [x, 1.75, 0], [0, Math.PI / 2, 0])),
      box(5.4, 0.35, 1.9, R, [0, 0.8, 0]), box(1.7, 1.9, 2.2, R, [-1.9, 1.9, 0]), box(2.2, 0.2, 2.6, K, [-1.9, 3.1, 0]), ...[-1, 1].map((z) => [box(0.85, 0.75, 0.1, 0xffe9a6, [-1.9, 2.25, z * 1.09]), box(1.72, 0.14, 0.06, G, [-1.9, 1.65, z * 1.12])]),
      cyl(0.27, 0.34, 1, K, [1.85, 3, 0]), cyl(0.62, 0.3, 0.55, K, [1.85, 3.6, 0]), ring(0.6, 0.08, G, [1.85, 3.85, 0]), ball(0.44, G, [0.55, 2.7, 0], [1, 1.1, 1]), cyl(0.36, 0.36, 0.4, G, [2.75, 2.75, 0], [0, 0, Math.PI / 2]), cyl(0.28, 0.28, 0.42, 0xfffbe0, [2.8, 2.75, 0], [0, 0, Math.PI / 2]),
      ...range(7, (i) => box(1.05, 0.12, 0.16, G, [3, 0.5, (i - 3) * 0.3], [0, 0, -0.75])), box(0.2, 0.3, 2.2, R, [2.65, 0.95, 0]), ...w(-1.75, 0.62), ...w(-0.3, 0.62), ...w(1.1, 0.46), ...w(2.05, 0.46), ...[-1, 1].map((z) => box(2, 0.13, 0.1, G, [-1, 0.72, z * 1.12])),
    ];
  },
  /** 金の鉱石を積んだ貨車 */
  wagon: () => { const W = 0x8a5630, K = 0x3a4152; return [box(3.5, 0.3, 1.8, K, [0, 0.8, 0]), ...range(3, (i) => box(3.5, 0.36, 0.14, i & 1 ? 0x9d653a : W, [0, 1.15 + i * 0.38, 1.12])), ...range(3, (i) => box(3.5, 0.36, 0.14, i & 1 ? 0x9d653a : W, [0, 1.15 + i * 0.38, -1.12])), ...[-1.75, 1.75].map((x) => box(0.14, 1.12, 2.3, W, [x, 1.5, 0])), ...[-1.2, 0, 1.2].flatMap((x) => [-1.2, 1.2].map((z) => box(0.16, 1.2, 0.1, K, [x, 1.5, z]))), box(3.4, 0.4, 2.1, 0x5b4636, [0, 1.75, 0]), ...range(16, (i) => part(new DodecahedronGeometry(0.34 + (i % 3) * 0.09), i % 3 ? 0xffc62b : 0xb0773f, [((i * 0.73) % 3) - 1.5, 2.05 + (i % 2) * 0.2, ((i * 0.47) % 1.7) - 0.85], [i, i * 2, 0])), box(1, 0.16, 0.3, K, [2.05, 0.8, 0]), ...[-1.05, 1.05].flatMap((x) => [-0.95, 0.95].map((z) => cyl(0.42, 0.42, 0.22, K, [x, 0.5, z], [Math.PI / 2, 0, 0], 18)))]; },
  /** 踏切の信号。柱としましまのバツ印。ランプは別に光らせる */
  signal: () => [...range(6, (i) => cyl(0.16, 0.16, 0.8, i & 1 ? 0x2a2440 : 0xffc800, [0, 0.4 + i * 0.8, 0], [0, 0, 0], 14)), ...[-1, 1].flatMap((k) => range(5, (i) => box(0.72, 0.42, 0.12, i & 1 ? 0x2a2440 : 0xffc800, [(i - 2) * 0.72 * Math.SQRT1_2, 5.3 + k * (i - 2) * 0.72 * Math.SQRT1_2, -0.12 - (k > 0 ? 0.08 : 0)], [0, 0, (k * Math.PI) / 4]))), box(2.3, 0.2, 0.2, 0x2a2440, [0, 3.6, 0]), ...[-0.85, 0.85].map((x) => cyl(0.55, 0.55, 0.16, 0x2a2440, [x, 3.6, -0.08], [Math.PI / 2, 0, 0], 26))],
  /** しゃだん機の棒。根もとが原点で、+Z へのびる */
  barrier: () => [...range(8, (i) => box(0.2, 0.3, 0.66, i & 1 ? 0xffffff : 0xe23b33, [0, 0, 0.5 + i * 0.66])), box(0.5, 0.6, 0.7, 0x2a2440, [0, 0, 0])],
  barrierPost: () => [box(0.55, 1.35, 0.55, 0xffc800, [0, 0.55, 0])],
  /** 坑道の入口。原点は線路の上で、-Z の側が道 */
  tunnel: () => {
    const rock = [0xc9703f, 0xb86236, 0xd58450], W = 0x8a5630;
    return [
      ...[[-4, 1.5, 2.6, 3], [4, 1.5, 2.6, 3], [-3.5, 4.6, 3.4, 2.9], [3.5, 4.6, 3.4, 2.9], [0, 6.6, 3.6, 3.2], [-4.6, 1.4, 6, 3.6], [4.6, 1.4, 6, 3.6], [0, 5.4, 7, 3.9], [-2.8, 3.4, 8, 3.6], [2.8, 3.4, 8, 3.6], [-6.4, 0.4, 3, 1.8], [6.4, 0.4, 3.2, 1.8]].map(([x, y, z, r], i) => part(new DodecahedronGeometry(r), rock[i % 3], [x, y, z], [i, i * 2, i])),
      box(3.9, 4.3, 0.2, 0x140c10, [0, 2.1, 1.6]), ...[-1, 1].map((k) => [box(0.6, 4.6, 0.7, W, [k * 2.05, 2.1, 0]), box(0.4, 1.5, 0.5, W, [k * 1.55, 3.9, 0], [0, 0, k * 0.75]), box(0.25, 4.4, 1.8, 0x3a251a, [k * 1.95, 2.1, 0.9]), ball(0.28, 0xffd86a, [k * 2.05, 3.5, -0.5])]), box(5.4, 0.7, 0.85, W, [0, 4.6, 0]), box(4.2, 0.3, 1.8, 0x3a251a, [0, 4.35, 0.9]),
      box(2.6, 0.9, 0.16, 0xffe2a8, [0, 5.35, -0.3]), ...[-1, 1].map((k) => box(1.5, 0.17, 0.1, 0x5a3a22, [0, 5.35, -0.42], [0, 0, k * 0.45])),
    ];
  },
  /** バイキング船。原点は軸の高さで、船は L だけ下 */
  ship: () => {
    const { L, hull, half } = SIZE.ship, y = -L, w = 0xa5552f, len = half + hull;
    return [
      ...range(5, (i) => { const k = 1 - i * 0.055, v = y - hull + 0.35 + i * 0.6; return box(len * 2 * (0.66 + i * 0.075), 0.62, 2.9 * (0.62 + i * 0.09) * k, i & 1 ? 0xc06a3c : w, [0, v + i * 0.02, 0]); }),
      box(len * 1.8, 0.2, 2.5, 0xe0a468, [0, y + hull - 0.25, 0]), ...[-1, 1].map((k) => [box(0.6, 3.2, 0.6, YELLOW, [k * len * 0.97, y + 1.6, 0], [0, 0, k * -0.35]), ball(0.62, YELLOW, [k * len * 1.07, y + 3.2, 0]), box(len * 1.96, 0.24, 0.22, YELLOW, [0, y + hull, k * 1.5]), ...range(6, (i) => cyl(0.42, 0.42, 0.14, [0xff5f6f, 0x3fb8ef, 0x4fd08a][i % 3], [(i - 2.5) * 1.75, y + 0.65, k * 1.5], [Math.PI / 2, 0, 0]))]),
      ...[-1, 1].flatMap((x) => [-1.5, 1.5].map((z) => box(0.3, L - 0.8, 0.3, 0xfff3dd, [x * 1.9, -L / 2 + 0.4, z], [0, 0, x * 0.255]))), cyl(0.55, 0.55, 4.4, YELLOW, [0, 0, 0], [Math.PI / 2, 0, 0]),
      ...range(4, (i) => [box(0.24, 0.8, 2, 0xff5f8f, [(i - 1.5) * 2.3, y + hull + 0.2, 0])]),
    ];
  },
  // ---------- ほかのカップの仕掛け。名前のうしろに Glow が付く物は、自分で光る部分 ----------
  snowball: () => { const { r } = SIZE.snowball; return [ball(r * 0.97, 0xf6fbff, [0, 0, 0]), ...range(20, (i) => { const y = 1 - (2 * i + 1) / 20, q = Math.sqrt(1 - y * y), a = i * 2.4, k = r * 0.62; return ball(r * 0.42, i % 3 ? 0xffffff : 0xe3effb, [Math.cos(a) * q * k, y * k, Math.sin(a) * q * k]); }), ...[-0.55, 0.15, 0.8].map((z, i) => ring(Math.sqrt(r * r - z * z) - 0.02, 0.07, 0xcfe2f5, [0, 0, z], [0, 0, 0], 4 + i * 0.6)), ...range(6, (i) => cyl(0.05, 0.07, 1, 0x7a5638, [Math.cos(i * 1.7) * r, Math.sin(i * 1.7) * r, (i % 3) * 0.7 - 0.7], [i, 0, i * 1.7 - 1.2], 6))]; },
  snowballPile: () => [[-2.7, 1.9, -1], [2.5, 1.9, -1.4], [0, 1.7, 2.2], [0, 4.6, -0.6], [-3.6, 0.6, 2.4], [3.6, 0.6, 2.2]].map(([x, y, z], i) => ball(2.3 - (i % 3) * 0.3, i & 1 ? 0xe6f1fc : 0xf8fcff, [x, y, z])),
  cheese: () => {
    const { r } = SIZE.cheese, c = 0xffc933, d = 0xe89a1c, w = 0.85;
    return [cyl(r, r, w * 2, c, [0, 0, 0], [Math.PI / 2, 0, 0], 34), ...[-w, w].map((z) => ring(r - 0.06, 0.14, 0xe2452f, [0, 0, z], [0, 0, 0])), ...[-1, 1].flatMap((k) => [[0.7, 0.6, 0.34], [-0.8, 0.3, 0.42], [0.1, -0.9, 0.38], [-0.3, 1.15, 0.24], [1.15, -0.45, 0.26], [-1.1, -0.7, 0.22]].map(([x, y, q]) => cyl(q, q, 0.04, d, [x, y, k * (w + 0.01)], [Math.PI / 2, 0, 0], 18))), ...range(9, (i) => ball(0.26 + (i % 3) * 0.08, d, [Math.cos(i * 2.2) * (r - 0.06), Math.sin(i * 2.2) * (r - 0.06), ((i * 0.61) % 1.2) - 0.6], [1, 1, 0.8]))];
  },
  /** チーズ小屋の棚。ここから転がり出る */
  cheesePile: () => [box(6.4, 0.4, 4.4, WOOD, [0, 0.9, 0]), box(6.4, 0.3, 4, WOOD, [0, 4.8, 0]), ...[-3, 3].flatMap((x) => [-1.9, 1.9].map((z) => box(0.45, 8.4, 0.45, DARK, [x, 4, z]))), ...[-1, 1].map((k) => box(7.6, 0.35, 3.4, 0xd9483a, [0, 8.9, k * 1.35], [k * 0.5, 0, 0])), ...[[-1.7, 2.9], [1.7, 2.9], [-1.7, 6.6], [1.7, 6.6]].map(([x, y]) => [cyl(1.6, 1.6, 1.6, 0xffc933, [x, y, 0], [Math.PI / 2, 0, 0], 28), ring(1.55, 0.12, 0xe2452f, [x, y, -0.8], [0, 0, 0]), ring(1.55, 0.12, 0xe2452f, [x, y, 0.8], [0, 0, 0])])],
  barrel: () => { const { r } = SIZE.barrel, w = 0xb06f38; return [cyl(r, r * 0.8, 1, w, [0, 0, -0.9], [-Math.PI / 2, 0, 0], 24), cyl(r, r * 0.8, 1, w, [0, 0, 0.9], [Math.PI / 2, 0, 0], 24), cyl(r, r, 0.82, 0xbd7c42, [0, 0, 0], [Math.PI / 2, 0, 0], 24), ...[-0.95, -0.4, 0.4, 0.95].map((z) => ring(r * (Math.abs(z) > 0.6 ? 0.91 : 1), 0.08, 0x5a6478, [0, 0, z], [0, 0, 0])), ...range(12, (i) => box(0.05, 0.05, 0.8, 0x7d4a22, [Math.cos((i * TAU) / 12) * r, Math.sin((i * TAU) / 12) * r, 0])), ...[-1, 1].flatMap((k) => [box(2.1, 0.1, 0.05, 0x7d4a22, [0, 0, k * 1.41]), box(0.1, 2.1, 0.05, 0x7d4a22, [0, 0, k * 1.41])])]; },
  barrelPile: () => [[-1.6, 1.5, 0], [1.6, 1.5, 0], [0, 4.2, 0], [-3.4, 1.3, 2.4], [3.4, 1.3, -2.4]].map(([x, y, z]) => [cyl(1.45, 1.45, 2.7, 0xb06f38, [x, y, z], [Math.PI / 2, 0, 0], 22), ...[-0.8, 0.8].map((q) => ring(1.47, 0.09, 0x5a6478, [x, y, z + q], [0, 0, 0]))]),
  lavaball: () => { const { r } = SIZE.lavaball; return range(22, (i) => { const y = 1 - (2 * i + 1) / 22, q = Math.sqrt(1 - y * y), a = i * 2.4; return part(new DodecahedronGeometry(r * (0.33 + (i % 3) * 0.035)), [0x43323a, 0x33262e, 0x523f46][i % 3], [Math.cos(a) * q * r * 0.8, y * r * 0.8, Math.sin(a) * q * r * 0.8], [i, i * 2, i * 3]); }); },
  lavaballGlow: () => { const { r } = SIZE.lavaball; return [ball(r * 0.93, 0xff7a1f, [0, 0, 0]), ...range(9, (i) => ball(r * 0.4, i & 1 ? 0xffd23a : 0xffa02a, [Math.cos(i * 2.3) * r * 0.6, Math.sin(i * 1.9) * r * 0.6, Math.sin(i * 2.9) * r * 0.5]))]; },
  lavaballPile: () => [[-2.6, 2, 0, 3.4], [2.5, 1.8, -1.2, 3.1], [0.6, 2, 2.8, 2.9], [0, 5, 0.4, 2.8]].map(([x, y, z, r], i) => part(new DodecahedronGeometry(r), [0x43323a, 0x382a32, 0x4d3a40][i % 3], [x, y, z], [i, i * 2, i])),
  lavaballPileGlow: () => range(9, (i) => ball(0.5 + (i % 3) * 0.2, i & 1 ? 0xffb52e : 0xff641a, [Math.cos(i * 2.4) * 3, 1 + (i % 4) * 1.5, Math.sin(i * 2.4) * 2.6], [1.3, 0.5, 1.3])),
  /** 除雪車。+X が前 */
  plow: () => {
    const O = 0xff8a1f, K = 0x333c50;
    return [
      box(4, 1.1, 2.3, O, [-0.9, 1.45, 0]), box(1.9, 1.7, 2.2, O, [-0.4, 2.7, 0]), box(1.5, 0.95, 2.26, 0xa9defa, [-0.35, 2.85, 0]), box(2.2, 0.22, 2.5, 0xffffff, [-0.4, 3.62, 0]), box(1.6, 0.9, 2, 0xe56f0f, [-2.2, 2.2, 0]), cyl(0.14, 0.14, 1.1, K, [-2, 3.1, 0.6]),
      ...[-1, 1].flatMap((z) => [box(4.6, 0.95, 0.7, K, [-0.9, 0.6, z * 1.35]), ...range(5, (i) => cyl(0.36, 0.36, 0.74, 0x8791a6, [-2.7 + i * 0.9, 0.55, z * 1.36], [Math.PI / 2, 0, 0], 16)), box(1.7, 0.2, 0.25, K, [1.9, 0.9, z * 0.8])]),
      ...range(6, (i) => { const a = -0.55 + i * 0.24; return box(0.22, 0.52, 4.2, i === 0 ? 0x5a6478 : i & 1 ? 0xffc821 : 0xffd84d, [3 + (1 - Math.cos(a)) * 1.6 * (a < 0 ? 1 : 1.4), 0.4 + i * 0.44, 0], [0, 0, -a * 0.9]); }), ...range(7, (i) => ball(0.5 + (i % 3) * 0.14, 0xffffff, [3.6, 0.35, (i - 3) * 0.62], [1, 0.8, 1])),
    ];
  },
  plowGlow: () => [ball(0.26, 0xffd23a, [-0.4, 3.9, 0]), ...[-0.75, 0.75].map((z) => ball(0.22, 0xfff6c8, [1.15, 2, z]))],
  /** すべる氷のかたまり。中に魚 */
  ice: () => { const [x, z] = SIZE.ice.half, h = SIZE.ice.tall; return [box(x * 2, h - 0.3, z * 2, 0x9fe0ff, [0, (h - 0.3) / 2, 0]), box(x * 2 - 0.5, h, z * 2 - 0.5, 0xe4f8ff, [0, h / 2, 0]), ...[-1, 1].flatMap((k) => [box(0.7, h * 0.86, 0.08, 0xffffff, [-1.2, h * 0.46, k * z], [0, 0, -0.35]), box(0.25, h * 0.7, 0.09, 0xffffff, [-0.3, h * 0.46, k * z], [0, 0, -0.35]), ball(0.62, 0xff8a3c, [0.95, 1.55, k * (z - 0.05)], [1.35, 0.8, 0.25]), part(new ConeGeometry(0.45, 0.7, 4), 0xff8a3c, [1.95, 1.55, k * (z - 0.03)], [0, 0, Math.PI / 2], [1, 1, 0.3]), ball(0.1, 0x1d1626, [0.5, 1.65, k * (z + 0.1)])]), ...range(8, (i) => ball(0.5, 0xffffff, [((i % 4) - 1.5) * 1.45, h - 0.05, i < 4 ? -1.3 : 1.3], [1.3, 0.5, 1.3]))]; },
  /** 動く石像。-Z が正面 */
  statue: () => {
    const S1 = 0xe9e4d6, S2 = 0xcfc7b4, G = 0xffc84a;
    return [box(4.6, 0.7, 4, S2, [0, 0.35, 0]), box(4.2, 0.4, 3.6, G, [0, 0.85, 0]), box(3, 2.2, 2.2, S1, [0, 2.1, 0]), box(3.7, 0.55, 2.5, G, [0, 3.1, 0]), box(2.1, 1.8, 1.9, S1, [0, 4.15, 0]), box(2.5, 0.35, 2.2, S2, [0, 5.05, 0]), ...range(5, (i) => part(new ConeGeometry(0.2, 0.55, 4), G, [(i - 2) * 0.48, 5.4, -0.75])),
      box(1.7, 0.3, 0.3, S2, [0, 4.62, -0.98]), box(0.4, 0.75, 0.4, S2, [0, 4.2, -1.02]), box(0.9, 0.16, 0.2, 0x8a8272, [0, 3.6, -0.96]), ...[-1, 1].flatMap((k) => [box(0.85, 2.3, 1.1, S2, [k * 1.85, 2, -0.2]), box(0.95, 0.6, 1.2, G, [k * 1.85, 2.95, -0.2]), box(0.75, 0.6, 1.5, S1, [k * 1.1, 1.3, -1.1])]), box(3.2, 2.1, 0.3, S1, [0, 2.1, -1.65]), ring(0.65, 0.12, G, [0, 2.1, -1.82], [0, 0, 0]), ball(0.35, 0x4fc3ff, [0, 2.1, -1.8], [1, 1, 0.5])];
  },
  statueGlow: () => [-0.48, 0.48].map((x) => ball(0.19, 0x58d8ff, [x, 4.35, -0.95], [1.3, 0.8, 0.6])),
  // ---- ふりこ。原点は軸の高さ ----
  anchor: () => { const { L } = SIZE.anchor, K = 0x3f4c66, y = -L; return [...range(17, (i) => part(new TorusGeometry(0.34, 0.1, 6, 12), 0x8791a6, [0, -0.4 - i * 0.55, 0], [0, i & 1 ? Math.PI / 2 : 0, 0], [0.8, 1.15, 1])), ring(0.55, 0.16, K, [0, y + 4, 0], [0, 0, 0]), cyl(0.36, 0.42, 4.6, K, [0, y + 1.5, 0]), cyl(0.24, 0.24, 3.4, 0xb06f38, [0, y + 3, 0], [0, 0, Math.PI / 2]), ...[-1.7, 1.7].map((x) => ball(0.34, YELLOW, [x, y + 3, 0])), part(new TorusGeometry(2.7, 0.42, 10, 26, Math.PI * 0.86), K, [0, y + 1.5, 0], [0, 0, Math.PI * 1.07], [1, 1, 1.2]), ...[-1, 1].map((k) => part(new ConeGeometry(0.85, 1.5, 4), 0xe2452f, [k * 2.75, y + 1.15, 0], [0, 0, k * -0.25], [1, 1, 0.6]))]; },
  axe: () => { const { L } = SIZE.axe, y = -L, blade = (k) => { const s = new Shape(); s.moveTo(0.3, 1.1); s.quadraticCurveTo(1.6, 1.2, 2.7, 2.3); s.quadraticCurveTo(3.9, 0, 2.7, -2.3); s.quadraticCurveTo(1.6, -1.2, 0.3, -1.1); const edge = new Shape(); edge.moveTo(2.7, 2.3); edge.quadraticCurveTo(3.9, 0, 2.7, -2.3); edge.quadraticCurveTo(3.1, 0, 2.7, 2.3); const t = [0, y, 0], r = [0, k > 0 ? 0 : Math.PI, 0]; return [part(new ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false, curveSegments: 14 }), 0x8c97ab, [0, y, k * -0.25], r), part(new ExtrudeGeometry(edge, { depth: 0.56, bevelEnabled: false, curveSegments: 14 }), 0xf2f7ff, [0, y, k * -0.28], r)]; }; return [cyl(0.3, 0.3, L + 1.2, 0x7a4b28, [0, -L / 2 - 0.4, 0]), ...range(7, (i) => ring(0.33, 0.09, 0xffc84a, [0, -1.5 - i * 1.6, 0])), ...blade(1), ...blade(-1), cyl(0.62, 0.62, 2.2, 0xffc84a, [0, y, 0], [0, 0, 0], 20), ball(0.5, 0xe2452f, [0, y, -0.55], [1, 1, 0.4]), ball(0.5, 0xe2452f, [0, y, 0.55], [1, 1, 0.4])]; },
  wreck: () => { const { L, hull } = SIZE.wreck, y = -L; return [...range(Math.floor((L - hull) / 0.55), (i) => part(new TorusGeometry(0.34, 0.11, 6, 12), 0x8791a6, [0, -0.3 - i * 0.55, 0], [0, i & 1 ? Math.PI / 2 : 0, 0], [0.8, 1.15, 1])), ball(hull, 0x3a4256, [0, y, 0]), ring(hull + 0.01, 0.16, 0xffc800, [0, y, 0]), ring(hull * 0.86, 0.12, 0xffc800, [0, y + hull * 0.52, 0]), cyl(0.55, 0.75, 0.7, 0x5a6478, [0, y + hull, 0]), ball(0.6, 0x6b7690, [-0.95, y + 1, -1.65])]; },
  bell: () => { const { L } = SIZE.bell, y = -L - 1.9, G = 0xffc03a, wall = [[2.5, 0], [2.15, 0.7], [1.75, 1.7], [1.6, 2.7], [1.35, 3.4], [0.6, 3.9]]; return [cyl(0.24, 0.24, L - 2.2, 0xe9e4d6, [0, -(L - 2.2) / 2, 0]), ...wall.slice(1).map(([r, h], i) => part(new CylinderGeometry(r, wall[i][0], h - wall[i][1], 34, 1, true), G, [0, y + (h + wall[i][1]) / 2, 0])), cyl(0.6, 0.6, 0.1, G, [0, y + 3.9, 0]), ring(2.48, 0.17, 0xffdf86, [0, y + 0.05, 0]), ring(1.78, 0.1, 0xe08f1a, [0, y + 1.65, 0]), ring(1.62, 0.1, 0xe08f1a, [0, y + 2.6, 0]), cyl(2.3, 2.3, 0.05, 0x8a5a14, [0, y + 0.25, 0], [0, 0, 0], 30), ball(0.62, 0x9a6a20, [0, y + 0.05, 0]), ring(0.45, 0.14, G, [0, y + 4.25, 0], [0, 0, 0])]; },
  // ---- 上から落ちる物。原点は底 ----
  pillar: () => { const h = SIZE.pillar.tall; return [box(5.2, 1, 3.4, 0xb99a68, [0, 0.5, 0]), box(4.6, h - 2, 2.9, 0xd9bd88, [0, h / 2, 0]), box(5.2, 1, 3.4, 0xb99a68, [0, h - 0.5, 0]), ...[-1, 1].flatMap((k) => [box(1.1, 0.5, 0.2, 0x5b4527, [-1.05, 4.2, k * 1.47], [0, 0, -k * 0.3]), box(1.1, 0.5, 0.2, 0x5b4527, [1.05, 4.2, k * 1.47], [0, 0, k * 0.3]), box(2.8, 0.75, 0.2, 0x5b4527, [0, 2.3, k * 1.47]), ...range(5, (i) => box(0.34, 0.42, 0.26, 0xf3e3bd, [(i - 2) * 0.55, 2.45, k * 1.48])), box(0.5, 1.1, 0.26, 0xb99a68, [0, 3.4, k * 1.5])]), ...range(3, (i) => box(4.7, 0.12, 3, 0xb99a68, [0, 1.6 + i * 1.9, 0]))]; },
  iron: () => { const K = 0x4a5368; return [box(5.4, 1.5, 3.4, K, [0, 2.1, 0]), box(5.5, 0.35, 3.5, 0xffb521, [0, 2.5, 0]), ...range(8, (i) => box(0.36, 0.36, 3.54, 0x22283a, [(i - 3.5) * 0.7, 2.5, 0], [0, 0, 0])), ...range(5, (i) => range(3, (j) => part(new ConeGeometry(0.42, 1.4, 10), 0xc3cddd, [(i - 2) * 1.05, 0.7, (j - 1) * 1.05], [Math.PI, 0, 0]))), cyl(0.7, 0.7, 9, 0x8791a6, [0, 7.2, 0]), ...[0.4, 1.4].map((q) => ring(0.75, 0.13, 0x5a6478, [0, 2.9 + q, 0]))]; },
  mallet: () => { const c = 0xff4f6f; return [cyl(1.6, 1.6, 4.2, c, [0, 1.6, 0], [0, 0, Math.PI / 2], 32), ...[-1.9, 1.9].map((x) => cyl(1.72, 1.72, 0.55, 0xffc531, [x, 1.6, 0], [0, 0, Math.PI / 2], 32)), ...[-2.2, 2.2].map((x) => cyl(1.2, 1.2, 0.08, 0xffffff, [x, 1.6, 0], [0, 0, Math.PI / 2], 28)), cyl(0.36, 0.36, 9, 0xffffff, [0, 7, 0]), ...range(8, (i) => cyl(0.39, 0.39, 0.5, 0x3fb8ef, [0, 3.7 + i * 1.05, 0])), ...range(5, (i) => ball(0.3, 0xffe14a, [(i - 2) * 0.65, 1.9 + (i & 1) * 0.5, -1.5], [1, 1, 0.4]))]; },
  icicle: () => { const { r, tall } = SIZE.icicle; return [part(new ConeGeometry(r, tall, 9), 0x9ddcff, [0, tall / 2, 0], [Math.PI, 0, 0]), part(new ConeGeometry(r * 0.62, tall * 0.8, 7), 0xecfaff, [0.35, tall * 0.6, -0.42], [Math.PI, 0, 0]), part(new ConeGeometry(r * 0.5, tall * 0.55, 7), 0xc7ecff, [-0.65, tall * 0.7, 0.2], [Math.PI, 0, 0]), cyl(r * 1.15, r, 0.4, 0xffffff, [0, tall, 0], [0, 0, 0], 14)]; },
  // ---- 横に回る物 ----
  // ---- 火と雷 ----
  vent: () => [ring(1.75, 0.5, 0x2e2428, [0, 0.08, 0]), ...range(12, (i) => part(new DodecahedronGeometry(0.5 + (i % 3) * 0.16), i & 1 ? 0x43323a : 0x2e2428, [Math.cos(i * 0.53) * 2, 0.2, Math.sin(i * 0.53) * 2], [i, i, 0]))],
  ventGlow: () => [cyl(1.6, 1.6, 0.06, 0xff7a1f, [0, 0.07, 0], [0, 0, 0], 28), cyl(0.9, 0.9, 0.08, 0xffd23a, [0, 0.08, 0], [0, 0, 0], 24)],
  flameGlow: () => { const { r, tall } = SIZE.fire, tongue = (x, z, w, h, c, y = 0) => [part(new CylinderGeometry(w * 0.72, w * 0.62, h * 0.3, 14, 1, true), c, [x, y + h * 0.15, z]), part(new ConeGeometry(w * 0.72, h * 0.7, 14), c, [x, y + h * 0.65, z])]; return [tongue(0, 0, r * 1.2, tall, 0xff4f12), ...range(6, (i) => { const a = (i * TAU) / 6; return tongue(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.62, tall * (0.5 + (i % 3) * 0.13), i & 1 ? 0xff7a1c : 0xff9a26); }), ...range(6, (i) => { const a = ((i + 0.5) * TAU) / 6; return tongue(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, r * 0.34, tall * (0.3 + (i % 2) * 0.12), 0xffd640); }), ...range(5, (i) => part(new ConeGeometry(0.22, 0.8, 8), 0xffb02a, [Math.cos(i * 2.1) * r * 0.9, tall * (0.62 + i * 0.09), Math.sin(i * 2.1) * r * 0.9]))]; },
  cloud: () => [[0, 0, 0, 2.2], [-2.2, -0.2, 0.2, 1.7], [2.2, -0.2, -0.1, 1.75], [-1, 1, 0.3, 1.7], [1.2, 1, 0, 1.6], [-3.4, -0.5, 0, 1.1], [3.4, -0.5, 0, 1.1], [0.2, -0.4, -1.4, 1.5], [0, -0.4, 1.4, 1.5]].map(([x, y, z, r], i) => ball(r, i & 1 ? 0x5a6384 : 0x6d779a, [x, y, z], [1, 0.82, 1])),
  boltGlow: () => { const p = [[0, 9], [-0.9, 6.6], [0.5, 6.4], [-0.6, 3.6], [0.8, 3.5], [-0.1, 0]]; return [...p.slice(1).map(([x, y], i) => { const [u, v] = p[i], l = Math.hypot(x - u, y - v); return [box(0.75, l + 0.3, 0.75, 0xffe14a, [(x + u) / 2, (y + v) / 2, 0], [0, 0, Math.atan2(u - x, v - y) * -1]), box(0.34, l + 0.3, 0.86, 0xffffff, [(x + u) / 2, (y + v) / 2, 0], [0, 0, Math.atan2(u - x, v - y) * -1])]; }), ring(1.9, 0.16, 0xffe14a, [0, 0.12, 0]), ring(1.2, 0.12, 0xffffff, [0, 0.12, 0])]; },
  // ---- 車。+X が前 ----
  ...Object.fromEntries([[0, 0xffc21f], [1, 0x35c3e8]].map(([n, c]) => [`taxi${n}`, () => [box(4.8, 0.75, 2.3, c, [0, 0.85, 0]), box(2.5, 0.8, 2, c, [-0.25, 1.55, 0]), box(2.2, 0.6, 2.06, 0x26304e, [-0.25, 1.58, 0]), box(2.56, 0.5, 1.7, 0x26304e, [-0.25, 1.58, 0]), box(4.9, 0.22, 2.1, 0x39435a, [0, 0.52, 0]), ...range(9, (i) => [-1, 1].map((z) => box(0.24, 0.2, 0.03, i & 1 ? 0xffffff : 0x1d2236, [(i - 4) * 0.5, 0.95, z * 1.16]))), ...[-1.5, 1.5].flatMap((x) => [-1.02, 1.02].map((z) => [cyl(0.5, 0.5, 0.32, 0x1d2236, [x, 0.5, z], [Math.PI / 2, 0, 0], 20), cyl(0.25, 0.25, 0.36, 0xdfe6f2, [x, 0.5, z], [Math.PI / 2, 0, 0], 14)]))]])),
  taxiGlow: () => [box(0.7, 0.34, 1, 0xfff2a8, [-0.25, 2.12, 0]), ...[-0.75, 0.75].flatMap((z) => [box(0.08, 0.28, 0.45, 0xfffbe0, [2.41, 0.95, z]), box(0.08, 0.24, 0.45, 0xff3040, [-2.41, 0.95, z])])],
  bus: () => [box(8.4, 2.5, 2.6, 0xff4f7b, [0, 1.95, 0]), box(8.44, 0.9, 2.64, 0x2a3358, [0, 2.45, 0]), ...range(7, (i) => [-1, 1].map((z) => box(0.16, 0.92, 0.04, 0xff4f7b, [(i - 3) * 1.2, 2.45, z * 1.33]))), box(8.46, 0.2, 2.66, 0xffffff, [0, 1.6, 0]), box(7.8, 0.25, 2.3, 0xffffff, [0, 3.3, 0]), ...[-2.6, 2.6].flatMap((x) => [-1.2, 1.2].map((z) => [cyl(0.58, 0.58, 0.34, 0x1d2236, [x, 0.58, z], [Math.PI / 2, 0, 0], 20), cyl(0.28, 0.28, 0.38, 0xdfe6f2, [x, 0.58, z], [Math.PI / 2, 0, 0], 14)]))],
  busGlow: () => [box(0.08, 0.5, 1.9, 0xffe37a, [4.24, 2.95, 0]), ...[-0.95, 0.95].flatMap((z) => [box(0.08, 0.34, 0.45, 0xfffbe0, [4.24, 1.1, z]), box(0.08, 0.34, 0.45, 0xff3040, [-4.24, 1.1, z])])],
  /** 長いトラック */
  ...Object.fromEntries([0x2f7be8, 0xf2553d, 0x2fb574].map((c, n) => [`truck${n}`, () => [box(1.9, 2.3, 2.7, c, [3.55, 1.85, 0]), box(0.2, 0.95, 2.3, 0x26304e, [4.5, 2.3, 0]), box(1.1, 0.85, 2.76, 0x26304e, [3.7, 2.3, 0]), box(9, 0.35, 2.1, 0x39435a, [0, 0.8, 0]), box(7, 3, 3, 0xf4f7fb, [-1.05, 2.55, 0]), ...[-1, 1].map((z) => [box(7.02, 0.65, 0.05, c, [-1.05, 2.1, z * 1.52]), box(5.2, 0.22, 0.05, 0xffc531, [-1.05, 3.05, z * 1.52])]), box(0.06, 2.6, 0.12, 0x9aa5ba, [-4.57, 2.55, 0]), ...range(5, (i) => box(0.05, 0.4, 0.5, i & 1 ? 0xffffff : 0xe2452f, [-4.58, 1.2, (i - 2) * 0.55])), ...[-3.5, -2.3, 3.3].flatMap((x) => [-1.2, 1.2].map((z) => [cyl(0.6, 0.6, 0.42, 0x1d2236, [x, 0.6, z], [Math.PI / 2, 0, 0], 20), cyl(0.28, 0.28, 0.46, 0xdfe6f2, [x, 0.6, z], [Math.PI / 2, 0, 0], 14)]))]])),
  truckGlow: () => [...[-1.05, 1.05].flatMap((z) => [box(0.08, 0.38, 0.5, 0xfffbe0, [4.54, 1.15, z]), box(0.08, 0.45, 0.4, 0xff2a36, [-4.6, 0.95, z])]), ...range(5, (i) => box(0.1, 0.14, 0.3, 0xffa726, [-4.58, 4, (i - 2) * 0.6]))],
  /** コースターの車両 */
  ...Object.fromEntries([0xff4f7b, 0xffc21f, 0x2fb4f2, 0x43c86f].map((c, n) => [`coastercar${n}`, () => [box(3.5, 0.85, 2.1, c, [0, 0.95, 0]), box(3.6, 0.2, 2.2, 0xffffff, [0, 0.62, 0]), cyl(1.05, 1.05, 0.85, c, [1.6, 0.95, 0], [0, 0, 0], 24), ...[-0.9, 0.5].map((x) => [box(0.35, 1.1, 1.9, 0x343a66, [x - 0.35, 1.7, 0]), ...[-0.5, 0.5].map((z) => [ball(0.32, [0xffd2ae, 0xc98a5f][(n + (z > 0)) % 2], [x, 1.95, z]), ball(0.34, [0x3a2a22, 0xffd45a, 0xd1483a][(n + (x > 0)) % 3], [x - 0.06, 2.08, z], [1, 0.75, 1]), box(0.4, 0.5, 0.5, [0x2fa4ec, 0xff8f3c, 0x7a5cf0][(n * 2 + (z > 0)) % 3], [x, 1.5, z]), box(0.12, 0.62, 0.12, 0xffd2ae, [x + 0.1, 2.3, z * 1.45], [0, 0, 0.2])])]), ...[-1.1, 1.1].flatMap((x) => [-0.95, 0.95].map((z) => cyl(0.32, 0.32, 0.2, 0x39435a, [x, 0.38, z], [Math.PI / 2, 0, 0], 16))), ...(n ? [] : [ball(0.5, 0xffffff, [2.5, 1, 0], [0.7, 1, 1]), part(new ConeGeometry(0.4, 0.9, 5), 0xffe14a, [1.8, 1.7, 0])])]])),
  coastercarGlow: () => [...[-1.1, 1.1].flatMap((z) => range(6, (i) => ball(0.13, [0xfff2a8, 0xff8fd0, 0x8fe9ff][i % 3], [(i - 2.5) * 0.6, 0.98, z]))), ...[-0.55, 0.55].map((z) => ball(0.2, 0xfffbe0, [2.55, 1.05, z]))],
  /** 街の地下道の入口(-Z の側が道) */
  underpass: () => [box(11, 7.2, 8, 0x59628a, [0, 3.2, 4.6]), box(11.6, 0.7, 8.6, 0x3b4268, [0, 7, 4.6]), box(5.2, 4.6, 0.3, 0x0b0d1a, [0, 2.2, 0.5]), ...[-1, 1].flatMap((k) => [box(0.6, 5.2, 0.7, 0x7a84ad, [k * 2.9, 2.4, 0.4]), ...range(3, (i) => box(1.5, 1.1, 0.12, 0x2a3054, [k * 4.35, 1.5 + i * 1.9, 0.56]))]), box(6.4, 0.7, 0.7, 0x7a84ad, [0, 5, 0.4])],
  underpassGlow: () => [box(5.4, 0.16, 0.16, 0x35e0ff, [0, 4.6, 0]), ...[-1, 1].flatMap((k) => [box(0.16, 4.7, 0.16, 0x35e0ff, [k * 2.6, 2.3, 0]), ...range(3, (i) => box(1.2, 0.8, 0.08, i & 1 ? 0xffd98a : 0xff8fd0, [k * 4.35, 1.5 + i * 1.9, 0.5]))]), ...range(3, (i) => part(new ConeGeometry(0.42, 0.7, 3), 0xffe14a, [(i - 1) * 1.1, 5.9, 0.5], [0, 0, -Math.PI / 2], [1, 1, 0.3]))],
  /** コースターの車庫 */
  station: () => { const c = [0xff4f7b, 0xffffff]; return [...range(9, (i) => box(1, 6.6, 7, c[i & 1], [i - 4, 3, 4])), box(4.4, 4.4, 0.3, 0x2a1838, [0, 2.1, 0.42]), ...[-1, 1].map((k) => box(5.6, 0.5, 8, 0x7a4bd8, [k * 2.4, 7.4, 4], [0, 0, k * -0.42])), box(5, 0.5, 0.6, 0xffc21f, [0, 4.5, 0.3]), ...[-1, 1].map((k) => box(0.5, 4.8, 0.6, 0xffc21f, [k * 2.4, 2.2, 0.3])), ball(0.7, 0xffe14a, [0, 8.9, 0.5])]; },
  stationGlow: () => { const c = [0xfff2a8, 0xff8fd0, 0x8fe9ff]; return [...range(9, (i) => ball(0.2, c[i % 3], [(i - 4) * 0.56, 4.55, -0.08])), ...[-1, 1].flatMap((k) => range(6, (i) => ball(0.2, c[(i + 1) % 3], [k * 2.4, 0.6 + i * 0.7, -0.08])))]; },
  /** 信号機。ランプは別 */
  traffic: () => [cyl(0.16, 0.2, 5.4, 0x39435a, [0, 2.7, 0], [0, 0, 0], 14), box(1.3, 2.5, 0.6, 0x1d2236, [0, 5.4, 0]), box(1.5, 2.7, 0.2, 0xf4f7fb, [0, 5.4, 0.25])],
  /** 大プロペラの羽根 */
  propeller: () => range(4, (i) => { const a = (i * TAU) / 4, R = SIZE.propeller.R, s = new Shape(); s.moveTo(-0.45, 0); s.bezierCurveTo(-1.1, -6, -3, -9, -1.7, -R + 0.6); s.quadraticCurveTo(0, -R - 0.4, 1.5, -R + 1.2); s.bezierCurveTo(1.9, -9, 1, -5, 0.45, 0); const tip = new Shape(); tip.moveTo(-1.98, -R + 2.4); tip.lineTo(-1.7, -R + 0.6); tip.quadraticCurveTo(0, -R - 0.4, 1.5, -R + 1.2); tip.lineTo(1.6, -R + 2.4); return [part(new ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false, curveSegments: 16 }), i & 1 ? 0xffffff : 0x7cc8ff, [0, 0, 0], [0, 0, a]), part(new ExtrudeGeometry(tip, { depth: 0.36, bevelEnabled: false, curveSegments: 12 }), 0xffc531, [0, 0, -0.03], [0, 0, a])]; }),
  /** 注意の標識の、柱と裏側。絵は signFace */
  sign: () => [cyl(0.15, 0.15, 3.4, 0xe8edf4, [0, 1.7, 0]), box(2.5, 2.5, 0.1, 0x8d97a8, [0, 4.3, 0.06], [0, 0, Math.PI / 4])],
};

/** 道が通り抜ける風車小屋。石の土台のアーチを道がくぐり、その上に塔が立つ。羽根は入口の前で回る */
const mill = (g) => {
  const RED = g.look === 'blue' ? 0x3f7fd8 : 0xff5f4a, CREAM = g.look === 'blue' ? 0xffffff : 0xfff3dc;
  const { H } = SIZE.mill, z0 = 1.7, deep = 10, zc = z0 + deep / 2, inn = g.fence + 0.75, out = inn + 4.4, top = 10.4, stone = 0xd9cbb2, stone2 = 0xc4b294, trim = 0xf7ead0;
  const arch = (path, w, y0) => { path.moveTo(-w, y0); path.lineTo(-w, 3.4); path.absellipse(0, 3.4, w, 5.2 + (w - inn) * 0.6, Math.PI, 0, true); path.lineTo(w, y0); path.lineTo(-w, y0); return path; };
  // 足もとが開いた門の形(道を通すので、床は作らない)
  const wall = new Shape(); wall.moveTo(-out, -4); wall.lineTo(-out, top); wall.lineTo(out, top); wall.lineTo(out, -4); wall.lineTo(inn, -4); wall.lineTo(inn, 3.4); wall.absellipse(0, 3.4, inn, 5.2, 0, Math.PI, false); wall.lineTo(-inn, -4); wall.lineTo(-out, -4);
  const edge = arch(new Shape(), inn + 0.75, 0); edge.holes.push(arch(new Path(), inn - 0.05, 0));
  const slab = (s, depth, c, z) => part(new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 28 }), c, [0, 0, z]);
  const window = (x, y, z, turn = 0) => { const s = Math.sin(turn), c = Math.cos(turn), at = (u, v, w) => [x + u * c + w * s, y + v, z - u * s + w * c]; return [box(1.5, 2, 0.24, DARK, at(0, 0, 0), [0, turn, 0]), box(1.14, 1.64, 0.3, 0x7fd4ff, at(0, 0, 0), [0, turn, 0]), box(0.12, 1.7, 0.36, 0xffffff, at(0, 0, 0), [0, turn, 0]), box(1.2, 0.12, 0.36, 0xffffff, at(0, 0, 0), [0, turn, 0]), box(1.8, 0.4, 0.7, 0x9b6238, at(0, -1.25, 0), [0, turn, 0]), ...range(5, (i) => ball(0.24, [0xff6f8f, 0xffd93b, 0xffffff][i % 3], at((i - 2) * 0.34, -0.98, 0)))]; };
  const tower = (y) => 5.2 - ((y - top) / 9.4) * 1.1;
  return [
    slab(wall, deep, stone, z0), slab(edge, 0.35, trim, z0 - 0.3), slab(edge, 0.35, trim, z0 + deep - 0.05), box(out * 2 + 1, 0.7, deep + 1, RED, [0, top + 0.3, zc]), box(out * 2 + 0.6, 0.35, deep + 0.6, trim, [0, top - 0.2, zc]),
    // 石積みの模様
    ...[-1, 1].flatMap((k) => [z0 - 0.02, z0 + deep + 0.02].flatMap((z) => range(6, (r) => range(2, (i) => box(1.7, 0.75, 0.12, (r + i) & 1 ? stone2 : 0xe8dcc6, [k * (inn + 1.75 + i * 1.95 - (r & 1) * 0.35), 0.7 + r * 1.15, z]))))),
    ...[-1, 1].flatMap((k) => range(4, (i) => range(5, (r) => box(0.12, 0.75, 1.8, (r + i) & 1 ? stone2 : 0xe8dcc6, [k * (out + 0.02), 0.7 + r * 1.35, z0 + 1.4 + i * 2.4 + (r & 1) * 0.4])))),
    // 中のはりとランプ
    ...range(3, (i) => [-1, 1].map((k) => [box(0.45, 3.8, 0.6, WOOD, [k * (inn - 0.12), 1.7, z0 + 1.6 + i * 3.4]), ball(0.32, 0xffe27a, [k * (inn - 0.55), 3.9, z0 + 1.6 + i * 3.4])])),
    // 塔
    cyl(4.1, 5.2, 9.4, CREAM, [0, top + 4.7, zc], [0, 0, 0], 40), ring(tower(top + 0.9), 0.3, 0xd98b4a, [0, top + 0.8, zc]), ring(tower(top + 5) + 0.02, 0.14, 0xe9d3a8, [0, top + 5, zc]), ring(4.2, 0.32, RED, [0, top + 9.4, zc]),
    ball(4.35, RED, [0, top + 9.4, zc], [1, 0.95, 1]), ball(0.5, YELLOW, [0, top + 13.8, zc]), box(1.7, 1.7, 2.4, 0xd9483a, [0, H, z0 + 1.2]),
    ...[[-0.75, 13.6], [0.75, 13.6], [Math.PI - 0.6, 13.6], [Math.PI + 0.6, 13.6], [Math.PI, 17.4]].map(([a, y]) => window(Math.sin(a) * tower(y), y, zc - Math.cos(a) * tower(y), -a)),
    // 屋上の手すり
    ...[z0 - 0.2, z0 + deep + 0.2].flatMap((z) => [box(out * 2 + 0.6, 0.18, 0.18, 0xffffff, [0, top + 1.7, z]), ...range(17, (i) => box(0.18, 1.1, 0.18, 0xffffff, [((i - 8) / 8) * (out + 0.2), top + 1.15, z]))]),
    ...[-1, 1].flatMap((k) => [cyl(0.09, 0.09, 4.4, 0xffffff, [k * (out - 0.8), top + 2.8, z0 + 0.8]), part(new ConeGeometry(0.6, 1.9, 3), YELLOW, [k * (out - 0.8) - 1, top + 4.5, z0 + 0.8], [0, 0, Math.PI / 2])]),
  ];
};
const crane = (g) => { const side = g.fence + 1.6; return [legs(side, 12, 0xff6440, 0x4a5468), ...[-1.7, 1.7].map((z) => box(side * 2 + 2, 1.1, 0.8, 0xff6440, [0, 12.3, z])), ...range(Math.floor(side), (i) => box(0.24, 0.24, 3.4, 0xf6f8fc, [(i - side / 2 + 0.5) * 2, 12.4, 0])), ...[-1, 1].map((k) => ball(0.4, 0xffd93b, [k * side, 13.3, 0]))]; };
const frame = (g) => { const { H } = SIZE.ship, side = g.fence + 1.6, c = [0xff5f6f, 0xffc53d, 0x4fd08a, 0x3fb8ef]; return [legs(side, H, 0x5a6fd8, 0xfff3dd), box(side * 2 + 1.4, 1, 1, 0x5a6fd8, [0, H, -2.6]), box(side * 2 + 1.4, 1, 1, 0x5a6fd8, [0, H, 2.6]), ...range(18, (i) => [-3.2, 3.2].map((z) => ball(0.24, c[i % 4], [((i - 8.5) / 9) * side, H + 0.1, z]))), ...[-1, 1].map((k) => ball(0.8, YELLOW, [k * side, H + 1.2, 0]))]; };

const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const texture = (c) => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; };

/** 標識の絵。何が来るかを、近づく前に知らせる */
const ICONS = {
  mill: (x) => { x.lineWidth = 11; x.beginPath(); x.moveTo(-13, 62); x.lineTo(-7, 0); x.lineTo(7, 0); x.lineTo(13, 62); x.fill(); for (let i = 0; i < 4; i++) { x.save(); x.rotate(0.5 + (i * TAU) / 4); x.fillRect(-3, 0, 6, 58); x.fillRect(0, 16, 17, 42); x.restore(); } },
  hay: (x) => { x.lineWidth = 8; for (const r of [44, 29, 14]) { x.beginPath(); x.arc(6, 4, r, 0, TAU); x.stroke(); } for (const y of [-22, 4, 30]) { x.beginPath(); x.moveTo(-70, y); x.lineTo(-50, y); x.stroke(); } },
  boulder: (x) => { x.beginPath(); [[-14, -44], [24, -46], [50, -14], [44, 28], [12, 48], [-26, 38], [-42, 2]].forEach(([a, b]) => x.lineTo(a, b)); x.fill(); x.lineWidth = 8; for (const y of [-20, 4, 28]) { x.beginPath(); x.moveTo(-74 + Math.abs(y - 4) * 0.5, y); x.lineTo(-52, y); x.stroke(); } },
  container: (x) => { x.lineWidth = 7; x.beginPath(); x.moveTo(0, -66); x.lineTo(0, -44); x.moveTo(-42, -10); x.lineTo(0, -44); x.lineTo(42, -10); x.stroke(); x.fillRect(-54, -10, 108, 50); x.fillStyle = '#ffc800'; for (let i = 0; i < 5; i++) x.fillRect(-42 + i * 19, -1, 7, 32); },
  forklift: (x) => { x.fillRect(-46, -2, 56, 32); x.lineWidth = 8; x.strokeRect(-36, -42, 38, 42); x.fillRect(16, -52, 8, 86); x.fillRect(24, 28, 38, 7); x.fillRect(29, -4, 30, 28); for (const a of [-32, 0]) { x.beginPath(); x.arc(a, 34, 13, 0, TAU); x.fill(); } },
  cups: (x) => { x.beginPath(); x.moveTo(-44, -16); x.lineTo(32, -16); x.bezierCurveTo(30, 32, 14, 38, -6, 38); x.bezierCurveTo(-26, 38, -42, 32, -44, -16); x.fill(); x.lineWidth = 9; x.beginPath(); x.arc(36, 4, 15, -1.6, 1.8); x.stroke(); x.fillRect(-50, 43, 88, 8); x.lineWidth = 7; for (const a of [-24, -4, 16]) { x.beginPath(); x.moveTo(a, -26); x.bezierCurveTo(a - 10, -36, a + 10, -42, a, -54); x.stroke(); } },
  ship: (x) => { x.save(); x.rotate(-0.3); x.lineWidth = 7; x.beginPath(); x.moveTo(-24, 22); x.lineTo(0, -58); x.lineTo(24, 22); x.stroke(); x.beginPath(); x.moveTo(-64, 2); x.quadraticCurveTo(-48, 20, 0, 20); x.quadraticCurveTo(48, 20, 64, 2); x.quadraticCurveTo(54, 54, 0, 54); x.quadraticCurveTo(-54, 54, -64, 2); x.fill(); x.restore(); },
  propeller: (x) => { for (let i = 0; i < 4; i++) { x.save(); x.rotate(0.4 + (i * TAU) / 4); x.beginPath(); x.moveTo(-5, 0); x.quadraticCurveTo(-26, 34, -4, 62); x.quadraticCurveTo(16, 44, 5, 0); x.fill(); x.restore(); } x.beginPath(); x.arc(0, 0, 12, 0, TAU); x.fill(); },
  snowball: (x) => { x.lineWidth = 9; x.beginPath(); x.arc(8, 4, 40, 0, TAU); x.stroke(); for (const [a, b] of [[-8, -10], [20, -6], [2, 18], [28, 20]]) { x.beginPath(); x.arc(a, b, 5, 0, TAU); x.fill(); } for (const y of [-22, 4, 30]) { x.beginPath(); x.moveTo(-72, y); x.lineTo(-50, y); x.stroke(); } },
  cheese: (x) => { x.beginPath(); x.moveTo(-54, 14); x.lineTo(30, -40); x.quadraticCurveTo(56, -20, 54, 14); x.fill(); x.fillRect(-54, 19, 108, 28); x.fillStyle = '#ffc800'; for (const [a, b, r] of [[10, -12, 8], [32, 2, 7], [-22, 34, 7], [14, 34, 9], [40, 30, 5]]) { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); } },
  barrel: (x) => { x.beginPath(); x.moveTo(-30, -48); x.quadraticCurveTo(-52, 0, -30, 48); x.lineTo(30, 48); x.quadraticCurveTo(52, 0, 30, -48); x.fill(); x.fillStyle = '#ffc800'; for (const y of [-27, 20]) x.fillRect(-50, y, 100, 7); },
  lavaball: (x) => { x.beginPath(); x.arc(-10, 16, 34, 0, TAU); x.fill(); x.beginPath(); x.moveTo(-34, -8); x.quadraticCurveTo(0, -30, 58, -58); x.quadraticCurveTo(44, -16, 22, 26); x.fill(); x.fillStyle = '#ffc800'; x.beginPath(); x.arc(-12, 18, 15, 0, TAU); x.fill(); },
  plow: (x) => { x.fillRect(-54, -4, 66, 30); x.fillRect(-34, -40, 34, 40); x.lineWidth = 10; x.beginPath(); x.moveTo(50, -26); x.quadraticCurveTo(26, 6, 52, 36); x.stroke(); x.fillRect(12, 8, 22, 9); x.lineWidth = 9; x.beginPath(); x.moveTo(-48, 36); x.lineTo(8, 36); x.stroke(); },
  ice: (x) => { x.lineWidth = 8; x.strokeRect(-30, -30, 74, 74); x.beginPath(); x.moveTo(-14, 22); x.lineTo(14, -14); x.moveTo(8, 26); x.lineTo(28, 0); x.stroke(); for (const y of [-14, 8, 30]) { x.beginPath(); x.moveTo(-66, y); x.lineTo(-44, y); x.stroke(); } },
  statue: (x) => { x.fillRect(-22, -48, 44, 38); x.fillRect(-34, -8, 68, 42); x.fillRect(-42, 38, 84, 12); x.fillStyle = '#ffc800'; x.fillRect(-13, -34, 9, 8); x.fillRect(4, -34, 9, 8); x.fillStyle = '#2a2440'; for (const k of [-1, 1]) { x.beginPath(); x.moveTo(k * 72, 12); x.lineTo(k * 50, -4); x.lineTo(k * 50, 28); x.fill(); } },
  anchor: (x) => { x.lineWidth = 10; x.beginPath(); x.arc(0, -46, 10, 0, TAU); x.moveTo(0, -36); x.lineTo(0, 46); x.moveTo(-26, -18); x.lineTo(26, -18); x.stroke(); x.beginPath(); x.arc(0, 4, 44, 0.35, Math.PI - 0.35); x.stroke(); for (const k of [-1, 1]) { x.beginPath(); x.moveTo(k * 52, 2); x.lineTo(k * 56, 30); x.lineTo(k * 28, 20); x.fill(); } },
  axe: (x) => { x.save(); x.rotate(0.35); x.fillRect(-5, -60, 10, 118); for (const k of [-1, 1]) { x.beginPath(); x.moveTo(k * 6, 6); x.quadraticCurveTo(k * 28, 4, k * 44, -10); x.quadraticCurveTo(k * 62, 24, k * 44, 58); x.quadraticCurveTo(k * 28, 42, k * 6, 40); x.fill(); } x.restore(); },
  wreck: (x) => { x.lineWidth = 7; x.setLineDash([9, 7]); x.beginPath(); x.moveTo(-34, -62); x.lineTo(8, 0); x.stroke(); x.setLineDash([]); x.beginPath(); x.arc(16, 20, 34, 0, TAU); x.fill(); },
  bell: (x) => { x.beginPath(); x.moveTo(-46, 32); x.quadraticCurveTo(-28, 14, -27, -14); x.quadraticCurveTo(-24, -46, 0, -48); x.quadraticCurveTo(24, -46, 27, -14); x.quadraticCurveTo(28, 14, 46, 32); x.fill(); x.beginPath(); x.arc(0, 42, 11, 0, TAU); x.fill(); x.fillRect(-5, -60, 10, 14); },
  coastercar: (x) => { x.lineWidth = 8; x.beginPath(); x.moveTo(-66, 40); x.lineTo(66, 40); x.stroke(); for (const k of [-30, 28]) { x.fillRect(k - 24, 4, 48, 22); for (const o of [-13, 13]) { x.beginPath(); x.arc(k + o, -10, 9, 0, TAU); x.fill(); x.beginPath(); x.arc(k + o, 30, 7, 0, TAU); x.fill(); } x.fillRect(k - 20, -2, 40, 8); } },
  taxi: (x) => { x.fillRect(-52, -2, 104, 26); x.beginPath(); x.moveTo(-36, 0); x.lineTo(-24, -28); x.lineTo(22, -28); x.lineTo(38, 0); x.fill(); x.fillRect(-10, -40, 20, 12); for (const a of [-28, 28]) { x.beginPath(); x.arc(a, 26, 13, 0, TAU); x.fill(); } x.fillStyle = '#ffc800'; x.fillRect(-20, -20, 17, 15); x.fillRect(3, -20, 17, 15); },
  pillar: (x) => { x.fillRect(-26, -60, 52, 62); x.fillRect(-34, 0, 68, 12); x.beginPath(); x.moveTo(-26, 20); x.lineTo(26, 20); x.lineTo(0, 46); x.fill(); x.fillRect(-52, 50, 104, 8); },
  iron: (x) => { x.fillRect(-8, -64, 16, 34); x.fillRect(-40, -32, 80, 22); for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(-40 + i * 20, -10); x.lineTo(-20 + i * 20, -10); x.lineTo(-30 + i * 20, 18); x.fill(); } x.fillRect(-52, 44, 104, 9); },
  mallet: (x) => { x.save(); x.rotate(0.5); x.fillRect(-6, -14, 12, 72); x.fillRect(-42, -48, 84, 36); x.restore(); x.fillRect(-52, 52, 60, 8); },
  icicle: (x) => { x.fillRect(-52, -50, 104, 12); for (const [a, w, l] of [[-34, 13, 48], [0, 17, 82], [34, 13, 58]]) { x.beginPath(); x.moveTo(a - w, -40); x.lineTo(a + w, -40); x.lineTo(a, -40 + l); x.fill(); } },
  fire: (x) => { x.beginPath(); x.moveTo(0, -62); x.bezierCurveTo(12, -30, 42, -14, 38, 18); x.bezierCurveTo(36, 44, 16, 50, 0, 50); x.bezierCurveTo(-18, 50, -38, 42, -38, 16); x.bezierCurveTo(-38, -4, -24, -10, -20, -30); x.bezierCurveTo(-10, -24, -4, -36, 0, -62); x.fill(); x.fillStyle = '#ffc800'; x.beginPath(); x.ellipse(0, 28, 14, 18, 0, 0, TAU); x.fill(); },
  truck: (x) => { x.fillRect(-58, -34, 74, 54); x.fillRect(20, -14, 34, 34); x.fillRect(-58, 22, 112, 7); for (const a of [-40, -14, 36]) { x.beginPath(); x.arc(a, 32, 11, 0, TAU); x.fill(); } x.fillStyle = '#ffc800'; x.fillRect(32, -7, 16, 12); },
  cloud: (x) => { for (const [a, b, r] of [[-26, -18, 20], [0, -32, 25], [27, -18, 20]]) { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); } x.fillRect(-28, -20, 56, 22); x.beginPath(); x.moveTo(6, 6); x.lineTo(-18, 36); x.lineTo(-2, 36); x.lineTo(-10, 62); x.lineTo(20, 26); x.lineTo(4, 26); x.lineTo(16, 6); x.fill(); },
  train: (x) => { x.beginPath(); x.arc(0, 0, 32, 0, TAU); x.fill(); x.fillRect(-40, 26, 80, 10); x.fillRect(-9, -58, 18, 30); x.fillRect(-17, -62, 34, 9); x.beginPath(); x.moveTo(-34, 38); x.lineTo(34, 38); x.lineTo(48, 58); x.lineTo(-48, 58); x.fill(); x.fillStyle = '#ffc800'; x.beginPath(); x.arc(0, 0, 13, 0, TAU); x.fill(); for (let i = -2; i <= 2; i++) x.fillRect(i * 15 - 2, 40, 4, 18); },
};
function signFace(type) {
  const [c, x] = canvas(256); x.translate(128, 128);
  const tile = (r, col) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); };
  tile(127, '#2a2440'); tile(116, '#ffc800');
  x.fillStyle = x.strokeStyle = '#2a2440'; x.lineCap = x.lineJoin = 'round'; x.scale(0.98, 0.98); ICONS[type](x);
  return texture(c);
}

/** ふりこや羽根をつるす門。色 c と柱の色 d、かざり t */
const portal = (H, c, d, t = YELLOW) => (g) => { const side = g.fence + 1.6; return [legs(side, H, c, d), ...[-2.6, 2.6].map((z) => box(side * 2 + 1.4, 1, 1, c, [0, H, z])), ...[-0.5, 0.5].map((q) => box(side * 0.55, 0.45, 0.45, c, [q * side * 1.55, H - 2.6, 2.6], [0, 0, -Math.sign(q) * 0.62])), box(1.6, 1.3, 6.2, d, [0, H, 0]), ...[-1, 1].map((k) => ball(0.8, t, [k * side, H + 1.2, 0]))]; };
/** 石の門。遺跡や神殿 */
const stonegate = (H, c, d, t) => (g) => { const side = g.fence + 2; return [...[-1, 1].flatMap((k) => [...range(7, (i) => box(3.4 - (i & 1) * 0.3, H / 7, 4 - (i & 1) * 0.3, i & 1 ? d : c, [k * side, (i + 0.5) * (H / 7), 0])), box(4.4, 1, 5, d, [k * side, 0.4, 0]), box(4.4, 0.8, 5, d, [k * side, H - 0.4, 0])]), box(side * 2 + 5, 1.9, 4.4, c, [0, H + 0.9, 0]), box(side * 2 + 6, 0.7, 5.2, d, [0, H + 2.1, 0]), ...range(9, (i) => box(1.2, 0.9, 0.3, t, [((i - 4) / 4.4) * side, H + 0.95, -2.3])), box(2, 1.6, 4.8, t, [0, H, 0])]; };
/** 工事のクレーン車。道の外から腕をのばす */
const digger = (g) => { const { H } = SIZE.wreck, x = g.fence + 5, Y = 0xffb521, K = 0x39435a, up = H + 0.4, len = Math.hypot(x, up - 3), a = Math.atan2(up - 3, x); return [box(5, 1.3, 7, K, [x, 0.6, 0]), box(4.4, 2.6, 5.4, Y, [x, 2.6, 0]), box(2.2, 2.2, 2.4, 0x9fd8f5, [x - 0.8, 4.9, -1.2]), box(2.5, 0.3, 2.7, Y, [x - 0.8, 6.1, -1.2]), box(2, 1.6, 4, K, [x + 1.8, 4.6, 0]), ...[-0.8, 0.8].flatMap((z) => [-0.45, 0.45].map((o) => box(len, 0.26, 0.26, Y, [x / 2 - Math.sin(a) * o, (up + 3) / 2 - Math.cos(a) * o + 0.0, z], [0, 0, -a]))), ...range(12, (i) => { const k = (i + 0.5) / 12; return box(0.2, 1.1, 1.7, Y, [x * k, up + (3 - up) * k, 0], [0, 0, -a + (i & 1 ? 0.6 : -0.6)]); }), cyl(0.7, 0.7, 2.2, K, [0, up, 0], [Math.PI / 2, 0, 0], 22), ...[-7, -5, 5, 7].map((z) => part(new ConeGeometry(0.5, 1.4, 14), 0xff6a2a, [x - 5.4, 0.7, z])), box(0.2, 1, 3.4, 0xffffff, [x - 5.2, 1.2, 2.6]), box(0.22, 0.3, 3.4, 0xe2452f, [x - 5.2, 1.2, 2.6])]; };
/** 上から落ちる物をつるす、道をまたぐ台 */
const rack = (c, d, t) => (g) => { const Z = SIZE[g.type], side = g.fence + 1.8, H = Z.up + Z.tall + (Z.tall < 4 ? 8 : 0.6); return [...[-1, 1].flatMap((k) => [box(2.2, H, 3.6, c, [k * side, H / 2, 0]), box(3, 1, 4.6, d, [k * side, 0.5, 0]), ...range(4, (i) => box(2.3, 0.4, 3.7, t, [k * side, 2 + i * (H / 4.6), 0]))]), box(side * 2 + 3.4, 2, 4.4, c, [0, H + 1, 0]), box(side * 2 + 4, 0.5, 5, d, [0, H + 2.1, 0]), ...range(11, (i) => box(1, 0.7, 0.24, t, [((i - 5) / 5.4) * side, H + 1, -2.24]))]; };
/** つららの下がる、氷のアーチ */
const icearch = (g) => { const Z = SIZE.icicle, side = g.fence + 1.6, H = Z.up + Z.tall; return [...range(23, (i) => { const a = (i / 22) * Math.PI, x = Math.cos(a) * side, y = Math.sin(a) ** 0.5 * H; return part(new DodecahedronGeometry(1.9 + (i % 3) * 0.35), i % 3 ? 0xbfe8ff : 0xf2fbff, [x, y, (i % 2) * 0.8 - 0.4], [i, i * 2, i]); }), box(side * 1.72, 1.3, 2.6, 0xdff4ff, [0, H + 0.2, 0]), ...[-1, 1].flatMap((k) => range(5, (i) => part(new DodecahedronGeometry(2.3 - i * 0.12), i & 1 ? 0xf2fbff : 0xcdeeff, [k * (side + 0.5), i * 1.5 - 0.3, (i & 1) * 0.7 - 0.3], [i, i * 2, i]))), ...range(15, (i) => part(new ConeGeometry(0.3, 1 + (i % 4) * 0.45, 7), 0xa5defc, [((i - 7) / 7) * side * 0.84, H - 0.8, -1.2], [Math.PI, 0, 0]))]; };
/** カップの上にティーポットをつるす門 */
const cupgate = (g) => { const side = g.fence + 1.6, H = 16, c = [0xff5f8f, 0xffc53d, 0x35bf7a, 0x2fa4ec]; return [...[-1, 1].flatMap((k) => [...range(10, (i) => cyl(0.7, 0.7, H / 10, i & 1 ? 0xffffff : 0xff5f8f, [k * side, (i + 0.5) * (H / 10), 0], [0, 0, 0], 20)), cyl(1, 1.5, 0.8, YELLOW, [k * side, 0.4, 0], [0, 0, 0], 22), ball(1.1, YELLOW, [k * side, H + 0.6, 0])]), ...range(20, (i) => { const x = ((i - 9.5) / 10) * side, y = H + Math.cos((x / side) * 1.57) * 2.4; return [cyl(0.42, 0.42, side / 9.6, i & 1 ? 0xffffff : 0xff5f8f, [x, y, 0], [0, 0, Math.PI / 2 - Math.sin((x / side) * 1.57) * 0.22], 14), i % 2 ? ball(0.3, c[(i >> 1) % 4], [x, y - 0.7, 0]) : []]; }), cyl(0.12, 0.12, 5.6, YELLOW, [0, H - 0.6, 0])]; };
/** 踏切や交差点の種類ごとの見た目 */
const CROSS = {
  train: { cars: ['loco', 'wagon', 'wagon'], home: 'tunnel', rail: true, smoke: true },
  coastercar: { cars: ['coastercar0', 'coastercar1', 'coastercar2', 'coastercar3'], home: 'station', rail: true, bed: 0x7a4bd8, bar: 0xffffff, color: 0xff4f7b },
  taxi: { cars: ['taxi0', 'bus', 'taxi1'], home: 'underpass' },
};
const GATES = { ship: frame, anchor: portal(16.4, 0x3d6fb0, 0xf4f7fb, 0xe2452f), axe: stonegate(16, 0xd9bd88, 0xb99a68, 0x7a5a34), wreck: digger, bell: portal(16, 0xf1ecdf, 0xffc84a), pillar: rack(0xd9bd88, 0xb99a68, 0x8a6a42), iron: rack(0x5c5566, 0x474152, 0xffb521), mallet: rack(0x7a4bd8, 0xffc21f, 0xffffff), icicle: icearch, propeller: portal(16.2, 0xffffff, 0x7cc8ff) };

export class GimmicksView {
  constructor(scene, track, heightAt) {
    this.G = track.gimmicks; this.items = [];
    this.track = track; this.heightAt = heightAt;
    if (!this.G.list.length) return;
    const root = new Group(), mat = new MeshLambertMaterial({ vertexColors: true }), glow = new MeshBasicMaterial({ vertexColors: true }), dark = new MeshBasicMaterial({ color: 0x101428, transparent: true, opacity: 0.28, depthWrite: false }), cache = {}, disc = new CircleGeometry(1, 28).rotateX(-Math.PI / 2);
    const shape = (n) => (cache[n] ||= make(MODELS[n]));
    const mesh = (geo, parent) => { const m = new Mesh(geo, mat); m.receiveShadow = true; parent.add(m); return m; };
    /** 模型 n を parent に付ける。光る部分(n + Glow)があれば一緒に */
    const add = (n, parent, light = n.replace(/\d$/, '')) => { const m = MODELS[n] ? mesh(shape(n), parent) : parent.add(new Group()).children.at(-1); if (MODELS[`${light}Glow`]) m.add(new Mesh(shape(`${light}Glow`), glow)); return m; };
    const still = (geo, x, y, z, yaw) => { const m = mesh(geo, root); m.castShadow = true; m.position.set(x, y, z); m.rotation.y = yaw; m.updateMatrix(); m.matrixAutoUpdate = false; return m; };
    const lay = (m, s, d, up) => { const p = track.pointAt(s, d), a = track.pointAt(s - 4, d), b = track.pointAt(s + 4, d); m.position.set(p.x, p.y + up, p.z); m.rotation.set(-Math.atan2(b.y - a.y, 8), p.yaw, 0, 'YXZ'); };
    const shade = (r, long = r) => { const m = new Mesh(disc, dark); m.scale.set(r, 1, long); m.renderOrder = 1; root.add(m); return m; };
    const puffs = (n, r, opacity, parent) => { const white = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthWrite: false }), geo = new SphereGeometry(r, 10, 8); return range(n, () => { const m = new Mesh(geo, white); parent.add(m); return m; }); };
    /** ふるえる物からこぼれる、かけら。show(強さ0〜1, 時刻, 落ちる高さ) */
    const crumbs = (color, wide, parent) => {
      const m = new MeshLambertMaterial({ color }), geo = new DodecahedronGeometry(0.2), all = range(6, () => { const q = new Mesh(geo, m); parent.add(q); return q; });
      return (warn, t, high) => all.forEach((q, i) => { const k = (t * 1.5 + i * 0.37) % 1; q.visible = warn > i / 7 && k < 0.95; q.position.set(Math.sin(i * 2.4) * wide, high * (1 - k * k), Math.cos(i * 1.7) * 1.1); q.rotation.set(t * 5 + i, t * 3, 0); q.scale.setScalar(0.7 + (i % 3) * 0.4); });
    };
    const signs = new Set();
    for (const g of this.G.list) {
      const Z = SIZE[g.type], p = track.pointAt(g.s, g.c), at = new Group(), v = { g, at, parts: [], shades: [] };
      at.position.set(p.x, p.y, p.z); at.rotation.y = p.yaw; root.add(at);
      const gate = (f) => still(make(() => f(g)), p.x, p.y, p.z, p.yaw);
      if (GATES[g.type]) gate(GATES[g.type]);
      BUILD[g.form]({ g, v, Z, p, at, root, track, heightAt, mat, glow, cache, shape, mesh, add, still, lay, shade, puffs, gate, crumbs });
      const near = `sign${g.type}${Math.round(g.s / 90)}`;
      if (!signs.has(near)) {
        signs.add(near);
        for (const k of [-1, 1]) { const q = track.pointAt(g.s - 48), e = track.pointAt(g.s - 48, k * (q.hw + (k < 0 ? track.shL : track.shR)[q.i] + 0.9)); still(shape('sign'), e.x, e.y - 0.1, e.z, q.yaw);
          const face = new Mesh(new PlaneGeometry(3.7, 3.7).rotateY(Math.PI), new MeshBasicMaterial({ map: (cache[`face${g.type}`] ||= signFace(g.type)), alphaTest: 0.5 })); face.position.set(e.x, e.y + 4.2, e.z); face.rotation.y = q.yaw; root.add(face); }
      }
      this.items.push(v);
    }
    scene.add(root);
  }

  /** time はレースの時計 */
  update(time) {
    for (const v of this.items) {
      const g = v.g, live = this.G.shapes(g, time, (v.live ||= []));
      MOVE[g.form](v, time + g.phase, live, SIZE[g.type], this);
      v.shades.forEach((m, i) => {
        const o = g.form === 'rotor' ? live.reduce((a, b) => (b.y < a.y ? b : a)) : g.form === 'swing' ? live[live.length >> 1] : live[i], on = !!o && Math.abs(o.d - g.c) < g.fence, air = on ? Math.max(0, o.y - o.ground) : 0;
        m.visible = on; if (!on) return;
        const k = 1 / (1 + air * 0.12); m.userData.size ||= [m.scale.x, m.scale.z];
        m.position.set(o.x, o.ground + 0.07, o.z); m.rotation.set(0, o.yaw, 0); m.scale.set(m.userData.size[0] * k, 1, m.userData.size[1] * k);
      });
    }
  }
}

// ---------- 動き方(form)ごとの組み立て ----------
const BUILD = {
  rotor({ g, v, at, Z, gate, mesh, shape, shade }) {
    if (g.type === 'mill') gate(mill);
    mesh(shape('millHub'), at).position.set(-g.d, Z.H, 0);
    v.spin = mesh(shape(g.type === 'mill' ? 'millBlades' : 'propeller'), at); v.spin.position.set(-g.d, Z.H, 0); v.shades = [shade(1.7, 0.9)];
  },
  swing({ g, v, at, Z, add, shade }) { v.spin = add(g.type, at); v.spin.castShadow = true; v.spin.position.set(-g.d, Z.H, 0); v.shades = [shade(Z.half + Z.hull * 0.9, Z.hull)]; },
  shuttle({ g, v, at, Z, mesh, add, gate, shade }) {
    v.box = new Group(); at.add(v.box);
    if (g.type === 'container') {
      gate(crane);
      const m = mesh(make(() => [PROPS.container.make()]), v.box); m.position.y = Z.lift; m.scale.set(1.33 * (Z.half[0] / 4.4), 1.33, 1.33);
      m.material = new MeshLambertMaterial({ vertexColors: true, color: g.dir > 0 ? 0xffc53d : 0x43c08a });
      mesh(make(() => [...[-1.8, 1.8].map((x) => box(0.12, 9, 0.12, 0x39435a, [x, 7.5, 0])), box(4.3, 0.35, 0.8, 0x39435a, [0, 4.1, 0]), box(4.6, 0.9, 3, 0xffd93b, [0, 11.4, 0])]), v.box);
    } else { const m = add(g.type, v.box); if (g.type === 'forklift') m.scale.setScalar(1.3); m.castShadow = true; }
    if (g.type === 'statue') gate((q) => [box(q.hw * 2 + 1, 0.05, 1.1, 0xcfc7b4, [0, 0.02, 0]), box(q.hw * 2 + 1, 0.07, 0.3, 0xffc84a, [0, 0.02, 0])]);       // 動く道すじ
    v.shades = [shade(Z.half[0] + 0.2, Z.half[1] + 0.4)];
  },
  cups({ g, v, Z, root, track, mesh, shape, lay, puffs, gate }) {
    const floor = new Group(); root.add(floor); lay(floor, g.s, g.d, 0); mesh(shape('disk'), floor);
    gate(cupgate);
    v.pot = mesh(shape('teapot'), root); v.pot.castShadow = true; v.pot.scale.setScalar(1.3); const q = track.pointAt(g.s, g.d); v.pot.position.set(q.x, q.y + 10.4, q.z);
    v.parts = range(Z.count, (i) => mesh(shape(`cup${i % 4}`), root));
    v.steam = puffs(Z.count * 2, 0.5, 0.5, root);
  },
  roll({ g, v, Z, p, root, track, heightAt, add, shade }) {                   // 山の側から転がり出る。がけの側には積まない
    for (const k of [-1, 1]) {
      const q = track.pointAt(g.s, k * (g.fence + OUTSIDE)), low = heightAt(q.x, q.z);
      if (k !== g.dir && low < p.y - 6) continue;
      const m = add(`${g.type}Pile`, root); m.castShadow = true; m.position.set(q.x, Math.min(q.y, low) - 0.3, q.z); m.rotation.y = p.yaw + k;
    }
    v.roll = g.live.map(() => { const m = add(g.type, root); m.rotation.order = 'YXZ'; return m; });
    v.shades = g.live.map(() => shade(Z.r));
  },
  cross({ g, v, at, Z, p, root, track, heightAt, mesh, shape, add, puffs, gate }) {
    const C = CROSS[g.type], far = g.fence + 2.2, sleepers = Math.ceil((far * 2) / 1.5);
    gate(() => C.rail ? [box(far * 2 + 3, 0.05, 3.4, C.bed || 0x9b6a42, [0, 0.02, 0]), ...range(sleepers, (i) => box(0.5, 0.07, 3, C.bar || 0x5f3d25, [(i - (sleepers - 1) / 2) * 1.5, 0.03, 0])), ...[-0.95, 0.95].map((z) => box(far * 2 + 5, 0.14, 0.2, C.color || 0xd5dbe6, [0, 0.07, z]))]
      : [box(far * 2 + 3, 0.05, 4.6, 0x3a4060, [0, 0.02, 0]), ...[-2.3, 2.3].map((z) => box(far * 2 + 3, 0.07, 0.22, 0xffd84d, [0, 0.03, z])), ...range(Math.floor(g.hw), (i) => [-3.6, 3.6].map((z) => box(0.95, 0.06, 1.7, 0xffffff, [(i - (Math.floor(g.hw) - 1) / 2) * 2, 0.02, z])))]);
    for (const k of [-1, 1]) { const q = track.pointAt(g.s, k * far), m = add(C.home, root); m.castShadow = true; m.position.set(q.x, Math.min(q.y, heightAt(q.x, q.z)) - 0.3, q.z); m.rotation.y = p.yaw - (k * Math.PI) / 2; }
    v.cars = C.cars.map((n) => { const m = add(n, at); m.castShadow = true; m.rotation.y = g.dir > 0 ? Math.PI : 0; return m; });
    v.lamps = [0, 1].map(() => new MeshBasicMaterial({ color: 0x4a1518 }));
    v.arms = [];
    const lamp = new CylinderGeometry(0.42, 0.42, 0.1, 20).rotateX(Math.PI / 2);
    for (const k of [-1, 1]) {
      const post = new Group(); post.position.set(k * (g.hw + 1.1), 0, -5.4); at.add(post); mesh(shape(C.rail ? 'signal' : 'traffic'), post);
      (C.rail ? [[-0.85, 3.6], [0.85, 3.6]] : [[0, 6], [0, 4.8]]).forEach(([x, y], i) => { const l = new Mesh(lamp, v.lamps[i]); l.position.set(x, y, C.rail ? -0.2 : -0.34); post.add(l); });
      const arm = mesh(shape('barrier'), at); arm.position.set(k * (g.fence + 0.1), 1, -2.9); mesh(shape('barrierPost'), at).position.set(k * (g.fence + 0.1), 0, -2.9); v.arms.push(arm);
    }
    if (C.smoke) v.smoke = puffs(7, 0.6, 0.6, at);
  },
  press({ g, v, at, Z, add, root, track, shade, crumbs }) {
    v.parts = g.lanes.map((q) => {
      const hang = new Group(), m = add(g.type, hang), e = track.pointAt(g.s, g.c + q * g.hw), high = Z.up + Z.tall, s = shade(Z.half ? Z.half[0] : Z.r * 1.3, Z.half ? Z.half[1] : Z.r * 1.3), bits = new Group();
      at.add(hang, bits); m.castShadow = true; m.position.y = -high; bits.position.x = -q * g.hw;                  // 上のつけ根を中心にゆれる
      s.position.set(e.x, e.y + 0.07, e.z); s.rotation.y = e.yaw; s.material = s.material.clone();
      return [hang, s, s.scale.clone(), crumbs({ icicle: 0xe4f7ff, iron: 0xffb521, mallet: 0xffffff }[g.type] || 0xc9a873, Z.half ? Z.half[0] * 0.9 : 0.8, bits), high];
    });
  },
  jet({ g, v, Z, root, track, add, lay, puffs }) {
    const dome = new SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2);
    v.parts = Z.at.map(([a, d], i) => {
      const spot = new Group(), rocks = add('vent', spot), lava = rocks.children[0], bubble = new Mesh(dome, new MeshBasicMaterial({ color: 0xffa02a })), f = add('flame', root), q = track.pointAt(g.s + a, g.dir * d);
      root.add(spot); lay(spot, g.s + a, g.dir * d, 0); spot.add(bubble); lava.material = lava.material.clone(); rocks.material = rocks.material.clone(); f.position.set(q.x, q.y, q.z);
      const smoke = puffs(4, 0.8, 0.8, spot); smoke[0].material.color.set(0x171114);
      return { f, rocks, lava, bubble, smoke, i };
    });
  },
  traffic({ g, v, Z, p, root, track, heightAt, add, still }) {
    v.parts = range(Z.count, (i) => { const m = add(`truck${i % 3}`, root); m.castShadow = true; return m; });
    // 合流する道と、出てくる地下道
    const step = 2.4, lane = (from, to) => range(Math.ceil((to - from) / step), (i) => { const a = from + i * step, side = truckSide(g, a + step / 2), q = track.pointAt(g.s + a + step / 2, side), e = track.pointAt(g.s + a + step, truckSide(g, a + step)), b = track.pointAt(g.s + a, truckSide(g, a)); return [q, Math.atan2(e.x - b.x, e.z - b.z)]; });
    for (const [q, yaw] of [...lane(-8, 27), ...lane(Z.run - 27, Z.run + 8)]) still(cacheRoad(), q.x, q.y - 0.62, q.z, yaw);
    for (const [a, turn] of [[-11, 0], [Z.run + 11, Math.PI]]) { const q = track.pointAt(g.s + a, truckSide(g, a)), m = add('underpass', root); m.castShadow = true; m.position.set(q.x, q.y - 0.2, q.z); m.rotation.y = q.yaw + Math.PI + turn; }
  },
  bolt({ v, Z, root, add, shade }) {
    v.parts = [-1, 1].map(() => { const m = add('cloud', root), b = add('bolt', root); m.material = m.material.clone(); m.castShadow = true; m.scale.setScalar(1.25); return [m, b, shade(2.6)]; });
  },
};
const truckSide = (g, a) => { const Z = SIZE[g.type], out = g.fence + 5.5, k = a < Z.run / 2 ? (a - 4) / 32 : (Z.run - 4 - a) / 32, e = Math.max(0, Math.min(1, k)), lane = g.dir * 4; return g.dir * out + (lane - g.dir * out) * e * e * (3 - 2 * e); };
let road; const cacheRoad = () => (road ||= make(() => [box(5.6, 1.3, 2.9, 0x474d63, [0, 0, 0]), ...[-2.6, 2.6].map((x) => box(0.2, 1.32, 2.9, 0xffffff, [x, 0, 0]))]));

// ---------- 動き方ごとの、毎フレームの動き ----------
const MOVE = {
  rotor(v, t, live, Z) { v.spin.rotation.z = -v.g.dir * Z.speed * t; },
  swing(v, t, live, Z) { v.spin.rotation.z = -v.g.dir * Z.swing * Math.sin(Z.speed * t); },
  shuttle(v, t, live, Z) {
    const g = v.g, [, , sign, turn] = shuttle(t, Z.go, Z.stop); v.box.position.x = g.c - live[0].d;
    if (Z.turn) v.box.rotation.y = (sign * v.g.dir > 0 ? Math.PI : 0) + turn * Math.PI;
  },
  cups(v, t, live, Z) {
    v.pot.rotation.y = v.g.dir * t * 0.5;
    v.steam.forEach((m, i) => { const o = live[i >> 1], k = (t * 0.45 + (i & 1) * 0.5 + (i >> 1) * 0.3) % 1; m.position.set(o.x + Math.sin(k * 5 + i) * 0.3, o.ground + Z.tall + 0.2 + k * 2.4, o.z); m.scale.setScalar(Math.max(0.01, Math.sin(k * Math.PI) * 1.5)); });
    v.parts.forEach((m, i) => { const o = live[i]; m.position.set(o.x, o.ground + 0.06, o.z); m.rotation.y = -v.g.dir * t * Z.speed * 3.2 + i * 2; });
  },
  roll(v, t, live, Z, { heightAt }) {
    live.forEach((o, i) => {
      const m = v.roll[i], out = Math.abs(o.d) - v.g.fence, land = out > 0 ? Math.min(1, out / 6) : 0, low = Math.min(0, heightAt(o.x, o.z) - o.ground) * land;
      m.position.set(o.x, o.y + o.r + low, o.z); m.rotation.set(0, o.yaw, o.d / o.r);
    });
  },
  cross(v, t, live, Z) {
    const g = v.g, p = trainAt(g, t), on = ringing(g, t), out = g.fence + 5.2, u = mod1(t, Z.cycle), rail = CROSS[g.type].rail, last = Z.cars.at(-1)[0];
    v.cars.forEach((m, i) => { const d = p - Z.cars[i][0]; m.visible = Math.abs(d) < out; m.position.set(-g.dir * d, (rail ? 0.1 : 0.03) + Math.abs(Math.sin(t * 16 + i)) * 0.05, 0); });
    if (rail) v.lamps.forEach((m, i) => m.color.set(on && (Math.floor(t / 0.4) & 1) === i ? 0xff2a22 : 0x4a1518));
    else { v.lamps[0].color.set(on ? 0xff2a22 : 0x4a1518); v.lamps[1].color.set(on ? 0x123a26 : 0x2dff84); }
    const lift = on ? Math.min(1, u / 0.7) : 1 - Math.min(1, (u - Z.lead - (g.fence * 2 + 8.5 + last) / Z.speed) / 0.7);
    v.arms.forEach((m) => { m.rotation.x = -1.45 * lift; });                // 通る間だけ、柵のかわりの棒が上がる
    v.smoke?.forEach((m, i) => { const k = (t * 1.1 + i / 7) % 1, d = p + 1.85 - k * 9; m.visible = Math.abs(d) < g.fence + 1; m.position.set(-g.dir * d, 4.2 + k * 2.6, Math.sin(i * 2) * 0.3); m.scale.setScalar(0.6 + k * 1.8); });
  },
  press(v, t, live, Z) {
    v.parts.forEach(([hang, s, size, bits, high], i) => {
      const [up, fall, warn, gone] = pressAt(v.g, t, i), y = gone > 0.96 ? Z.up : gone ? -gone * Z.tall : up * Z.up, shake = fall ? 0 : warn;
      // 落ちる前は、だんだん大きくぐらぐらゆれて、少しずつずり落ち、かけらがこぼれる
      hang.position.set(-v.g.lanes[i] * v.g.hw + Math.sin(t * 43 + i) * shake * 0.2, y + high - shake * 0.9, 0);
      hang.rotation.set(Math.sin(t * 17 + i) * shake * 0.05, 0, Math.sin(t * 15 + i * 2) * shake * 0.13);
      bits(shake, t, Z.up);
      const k = 1.05 - up * 0.25 + shake * 0.2; s.visible = !gone; s.scale.set(size.x * k, 1, size.z * k); s.material.opacity = 0.24 + shake * 0.3 + (1 - up) * 0.2;
    });
  },
  jet(v, t, live, Z) {
    for (const { f, rocks, lava, bubble, smoke, i } of v.parts) {
      const [on, warn] = burst(v.g, t, i), hot = on > 0.02, shake = hot ? 0.5 : warn, k = Math.sin(t * 31 + i) * 0.09;
      // 安全な間は、冷えて黒く、動かない。出る前は、岩がぐらぐらゆれ、溶岩がふくらみ、煙と小さな火がもれる
      rocks.position.set(Math.sin(t * 41 + i) * shake * 0.24, Math.abs(Math.sin(t * 24 + i)) * shake * 0.55, Math.sin(t * 37 + i * 2) * shake * 0.24);
      rocks.rotation.set(Math.sin(t * 23 + i) * shake * 0.2, 0, Math.sin(t * 19 + i) * shake * 0.2); rocks.scale.set(1 + shake * 0.2, 0.7 + shake * 0.7, 1 + shake * 0.2);
      const red = hot ? 0.8 : warn * (0.75 + Math.sin(t * 18 + i) * 0.25); rocks.material.emissive.setRGB(red * 0.85, red * 0.16, 0);
      const q = hot ? 1 : warn ? 0.35 + warn * 0.65 : 0.07; lava.material.color.setRGB(q, q, q);
      const big = hot ? 0 : warn; bubble.visible = big > 0.02; bubble.scale.set(0.6 + big, big * (2.1 + Math.sin(t * 21 + i) * 0.5), 0.6 + big); bubble.material.color.setRGB(1, 0.32 + big * 0.42, 0.06 + big * 0.12);
      smoke.forEach((m, n) => { const u = (t * 1.1 + n / 4) % 1; m.visible = warn > 0.05 && !hot; m.position.set(Math.sin(n * 2 + t) * 0.5, 1 + u * 6, Math.cos(n * 3) * 0.5); m.scale.setScalar(Math.sin(u * Math.PI) * (0.9 + warn * 0.9) + 0.01); });
      const spit = warn > 0.4 && !hot ? (warn - 0.25) * (0.42 + Math.sin(t * 27 + i) * 0.16) : 0, high = hot ? on * (1 + k) : spit, wide = hot ? 1 + k : 0.55;
      f.visible = high > 0.02; f.scale.set(wide, Math.max(0.02, high), hot ? 1 - k : wide); f.rotation.y = t * 5 + i;
    }
  },
  traffic(v, t, live) { live.forEach((o, i) => { const m = v.parts[i]; m.position.set(o.x, o.ground + 0.03, o.z); m.rotation.y = o.yaw - Math.atan(o.way) - Math.PI / 2; }); },
  bolt(v, t, live, Z, { track }) {
    v.parts.forEach(([m, b, s], i) => {
      const k = i ? 1 : -1, [d] = cloudAt(v.g, t, k), q = track.pointAt(v.g.s + (k * Z.gap) / 2, d), [on, warn] = burst(v.g, t, i ? 1 : 0), flash = on > 0.02 ? 1 : warn > 0.5 ? 0.25 + Math.sin(t * 40) * 0.25 : 0, dim = on > 0.02 ? 1 : 1 - Math.min(1, warn * 2) * 0.62;
      const j = warn * warn * 0.3; m.position.set(q.x + Math.sin(t * 47) * j, q.y + 10.4 + Math.sin(t * 1.6 + i) * 0.25 - warn * 0.5, q.z + Math.sin(t * 53 + 1) * j); m.scale.setScalar(1.25 + warn * 0.22 + Math.sin(t * 30) * j * 0.2); m.rotation.y = q.yaw; m.material.color.setRGB(dim, dim, dim); m.material.emissive.setRGB(flash * 0.6, flash * 0.55, flash * 0.2);
      b.visible = on > 0.02 && Math.sin(t * 70) > -0.75; b.position.set(q.x, q.y, q.z); b.rotation.y = q.yaw + (Math.floor(t * 14) & 1 ? Math.PI : 0);
      s.position.set(q.x, q.y + 0.09, q.z); s.rotation.y = q.yaw;
    });
  },
};
