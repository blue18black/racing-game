// 飾りの形。ここには大まかな形だけを書き、shapes.js が近く用と遠く用の細かい形にする。同じ種類はまとめて1回で描画する。
import { BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, DodecahedronGeometry, IcosahedronGeometry, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cragPart, lava, mountain, part, rich } from './shapes.js';

const merge = (...parts) => mergeGeometries(parts);
const cyl = (a, b, h, n = 7) => new CylinderGeometry(a, b, h, n);

// ---------- 近くで見る時の細かい部品 ----------
const box = (w, h, d, c, at, rot) => part(new BoxGeometry(w, h, d), c, at, rot);
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** 箱の4つの面を順に見て、f(面の上の横位置と高さ → 位置, 向き, 面の幅) を呼ぶ */
const faces = (w, d, f, x = 0, z = 0) => range(4, (k) => { const a = (k * Math.PI) / 2, s = Math.round(Math.sin(a)), c = Math.round(Math.cos(a)), out = (k & 1 ? w : d) / 2; return f((t, y, o = 0) => [x + s * (out + o) + c * t, y, z + c * (out + o) - s * t], a, k & 1 ? d : w); });
/** 窓枠。面の向き a に合わせる。cross は十字の桟 */
const frame = (at, a, w, h, c, cross = true) => { const [x, y, z] = at, s = Math.sin(a), k = Math.cos(a), b = (dx, dy, bw, bh) => box(bw, bh, 0.14, c, [x + k * dx, y + dy, z - s * dx], [0, a, 0]);
  return [b(0, h / 2, w + 0.24, 0.14), b(0, -h / 2, w + 0.4, 0.2), b(-w / 2, 0, 0.14, h), b(w / 2, 0, 0.14, h), ...(cross ? [b(0, 0, 0.07, h), b(0, 0, w, 0.07)] : [])]; };
/** 箱の壁に、石をまばらに積む */
const stones = (w, d, y0, y1, colors, size = 1.5, x = 0, z = 0) => faces(w, d, (at, a, wide) => { const out = [], rows = Math.floor((y1 - y0) / (size * 0.62)); for (let r = 0; r < rows; r++) for (let i = 0, n = Math.floor(wide / size); i < n; i++) { const h = (r * 37 + i * 61 + Math.round(a * 7) * 13 + Math.round(wide)) % 97; if (h % 5 < 2) continue; const t = (i + 0.5 + (r & 1 ? 0.25 : -0.25)) * (wide / n) - wide / 2; out.push(box(size * (0.7 + (h % 4) * 0.07), size * 0.52, 0.24, colors[h % colors.length], at(t, y0 + (r + 0.5) * size * 0.62), [0, a, 0])); } return out; }, x, z);
/** 丸い塔に石を積む */
const ringStones = (r0, r1, y0, y1, colors, x = 0, z = 0, size = 1.5) => range(Math.floor((y1 - y0) / (size * 0.62)), (j) => { const y = y0 + (j + 0.5) * size * 0.62, r = r0 + ((r1 - r0) * (y - y0)) / (y1 - y0), n = Math.round((r * 6.28) / size); return range(n, (i) => { const h = (j * 41 + i * 67) % 89; if (h % 5 < 2) return []; const a = ((i + (j & 1) / 2) / n) * Math.PI * 2; return box(size * 0.78, size * 0.52, 0.24, colors[h % colors.length], [x + Math.sin(a) * r, y, z + Math.cos(a) * r], [0, a, 0]); }); });
const ring = (r, t, c, at, rot = [Math.PI / 2, 0, 0]) => part(new TorusGeometry(r, t, 6, 24), c, at, rot);
/** 柱の縦みぞと、上下の輪 */
const flutes = (r0, r1, y0, y1, c, x, z, n = 10) => [...range(n, (i) => { const a = (i / n) * Math.PI * 2, r = (r0 + r1) / 2; return part(cyl(r0 * 0.17, r1 * 0.17, y1 - y0), c, [x + Math.sin(a) * r, (y0 + y1) / 2, z + Math.cos(a) * r]); }), ring(r1, r1 * 0.16, c, [x, y0 + 0.1, z]), ring(r0, r0 * 0.18, c, [x, y1 - 0.12, z])];
const k85 = (t, wide) => (wide > 10 ? t : t * 0.85);                  // 低いビルの横の面は、窓の間がせまい
const ball = (r, c, at) => part(new SphereGeometry(r, 8, 6), c, at);
/** 円すいの屋根に、かわらを1枚ずつ並べる。y0 は軒の高さ、h は屋根の高さ */
const coneTiles = (r, h, y0, colors, x = 0, z = 0, size = 0.9) => { const slope = Math.hypot(r, h), rows = Math.floor((slope * 0.94) / (size * 0.7)); return range(rows, (j) => { const t = ((j + 0.5) * size * 0.7) / slope, R = r * (1 - t), n = Math.max(5, Math.round((R * 6.283) / (size * 0.86))); return range(n, (i) => { const a = ((i + (j & 1) / 2) / n) * Math.PI * 2; return box(((R * 6.283) / n) * 0.94, 0.12, size * 0.86, colors[(i * 7 + j * 5) % colors.length], [x + Math.sin(a) * (R + 0.05), y0 + t * h + 0.05, z + Math.cos(a) * (R + 0.05)], [Math.atan2(h, r) - 0.07, a, 0, 'YXZ']); }); }); };
/** 四角すいの屋根のかわら。w と d は軒の幅の半分 */
const roofTiles = (w, d, h, y0, colors, size = 0.7) => range(4, (k) => { const a = (k * Math.PI) / 2, out = k & 1 ? w : d, wide = k & 1 ? d : w, slope = Math.hypot(out, h), rows = Math.floor((slope * 0.95) / (size * 0.7)); return range(rows, (j) => { const t = ((j + 0.5) * size * 0.7) / slope, W = wide * 2 * (1 - t), n = Math.max(1, Math.round(W / size)); return range(n, (i) => { const u = ((i + 0.5) / n - 0.5) * W, o = out * (1 - t) + 0.04; return box((W / n) * 0.95, 0.11, size * 0.86, colors[(i * 5 + j * 3 + k) % colors.length], [Math.sin(a) * o + Math.cos(a) * u, y0 + t * h + 0.05, Math.cos(a) * o - Math.sin(a) * u], [Math.atan2(h, out) - 0.07, a, 0, 'YXZ']); }); }); });
/** 丸い塔の窓。a は向き */
const towerWindow = (r, y, a, w, h, glass, wood, x = 0, z = 0) => [box(w, h, 0.3, glass, [x + Math.sin(a) * r, y, z + Math.cos(a) * r], [0, a, 0]), frame([x + Math.sin(a) * (r + 0.15), y, z + Math.cos(a) * (r + 0.15)], a, w, h, wood)];
const TILE = [0xff6a50, 0xf25a42, 0xff7c60, 0xe8523c], DARKTILE = [0x9a2a2a, 0x8a2226, 0xac3430, 0x7e2024];

// radius は「道にはみ出さないか」の判定に使う半径。tint は色のばらつき
export const PROPS = {
  tree: {
    radius: 2.2, shadow: 2.4, tint: 0.12,
    make: () => merge(
      part(cyl(0.28, 0.42, 2.2, 6), 0x9a6233, [0, 1.1, 0]),
      part(new IcosahedronGeometry(1.9, 1), 0x3fb950, [0, 3.5, 0], [0, 0, 0], [1, 0.95, 1]),
      part(new IcosahedronGeometry(1.25, 1), 0x5fd35f, [0.75, 4.6, 0.35]),
      part(new IcosahedronGeometry(1.05, 1), 0x4cc458, [-0.95, 4.1, -0.5]),
      ...rich(() => [range(6, (i) => { const a = i * 1.047; return part(cyl(0.05, 0.17, 0.75, 6), 0x8a562c, [Math.sin(a) * 0.42, 0.14, Math.cos(a) * 0.42], [1.05, a, 0, 'YXZ']); }), range(9, (i) => { const a = i * 0.698; return part(cyl(0.045, 0.07, 2.1, 6), i & 1 ? 0x855227 : 0xa86c3a, [Math.sin(a) * 0.34, 1.1, Math.cos(a) * 0.34], [-0.06, a, 0, 'YXZ']); }), [[0.6, 0.9], [-0.7, -0.5]].map(([x, t]) => part(cyl(0.08, 0.14, 1.3, 6), 0x9a6233, [x * 0.8, 2.15, x * 0.3], [0, 0, -t]))])),
  },
  pine: {
    radius: 1.8, shadow: 2, tint: 0.12,
    make: () => merge(
      part(cyl(0.25, 0.35, 1.4, 6), 0x8a5a30, [0, 0.7, 0]),
      part(new ConeGeometry(1.8, 2.4, 8), 0x2f9e58, [0, 2.2, 0]),
      part(new ConeGeometry(1.4, 2.1, 8), 0x3bb066, [0, 3.5, 0], [0, 0.4, 0]),
      part(new ConeGeometry(0.95, 1.8, 8), 0x4cc476, [0, 4.8, 0], [0, 0.8, 0]),
      ...rich(() => [[[1.75, 1.35, 0x37a862, 26], [1.36, 2.75, 0x43b86f, 21], [0.93, 4.15, 0x55cc80, 15]].flatMap(([r, y, c, n]) => range(3, (k) => range(n - k * 5, (i) => { const a = ((i + k / 2) / (n - k * 5)) * Math.PI * 2, R = r * (0.92 - k * 0.23); return part(new ConeGeometry(0.13, 0.62, 4), c, [Math.sin(a) * R, y + k * 0.52, Math.cos(a) * R], [2.15, a, 0, 'YXZ'], [1, 1, 0.45]); }))), range(5, (i) => part(cyl(0.04, 0.14, 0.6, 6), 0x7a4c26, [Math.sin(i * 1.257) * 0.34, 0.12, Math.cos(i * 1.257) * 0.34], [1.05, i * 1.257, 0, 'YXZ']))])),
  },
  bush: {
    radius: 0.9, shadow: 1.2, tint: 0.15,
    make: () => merge(
      part(new IcosahedronGeometry(0.8, 1), 0x46c25a, [0, 0.45, 0]),
      part(new IcosahedronGeometry(0.55, 1), 0x63d86a, [0.65, 0.35, 0.2]),
      part(new IcosahedronGeometry(0.5, 1), 0x39ad50, [-0.6, 0.3, -0.15])),
  },
  flower: {
    radius: 0.3, tint: 0, colors: [0xff6fa5, 0xffd23f, 0xffffff, 0xb57bff, 0xff8a3d],
    make: () => merge(
      part(cyl(0.04, 0.04, 0.6, 4), 0x9be07a, [0, 0.3, 0]),
      part(new SphereGeometry(0.26, 6, 4), 0xffffff, [0, 0.66, 0], [0, 0, 0], [1, 0.5, 1]),
      part(cyl(0.035, 0.035, 0.45, 4), 0x9be07a, [0.42, 0.22, 0.2]),
      part(new SphereGeometry(0.2, 6, 4), 0xffffff, [0.42, 0.5, 0.2], [0, 0, 0], [1, 0.5, 1]),
      ...rich(() => [[[0, 0.68, 0, 0.26], [0.42, 0.52, 0.2, 0.2]].map(([x, y, z, r]) => range(7, (i) => ball(r * 0.36, 0xffffff, [x + Math.sin(i * 0.898) * r, y, z + Math.cos(i * 0.898) * r])).concat(part(new SphereGeometry(r * 0.6, 8, 6), 0x9a6a20, [x, y + r * 0.34, z], [0, 0, 0], [1, 0.55, 1]))), [[0.14, 0.2, 0.7], [-0.13, 0.26, -0.8], [0.52, 0.18, 0.5]].map(([x, y, t]) => part(new SphereGeometry(0.14, 8, 6), 0x7fcf62, [x, y, x * 0.4], [0, 0, t], [1, 0.16, 0.45]))])),
  },
  rock: {
    radius: 1.3, shadow: 1.5, tint: 0.1,
    make: () => merge(
      part(new DodecahedronGeometry(1.1), 0xb3b9c4, [0, 0.5, 0], [0.3, 0.5, 0], [1.1, 0.8, 1]),
      part(new DodecahedronGeometry(0.6), 0xc9ced6, [1, 0.25, 0.4], [0.8, 0, 0.4])),
  },
  flag: {
    radius: 0.3, tint: 0, colors: [0xff5a5f, 0xffc53d, 0x3da9ff, 0x5ad469],
    make: () => merge(
      part(cyl(0.06, 0.06, 4.4, 5), 0xffffff, [0, 2.2, 0]),
      part(new BoxGeometry(1.0, 2.2, 0.06), 0xffffff, [0.56, 3.2, 0]),
      part(new SphereGeometry(0.14, 6, 5), 0xffffff, [0, 4.45, 0]),
      ...rich(() => [ring(0.09, 0.03, 0xd8dee8, [0, 4.2, 0]), ring(0.09, 0.03, 0xd8dee8, [0, 2.15, 0]), part(cyl(0.16, 0.24, 0.22), 0xd8dee8, [0, 0.1, 0]), box(1.02, 0.09, 0.1, 0xe6e6e6, [0.56, 2.12, 0]), box(1.02, 0.09, 0.1, 0xe6e6e6, [0.56, 4.28, 0]), [-1, 1].map((s) => part(cyl(0.3, 0.3, 0.03, 5), 0xf4f4f4, [0.56, 3.2, s * 0.045], [Math.PI / 2, 0, 0]))])),
  },
  windmill: {
    radius: 5, shadow: 4, tint: 0,
    make: () => {
      return merge(
        part(cyl(1.5, 2.3, 8, 8), 0xfff3dc, [0, 4, 0]),
        part(cyl(2.0, 2.4, 0.7, 8), 0xd98b4a, [0, 0.35, 0]),
        part(new ConeGeometry(2.0, 2.0, 8), 0xff5f4a, [0, 9, 0]),
        part(new BoxGeometry(1, 1.8, 0.4), 0x8b5a34, [0, 1.3, 2.05]),
        part(cyl(0.35, 0.35, 1.2, 8), 0x8b5a34, [0, 8.2, 1.9], [Math.PI / 2, 0, 0]),
      ...rich(() => [ringStones(2.28, 1.95, 0.7, 3.8, [0xe6d6b8, 0xd8c4a0, 0xf2e6cc], 0, 0, 0.8), coneTiles(2.05, 2.05, 8, TILE, 0, 0, 0.55), ring(2, 0.13, 0xb8693a, [0, 8, 0]), ring(2.02, 0.09, 0xb8693a, [0, 4, 0]), ball(0.24, 0xffd24a, [0, 10.1, 0]), [[5.2, 0.35], [5.2, 2.2], [5.2, 4.1], [6.7, 1.3], [6.7, 5]].map(([y, a]) => towerWindow(2.3 - y * 0.1 - 0.06, y, a, 0.55, 0.8, 0x6fd0ff, 0x8b5a34)), frame([0, 1.35, 2.28], 0, 1.05, 1.85, 0x5f3a20, false), box(1.7, 0.18, 0.8, 0xb9a58a, [0, 0.72, 2.5]), ball(0.07, 0xffd23f, [0.34, 1.3, 2.3]), ring(3.0, 0.06, 0x8b5a34, [0, 3.55, 0]), part(cyl(3.05, 2.9, 0.14), 0xb8763f, [0, 2.75, 0]), range(18, (i) => part(cyl(0.05, 0.05, 0.85), 0x8b5a34, [Math.sin(i * 0.349) * 3, 3.15, Math.cos(i * 0.349) * 3]))]));
    },
    spin: {
      at: [0, 8.2, 2.35], axis: 'z', speed: 0.7,
      make: () => merge(...[0, 1, 2, 3].map((i) => (i * Math.PI) / 2).map((a) => part(new BoxGeometry(0.9, 4.6, 0.12), 0xffffff, [Math.sin(a) * 2.9, Math.cos(a) * 2.9, 0], [0, 0, -a])),
        ...rich(() => [ball(0.42, 0xd98b4a, [0, 0, 0.1]), range(4, (i) => { const a = (i * Math.PI) / 2, at = (r, o) => [Math.sin(a) * r + Math.cos(a) * o, Math.cos(a) * r - Math.sin(a) * o, 0.1], q = [0, 0, -a]; return [box(0.16, 5.4, 0.16, 0x8b5a34, at(2.6, 0), q), [-0.44, 0.44].map((o) => box(0.09, 4.7, 0.12, 0xa86a3a, at(2.9, o), q)), range(9, (k) => box(0.98, 0.08, 0.1, 0xa86a3a, at(0.62 + k * 0.57, 0), q))]; })])),
    },
  },
  house: {
    radius: 4.5, shadow: 4, tint: 0,
    make: () => merge(
      part(new BoxGeometry(5, 3, 4), 0xfff1d6, [0, 1.5, 0]),
      part(new ConeGeometry(4.2, 2.6, 4), 0xff7a59, [0, 4.3, 0], [0, Math.PI / 4, 0], [1, 1, 0.85]),
      part(new BoxGeometry(0.7, 1.8, 0.7), 0xc9724f, [1.4, 4.6, 0.6]),
      part(new BoxGeometry(1.1, 1.9, 0.15), 0x8b5a34, [0, 0.95, 2.03]),
      part(new BoxGeometry(0.9, 0.9, 0.15), 0x6fd0ff, [-1.5, 1.8, 2.03]),
      part(new BoxGeometry(0.9, 0.9, 0.15), 0x6fd0ff, [1.5, 1.8, 2.03]),
      ...rich(() => [roofTiles(2.97, 2.52, 2.6, 3, [0xff7a59, 0xf26a4a, 0xff8c6c, 0xe86044], 0.62), frame([-1.5, 1.8, 2.12], 0, 0.95, 0.95, 0xffffff), frame([1.5, 1.8, 2.12], 0, 0.95, 0.95, 0xffffff), frame([0, 0.98, 2.1], 0, 1.15, 1.9, 0x6d4526, false),
        [-1.5, 1.5].map((x) => [box(1.3, 0.28, 0.4, 0xa86a3a, [x, 1.12, 2.28]), range(4, (i) => ball(0.14, [0xff6fa5, 0xffd23f, 0xff8a3d, 0xffffff][i], [x - 0.45 + i * 0.3, 1.34, 2.3])), [-0.72, 0.72].map((s) => box(0.36, 1.1, 0.1, 0x4a9a6a, [x + s, 1.8, 2.08]))]),
        box(5.25, 0.45, 4.25, 0xb9a58a, [0, 0.2, 0]), box(1.7, 0.2, 0.9, 0xb9a58a, [0, 0.1, 2.5]), ball(0.08, 0xffd23f, [0.38, 0.95, 2.14]), box(0.95, 0.22, 0.95, 0x8f5238, [1.4, 5.5, 0.6]),
        [-1, 1].map((s) => [frame([s * 2.55, 1.8, 0], Math.PI / 2, 1, 0.95, 0xffffff), box(0.1, 0.95, 1, 0x6fd0ff, [s * 2.5, 1.8, 0])])])),
  },
  balloon: {
    radius: 0, tint: 0,
    make: () => {
      const p = [];
      const colors = [0xff5a5f, 0xffffff, 0xffc53d, 0xffffff];
      for (let i = 0; i < 12; i++) {
        p.push(part(new SphereGeometry(5, 1, 9, (i * Math.PI) / 6, Math.PI / 6), colors[i % 4], [0, 8, 0], [0, 0, 0], [1, 1.12, 1]));
      }
      p.push(part(cyl(1.5, 0.9, 2.2, 10), 0xff5a5f, [0, 2.6, 0]));
      p.push(part(new BoxGeometry(1.5, 1.2, 1.5), 0xb9783f, [0, 0, 0]));
      p.push(part(cyl(0.04, 0.04, 1.4, 4), 0x7a5230, [0.65, 1.1, 0.65]), part(cyl(0.04, 0.04, 1.4, 4), 0x7a5230, [-0.65, 1.1, -0.65]));
      return merge(...p,
        ...rich(() => [ring(1.5, 0.12, 0xffd24a, [0, 3.7, 0]), ring(0.95, 0.1, 0xffd24a, [0, 1.55, 0]), [-1, 1].flatMap((x) => [-1, 1].map((z) => part(cyl(0.04, 0.04, 1.3), 0x7a5230, [x * 0.68, 1.1, z * 0.68]))), range(6, (i) => range(4, (k) => { const a = k * Math.PI / 2; return box(1.54, 0.09, 0.08, i & 1 ? 0xa8692f : 0xcf9250, [Math.sin(a) * 0.76, -0.5 + i * 0.19, Math.cos(a) * 0.76], [0, a, 0]); })), range(4, (k) => { const a = k * Math.PI / 2; return box(1.75, 0.18, 0.2, 0x8a5628, [Math.sin(a) * 0.78, 0.62, Math.cos(a) * 0.78], [0, a, 0]); }), [-1, 1].map((x) => [ball(0.2, 0xe8d6a8, [x * 0.86, -0.1, 0.4]), ball(0.2, 0xe8d6a8, [x * 0.86, -0.1, -0.4])])]));
    },
  },
  cloud: {
    radius: 0, tint: 0,
    make: () => merge(
      part(new IcosahedronGeometry(6, 1), 0xffffff, [0, 0, 0], [0, 0, 0], [1.3, 0.75, 1]),
      part(new IcosahedronGeometry(4.4, 1), 0xffffff, [7.5, -0.8, 1], [0, 0, 0], [1.2, 0.7, 1]),
      part(new IcosahedronGeometry(4.8, 1), 0xf4fbff, [-7, -1, -1], [0, 0, 0], [1.2, 0.65, 1])),
  },

  // ---------- 港町 ----------
  palm: {
    radius: 0.9, shadow: 1.9, tint: 0.08,
    make: () => {
      const p = [], n = 5;
      for (let i = 0; i < n; i++) p.push(part(cyl(0.2 - i * 0.015, 0.25 - i * 0.015, 1.25, 7), i & 1 ? 0xb98652 : 0xa87545, [0.05 * i * i, 0.6 + i * 1.12, 0], [0, 0, -0.09 * i]));
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2, c = i & 1 ? 0x3fae5a : 0x57c76a, x = 0.95, y = 6.05;
        p.push(part(new BoxGeometry(1.5, 0.07, 0.62), c, [x + Math.cos(a) * 0.72, y + 0.12, -Math.sin(a) * 0.72], [0, a, 0.12]));
        p.push(part(new ConeGeometry(0.34, 1.7, 4), c, [x + Math.cos(a) * 1.95, y - 0.24, -Math.sin(a) * 1.95], [0, a, -Math.PI / 2 - 0.62], [0.24, 1, 1]));
      }
      for (const [x, z] of [[0.75, 0.2], [1.15, 0.15], [0.95, -0.25]]) p.push(part(new SphereGeometry(0.2, 7, 5), 0x7a4f2c, [x, 5.8, z]));
      return merge(...p,
        ...rich(() => [range(7, (i) => { const a = (i / 7) * Math.PI * 2; return range(9, (k) => [-1, 1].map((s) => { const t = k / 8, r = 0.35 + t * 2.1, y = 6.2 + (t < 0.45 ? t * 0.35 : 0.16 - (t - 0.45) * 1.9), w = 0.62 * (1 - t * 0.6); return part(new ConeGeometry(0.11, w, 4), k & 1 ? 0x63d676 : 0x46b862, [0.95 + Math.cos(a) * r - Math.sin(a) * s * (0.2 + w * 0.42), y, -Math.sin(a) * r - Math.cos(a) * s * (0.2 + w * 0.42)], [s * 1.95, a, -0.5, 'YXZ'], [1, 1, 0.3]); })); }), range(5, (i) => ring(0.27 - i * 0.012, 0.045, 0x8f6236, [0.05 * i * i, 1.15 + i * 1.1, 0]))]));
    },
  },
  container: {
    radius: 3.6, shadow: 0, tint: 0, colors: [0xff6b5e, 0x3f8cf0, 0xffc53d, 0x43c08a, 0xff9a4a, 0xf4f6fa],
    make: () => {
      const p = [part(new BoxGeometry(6.4, 2.7, 2.6), 0xffffff, [0, 1.35, 0])];
      for (let i = 0; i < 9; i++) p.push(part(new BoxGeometry(0.22, 2.3, 2.76), 0xdadfe8, [-2.8 + i * 0.7, 1.35, 0]));
      for (const x of [-3.2, 3.2]) p.push(part(new BoxGeometry(0.2, 2.8, 2.8), 0xc3cad6, [x, 1.38, 0]));
      return merge(...p,
        ...rich(() => [[-3.2, 3.2].flatMap((x) => [-1.35, 1.35].flatMap((z) => [0.12, 2.64].map((y) => box(0.36, 0.3, 0.3, 0xaab4c4, [x, y, z])))), [-0.75, -0.3, 0.3, 0.75].map((z) => [part(cyl(0.05, 0.05, 2.5), 0xeef2f8, [3.36, 1.35, z]), box(0.12, 0.08, 0.4, 0xeef2f8, [3.4, 1.1, z + 0.12])]), range(9, (i) => box(0.24, 0.1, 2.5, 0xdadfe8, [-2.8 + i * 0.7, 2.74, 0]))]));
    },
  },
  crate: {
    radius: 1.3, shadow: 1.5, tint: 0.1,
    make: () => merge(
      part(new BoxGeometry(1.5, 1.5, 1.5), 0xc98d4e, [0, 0.75, 0]), part(new BoxGeometry(1.62, 0.2, 1.62), 0xa86f38, [0, 0.2, 0]), part(new BoxGeometry(1.62, 0.2, 1.62), 0xa86f38, [0, 1.35, 0]),
      part(new BoxGeometry(1, 1, 1), 0xd9a062, [1.3, 0.5, 0.5], [0, 0.5, 0]), part(cyl(0.45, 0.45, 1.2, 10), 0x4f8fd0, [-1.25, 0.6, 0.35]), part(cyl(0.48, 0.48, 0.14, 10), 0xe8edf4, [-1.25, 0.75, 0.35]),
      ...rich(() => [faces(1.5, 1.5, (at, a) => [box(0.2, 1.1, 0.12, 0xa86f38, at(-0.62, 0.78, 0.03), [0, a, 0]), box(0.2, 1.1, 0.12, 0xa86f38, at(0.62, 0.78, 0.03), [0, a, 0]), box(0.18, 1.5, 0.1, 0xb87d44, at(0, 0.78, 0.03), [0, a, 0.82, 'YXZ']), [-0.58, 0.58].flatMap((t) => [0.2, 1.35].map((y) => ball(0.045, 0xe8edf4, at(t, y, 0.08))))]), [0.16, 1.08].map((y) => ring(0.46, 0.05, 0x3a6fa8, [-1.25, y, 0.35])), part(cyl(0.08, 0.08, 0.08), 0xe8edf4, [-1.05, 1.22, 0.4]), box(1.06, 0.14, 1.06, 0xb87d44, [1.3, 0.12, 0.5], [0, 0.5, 0]), box(1.06, 0.14, 1.06, 0xb87d44, [1.3, 0.9, 0.5], [0, 0.5, 0])])),
  },
  crane: {
    radius: 7, shadow: 0, tint: 0,
    make: () => {
      const p = [], red = 0xff6440, white = 0xf6f8fc;
      for (const x of [-4.5, 4.5]) for (const z of [-3.2, 3.2]) p.push(part(new BoxGeometry(1, 17, 1), red, [x, 8.5, z]), part(new BoxGeometry(1.7, 0.9, 1.7), 0x4a5468, [x, 0.45, z]));
      for (const z of [-3.2, 3.2]) p.push(part(new BoxGeometry(10, 0.9, 0.9), white, [0, 6, z]), part(new BoxGeometry(10, 1, 1), red, [0, 17, z]), part(new BoxGeometry(0.5, 11.5, 0.5), white, [0, 11.5, z], [0, 0, 0.68]));
      for (const x of [-4.5, 4.5]) p.push(part(new BoxGeometry(0.9, 0.9, 7), white, [x, 11, 0]));
      p.push(part(new BoxGeometry(34, 1.3, 1.3), red, [7, 18.6, 1.6]), part(new BoxGeometry(34, 1.3, 1.3), red, [7, 18.6, -1.6]));
      for (let i = 0; i < 9; i++) p.push(part(new BoxGeometry(0.5, 0.5, 3.4), white, [-8 + i * 3.8, 18.6, 0]));
      p.push(part(new BoxGeometry(0.8, 8, 0.8), red, [0, 22.5, 0]), part(new BoxGeometry(17, 0.3, 0.3), white, [8, 22.6, 0], [0, 0, -0.44]), part(new BoxGeometry(9.4, 0.3, 0.3), white, [-4.6, 22.6, 0], [0, 0, 0.85]));
      p.push(part(new BoxGeometry(3, 2.4, 3), 0xffd93b, [2, 16.4, 0]), part(new BoxGeometry(0.12, 7, 0.12), 0x39435a, [17, 14.6, 0.8]), part(new BoxGeometry(0.12, 7, 0.12), 0x39435a, [17, 14.6, -0.8]), part(new BoxGeometry(6.4, 2.6, 2.6), 0x3f8cf0, [17, 10, 0]));
      return merge(...p,
        ...rich(() => [[-4.5, 4.5].map((x) => range(6, (i) => box(0.14, 3.6, 0.14, 0xffffff, [x, 2.2 + i * 2.6, 0], [i & 1 ? 1.12 : -1.12, 0, 0]))), [-1.6, 1.6].map((z) => range(22, (i) => box(0.12, 1.7, 0.12, 0xffd0c0, [-9 + i * 1.5, 19.3, z], [0, 0, i & 1 ? 0.85 : -0.85]))), [-1.6, 1.6].map((z) => box(34, 0.22, 0.22, 0xff8a6a, [7, 19.95, z])), range(17, (i) => box(0.18, 0.18, 3.2, 0xffffff, [-9 + i * 2, 19.95, 0])), [-4.5, 4.5].flatMap((x) => [-3.2, 3.2].map((z) => [-0.55, 0.55].map((o) => part(cyl(0.34, 0.34, 0.5), 0x2c3446, [x + o, 0.25, z], [Math.PI / 2, 0, 0])))), range(12, (i) => box(0.7, 0.08, 0.1, 0xe8edf4, [-4.5, 1.2 + i * 1.3, 3.76]))]));
    },
  },
  warehouse: {
    radius: 8, shadow: 0, tint: 0, colors: [0xffffff, 0xffe3c4, 0xcfe6ff],
    make: () => {
      const p = [part(new BoxGeometry(12, 6, 9), 0xe08066, [0, 3, 0]), part(new CylinderGeometry(4.75, 4.75, 12.6, 14, 1, false, 0, Math.PI), 0x5f7d9c, [0, 5.8, 0], [0, 0, Math.PI / 2], [0.55, 1, 1])];
      for (const x of [-3.4, 3.4]) { p.push(part(new BoxGeometry(4, 4, 0.2), 0xf4f0e4, [x, 2, 4.52])); for (let i = 0; i < 5; i++) p.push(part(new BoxGeometry(3.8, 0.12, 0.1), 0xb9b4a6, [x, 0.6 + i * 0.75, 4.66])); }
      for (const x of [-4.5, -1.5, 1.5, 4.5]) p.push(part(new BoxGeometry(1.4, 0.8, 0.14), 0x8fd8ff, [x, 5.1, 4.54]));
      return merge(...p,
        ...rich(() => [[-4.5, -1.5, 1.5, 4.5].map((x) => frame([x, 5.1, 4.62], 0, 1.4, 0.8, 0xffffff)), [-3.4, 3.4].map((x) => frame([x, 2.05, 4.62], 0, 4.1, 4.1, 0x9a5a44, false)), range(9, (i) => part(new CylinderGeometry(4.9, 4.9, 0.18, 14, 1, false, 0, Math.PI), 0x54708c, [-6 + i * 1.5, 5.82, 0], [0, 0, Math.PI / 2], [0.56, 1, 1])), stones(12, 9, 0, 1.6, [0xc9705a, 0xd8785f], 1), [-1, 1].map((s) => box(0.3, 6, 0.3, 0xb8634e, [s * 5.95, 3, 4.5])), part(cyl(0.12, 0.12, 5.8), 0xdfe6f0, [0, 3, 4.65])]));
    },
  },
  lighthouse: {
    radius: 5, shadow: 5, tint: 0,
    make: () => {
      const p = [part(cyl(4.6, 5.4, 2.4, 10), 0xaeb6c0, [0, 0.6, 0])];
      for (let i = 0; i < 6; i++) p.push(part(cyl(2.7 - i * 0.22, 2.92 - i * 0.22, 3, 14), i & 1 ? 0xff5a4f : 0xffffff, [0, 3.2 + i * 3, 0]));
      p.push(part(cyl(2.3, 2.3, 0.5, 14), 0x4a5468, [0, 20, 0]), part(new ConeGeometry(1.8, 1.9, 14), 0xff5a4f, [0, 23.8, 0]), part(new BoxGeometry(1, 2, 0.4), 0x8b5a34, [0, 2.8, 2.8]));
      for (let i = 0; i < 6; i++) p.push(part(new BoxGeometry(0.14, 2.5, 0.14), 0x4a5468, [Math.cos(i * 1.047) * 1.35, 21.6, Math.sin(i * 1.047) * 1.35]));
      return merge(...p,
        ...rich(() => [coneTiles(1.85, 1.9, 22.85, TILE, 0, 0, 0.5), ball(0.3, 0xffd24a, [0, 24.9, 0]), ring(2.35, 0.09, 0xe8edf4, [0, 21.2, 0]), ring(2.35, 0.09, 0xe8edf4, [0, 20.75, 0]), range(14, (i) => part(cyl(0.05, 0.05, 1), 0xe8edf4, [Math.cos(i * 0.4488) * 2.35, 20.7, Math.sin(i * 0.4488) * 2.35])), range(5, (i) => ring(2.76 - i * 0.22, 0.1, 0xf4f6fa, [0, 4.7 + i * 3, 0])), range(4, (i) => [box(0.6, 0.95, 0.3, 0x5fb8e8, [0, 6.4 + i * 3, 2.62 - i * 0.22]), frame([0, 6.4 + i * 3, 2.76 - i * 0.22], 0, 0.6, 0.95, 0xffffff)]), frame([0, 2.8, 3.02], 0, 1.05, 2, 0x5f3a20, false), ringStones(4.95, 4.65, -0.3, 1.8, [0x98a2ae, 0xbcc4cd], 0, 0, 1.2), ball(0.3, 0xffc53d, [0, 24.9, 0]), part(cyl(0.04, 0.04, 1.3), 0x4a5468, [0, 25.4, 0])]));
    },
    glow: () => part(cyl(0.95, 0.95, 2, 10), 0xfff3a8, [0, 21.5, 0]),
  },
  ship: {
    radius: 0, tint: 0,
    make: () => {
      const p = [], hull = new BoxGeometry(30, 5, 9), a = hull.attributes.position;
      for (let i = 0; i < a.count; i++) { if (a.getX(i) > 0) a.setZ(i, a.getZ(i) * 0.18), a.setX(i, a.getX(i) + (a.getY(i) > 0 ? 5 : 1)); if (a.getY(i) < 0) a.setZ(i, a.getZ(i) * 0.75); }
      const mid = new BoxGeometry(24, 5, 9), b = mid.attributes.position;
      for (let i = 0; i < b.count; i++) if (b.getY(i) < 0) b.setZ(i, b.getZ(i) * 0.75);
      p.push(part(mid, 0x2c4a78, [-4, 1.6, 0]), part(hull, 0x2c4a78, [0, 1.6, 0]), part(new BoxGeometry(25, 0.7, 9.4), 0xf4f6fa, [-4, 4.3, 0]));
      p.push(part(new BoxGeometry(6, 6, 7), 0xffffff, [-12, 7.4, 0]), part(new BoxGeometry(6.2, 1, 7.2), 0x3a4c66, [-12, 9, 0]), part(cyl(1, 1.2, 4, 10), 0xff6440, [-13, 12, 0]), part(cyl(1.05, 1.05, 0.8, 10), 0xffffff, [-13, 13, 0]));
      const c = [0xff6b5e, 0xffc53d, 0x43c08a, 0x3f8cf0, 0xff9a4a];
      for (let x = 0; x < 3; x++) for (let z = 0; z < 2; z++) for (let y = 0; y < 2 - (x + z) % 2; y++) p.push(part(new BoxGeometry(5.6, 2.6, 2.7), c[(x * 2 + z + y * 3) % 5], [-5.6 + x * 5.9, 6 + y * 2.65, z * 3 - 1.5]));
      return merge(...p,
        ...rich(() => [range(12, (i) => [-1, 1].map((s) => part(cyl(0.05, 0.05, 1.1), 0xe8edf4, [-16 + i * 2.2, 5.2, s * 4.55]))), [-1, 1].map((s) => [box(24.6, 0.08, 0.08, 0xe8edf4, [-4, 5.7, s * 4.55]), box(24.6, 0.08, 0.08, 0xe8edf4, [-4, 5.25, s * 4.55]), range(9, (i) => part(new TorusGeometry(0.34, 0.08, 6, 20), 0xd8e2f0, [-14 + i * 2.4, 2.6, s * 4.42])), range(4, (i) => box(0.9, 0.7, 0.12, 0x8fd8ff, [-14.2 + i * 1.5, 7.4, s * 3.52])), box(0.12, 1.2, 1.2, 0xffd24a, [-8.9, 7.2, s * 2.2]), part(new TorusGeometry(0.42, 0.13, 8, 20), 0xff6440, [-10.4, 6, s * 3.6])]), range(4, (i) => box(0.14, 0.7, 1.2, 0x8fd8ff, [-8.95, 9, -2.4 + i * 1.6])), part(cyl(0.08, 0.12, 5), 0xe8edf4, [-10, 12.6, 0]), box(0.12, 0.12, 3, 0xe8edf4, [-10, 13.6, 0]), part(cyl(0.12, 0.16, 4), 0xe8edf4, [11.5, 6, 0]), ring(1.1, 0.12, 0xffffff, [-13, 14, 0])]));
    },
  },
  boat: {
    radius: 0, tint: 0, colors: [0xff6b5e, 0x3fb8d8, 0xffc53d, 0xffffff],
    make: () => {
      const hull = new BoxGeometry(6, 1.6, 2.4, 2, 1, 1), a = hull.attributes.position;
      for (let i = 0; i < a.count; i++) { if (a.getX(i) > 1) a.setZ(i, a.getZ(i) * 0.12); if (a.getY(i) < 0) { a.setZ(i, a.getZ(i) * 0.6); a.setX(i, a.getX(i) * 0.85); } }
      const sail = (w, h, x, s) => { const g = new ConeGeometry(w, h, 3); return part(g, s, [x, 0.8 + h / 2, 0], [0, Math.PI / 2, 0], [0.05, 1, 1]); };
      return merge(part(hull, 0xffffff, [0, 0.4, 0]), part(new BoxGeometry(3.4, 0.14, 1.7), 0xd9a062, [-0.8, 1.18, 0]), part(cyl(0.08, 0.1, 6.4, 6), 0x8b5a34, [0, 4, 0]), sail(1.9, 5.4, -1.1, 0xffffff), sail(1.1, 3.8, 1.2, 0xffe9c0),
      ...rich(() => [[-1, 1].map((k) => box(3.9, 0.16, 0.14, 0xb9783f, [-0.95, 1.24, k * 1.16])), range(4, (i) => box(0.3, 0.1, 1.7, 0xb9783f, [-2.2 + i * 0.9, 1.3, 0])), part(cyl(0.05, 0.05, 3.6), 0x8b5a34, [-1.1, 0.95, 0], [0, 0, Math.PI / 2]), ball(0.13, 0xffd24a, [0, 7.25, 0]), range(5, (i) => box(0.1, 0.05, 2.7 - i * 0.5, 0xd8dee8, [-1.1, 1.7 + i * 0.95, 0], [0, Math.PI / 2, 0])), [-1, 1].map((k) => part(new TorusGeometry(0.24, 0.08, 8, 18), 0xffffff, [-1.6, 0.6, k * 1.12]))]));
    },
  },
  lamp: {
    radius: 0.5, shadow: 0.6, tint: 0,
    make: () => merge(part(cyl(0.09, 0.14, 5, 7), 0x3f4d68, [0, 2.5, 0]), part(cyl(0.28, 0.36, 0.5, 8), 0x3f4d68, [0, 0.25, 0]), part(new BoxGeometry(2.2, 0.12, 0.12), 0x3f4d68, [0, 4.8, 0]), part(new ConeGeometry(0.42, 0.35, 8), 0x3f4d68, [-1.05, 4.72, 0]), part(new ConeGeometry(0.42, 0.35, 8), 0x3f4d68, [1.05, 4.72, 0]),
      ...rich(() => [ring(0.15, 0.05, 0x5a6a8a, [0, 0.6, 0]), ring(0.12, 0.04, 0x5a6a8a, [0, 3.9, 0]), ring(0.13, 0.05, 0x5a6a8a, [0, 4.5, 0]), ball(0.16, 0x5a6a8a, [0, 5.1, 0]), [-1, 1].map((k) => [part(new TorusGeometry(0.42, 0.045, 6, 20, Math.PI / 2), 0x5a6a8a, [k * 0.08, 4.28, 0], [0, k > 0 ? 0 : Math.PI, 0]), ring(0.4, 0.035, 0x5a6a8a, [k * 1.05, 4.56, 0]), ball(0.07, 0x5a6a8a, [k * 1.05, 4.93, 0])])])),
    glow: () => merge(part(new SphereGeometry(0.28, 9, 6), 0xfff0a8, [-1.05, 4.45, 0]), part(new SphereGeometry(0.28, 9, 6), 0xfff0a8, [1.05, 4.45, 0])),
  },

  // ---------- 遊園地 ----------
  ferris: {
    radius: 13, shadow: 8, tint: 0,
    make: () => {
      const p = [part(new BoxGeometry(14, 1, 9), 0xfff3dd, [0, 0.5, 0]), part(new BoxGeometry(14.6, 0.5, 9.6), 0xff5f8f, [0, 0.25, 0])];
      for (const z of [-2.6, 2.6]) for (const s of [-1, 1]) p.push(part(new BoxGeometry(0.9, 21.5, 0.8), 0x5a6fd8, [s * 3.6, 10.8, z], [0, 0, s * 0.33]));
      p.push(part(cyl(0.8, 0.8, 6.6, 12), 0xffc53d, [0, 21, 0], [Math.PI / 2, 0, 0]));
      return merge(...p,
        ...rich(() => [[-1, 1].flatMap((s) => [-2.6, 2.6].map((z) => range(8, (i) => box(1.05, 0.22, 0.95, i & 1 ? 0xffc53d : 0xfff3dd, [s * (6.75 - i * 0.83), 1.8 + i * 2.42, z], [0, 0, s * 0.33])))), range(6, (i) => [-2.6, 2.6].map((z) => box(6.6 - i * 1.05, 0.2, 0.2, 0x7a8cf0, [0, 3 + i * 3, z]))), range(15, (i) => [-1, 1].map((k) => [part(cyl(0.06, 0.06, 1), 0xffffff, [-7 + i, 1.5, k * 4.4]), ball(0.1, 0xffc53d, [-7 + i, 2.05, k * 4.4])])), [-1, 1].map((k) => box(14, 0.09, 0.09, 0xffffff, [0, 1.95, k * 4.4])), box(3.4, 2.6, 2.2, 0x8fd8ff, [5, 2.3, 0]), box(3.9, 0.3, 2.7, 0xff5f8f, [5, 3.7, 0]), [-3.4, 3.4].map((z) => [part(cyl(1.3, 1.3, 0.3), 0xff5f8f, [0, 21, z], [Math.PI / 2, 0, 0]), range(10, (i) => ball(0.13, 0xffffff, [Math.sin(i * 0.628) * 1.05, 21 + Math.cos(i * 0.628) * 1.05, z * 1.05]))])]));
    },
    spin: {
      at: [0, 21, 0], axis: 'z', speed: 0.16,
      make: () => {
        const p = [], R = 16, c = [0xff5f6f, 0xffc53d, 0x4fd08a, 0x3fb8ef, 0xb47bff, 0xff944d], n = 12;
        for (const z of [-1.5, 1.5]) {
          p.push(part(new TorusGeometry(R, 0.28, 6, 36), 0xfff3dd, [0, 0, z]), part(new TorusGeometry(R * 0.55, 0.18, 5, 24), 0xff9ab8, [0, 0, z]));
          for (let i = 0; i < n / 2; i++) p.push(part(new BoxGeometry(R * 2, 0.24, 0.2), 0xfff3dd, [0, 0, z], [0, 0, (i / n) * Math.PI * 2]));
        }
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, x = Math.cos(a) * R, y = Math.sin(a) * R; p.push(part(new SphereGeometry(1.45, 10, 7), c[i % 6], [x, y, 0]), part(cyl(1.5, 1.5, 0.45, 12), 0xffffff, [x, y, 0], [Math.PI / 2, 0, 0])); }
        return merge(...p,
        ...rich(() => [[-1.5, 1.5].map((z) => [range(n * 3, (i) => { const a = (i / (n * 3)) * Math.PI * 2; return ball(0.24, c[i % 6], [Math.cos(a) * R, Math.sin(a) * R, z * 1.22]); }), range(n, (i) => { const a = ((i + 0.5) / n) * Math.PI * 2, r = R * 0.775, l = R * 0.5; return [0.3, -0.3].map((t) => box(l, 0.13, 0.13, 0xffc4d6, [Math.cos(a) * r, Math.sin(a) * r, z], [0, 0, a + t])); }), part(new TorusGeometry(2.2, 0.22, 8, 30), 0xffc53d, [0, 0, z])]), range(n, (i) => { const a = (i / n) * Math.PI * 2, x = Math.cos(a) * R, y = Math.sin(a) * R; return [box(0.3, 0.3, 3.4, 0xffffff, [x, y, 0]), range(6, (k) => part(new SphereGeometry(0.32, 8, 6), 0xd8f4ff, [x + Math.cos(k * 1.047) * 1.22, y + Math.sin(k * 1.047) * 1.22, 0.72], [0, 0, 0], [1, 1, 0.5]))]; })]));
      },
    },
  },
  carousel: {
    radius: 7, shadow: 7, tint: 0,
    make: () => {
      const p = [part(cyl(6.6, 7, 0.9, 16), 0xff5f8f, [0, 0.45, 0]), part(cyl(1.3, 1.3, 6, 10), 0xffd93b, [0, 3.6, 0]), part(new SphereGeometry(0.7, 10, 7), 0xffd93b, [0, 10.4, 0])];
      for (let i = 0; i < 12; i++) p.push(part(new ConeGeometry(7.2, 3.6, 1, 1, false, (i * Math.PI) / 6, Math.PI / 6), i & 1 ? 0xfff3dd : 0xff5f8f, [0, 8.4, 0]), part(new SphereGeometry(0.75, 7, 5), i & 1 ? 0xff5f8f : 0xfff3dd, [Math.cos(i * 0.5236 + 0.26) * 6.8, 6.6, Math.sin(i * 0.5236 + 0.26) * 6.8]));
      return merge(...p,
        ...rich(() => [range(24, (i) => { const a = i * 0.2618; return [ball(0.16, i & 1 ? 0xffd93b : 0xffffff, [Math.sin(a) * 6.78, 0.62, Math.cos(a) * 6.78]), ball(0.14, i & 1 ? 0xffffff : 0xffd93b, [Math.sin(a) * 7.22, 7.05, Math.cos(a) * 7.22])]; }), range(12, (i) => { const a = i * 0.5236; return box(0.12, 0.14, 8, 0xffd93b, [Math.sin(a) * 3.65, 8.5, Math.cos(a) * 3.65], [0.4636, a, 0, 'YXZ']); }), ring(7.05, 0.16, 0xffd93b, [0, 6.65, 0]), ring(6.85, 0.12, 0xffd93b, [0, 0.9, 0]), range(8, (i) => box(0.75, 1.5, 0.12, 0xd8f4ff, [Math.sin(i * 0.785) * 1.3, 4.2, Math.cos(i * 0.785) * 1.3], [0, i * 0.785, 0])), [2.6, 5.6].map((y) => ring(1.36, 0.12, 0xffffff, [0, y, 0]))]));
    },
    spin: {
      at: [0, 0.9, 0], axis: 'y', speed: 0.7,
      make: () => {
        const p = [], c = [0xffffff, 0xff9ab8, 0x8fd8ff, 0xffe08a];
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2, x = Math.cos(a) * 4.7, z = -Math.sin(a) * 4.7, y = i & 1 ? 1.6 : 2.3, at = (dx, dy) => [x + Math.sin(a) * dx, y + dy, z + Math.cos(a) * dx], r = [0, a - Math.PI / 2, 0];
          p.push(part(cyl(0.09, 0.09, 5.6, 6), 0xffd93b, [x, 2.8, z]), part(new BoxGeometry(1.8, 0.75, 0.62), c[i % 4], at(0, 0), r), part(new BoxGeometry(0.42, 1.1, 0.42), c[i % 4], at(-0.85, 0.65), r), part(new BoxGeometry(0.75, 0.42, 0.38), c[i % 4], at(-1.1, 1.2), r), part(new BoxGeometry(0.6, 0.2, 0.72), 0xff5f8f, at(0.1, 0.46), r));
          for (const d of [-0.65, 0.65]) p.push(part(new BoxGeometry(0.17, 0.85, 0.42), c[i % 4], at(d, -0.7), r));
        }
        return merge(...p,
        ...rich(() => [range(8, (i) => { const a = (i / 8) * Math.PI * 2, x = Math.cos(a) * 4.7, z = -Math.sin(a) * 4.7, y = i & 1 ? 1.6 : 2.3, at = (dx, dy, o = 0) => [x + Math.sin(a) * dx + Math.cos(a) * o, y + dy, z + Math.cos(a) * dx - Math.sin(a) * o], r = [0, a - Math.PI / 2, 0], m = [0xff5f8f, 0x6fb8ff, 0xffb03a, 0xb47bff][i % 4]; return [range(6, (k) => ball(0.17, m, at(-0.62 - k * 0.07, 0.35 + k * 0.17))), range(4, (k) => ball(0.17 - k * 0.02, m, at(0.98 + k * 0.07, 0.2 - k * 0.17))), [-1, 1].map((o) => [ball(0.06, 0x2a2440, at(-1.18, 1.27, o * 0.2)), part(new ConeGeometry(0.08, 0.26, 6), c[i % 4], at(-0.9, 1.55, o * 0.12)), [-0.65, 0.65].map((d) => box(0.21, 0.16, 0.2, 0x5a4a6a, at(d, -1.1, o * 0.12), r)), ball(0.09, 0xffd93b, at(0.1, 0.2, o * 0.36))]), ring(0.13, 0.05, 0xffffff, at(0, 0.62)), ball(0.17, 0xffd93b, at(0, 3.3 + (i & 1) * 0.7))]; })]));
      },
    },
  },
  tent: {
    radius: 4.6, shadow: 4.6, tint: 0, colors: [0xffffff, 0xffd0e0, 0xd0f0ff, 0xfff0b8],
    make: () => {
      const p = [];
      for (let i = 0; i < 12; i++) { const c = i & 1 ? 0xffffff : 0xff4f6f, g = [1, 1, false, (i * Math.PI) / 6, Math.PI / 6]; p.push(part(new ConeGeometry(4.6, 3.4, ...g), c, [0, 5.2, 0]), part(new CylinderGeometry(4.2, 4.2, 3.6, 1, 1, true, (i * Math.PI) / 6, Math.PI / 6), c, [0, 1.8, 0])); }
      p.push(part(cyl(0.07, 0.07, 1.8, 5), 0xfff3dd, [0, 7.6, 0]), part(new BoxGeometry(1.1, 0.65, 0.06), 0xffc53d, [0.58, 8.15, 0]), part(new BoxGeometry(1.7, 2.5, 0.2), 0x5a3a56, [0, 1.25, 4.1]));
      return merge(...p,
        ...rich(() => [range(24, (i) => { const a = i * 0.2618; return [part(new SphereGeometry(0.34, 8, 6), i & 1 ? 0xffffff : 0xff4f6f, [Math.sin(a) * 4.42, 3.5, Math.cos(a) * 4.42], [0, a, 0], [1.6, 1.1, 0.4]), i & 1 ? part(cyl(0.05, 0.05, 3.5), 0xffe0a0, [Math.sin(a) * 4.22, 1.8, Math.cos(a) * 4.22]) : []]; }), ring(4.5, 0.09, 0xffc53d, [0, 3.7, 0]), ball(0.26, 0xffc53d, [0, 6.95, 0]), [-1, 1].map((s) => part(new ConeGeometry(0.5, 2.5, 8), 0xffc53d, [s * 0.86, 1.3, 4.25], [0, 0, s * 0.12], [1, 1, 0.3])), range(8, (i) => { const a = i * 0.785 + 0.39; return [part(cyl(0.025, 0.025, 2.6), 0xf0e0c0, [Math.sin(a) * 5.2, 1.7, Math.cos(a) * 5.2], [-0.62, a, 0, 'YXZ']), part(cyl(0.06, 0.09, 0.5), 0x8b5a34, [Math.sin(a) * 5.95, 0.2, Math.cos(a) * 5.95])]; })]));
    },
  },
  coaster: {
    radius: 0, tint: 0,
    make: () => {
      const p = [], n = 60, at = (i) => { const a = (i / n) * Math.PI * 2; return new Vector3(Math.cos(a) * 34, 13 + Math.sin(a * 3) * 7 + Math.sin(a * 2 + 1) * 3.5, Math.sin(a) * 20); };
      for (let i = 0; i < n; i++) {
        const a = at(i), b = at(i + 1), d = b.clone().sub(a), m = a.clone().add(b).multiplyScalar(0.5), yaw = Math.atan2(-d.z, d.x), up = Math.asin(d.y / d.length()), l = d.length() * 1.06, ox = Math.sin(yaw), oz = Math.cos(yaw);
        const bar = (g, c, k, y) => { const q = new BoxGeometry(...g); q.rotateZ(up); p.push(part(q, c, [m.x + ox * k, m.y + y, m.z + oz * k], [0, yaw, 0])); };
        bar([l, 0.28, 0.28], 0xff5f6f, 0.75, 0); bar([l, 0.28, 0.28], 0xff5f6f, -0.75, 0); bar([0.35, 0.2, 1.7], 0xfff3dd, 0, -0.2);
        if (i % 3 === 0) p.push(part(new BoxGeometry(0.42, a.y + 3, 0.42), 0xfff3dd, [a.x, (a.y - 3.4) / 2, a.z]));
      }
      for (let i = 0; i < 4; i++) { const a = at(21 + i * 1.6), b = at(21.5 + i * 1.6); p.push(part(new BoxGeometry(2.7, 1.3, 1.8), [0xffc53d, 0x3fb8ef, 0x4fd08a, 0xb47bff][i], [a.x, a.y + 0.8, a.z], [0, Math.atan2(-(b.z - a.z), b.x - a.x), 0])); }
      return merge(...p,
        ...rich(() => [range(4, (i) => { const a = at(21 + i * 1.6), b = at(21.5 + i * 1.6), yaw = Math.atan2(-(b.z - a.z), b.x - a.x), q = (dx, dy, dz) => [a.x + Math.cos(yaw) * dx + Math.sin(yaw) * dz, a.y + dy, a.z - Math.sin(yaw) * dx + Math.cos(yaw) * dz]; return [[-0.55, 0.55].map((dx) => [-0.42, 0.42].map((dz) => [ball(0.3, 0xffdcb8, q(dx, 1.95, dz)), part(cyl(0.24, 0.28, 0.5), [0xff5f8f, 0x3fb8ef, 0x4fd08a][(i + (dx > 0)) % 3], q(dx, 1.5, dz))])), [-0.95, 0.95].map((dx) => [-0.85, 0.85].map((dz) => part(cyl(0.26, 0.26, 0.2), 0x3b4560, q(dx, 0.22, dz), [Math.PI / 2, yaw, 0, 'YXZ']))), box(2.75, 0.18, 1.9, 0xffffff, q(0, 0.75, 0), [0, yaw, 0])]; }), range(20, (i) => { const a = at(i * 3), h = a.y + 3; return [box(1.3, 0.5, 1.3, 0xd8c8b0, [a.x, -2.7, a.z]), range(Math.floor(h / 3), (k) => box(0.6, 0.18, 0.6, 0xff9ab8, [a.x, -0.5 + k * 3, a.z]))]; })]));
    },
  },
  balloons: {
    radius: 0.6, shadow: 0.8, tint: 0,
    make: () => {
      const p = [part(new BoxGeometry(0.6, 0.4, 0.6), 0xffffff, [0, 0.2, 0])], c = [0xff5f6f, 0xffc53d, 0x4fd08a, 0x3fb8ef, 0xb47bff, 0xff944d];
      for (let i = 0; i < 6; i++) { const a = i * 1.047, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62, y = 3.6 + (i % 3) * 0.55; p.push(part(new SphereGeometry(0.5, 9, 7), c[i], [x, y, z], [0, 0, 0], [1, 1.2, 1]), part(cyl(0.018, 0.018, y - 0.6, 3), 0xffffff, [x * 0.5, y / 2, z * 0.5], [z * 0.2, 0, -x * 0.2])); }
      return merge(...p,
        ...rich(() => [range(6, (i) => { const a = i * 1.047, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62, y = 3.6 + (i % 3) * 0.55; return [part(new ConeGeometry(0.1, 0.16, 6), c[i], [x, y - 0.62, z]), part(new SphereGeometry(0.1, 8, 6), 0xffffff, [x + 0.2, y + 0.3, z + 0.32], [0, 0, 0], [1, 1.5, 0.5])]; }), box(0.68, 0.1, 0.68, 0xff5f8f, [0, 0.36, 0]), box(0.1, 0.42, 0.64, 0xff5f8f, [0, 0.21, 0]), [-1, 1].map((s) => part(new TorusGeometry(0.13, 0.05, 6, 16), 0xff5f8f, [s * 0.14, 0.5, 0]))]));
    },
  },
  bulbs: {
    radius: 0.4, shadow: 0.5, tint: 0,
    make: () => merge(part(cyl(0.1, 0.13, 4.6, 6), 0x5a4fb8, [0, 2.3, 0]), part(new TorusGeometry(0.75, 0.07, 5, 16), 0x5a4fb8, [0, 5.2, 0]),
      ...rich(() => [part(cyl(0.24, 0.34, 0.4), 0x7a6fe0, [0, 0.2, 0]), ring(0.13, 0.05, 0x9a90ff, [0, 1.5, 0]), ring(0.13, 0.05, 0x9a90ff, [0, 3.4, 0]), range(6, (i) => box(0.05, 0.62, 0.05, 0x7a6fe0, [Math.sin(i * 1.047) * 0.38, 5.2 + Math.cos(i * 1.047) * 0.38, 0], [0, 0, -i * 1.047]))])),
    glow: () => merge(...[0xffe27a, 0xff9ab8, 0x9ff0ff, 0xffe27a, 0xff9ab8, 0x9ff0ff].map((c, i) => part(new SphereGeometry(0.2, 7, 5), c, [Math.cos(i * 1.047) * 0.75, 5.2 + Math.sin(i * 1.047) * 0.75, 0])), part(new SphereGeometry(0.3, 8, 6), 0xfff6c8, [0, 5.2, 0])),
  },

  // ---------- 砂漠 ----------
  cactus: {
    radius: 1.2, shadow: 1.4, tint: 0.12,
    make: () => {
      const g = 0x3f9f5a, k = 0x54b86c, knob = (r, x, y, c) => part(new SphereGeometry(r, 8, 6), c, [x, y, 0]);
      return merge(part(cyl(0.48, 0.55, 4, 9), g, [0, 2, 0]), knob(0.48, 0, 4, g),
        part(cyl(0.28, 0.28, 1.1, 8), k, [0.85, 1.9, 0], [0, 0, Math.PI / 2]), knob(0.28, 1.4, 1.9, k), part(cyl(0.28, 0.28, 1.4, 8), k, [1.4, 2.6, 0]), knob(0.28, 1.4, 3.3, k),
        part(cyl(0.26, 0.26, 1, 8), k, [-0.8, 2.5, 0], [0, 0, Math.PI / 2]), knob(0.26, -1.3, 2.5, k), part(cyl(0.26, 0.26, 1, 8), k, [-1.3, 3, 0]), knob(0.26, -1.3, 3.5, k), part(new SphereGeometry(0.24, 7, 5), 0xff7aa8, [0.1, 4.5, 0.1]),
        ...rich(() => [range(12, (i) => { const a = i * 0.5236; return [part(cyl(0.05, 0.06, 3.9), 0x57b872, [Math.sin(a) * 0.5, 2.05, Math.cos(a) * 0.5]), range(9, (j) => part(new ConeGeometry(0.02, 0.2, 4), 0xfff3d8, [Math.sin(a) * 0.6, 0.5 + j * 0.42, Math.cos(a) * 0.6], [1.57, a, 0, 'YXZ']))]; }), [[1.4, 2.6, 1.4], [-1.3, 3, 1]].map(([x, y, h]) => range(8, (i) => part(cyl(0.032, 0.032, h), 0x6acc86, [x + Math.sin(i * 0.785) * 0.28, y, Math.cos(i * 0.785) * 0.28]))), range(6, (i) => ball(0.12, 0xff9ac0, [0.1 + Math.sin(i * 1.047) * 0.22, 4.6, 0.1 + Math.cos(i * 1.047) * 0.22])), ball(0.1, 0xffd23f, [0.1, 4.72, 0.1])]));
    },
  },
  ballcactus: {
    radius: 0.8, shadow: 1, tint: 0.1,
    make: () => merge(part(new IcosahedronGeometry(0.7, 2), 0x4fae66, [0, 0.55, 0]), part(new IcosahedronGeometry(0.42, 2), 0x68c47c, [0.8, 0.3, 0.2]), part(new SphereGeometry(0.17, 7, 5), 0xffd04a, [0, 1.25, 0]), part(new SphereGeometry(0.12, 7, 5), 0xff7aa8, [0.8, 0.72, 0.2])),
  },
  redrock: {
    radius: 1.5, shadow: 1.8, tint: 0.1,
    make: () => merge(part(new DodecahedronGeometry(1.2), 0xd27a4a, [0, 0.6, 0], [0.4, 0.3, 0], [1.2, 0.9, 1]), part(new DodecahedronGeometry(0.7), 0xe39460, [1.2, 0.3, 0.5], [0.9, 0, 0.3])),
  },
  mesa: {
    radius: 12, shadow: 0, tint: 0.06,
    make: () => {
      const p = [], c = [0xb9603a, 0xd47c4c, 0xc26a40, 0xe39460, 0xcd7446], h = [4, 3, 4.5, 2.5, 3.5];
      let y = -2, r = 13;
      h.forEach((v, i) => { p.push(part(cyl(r - 1, r, v, 9), c[i], [Math.sin(i * 2) * 0.5, y + v / 2, 0], [0, i * 0.23, 0], [1.25, 1, 1])); y += v; r -= i & 1 ? 1.5 : 0.7; });
      return merge(...p,
        ...rich(() => [ring(12.6, 0.35, 0xa8543a, [0, 1.9, 0], [Math.PI / 2, 0, 0]), range(16, (i) => { const a = i * 0.41, r = 14 + (i % 3) * 1.3; return part(new DodecahedronGeometry(0.7 + (i % 4) * 0.35), i & 1 ? 0xc26a40 : 0xb9603a, [Math.cos(a) * r * 1.2, 0.2, Math.sin(a) * r], [i, i * 2, 0]); })]), part(cyl(4, 5, 7, 8), 0xd47c4c, [15, 1.5, 4]), part(cyl(3.4, 4, 2, 8), 0xe39460, [15, 6, 4]));
    },
  },
  pyramid: {
    radius: 21, shadow: 0, tint: 0,
    make: () => {
      const p = [], n = 9;
      for (let i = 0; i < n; i++) p.push(part(new BoxGeometry(29 - i * 3, 2.05, 29 - i * 3), i & 1 ? 0xf0cb82 : 0xe5b96c, [0, 0.4 + i * 2, 0]));
      p.push(part(new ConeGeometry(2.4, 3, 4), 0xffd93b, [0, 19, 0], [0, Math.PI / 4, 0]), part(new BoxGeometry(5, 6, 3), 0xd6a558, [0, 2.4, 14]), part(new BoxGeometry(2.6, 4, 0.3), 0x5a3a24, [0, 2, 15.5]));
      return merge(...p,
        ...rich(() => [range(8, (i) => stones(29 - i * 3, 29 - i * 3, -0.5 + i * 2, 1.36 + i * 2, [0xd9ac5e, 0xf4d592, 0xe8bf74], 1.9)), frame([0, 2, 15.62], 0, 2.7, 4.1, 0x2f8f8a, false), box(5.6, 0.7, 3.5, 0x2f8f8a, [0, 5.7, 14]), [-1, 1].map((s) => [part(cyl(0.45, 0.55, 5), 0xf0cb82, [s * 2.2, 2.4, 15.9]), box(1.3, 0.4, 1.3, 0xffd24a, [s * 2.2, 5, 15.9])]), part(new DodecahedronGeometry(0.55), 0xffd24a, [0, 5.75, 15.8])]));
    },
  },
  ruin: {
    radius: 5, shadow: 0, tint: 0.05,
    make: () => {
      const p = [], s = 0xe8cf9c, d = 0xd0b27a, col3 = (x, z, h) => p.push(part(cyl(0.75, 0.85, h, 9), s, [x, h / 2, z]), part(new BoxGeometry(2.1, 0.5, 2.1), d, [x, 0.25, z]), part(new BoxGeometry(2, 0.5, 2), d, [x, h + 0.2, z]));
      col3(-3.6, 0, 6.5); col3(0, 0, 6.5); col3(3.6, 0, 3.6);
      p.push(part(new BoxGeometry(6, 1, 2.2), s, [-1.8, 7.4, 0]), part(cyl(0.75, 0.75, 3, 9), s, [4.4, 0.7, 2.8], [Math.PI / 2, 0, 0.7]), part(new BoxGeometry(10.5, 0.4, 5), d, [0, 0, 0]));
      return merge(...p,
        ...rich(() => [[[-3.6, 6.5], [0, 6.5], [3.6, 3.6]].map(([x, h]) => flutes(0.75, 0.85, 0.5, h, 0xf2dcae, x, 0)), stones(10.5, 5, -0.2, 0.25, [0xc4a46c, 0xdcc088], 0.9), box(6.3, 0.25, 2.5, 0xd0b27a, [-1.8, 7.98, 0]), range(7, (i) => box(0.42, 0.5, 0.2, i & 1 ? 0x2f8f8a : 0xc98a4a, [-4.3 + i * 0.83, 7.4, 1.14])), range(6, (i) => part(new DodecahedronGeometry(0.28 + (i % 3) * 0.14), 0xdcc088, [2 + Math.cos(i * 1.7) * 3.2, 0.35, Math.sin(i * 2.3) * 2.6], [i, i, 0]))]));
    },
  },

  // ---------- 雪山 ----------
  snowpine: {
    radius: 1.8, shadow: 2, tint: 0.05,
    make: () => {
      const p = [part(cyl(0.25, 0.35, 1.4, 6), 0x8a5a30, [0, 0.7, 0])];
      [[1.8, 2.4, 2.2], [1.4, 2.1, 3.5], [0.95, 1.8, 4.8]].forEach(([r, h, y], i) => p.push(part(new ConeGeometry(r, h, 8), 0x3a8f78, [0, y, 0], [0, i * 0.4, 0]), part(new ConeGeometry(r * 0.74, h * 0.72, 8), 0xf7fbff, [0, y + h * 0.17, 0], [0, i * 0.4, 0])));
      return merge(...p);
    },
  },
  snowman: {
    radius: 1.1, shadow: 1.3, tint: 0,
    make: () => {
      const b = (r, x, y, z, c) => part(new SphereGeometry(r, 10, 7), c, [x, y, z]), w = 0xfbfdff, k = 0x2a3248;
      return merge(b(1, 0, 0.8, 0, w), b(0.7, 0, 2, 0, w), b(0.48, 0, 2.95, 0, w), b(0.07, -0.17, 3.05, 0.43, k), b(0.07, 0.17, 3.05, 0.43, k), b(0.09, 0, 2.15, 0.68, k), b(0.09, 0, 1.8, 0.68, k),
        part(new ConeGeometry(0.09, 0.55, 6), 0xff8a2e, [0, 2.92, 0.68], [Math.PI / 2, 0, 0]), part(cyl(0.5, 0.5, 0.2, 10), 0xd83a4a, [0, 2.55, 0]), part(cyl(0.6, 0.6, 0.08, 10), k, [0, 3.35, 0]), part(cyl(0.36, 0.4, 0.55, 10), k, [0, 3.65, 0]),
        part(cyl(0.05, 0.06, 1.2, 4), 0x7a4f2c, [1, 2.3, 0], [0, 0, -0.9]), part(cyl(0.05, 0.06, 1.2, 4), 0x7a4f2c, [-1, 2.3, 0], [0, 0, 0.9]),
        ...rich(() => [range(5, (i) => ball(0.045, k, [-0.2 + i * 0.1, 2.76 - Math.cos((i - 2) * 0.6) * 0.06, 0.45])), box(0.24, 0.85, 0.1, 0xd83a4a, [0.3, 2.15, 0.68], [-0.18, 0.3, 0.12]), range(4, (i) => box(0.045, 0.16, 0.05, 0xffd0d6, [0.24 + i * 0.05, 1.7, 0.78])), ring(0.385, 0.045, 0xd83a4a, [0, 3.45, 0]), ring(0.5, 0.1, 0xe85868, [0, 2.56, 0]), [-1, 1].map((q) => [0.5, -0.4].map((t) => part(cyl(0.025, 0.035, 0.42), 0x7a4f2c, [q * 1.42, 2.62 + t * 0.12, t * 0.2], [t, 0, -q * 0.9])))]));
    },
  },
  cabin: {
    radius: 4.6, shadow: 4, tint: 0,
    make: () => {
      const p = [];
      for (let i = 0; i < 6; i++) p.push(part(new BoxGeometry(5.4, 0.5, 4.4), i & 1 ? 0xa86c3e : 0x945c32, [0, 0.35 + i * 0.5, 0]));
      for (const s of [-1, 1]) p.push(part(new BoxGeometry(6.2, 0.35, 3.5), 0x8a4a34, [0, 4.1, s * 1.25], [s * 0.72, 0, 0]), part(new BoxGeometry(6.4, 0.4, 3.4), 0xf7fbff, [0, 4.42, s * 1.25], [s * 0.72, 0, 0]), part(new BoxGeometry(5.2, 1.2, 1.7), 0x945c32, [0, 3.5, s * 0.6]));
      p.push(part(new BoxGeometry(0.8, 2.2, 0.8), 0x8f98a8, [1.7, 5, -0.8]), part(new BoxGeometry(0.95, 0.25, 0.95), 0xffffff, [1.7, 6.15, -0.8]), part(new BoxGeometry(1.1, 1.9, 0.15), 0x5f3a20, [0, 1.05, 2.24]));
      return merge(...p,
        ...rich(() => [[-1, 1].flatMap((s) => [-1, 1].flatMap((t) => range(6, (i) => part(cyl(0.24, 0.24, 0.7), 0xc98d5a, [s * (2.7 - (i & 1) * 0.05), 0.35 + i * 0.5, t * 2.1], i & 1 ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0])))), frame([-1.6, 1.8, 2.34], 0, 0.95, 0.85, 0xf3e2c8), frame([1.6, 1.8, 2.34], 0, 0.95, 0.85, 0xf3e2c8), frame([0, 1.05, 2.32], 0, 1.1, 1.9, 0xf3e2c8, false), range(13, (i) => part(new ConeGeometry(0.075, 0.35 + (i % 3) * 0.2, 6), 0xd8f0ff, [-2.9 + i * 0.48, 2.85 - (i % 3) * 0.1, 2.72], [Math.PI, 0, 0])), box(2, 0.16, 1.1, 0x8a5a34, [0, 0.12, 2.8]), ball(0.07, 0xffd23f, [0.36, 1.05, 2.36]), range(4, (i) => part(cyl(0.2, 0.2, 1.3), i & 1 ? 0x945c32 : 0xa86c3e, [-2.1 + (i % 2) * 0.42 + (i > 2 ? 0.2 : 0), 0.25 + (i > 1 ? 0.36 : 0), 2.75], [Math.PI / 2, 0, 0]))]));
    },
    glow: () => merge(part(new BoxGeometry(0.95, 0.85, 0.16), 0xffd97a, [-1.6, 1.8, 2.24]), part(new BoxGeometry(0.95, 0.85, 0.16), 0xffd97a, [1.6, 1.8, 2.24])),
  },
  ice: {
    radius: 1.6, shadow: 1.6, tint: 0.05,
    make: () => { const c = (r, h, x, z, a, k) => part(cyl(r * 0.15, r, h, 5), k, [x, h * 0.42, z], [a, 0, -a]); return merge(c(0.75, 4, 0, 0, 0.05, 0x9fe0fb), c(0.55, 2.8, 0.9, 0.3, 0.3, 0xc4efff), c(0.5, 2.4, -0.8, 0.35, -0.3, 0x86cff2), c(0.4, 1.7, 0.2, 0.95, 0.35, 0xdaf6ff)); },
  },
  peak: {
    radius: 24, shadow: 0, tint: 0.03,
    make: () => merge(mountain(29, 40, 0x8ba3c4, 0xffffff, [0, -4, 0], 3), mountain(19, 27, 0x7f98bb, 0xf6faff, [17, -4, 7], 11, 0.5)),
  },

  // ---------- 夜の都市 ----------
  tower: {
    radius: 7, shadow: 0, tint: 0, colors: [0xffffff, 0xd6ccff, 0xbfe0ff, 0xffd0ea],
    make: () => merge(part(new BoxGeometry(9, 34, 9), 0x3f4478, [0, 16, 0]), part(new BoxGeometry(7, 5, 7), 0x4a4f8a, [0, 35, 0]), part(cyl(0.12, 0.2, 7, 5), 0x9aa0d0, [0, 40, 0]),
      ...rich(() => [faces(9, 9, (at, a) => [[-4.3, -1.4, 1.4, 4.3].map((t) => box(0.36, 32, 0.36, 0x565c9c, at(t, 16.5, 0.08), [0, a, 0])), range(11, (i) => box(9.1, 0.24, 0.42, 0x4c5290, at(0, 2.5 + i * 3, 0.06), [0, a, 0])), box(3, 2.2, 0.8, 0x6a70b0, at(0, 1.1, 0.3), [0, a, 0])]), faces(7, 7, (at, a) => range(5, (i) => box(0.3, 4.4, 0.3, 0x6066a8, at(-3 + i * 1.5, 35, 0.05), [0, a, 0]))), part(cyl(1.1, 1.1, 1.8), 0x7a80bc, [-1.9, 38.4, 1.6]), part(new ConeGeometry(1.25, 0.7, 10), 0x565c9c, [-1.9, 39.6, 1.6]), box(1.8, 1, 1.4, 0x6a70b0, [2, 38, -1.8]), ring(0.5, 0.1, 0x9aa0d0, [0, 39.6, 0]), ring(0.35, 0.08, 0x9aa0d0, [0, 41.4, 0])])),
    glow: () => {
      const p = [], c = [0xffe08a, 0xffc46a, 0x8fe6ff, 0xffe9b8]; let n = 7;
      for (let y = 0; y < 10; y++) for (let k = 0; k < 4; k++) for (const s of [-2.8, 0, 2.8]) { n = (n * 31 + 11) % 97; if (n % 5 < 2) continue; const a = (k * Math.PI) / 2; p.push(part(new PlaneGeometry(1.7, 1.5), c[n % 4], [Math.sin(a) * 4.56 + Math.cos(a) * s, 4 + y * 3, Math.cos(a) * 4.56 - Math.sin(a) * s], [0, a, 0])); }
      for (const y of [32.8, 37.4]) p.push(part(new BoxGeometry(y < 35 ? 9.3 : 7.3, 0.35, y < 35 ? 9.3 : 7.3), 0xff4fa8, [0, y, 0]));
      p.push(part(new SphereGeometry(0.4, 7, 5), 0xff5a5a, [0, 43.6, 0]));
      return merge(...p);
    },
  },
  block: {
    radius: 7.5, shadow: 0, tint: 0, colors: [0xffffff, 0xffc4e4, 0xc4e8ff, 0xd8ccff],
    make: () => merge(part(new BoxGeometry(11, 13, 9), 0x51568f, [0, 6, 0]), part(new BoxGeometry(11.6, 0.8, 9.6), 0x6a70b0, [0, 12.8, 0]), part(new BoxGeometry(3, 2, 3), 0x6a70b0, [2.5, 14, -1]), part(new BoxGeometry(8, 0.4, 1.6), 0xff4fa8, [0, 3.4, 5.1]),
      ...rich(() => [faces(11, 9, (at, a, wide) => [[-1, 1].map((s) => box(0.45, 12.5, 0.45, 0x6a70b0, at((s * wide) / 2 - s * 0.2, 6.2, 0.05), [0, a, 0])), [4.45, 6.85, 9.35].map((y) => box(wide, 0.26, 0.4, 0x646ab0, at(0, y, 0.08), [0, a, 0])), [-1.5, 1.5].map((t) => box(0.28, 7, 0.28, 0x5d63a2, at(k85(t, wide), 8, 0.05), [0, a, 0])), range(Math.round(wide), (i) => box(0.12, 0.8, 0.12, 0x9aa0d0, at(-wide / 2 + (i + 0.5) * (wide / Math.round(wide)), 13.6, 0.1), [0, a, 0])), box(wide + 0.3, 0.12, 0.14, 0x9aa0d0, at(0, 14, 0.1), [0, a, 0])]), range(9, (i) => box(0.45, 0.42, 1.7, i & 1 ? 0xffffff : 0xff4fa8, [-3.6 + i * 0.9, 3.46, 5.12])), frame([0, 1.6, 4.72], 0, 8, 2.5, 0x2c2f5c, false), [-2, 0, 2].map((x) => box(0.16, 2.5, 0.2, 0x2c2f5c, [x, 1.6, 4.7])), [-3.4, -1.6].map((x) => [box(1.4, 1, 1.2, 0x8a90c8, [x, 13.8, -2]), part(cyl(0.45, 0.45, 0.12), 0x3c4078, [x, 14.35, -2])]), part(cyl(0.9, 0.9, 1.6), 0x7a80bc, [-3, 14.2, 1.6]), part(new ConeGeometry(1, 0.6, 10), 0x565c9c, [-3, 15.3, 1.6])])),
    glow: () => {
      const p = [part(new BoxGeometry(8, 2.5, 0.2), 0xfff0b8, [0, 1.6, 4.55]), part(new BoxGeometry(0.4, 7.5, 1.6), 0x3fe0ff, [5.9, 7.6, 3.4]), part(new BoxGeometry(0.5, 6.7, 1), 0xffffff, [5.9, 7.6, 3.4])];
      for (let y = 0; y < 3; y++) for (let k = 0; k < 4; k++) for (const s of [-3, 0, 3]) { if ((y * 5 + k * 3 + s + 9) % 4 === 1) continue; const a = (k * Math.PI) / 2, d = k & 1 ? 5.56 : 4.56, t = k & 1 ? s * 0.85 : s; p.push(part(new PlaneGeometry(1.8, 1.3), y & 1 ? 0xffd27a : 0x9fe9ff, [Math.sin(a) * d + Math.cos(a) * t, 5.6 + y * 2.5, Math.cos(a) * d - Math.sin(a) * t], [0, a, 0])); }
      return merge(...p);
    },
  },
  neonlamp: {
    radius: 0.4, shadow: 0.5, tint: 0,
    make: () => merge(part(cyl(0.1, 0.14, 5.6, 6), 0x6a70b0, [0, 2.8, 0]), part(new BoxGeometry(0.16, 0.16, 2), 0x6a70b0, [0, 5.6, 0.9]),
      ...rich(() => [part(cyl(0.22, 0.32, 0.5), 0x8088cc, [0, 0.25, 0]), [0.62, 3, 5].map((y) => ring(0.14, 0.045, 0x9aa0e0, [0, y, 0])), box(0.52, 0.12, 1.36, 0x8088cc, [0, 5.58, 1.5]), part(cyl(0.05, 0.05, 1.2), 0x8088cc, [0, 5.15, 0.45], [0.85, 0, 0])])),
    glow: () => merge(part(new BoxGeometry(0.4, 0.14, 1.2), 0xd8f8ff, [0, 5.46, 1.5]), part(new BoxGeometry(0.3, 2.2, 0.3), 0xff4fa8, [0, 1.8, 0])),
  },
  sign: {
    radius: 1, shadow: 0, tint: 0, colors: [0xff4fa8, 0x3fe0ff, 0xffd93b, 0x7dff9a, 0xb47bff],
    make: () => merge(part(cyl(0.16, 0.16, 6, 6), 0x9aa0d0, [0, 3, 0]), part(new BoxGeometry(5.2, 3.2, 0.5), 0xffffff, [0, 7.2, 0]),
      ...rich(() => [[-1, 1].map((k) => [box(5.5, 0.22, 0.7, 0x4a4f8a, [0, 7.2 + k * 1.65, 0]), box(0.22, 3.5, 0.7, 0x4a4f8a, [k * 2.68, 7.2, 0]), box(0.16, 3, 0.16, 0x9aa0d0, [k * 1.1, 4.6, 0], [0, 0, k * 0.72])]), part(cyl(0.4, 0.5, 0.5), 0x6a70b0, [0, 0.25, 0]), [-1, 1].flatMap((x) => [-1, 1].map((y) => ball(0.13, 0x9aa0d0, [x * 2.68, 7.2 + y * 1.65, 0.36])))])),
    glow: () => merge(...[[-1.4, 0xffffff], [0, 0xfff0a8], [1.4, 0xffffff]].map(([x, c], i) => part(i & 1 ? new BoxGeometry(1, 1, 0.7) : new CylinderGeometry(0.62, 0.62, 0.7, 3 + i * 5), c, [x, 7.2, 0], [i & 1 ? 0 : Math.PI / 2, 0, i & 1 ? 0.78 : 0]))),
  },

  // ---------- 高原 ----------
  tulip: {
    radius: 0.4, tint: 0, colors: [0xff5a6f, 0xffd23f, 0xff9ac4, 0xffffff, 0xff8a3d, 0xc48aff],
    make: () => { const p = []; for (const [x, z, h] of [[0, 0, 0.8], [0.45, 0.2, 0.65], [-0.4, 0.25, 0.7], [0.1, -0.45, 0.6]]) p.push(part(cyl(0.035, 0.04, h, 4), 0x9be07a, [x, h / 2, z]), part(new SphereGeometry(0.17, 6, 5), 0xffffff, [x, h + 0.12, z], [0, 0, 0], [1, 1.35, 1])); return merge(...p, ...rich(() => [[0, 0, 0.8], [0.45, 0.2, 0.65], [-0.4, 0.25, 0.7], [0.1, -0.45, 0.6]].map(([x, z, h], n) => [range(6, (i) => { const a = i * 1.047 + n; return part(new SphereGeometry(0.1, 8, 6), 0xffffff, [x + Math.sin(a) * 0.115, h + 0.19, z + Math.cos(a) * 0.115], [0.14, a, 0, 'YXZ'], [0.95, 1.9, 0.4]); }), range(3, (i) => part(new SphereGeometry(0.2, 8, 6), 0x7ccf62, [x + Math.sin(i * 2.09 + n) * 0.1, 0.22, z + Math.cos(i * 2.09 + n) * 0.1], [0.32, i * 2.09 + n, 0, 'YXZ'], [0.3, 1.2, 0.1]))]))); },
  },
  hay: {
    radius: 1.2, shadow: 1.5, tint: 0.08,
    make: () => merge(part(cyl(1.1, 1.1, 1.7, 14), 0xe9bf55, [0, 1, 0], [0, 0, Math.PI / 2]), part(cyl(0.8, 0.8, 1.76, 14), 0xf6d57c, [0, 1, 0], [0, 0, Math.PI / 2]), part(cyl(0.4, 0.4, 1.8, 10), 0xd9a640, [0, 1, 0], [0, 0, Math.PI / 2]),
      ...rich(() => [[-0.45, 0.45].map((x) => part(new TorusGeometry(1.11, 0.045, 6, 40), 0xb98a3a, [x, 1, 0], [0, Math.PI / 2, 0])), range(110, (i) => { const a = i * 2.39996, x = ((i * 37) % 100) / 60 - 0.83; return box(0.36 + (i % 4) * 0.08, 0.03, 0.05, i % 3 ? 0xf6d57c : 0xd0a040, [x, 1 + Math.cos(a) * 1.1, Math.sin(a) * 1.1], [a, 0, ((i % 5) - 2) * 0.16]); }), [-1, 1].map((k) => [0.95, 0.62, 0.28].map((r) => part(new TorusGeometry(r, 0.03, 6, 34), 0xc99a3c, [k * 0.89, 1, 0], [0, Math.PI / 2, 0]))), range(14, (i) => part(cyl(0.02, 0.02, 0.7), 0xf6d57c, [Math.sin(i * 1.7) * 1.25, 0.06, Math.cos(i * 2.3) * 1.35], [1.5, i, 0]))])),
  },
  sheep: {
    radius: 0.9, shadow: 1, tint: 0.03,
    make: () => {
      const p = [part(new IcosahedronGeometry(0.75, 1), 0xfffaf0, [0, 1.05, 0], [0, 0, 0], [1, 0.9, 1.35]), part(new SphereGeometry(0.33, 8, 6), 0x5a4a48, [0, 1.35, 1.12], [0, 0, 0], [0.85, 1, 1.15]), part(new IcosahedronGeometry(0.3, 1), 0xfffaf0, [0, 1.62, 0.98])];
      for (const x of [-0.35, 0.35]) { p.push(part(new BoxGeometry(0.36, 0.12, 0.14), 0x5a4a48, [x, 1.45, 1.02])); for (const z of [-0.5, 0.5]) p.push(part(cyl(0.09, 0.09, 0.6, 5), 0x5a4a48, [x, 0.3, z])); }
      return merge(...p,
        ...rich(() => [[-1, 1].map((k) => [ball(0.075, 0xffffff, [k * 0.13, 1.44, 1.42]), ball(0.045, 0x1c1414, [k * 0.135, 1.44, 1.48]), ball(0.025, 0x3a2a2a, [k * 0.05, 1.26, 1.49]), [-0.5, 0.5].map((z) => part(cyl(0.1, 0.12, 0.14), 0x2c2220, [k * 0.35, 0.07, z]))]), part(new SphereGeometry(0.2, 8, 6), 0xfffaf0, [0, 1.15, -1.02])]));
    },
  },

  // ---------- 火山 ----------
  volcano: {
    radius: 38, shadow: 0, tint: 0,
    make: () => {
      const p = [cragPart(11, 42, 46, 0x5f3f40, [0, 18, 0], 5, 0.06), part(cyl(12.4, 13, 3, 13), 0x4a3034, [0, 41, 0])];
      for (let i = 0; i < 7; i++) p.push(part(new ConeGeometry(5, 13, 5), 0x553638, [Math.cos(i * 0.9 + 0.3) * 33, 2, Math.sin(i * 0.9 + 0.3) * 33]));
      return merge(...p);
    },
    glow: () => {
      const p = [part(cyl(10.6, 10.6, 0.6, 13), 0xffc04a, [0, 42.7, 0])];
      for (const [a, w] of [[0.4, 3.4], [1.9, 2.6], [3.3, 3.8], [4.9, 2.8]]) p.push(lava(a, w, 42, -4, 11.6, 0.68, a));
      return merge(...p);
    },
  },
  spike: {
    radius: 1.6, shadow: 1.7, tint: 0.1,
    make: () => merge(part(new ConeGeometry(0.95, 4.6, 5), 0x4a3238, [0, 2, 0], [0.06, 0.3, -0.08]), part(new ConeGeometry(0.7, 2.9, 5), 0x5c3e42, [1, 1.2, 0.3], [0.1, 1, -0.28]), part(new ConeGeometry(0.6, 2.2, 5), 0x402a30, [-0.8, 0.9, 0.5], [0.15, 0, 0.3]),
      ...rich(() => [range(9, (i) => part(new DodecahedronGeometry(0.2 + (i % 3) * 0.1), i & 1 ? 0x5c3e42 : 0x3c262c, [Math.sin(i * 0.698) * (1.35 + (i % 2) * 0.3), 0.12, Math.cos(i * 0.698) * (1.25 + (i % 3) * 0.2)], [i, i * 2, 0]))])),
  },
  lavarock: {
    radius: 1.6, shadow: 1.8, tint: 0.08,
    make: () => merge(part(new DodecahedronGeometry(1.3), 0x4a3238, [0, 0.6, 0], [0.4, 0.3, 0], [1.15, 0.85, 1]), part(new DodecahedronGeometry(0.7), 0x5c3e42, [1.3, 0.3, 0.5], [0.9, 0, 0.3])),
    glow: () => merge(part(new DodecahedronGeometry(0.62), 0xff8a2e, [0.1, 1.28, 0.2], [0.4, 0.3, 0], [1, 0.62, 1]), part(new BoxGeometry(0.16, 1.1, 0.2), 0xffb84a, [0.55, 0.75, 1.05], [0.35, 0, 0.5])),
  },
  deadtree: {
    radius: 0.8, shadow: 1.2, tint: 0.1,
    make: () => { const b = (h, x, y, a, r = 0.14) => part(cyl(r * 0.45, r, h, 5), 0x3f2a2c, [x, y, 0], [0, 0, a]); return merge(b(3.6, 0, 1.8, 0.05, 0.32), b(1.9, 0.75, 3, -0.9), b(1.6, -0.65, 2.6, 0.95), b(1.2, 1.3, 4, -0.2, 0.09), b(1.1, -1.15, 3.6, 0.15, 0.09), b(1.4, -0.1, 4.1, 0.25, 0.12),
      ...rich(() => [range(6, (i) => part(cyl(0.04, 0.15, 0.8), 0x3f2a2c, [Math.sin(i * 1.047) * 0.4, 0.16, Math.cos(i * 1.047) * 0.4], [1.05, i * 1.047, 0, 'YXZ'])), [[1.75, 3.55, -1.2], [1.2, 3.65, -0.1], [-1.35, 3.1, 1.3], [-0.95, 4.2, 0.5], [0.15, 4.8, -0.5], [-0.35, 4.9, 0.8], [1.5, 4.6, -0.7]].map(([x, y, a], i) => part(cyl(0.015, 0.05, 0.7), 0x4f3638, [x, y, 0], [i & 1 ? 0.6 : -0.6, 0, a]))])); },
  },
  brazier: {
    radius: 0.7, shadow: 0.9, tint: 0,
    make: () => merge(part(cyl(0.3, 0.55, 2.4, 6), 0x54383a, [0, 1.2, 0]), part(cyl(0.85, 0.45, 0.7, 8), 0x6a4a48, [0, 2.7, 0]),
      ...rich(() => [ring(0.86, 0.09, 0x8a6460, [0, 3.04, 0]), ring(0.42, 0.07, 0x8a6460, [0, 2.3, 0]), ring(0.46, 0.08, 0x8a6460, [0, 0.55, 0]), box(1.3, 0.24, 1.3, 0x46302f, [0, 0.1, 0]), range(8, (i) => [ball(0.08, 0xc08a50, [Math.sin(i * 0.785) * 0.72, 2.75, Math.cos(i * 0.785) * 0.72]), part(new ConeGeometry(0.1, 0.4, 6), 0x8a6460, [Math.sin(i * 0.785) * 0.88, 3.28, Math.cos(i * 0.785) * 0.88])])])),
    glow: () => merge(part(new ConeGeometry(0.62, 1.5, 6), 0xff8a2e, [0, 3.6, 0]), part(new ConeGeometry(0.36, 1.05, 6), 0xffe07a, [0.08, 3.45, 0.25])),
  },

  // ---------- 遺跡 ----------
  obelisk: {
    radius: 1.8, shadow: 0, tint: 0.05,
    make: () => {
      const p = [part(new BoxGeometry(3, 1, 3), 0xc9a262, [0, 0.4, 0]), part(cyl(0.85, 1.25, 8, 4), 0xe2bf80, [0, 4.8, 0], [0, Math.PI / 4, 0]), part(new ConeGeometry(0.88, 1.3, 4), 0xffd24a, [0, 9.4, 0], [0, Math.PI / 4, 0])];
      for (let i = 0; i < 4; i++) p.push(part(new BoxGeometry(0.7, 0.35, 0.1), 0x2f8f8a, [0, 2.4 + i * 1.5, 0.92 - i * 0.075]), part(new BoxGeometry(0.7, 0.35, 0.1), 0x2f8f8a, [0, 2.4 + i * 1.5, -0.92 + i * 0.075]));
      return merge(...p,
        ...rich(() => [box(3.5, 0.4, 3.5, 0xb48a4e, [0, 0.05, 0]), box(2.4, 0.35, 2.4, 0xdcb06c, [0, 1.05, 0]), range(4, (k) => { const a = k * Math.PI / 2; return [range(5, (i) => box(0.62 - (i % 2) * 0.2, 0.2, 0.1, [0x2f8f8a, 0xc9704a, 0xffd24a][(i + k) % 3], [Math.sin(a) * (0.9 - i * 0.052), 1.9 + i * 1.32, Math.cos(a) * (0.9 - i * 0.052)], [0, a, 0])), ball(0.16, 0xffd24a, [Math.sin(a) * 0.66, 8.35, Math.cos(a) * 0.66]), box(0.3, 0.6, 0.3, 0xffd24a, [Math.sin(a + 0.785) * 2.05, 0.75, Math.cos(a + 0.785) * 2.05])]; }), box(1.5, 0.22, 1.5, 0xffd24a, [0, 8.78, 0])]));
    },
  },
  guardian: {                                                      // 石のキツネの像
    radius: 4, shadow: 0, tint: 0.04,
    make: () => {
      const a = 0xdcb878, b = 0xc9a262, slab = (s, c, at, r) => part(new BoxGeometry(...s), c, at, r), p = [slab([5, 1.6, 7], b, [0, 0.7, 0]), slab([2.6, 2.2, 4.4], a, [0, 2.6, -0.5]), slab([2.4, 4, 2], a, [0, 3.8, 1.3], [-0.15, 0, 0]), slab([2.6, 2.1, 2.2], a, [0, 6.7, 1.9]), slab([1.1, 0.9, 1.4], b, [0, 6.2, 3.4])];
      for (const s of [-1, 1]) p.push(part(new ConeGeometry(0.65, 1.8, 4), a, [s * 0.85, 8.5, 1.5]), slab([0.8, 0.7, 3.2], a, [s * 0.95, 1.9, 2.6]), slab([0.5, 0.35, 0.12], 0x2f8f8a, [s * 0.65, 7, 3.02]));
      p.push(part(new ConeGeometry(0.9, 3.8, 5), a, [0, 3.2, -3.6], [-0.7, 0, 0]), slab([2.7, 0.5, 2.3], 0x2f8f8a, [0, 5.5, 1.7]));
      return merge(...p,
        ...rich(() => [stones(5, 7, 0, 1.4, [0xd6ae6c, 0xb89252], 0.9), box(5.4, 0.3, 7.4, 0x2f8f8a, [0, 1.5, 0]), [-1, 1].map((s) => [ball(0.2, 0xffd24a, [s * 0.65, 7, 3.06]), range(3, (i) => box(0.16, 0.36, 0.3, 0xb89252, [s * 0.95 + (i - 1) * 0.26, 1.9, 4.22])), box(0.26, 1, 0.14, 0x2f8f8a, [s * 0.85, 8.35, 1.78]), range(4, (i) => box(0.12, 0.26, 2 - i * 0.3, 0xc9a262, [s * 1.32, 2 + i * 0.5, -0.8]))]), range(7, (i) => box(0.28, 0.42, 0.14, i & 1 ? 0xffd24a : 0xc9704a, [-1.05 + i * 0.35, 5.5, 2.9])), ball(0.34, 0xffd24a, [0, 4.95, 2.62]), box(0.34, 0.22, 0.16, 0x3a2a1c, [0, 6.5, 4.12]), range(4, (i) => box(2.44, 0.12, 0.2, 0xc9a262, [0, 2.4 + i * 0.65, 2.42 - i * 0.12]))]));
    },
  },
  temple: {
    radius: 12, shadow: 0, tint: 0,
    make: () => {
      const a = 0xe2bf80, b = 0xc9a262, t = 0x2f8f8a, p = [];
      for (let i = 0; i < 3; i++) p.push(part(new BoxGeometry(22 - i * 1.6, 0.9, 16 - i * 1.6), i & 1 ? a : b, [0, 0.4 + i * 0.85, 0]));
      for (const x of [-8, -4.8, -1.6, 1.6, 4.8, 8]) for (const z of [-5, 5]) { const h = x === 8 && z === 5 ? 4 : 8; p.push(part(cyl(0.8, 0.95, h, 9), a, [x, 2.5 + h / 2, z])); if (h === 8) p.push(part(new BoxGeometry(2, 0.6, 2), t, [x, 10.7, z])); }
      p.push(part(new BoxGeometry(19, 1.2, 13), b, [0, 11.6, 0]), part(new BoxGeometry(12, 7.5, 6), b, [0, 6, 0]), part(new BoxGeometry(3, 5, 0.3), 0x4a3422, [0, 5, 3.05]), part(new BoxGeometry(14, 1.4, 9), a, [0, 12.9, 0]), part(new SphereGeometry(3.4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), t, [0, 13.5, 0]));
      return merge(...p,
        ...rich(() => [[-8, -4.8, -1.6, 1.6, 4.8, 8].map((x) => [-5, 5].map((z) => flutes(0.8, 0.95, 2.5, x === 8 && z === 5 ? 6.5 : 10.5, 0xeed09a, x, z, 9))), range(3, (i) => stones(22 - i * 1.6, 16 - i * 1.6, i * 0.85, i * 0.85 + 0.84, [0xd2aa68, 0xeccb8e], 1.3)), faces(19, 13, (at, a, wide) => range(Math.round(wide / 1.5), (i) => box(0.6, 0.75, 0.2, i & 1 ? 0x2f8f8a : 0xffd24a, at(-wide / 2 + 0.9 + i * 1.5, 11.6), [0, a, 0]))), frame([0, 5, 3.22], 0, 3.1, 5, 0x2f8f8a, false)]));
    },
  },

  // ---------- オーロラ ----------
  crystal: {
    radius: 1.6, shadow: 1.5, tint: 0, colors: [0xffffff],
    make: () => merge(part(new DodecahedronGeometry(1.1), 0xcfe2fa, [0, 0.15, 0], [0, 0, 0], [1.3, 0.45, 1.2]), ...rich(() => range(8, (i) => part(new DodecahedronGeometry(0.2 + (i % 3) * 0.09), i & 1 ? 0xe4f0ff : 0xb8d0f0, [Math.sin(i * 0.785) * (1.4 + (i % 2) * 0.25), 0.1, Math.cos(i * 0.785) * (1.3 + (i % 3) * 0.15)], [i, i * 2, 0])))),
    glow: () => merge(...[[0, 0, 3.6, 0.5, 0, 0x7ff0e0], [0.75, 0.3, 2.4, 0.36, -0.32, 0xa88fff], [-0.7, 0.2, 2.1, 0.34, 0.34, 0x6fc8ff], [0.1, -0.7, 1.7, 0.3, 0.12, 0xc9b4ff]].map(([x, z, h, r, a, c]) => part(cyl(r * 0.2, r, h, 5), c, [x, h * 0.45, z], [0, 0, a]))),
  },
  igloo: {
    radius: 3.2, shadow: 3, tint: 0.03,
    make: () => { const p = [part(new SphereGeometry(2.7, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), 0xeaf4ff, [0, 0, 0]), part(cyl(1.15, 1.15, 1.8, 10), 0xd4e6fb, [0, 0.45, 2.7], [Math.PI / 2, 0, 0])]; for (const y of [0.7, 1.5]) p.push(part(new TorusGeometry(Math.sqrt(2.72 ** 2 - y * y), 0.05, 4, 22), 0xa9c8ea, [0, y, 0], [Math.PI / 2, 0, 0])); return merge(...p, ...rich(() => [range(4, (j) => { const t = 0.13 + j * 0.27, n = Math.round(17 * Math.cos(t)); return range(n, (i) => { const a = ((i + (j & 1) / 2) / n) * Math.PI * 2; if (Math.cos(a) > 0.8 && j < 2) return []; return box(((2.7 * Math.cos(t) * 6.283) / n) * 0.92, 0.66, 0.16, (i + j) % 3 ? 0xf4faff : 0xdcebfc, [Math.sin(a) * Math.cos(t) * 2.7, Math.sin(t) * 2.7, Math.cos(a) * Math.cos(t) * 2.7], [-t, a, 0, 'YXZ']); }); }), range(9, (i) => { const a = -1.75 + i * 0.4375; return box(0.42, 0.24, 0.5, i & 1 ? 0xf4faff : 0xcfe2f8, [Math.sin(a) * 1.2, 0.45 + Math.cos(a) * 1.2, 3.5], [0, 0, -a]); }), part(new SphereGeometry(0.7, 10, 6), 0xffffff, [2.5, 0, 1.6], [0, 0, 0], [1.3, 0.5, 1]), part(new SphereGeometry(0.6, 10, 6), 0xffffff, [-2.4, 0, 1.9], [0, 0, 0], [1.3, 0.5, 1])])); },
    glow: () => part(new CircleGeometry(0.85, 10), 0xffd98a, [0, 0.5, 3.62]),
  },
  penguin: {
    radius: 0.7, shadow: 0.7, tint: 0,
    make: () => {
      const k = 0x2a3a5c, p = [part(new SphereGeometry(0.6, 10, 8), k, [0, 0.85, 0], [0, 0, 0], [1, 1.35, 0.95]), part(new SphereGeometry(0.5, 10, 8), 0xffffff, [0, 0.78, 0.16], [0, 0, 0], [0.9, 1.25, 0.95]), part(new SphereGeometry(0.42, 10, 7), k, [0, 1.75, 0]), part(new ConeGeometry(0.1, 0.32, 5), 0xffa02e, [0, 1.7, 0.5], [Math.PI / 2, 0, 0]), part(new BoxGeometry(0.7, 0.18, 0.75), 0xff6f6f, [0, 1.42, 0.02])];
      for (const s of [-1, 1]) p.push(part(new SphereGeometry(0.17, 7, 5), 0xffffff, [s * 0.17, 1.8, 0.3]), part(new SphereGeometry(0.06, 5, 4), 0x10182c, [s * 0.17, 1.81, 0.46]), part(new BoxGeometry(0.12, 0.85, 0.4), k, [s * 0.68, 0.95, 0], [0, 0, s * 0.3]), part(new BoxGeometry(0.3, 0.1, 0.45), 0xffa02e, [s * 0.24, 0.05, 0.2]));
      return merge(...p,
        ...rich(() => [[-1, 1].map((s) => [range(3, (i) => ball(0.07, 0xffb850, [s * 0.24 + (i - 1) * 0.1, 0.05, 0.42])), ball(0.02, 0xffffff, [s * 0.15, 1.84, 0.515]), ball(0.07, 0xffb0b8, [s * 0.3, 1.68, 0.28])]), box(0.2, 0.55, 0.1, 0xff6f6f, [0.24, 1.15, 0.6], [-0.1, 0.2, 0.1]), ring(0.4, 0.09, 0xff8a8a, [0, 1.44, 0.02]), part(new ConeGeometry(0.16, 0.4, 6), k, [0, 0.35, -0.6], [-1.9, 0, 0], [1, 1, 0.4])]));
    },
  },

  // ---------- 雲の上 ----------
  island: {
    radius: 0, tint: 0,
    make: () => {
      const p = [part(cyl(9, 8, 1.6, 11), 0x8fd860, [0, 0, 0]), part(cyl(8, 5, 4, 9), 0xb98a5c, [0, -2.7, 0]), part(new ConeGeometry(5, 7, 8), 0x9a7048, [0, -8, 0], [Math.PI, 0, 0])];
      for (const [x, z, k] of [[-4, 2, 1], [3.6, -3, 1.3], [5, 3, 0.8]]) p.push(part(cyl(0.28 * k, 0.4 * k, 2 * k, 6), 0x9a6233, [x, 0.8 + k, z]), part(new IcosahedronGeometry(1.9 * k, 1), 0x4cc458, [x, 0.8 + 3.2 * k, z]), part(new IcosahedronGeometry(1.2 * k, 1), 0x6fdc6f, [x + 0.7 * k, 0.8 + 4.2 * k, z]));
      p.push(part(new BoxGeometry(1.6, 0.3, 4), 0x7fd8ff, [0.4, 0.75, 6]), part(new BoxGeometry(1.5, 16, 0.4), 0xa8e8ff, [0.4, -7, 8.3]));
      return merge(...p,
        ...rich(() => [range(26, (i) => { const a = i * 0.2417; return part(new DodecahedronGeometry(0.55 + (i % 4) * 0.22), i % 3 ? 0xb98a5c : 0xcda070, [Math.sin(a) * (8 - (i % 5) * 0.45), -1.2 - (i % 5) * 0.75, Math.cos(a) * (8 - (i % 5) * 0.45)], [i, i * 2, 0]); }), range(34, (i) => { const a = i * 0.1848; return part(new ConeGeometry(0.22, 1.1 + (i % 4) * 0.35, 5), i & 1 ? 0x7fcc52 : 0x9be36c, [Math.sin(a) * 8.75, -0.55, Math.cos(a) * 8.75], [Math.PI, 0, 0]); }), range(12, (i) => { const x = Math.sin(i * 2.4) * (2 + (i % 5)), z = Math.cos(i * 2.4) * (2 + (i % 5)); return [part(cyl(0.03, 0.03, 0.5), 0x7ccf62, [x, 1, z]), ball(0.17, [0xff9ac4, 0xffffff, 0xffd23f][i % 3], [x, 1.3, z])]; }), range(5, (i) => part(new DodecahedronGeometry(0.35 + (i % 2) * 0.15), 0xcfd6e0, [(i & 1 ? -0.7 : 1.5), 0.85, 4.4 + i * 0.8], [i, i, 0]))]));
    },
  },
  skycastle: {
    radius: 0, tint: 0,
    make: () => {
      const w = 0xffffff, g = 0xffc94a, b = 0x4a8fe8, p = [part(cyl(19, 15, 4, 12), 0xe4eefc, [0, -1, 0]), part(new ConeGeometry(15, 15, 10), 0xc9dcf4, [0, -10, 0], [Math.PI, 0, 0]), part(cyl(6, 6.6, 16, 12), w, [0, 9, 0]), part(cyl(6.6, 6.6, 1, 12), g, [0, 16.5, 0]), part(new ConeGeometry(7, 11, 12), b, [0, 22.5, 0]), part(new SphereGeometry(0.9, 8, 6), g, [0, 28.4, 0])];
      for (let i = 0; i < 6; i++) { const a = i * 1.047, x = Math.cos(a) * 13, z = Math.sin(a) * 13; p.push(part(cyl(2.2, 2.4, 10, 9), w, [x, 6, z]), part(cyl(2.5, 2.5, 0.6, 9), g, [x, 11, z]), part(new ConeGeometry(2.9, 5.5, 9), b, [x, 14, z]), part(new BoxGeometry(12, 4.6, 1), 0xeef4fd, [Math.cos(a + 0.52) * 11.2, 3, Math.sin(a + 0.52) * 11.2], [0, -a - 0.52 + Math.PI / 2, 0])); }
      return merge(...p,
        ...rich(() => [coneTiles(7.05, 11, 17, [0x4a8fe8, 0x3f82dc, 0x5a9cf0, 0x3878d0], 0, 0, 1.3), range(6, (i) => coneTiles(2.95, 5.5, 11.25, [0x4a8fe8, 0x3f82dc, 0x5a9cf0, 0x3878d0], Math.cos(i * 1.047) * 13, Math.sin(i * 1.047) * 13, 0.95)), ringStones(6.5, 6.05, 1.5, 15.5, [0xeef3fc, 0xdfe8f6], 0, 0, 1.7), ring(6.9, 0.3, 0xffc94a, [0, 17.1, 0]), range(8, (i) => { const a = i * 0.7854; return [box(1.3, 2.6, 0.3, 0x4a8fe8, [Math.sin(a) * 6.25, 11.5, Math.cos(a) * 6.25], [0, a, 0]), frame([Math.sin(a) * 6.45, 11.5, Math.cos(a) * 6.45], a, 1.3, 2.6, 0xffc94a)]; }), range(6, (i) => { const a = i * 1.047, x = Math.cos(a) * 13, z = Math.sin(a) * 13, b = a + 0.52; return [ringStones(2.38, 2.22, 1.5, 10.4, [0xeef3fc, 0xdfe8f6], x, z, 1.2), ball(0.4, 0xffc94a, [x, 16.9, z]), part(cyl(0.05, 0.05, 1.6), 0xffc94a, [x, 17.7, z]), range(5, (j) => box(1.3, 1.1, 1.2, 0xffffff, [Math.cos(b) * 11.2 - Math.sin(b) * (j - 2) * 2.3, 5.8, Math.sin(b) * 11.2 + Math.cos(b) * (j - 2) * 2.3], [0, -b + Math.PI / 2, 0]))]; })]));
    },
  },
  arch: {                                                          // 道をまたぐ、花かざりの輪
    radius: 0, tint: 0,
    make: () => {
      const p = [], c = [0xffffff, 0xffc94a, 0xff9ac4, 0x8fd8ff];
      for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI; p.push(part(new IcosahedronGeometry(i % 5 ? 1.5 : 2, 1), i % 5 ? 0xffffff : c[1 + ((i / 5) % 3)], [Math.cos(a) * 21, Math.sin(a) * 15, 0])); }
      return merge(...p,
        ...rich(() => [range(60, (i) => { const a = (i / 59) * Math.PI, r = 1.55, t = i * 2.39996, x = Math.cos(a) * 21, y = Math.sin(a) * 15, k = [0xff9ac4, 0xffc94a, 0x8fd8ff, 0xffffff, 0xc48aff][i % 5], o = [x + Math.cos(a) * Math.cos(t) * r, y + Math.sin(a) * Math.cos(t) * r, Math.sin(t) * r]; return [range(5, (q) => ball(0.26, k, [o[0] + Math.sin(q * 1.257) * 0.3, o[1] + Math.cos(q * 1.257) * 0.3, o[2]])), ball(0.22, i % 5 === 1 ? 0xffffff : 0xffd23f, [o[0], o[1], o[2] + Math.sign(o[2]) * 0.14])]; })]));
    },
  },

  // ---------- 高速道路 ----------
  pylon: {                                                         // つり橋の塔とケーブル(道は手前と奥へのびる)
    radius: 0, tint: 0,
    make: () => {
      const p = [], c = 0xe8f0ff, r = 0xff7a4a;
      for (const s of [-1, 1]) {
        p.push(part(new BoxGeometry(2, 52, 2.6), r, [s * 17.5, 8, 0]));
        for (const d of [-1, 1]) for (let i = 1; i <= 5; i++) { const z = i * 8.6, y = 7 + i * 4.7, l = Math.hypot(z, y); p.push(part(cyl(0.09, 0.09, l, 4), c, [s * 17.5, 1 + y / 2, (d * z) / 2], [-d * Math.atan2(z, y), 0, 0])); }
      }
      for (const y of [20, 31]) p.push(part(new BoxGeometry(35, 1.8, 2), r, [0, y, 0]));
      return merge(...p,
        ...rich(() => [[-1, 1].map((s) => [range(12, (i) => box(2.3, 0.3, 2.9, i & 1 ? 0xff9468 : 0xe86238, [s * 17.5, -15 + i * 4.2, 0])), box(3.4, 1.4, 4, 0x8a94b0, [s * 17.5, -16.6, 0]), [-1, 1].map((d) => range(5, (i) => ball(0.26, 0x8a94b0, [s * 17.5, 1.1, d * (i + 1) * 8.6]))), [-1, 1].map((d) => box(0.3, 46, 0.3, 0xff9468, [s * 17.5 + 0.95, 9, d * 1.25]))]), [20, 31].map((y) => range(17, (i) => box(0.2, 2.4, 0.2, 0xff9468, [-15.4 + i * 1.93, y, 1.1], [0, 0, i & 1 ? 0.8 : -0.8])))]));
    },
    glow: () => merge(...[-1, 1].map((s) => part(new SphereGeometry(0.7, 8, 6), 0xff5a5a, [s * 17.5, 34.8, 0])), part(new BoxGeometry(33, 0.25, 0.25), 0xffe9b0, [0, 18.9, 0])),
  },
  streetlight: {
    radius: 0.5, shadow: 0, tint: 0,
    make: () => merge(part(cyl(0.12, 0.18, 8, 6), 0x9aa8c8, [0, 4, 0]), part(new BoxGeometry(0.16, 0.16, 3.2), 0x9aa8c8, [0, 8, 1.4]),
      ...rich(() => [part(cyl(0.3, 0.4, 0.6), 0x7a88a8, [0, 0.3, 0]), [0.8, 4, 7.6].map((y) => ring(0.17, 0.045, 0xb8c4e0, [0, y, 0])), box(0.7, 0.16, 1.6, 0x7a88a8, [0, 8, 2.4]), part(cyl(0.06, 0.06, 1.7), 0x9aa8c8, [0, 7.4, 0.6], [0.8, 0, 0])])),
    glow: () => part(new BoxGeometry(0.55, 0.16, 1.4), 0xffc97a, [0, 7.86, 2.4]),
  },

  // ---------- 溶岩の城 ----------
  keep: {
    radius: 10, shadow: 0, tint: 0.05,
    make: () => {
      const a = 0x5a4c5a, b = 0x463a48, r = 0x9a2a2a, p = [part(new BoxGeometry(15, 24, 13), a, [0, 11, 0]), part(new BoxGeometry(16.4, 1.2, 14.4), b, [0, 23, 0])];
      for (let i = 0; i < 5; i++) for (const z of [-6.6, 6.6]) p.push(part(new BoxGeometry(1.7, 1.7, 1.2), b, [-7 + i * 3.5, 24.4, z]));
      for (const x of [-7.5, 7.5]) for (const z of [-6.5, 6.5]) p.push(part(cyl(2.5, 2.9, 30, 8), b, [x, 14, z]), part(new ConeGeometry(3.4, 8, 8), r, [x, 33, z]));
      p.push(part(new BoxGeometry(3, 9, 0.3), r, [0, 14.5, 6.75]));
      return merge(...p,
        ...rich(() => [[-7.5, 7.5].map((x) => [-6.5, 6.5].map((z) => coneTiles(3.45, 8, 29, DARKTILE, x, z, 1.1))), stones(15, 13, 0, 21.6, [0x675868, 0x4e424f, 0x72627a], 1.9), [-7.5, 7.5].map((x) => [-6.5, 6.5].map((z) => [ringStones(2.85, 2.5, 1, 27, [0x524554, 0x3c303e, 0x5e5060], x, z, 1.9), ring(2.7, 0.3, 0x5a4c5a, [x, 28.6, z]), ring(3.3, 0.2, 0xc04040, [x, 29.1, z]), part(cyl(0.07, 0.07, 3), 0x2c2430, [x, 38.2, z]), part(new ConeGeometry(0.5, 1.7, 3), 0xe0a030, [x + 0.85, 39.1, z], [0, 0, -Math.PI / 2], [1, 1, 0.12])])), [-4.4, 4.4].map((x) => [8, 15].map((y) => frame([x, y, 6.82], 0, 1.5, 3.1, 0x352a38))), frame([0, 2.6, 6.82], 0, 4.3, 5.4, 0x352a38, false), range(6, (i) => box(0.14, 5.2, 0.14, 0x1c161f, [-1.75 + i * 0.7, 2.6, 6.85])), [1.2, 2.6, 4].map((y) => box(4.1, 0.14, 0.14, 0x1c161f, [0, y, 6.87])), range(3, (i) => part(new ConeGeometry(0.5, 1.2, 4), 0x9a2a2a, [-1 + i, 9.6, 6.75], [Math.PI, Math.PI / 4, 0], [1, 1, 0.3])), box(3.5, 0.4, 0.5, 0xe0a030, [0, 19.1, 6.85]), part(new DodecahedronGeometry(0.7), 0xe0a030, [0, 15, 6.95])]));
    },
    glow: () => merge(...[-4.4, 4.4].flatMap((x) => [8, 15].map((y) => part(new BoxGeometry(1.4, 3, 0.3), 0xffb04a, [x, y, 6.6]))), part(new BoxGeometry(4.2, 5.4, 0.3), 0xff7a2a, [0, 2.6, 6.6])),
  },
  rampart: {
    radius: 6.5, shadow: 0, tint: 0.06,
    make: () => {
      const p = [part(new BoxGeometry(12, 7.5, 2.2), 0x584a58, [0, 3, 0]), part(cyl(1.9, 2.2, 11, 7), 0x463a48, [-6, 4.6, 0]), part(new ConeGeometry(2.5, 4, 7), 0x9a2a2a, [-6, 12, 0])];
      for (let i = 0; i < 4; i++) p.push(part(new BoxGeometry(1.6, 1.3, 2.4), 0x463a48, [-3.4 + i * 2.9, 7.3, 0]));
      return merge(...p,
        ...rich(() => [coneTiles(2.55, 4, 10, DARKTILE, -6, 0, 0.9), stones(12, 2.2, 0, 6.4, [0x665666, 0x4c404e, 0x705f70], 1.3), ringStones(2.15, 1.92, 0, 9.6, [0x524554, 0x3a2f3c], -6, 0, 1.3), ring(2.1, 0.2, 0x5a4c5a, [-6, 10, 0]), [-1, 1].map((s) => [-1.2, 1.8, 4.6].map((x) => [box(0.34, 1.7, 0.1, 0x140e16, [x, 4, s * 1.16]), frame([x, 4, s * 1.22], 0, 0.36, 1.7, 0x3a2f3c, false)])), box(12.2, 0.3, 2.6, 0x463a48, [0, 6.72, 0]), part(cyl(0.06, 0.06, 2.2), 0x2c2430, [-6, 14.8, 0]), part(new ConeGeometry(0.4, 1.4, 3), 0xe0a030, [-5.3, 15.4, 0], [0, 0, -Math.PI / 2], [1, 1, 0.12])]));
    },
  },
  castlegate: {                                                    // 道をまたぐ城門
    radius: 0, tint: 0,
    make: () => {
      const a = 0x5a4c5a, b = 0x463a48, p = [part(new BoxGeometry(46, 6, 7), a, [0, 16, 0])];
      for (const s of [-1, 1]) p.push(part(cyl(4.6, 5, 26, 9), b, [s * 25, 9, 0]), part(new ConeGeometry(6, 9, 9), 0x9a2a2a, [s * 25, 26.5, 0]), part(new BoxGeometry(5, 8, 0.3), 0x9a2a2a, [s * 13, 13.5, -3.7]), part(new BoxGeometry(5, 8, 0.3), 0x9a2a2a, [s * 13, 13.5, 3.7]));
      for (let i = 0; i < 9; i++) p.push(part(new BoxGeometry(2.6, 2, 7.4), b, [-18 + i * 4.5, 20, 0]));
      for (let i = 0; i < 10; i++) p.push(part(new ConeGeometry(0.42, 2.2, 5), 0xa09aa8, [-18 + i * 4, 12, 0], [Math.PI, 0, 0]));
      return merge(...p,
        ...rich(() => [[-25, 25].map((x) => coneTiles(6.05, 9, 22, DARKTILE, x, 0, 1.3)), faces(46, 7, (at, a, wide) => (wide > 20 ? range(3, (r) => range(20, (i) => ((i * 7 + r * 5) % 5 < 2 ? [] : box(1.7, 1, 0.26, [0x675868, 0x4c404e, 0x72627a][(i + r) % 3], at(-21 + i * 2.2 + (r & 1), 14.2 + r * 1.75), [0, a, 0])))) : [])), [-1, 1].map((s) => [ringStones(4.95, 4.62, 0, 20, [0x524554, 0x3a2f3c, 0x5e5060], s * 25, 0, 2), ring(4.8, 0.4, 0x5a4c5a, [s * 25, 21.6, 0]), ring(5.9, 0.28, 0xc04040, [s * 25, 22.1, 0]), part(cyl(0.1, 0.1, 4), 0x2c2430, [s * 25, 32.5, 0]), part(new ConeGeometry(0.8, 2.6, 3), 0xe0a030, [s * 25 + 1.3, 33.6, 0], [0, 0, -Math.PI / 2], [1, 1, 0.12]), [-3.9, 3.9].map((z) => [box(5.5, 0.45, 0.4, 0xe0a030, [s * 13, 17.6, z]), part(new DodecahedronGeometry(1), 0xe0a030, [s * 13, 13.8, z], [0, 0, 0], [1, 1, 0.4])])]), box(46, 0.5, 7.5, 0x463a48, [0, 13, 0])]));
    },
    glow: () => merge(...[-1, 1].flatMap((s) => [-1, 1].map((d) => part(new ConeGeometry(0.8, 2, 6), 0xff9a2e, [s * 21.4, 9, d * 4])))),
  },

  // ---------- 天空回廊 ----------
  column: {                                                        // 橋の縁に立つ大理石の柱
    radius: 0, tint: 0.02,
    make: () => merge(part(new BoxGeometry(2.3, 2, 2.3), 0xe8daf0, [0, -0.6, 0]), part(cyl(0.68, 0.82, 8, 10), 0xfff6f0, [0, 4.4, 0]), part(new BoxGeometry(2, 0.6, 2), 0xd8a030, [0, 8.6, 0]), part(new BoxGeometry(2.2, 0.5, 2.2), 0xfff6f0, [0, 9.1, 0]),
      ...rich(() => [flutes(0.68, 0.82, 0.5, 8.2, 0xffffff, 0, 0), ring(1, 0.16, 0xd8a030, [0, 0.55, 0]), range(4, (i) => part(new TorusGeometry(0.3, 0.11, 6, 16), 0xffffff, [Math.sin(i * 1.5708 + 0.785) * 1.12, 8.05, Math.cos(i * 1.5708 + 0.785) * 1.12], [0, i * 1.5708 + 0.785 + 1.5708, 0])), box(2.7, 0.35, 2.7, 0xd8a030, [0, 0.2, 0])])),
    glow: () => part(new SphereGeometry(0.62, 9, 7), 0xffe9a0, [0, 9.95, 0]),
  },
  portico: {                                                       // 道をまたぐ神殿の門
    radius: 0, tint: 0,
    make: () => {
      const w = 0xfff6f0, g = 0xd8a030, p = [part(new BoxGeometry(46, 2.4, 7), w, [0, 14, 0]), part(new BoxGeometry(47, 0.7, 7.6), g, [0, 15.5, 0])];
      const roof = new ConeGeometry(24, 7, 4); roof.rotateY(Math.PI / 4); roof.scale(1.4, 1, 0.24);
      p.push(part(roof, 0xe8daf0, [0, 19.3, 0]));
      for (const x of [-21, -18, 18, 21]) for (const z of [-2.2, 2.2]) p.push(part(cyl(0.95, 1.1, 14, 10), w, [x, 6, z]));
      for (const s of [-1, 1]) p.push(part(new BoxGeometry(6.4, 2.6, 8), 0xe8daf0, [s * 19.5, -1.4, 0]));
      return merge(...p,
        ...rich(() => [[-21, -18, 18, 21].map((x) => [-2.2, 2.2].map((z) => [flutes(0.95, 1.1, -0.6, 12.6, 0xffffff, x, z), box(2.6, 0.5, 2.6, 0xd8a030, [x, 12.6, z])])), [-1, 1].map((s) => range(22, (i) => [box(1, 1.1, 0.24, i & 1 ? 0xd8a030 : 0xe8daf0, [-21 + i * 2, 14, s * 3.55]), ball(0.2, 0xd8a030, [-21 + i * 2, 13, s * 3.6])])), ball(1.1, 0xd8a030, [0, 23.4, 0])]));
    },
    glow: () => part(new DodecahedronGeometry(1.7), 0xffe07a, [0, 19, 3.9]),
  },
  skyhall: {
    radius: 0, tint: 0,
    make: () => {
      const w = 0xfff6f0, g = 0xd8a030, l = 0xe0d0ec, p = [part(cyl(20, 17, 3, 14), l, [0, 0, 0]), part(new ConeGeometry(17, 20, 11), 0xb8a0d0, [0, -11.5, 0], [Math.PI, 0, 0]), part(cyl(15, 15.6, 2, 14), w, [0, 2.4, 0])];
      for (let i = 0; i < 12; i++) p.push(part(cyl(0.9, 1.05, 11, 8), w, [Math.cos(i * 0.5236) * 12.6, 8.8, Math.sin(i * 0.5236) * 12.6]));
      p.push(part(cyl(14.4, 14.4, 1.8, 14), w, [0, 15.2, 0]), part(cyl(14.8, 14.8, 0.5, 14), g, [0, 16.3, 0]), part(new SphereGeometry(12, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0x5a4ab0, [0, 16.4, 0]), part(new SphereGeometry(1.3, 9, 7), g, [0, 29, 0]), part(cyl(7, 7, 10, 12), l, [0, 8.8, 0]));
      return merge(...p,
        ...rich(() => [range(12, (i) => flutes(0.9, 1.05, 3.4, 14.2, 0xffffff, Math.cos(i * 0.5236) * 12.6, Math.sin(i * 0.5236) * 12.6, 9)), range(12, (i) => { const a = i * 0.5236; return range(9, (j) => { const t = (j / 9) * 1.5; return box(0.45, 2.3, 0.3, 0xd8a030, [Math.sin(a) * Math.cos(t) * 12, 16.4 + Math.sin(t) * 12, Math.cos(a) * Math.cos(t) * 12], [-t, a, 0, 'YXZ']); }); }), range(24, (i) => box(1.6, 0.8, 0.3, i & 1 ? 0xd8a030 : 0xb8a0d0, [Math.sin(i * 0.2618) * 14.5, 15.2, Math.cos(i * 0.2618) * 14.5], [0, i * 0.2618, 0])), range(6, (i) => [box(2, 4.5, 0.3, 0x5a4ab0, [Math.sin(i * 1.0472) * 7, 7.6, Math.cos(i * 1.0472) * 7], [0, i * 1.0472, 0]), frame([Math.sin(i * 1.0472) * 7.2, 7.6, Math.cos(i * 1.0472) * 7.2], i * 1.0472, 2.1, 4.5, 0xd8a030)])]));
    },
  },
};
