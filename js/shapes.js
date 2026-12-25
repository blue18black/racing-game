// 飾りの部品。大まかな形の指定(箱、筒、球など)から、細かい形を作る。
// 細かさは4段階。0=指定のまま 1=遠く用 2=近く用 3=すぐ近く用(PCだけ)。葉や雲はもこもこに、岩はごつごつに、箱は角を丸くする。
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DodecahedronGeometry, Euler, IcosahedronGeometry,
  Matrix4, Quaternion, SphereGeometry, TorusGeometry, Vector3,
} from 'three';

import { FINE } from './models.js';

const DENSE = FINE ? [1, 1.5, 1.6, 2.4] : [1, 1, 1, 1];                         // PCでは、縦横それぞれこの倍率で細かくする(ポリゴン数は2乗で増える)
const fit = (n) => Math.round(n * DENSE[level]);
let level = 2, light = false, count = 0;
/** make を、決めた細かさで呼ぶ。glow は光る部品(陰影をつけない) */
export function atDetail(to, make, glow = false) {
  const old = [level, light]; [level, light, count] = [to, glow, 0];
  try { return make(); } finally { [level, light] = old; }
}

/** 近くで見る時だけ付ける、細かい部品(窓枠、石積み、びょうなど)。PCだけ */
export const rich = (make) => (FINE && level > 1 ? make().flat(9) : []);

// ---------- なめらかなでこぼこ ----------
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const ease = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ease(x - i), v = ease(y - j), w = ease(z - k);
  return mix(mix(mix(hash(i, j, k), hash(i + 1, j, k), u), mix(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), mix(mix(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), mix(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w);
}

// ---------- 細かい形 ----------
/** 球の表面を、向き v ごとの半径 f(v) まで動かす。[形, 半径の一覧] を返す。同じ頂点は1回だけ計算する */
function radial(n, r, f, e) {
  const g = new IcosahedronGeometry(1, n), p = g.attributes.position, m = g.attributes.normal, size = new Float32Array(p.count), known = new Map();
  const v = new Vector3(), a = new Vector3(), b = new Vector3(), q = new Vector3(), w = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const key = (Math.round(v.x * 1e4) + 1e4) * 4e8 + (Math.round(v.y * 1e4) + 1e4) * 2e4 + Math.round(v.z * 1e4) + 1e4;
    let k = known.get(key);
    if (!k) {
      a.set(-v.z, 0, v.x); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); a.normalize(); b.crossVectors(v, a);
      const d = f(v), at = (dir, o) => { o.copy(v).addScaledVector(dir, e).normalize(); return o.multiplyScalar(f(o)).addScaledVector(v, -d); };
      at(a, q); at(b, w); q.cross(w); if (q.dot(v) < 0) q.negate(); q.normalize();
      known.set(key, k = [d, q.x, q.y, q.z]);
    }
    size[i] = k[0]; m.setXYZ(i, k[1], k[2], k[3]); p.setXYZ(i, v.x * k[0] * r, v.y * k[0] * r, v.z * k[0] * r);
  }
  g.deleteAttribute('uv');
  return [g, size];
}

/** 丸いふくらみの集まり。向き v の表面までの距離を返す関数を作る */
function lumps(seed, n, low, high) {
  const L = [];
  for (let k = 0; k < n; k++) {
    const y = 1 - (2 * (k + 0.5)) / n, a = k * 2.39996 + seed, h = Math.sqrt(1 - y * y), at = 0.5 + hash(k, seed * 10 | 0, 1) * 0.12, r = low + hash(k, seed * 10 | 0, 2) * (high - low);
    L.push([Math.cos(a) * h * at, y * at, Math.sin(a) * h * at, r * r - at * at]);
  }
  return (v) => {
    let d = 0.74;
    for (const [x, y, z, k] of L) { const b = v.x * x + v.y * y + v.z * z, q = k + b * b; if (b <= 0 || q <= 0) continue; const t = b + Math.sqrt(q), h = Math.max(0, 0.05 - Math.abs(t - d)); d = Math.max(t, d) + h * h * 5; }
    return d;
  };
}

/** 葉や雲。丸いふくらみを集めた形。木の葉は、表面に葉を1枚ずつ付ける */
function blob(r, seed, leaf) {
  const lump = lumps(seed, leaf ? 22 : 15, leaf ? 0.36 : 0.4, leaf ? 0.46 : 0.56), rough = leaf ? 0.07 : 0.025;
  const f = (v) => lump(v) + (noise3(v.x * 7 + seed, v.y * 7, v.z * 7) - 0.5) * rough;
  const [g, size] = radial(level > 1 ? fit(leaf ? 8 : r < 1 || r > 1.4 && r < 2.1 ? 6 : 12) - 1 : fit(3), r, f, level > 1 ? 0.03 : 0.12), n = size.length, shade = new Float32Array(n), p = g.attributes.position, m = g.attributes.normal;
  for (let i = 0; i < n; i++) { const up = p.getY(i) / (r * size[i]); shade[i] = leaf ? 0.56 + 0.26 * (up * 0.5 + 0.5) + (size[i] - 0.92) * 1.5 : 0.84 + 0.16 * (up * 0.5 + 0.5) + (size[i] - 0.95) * 0.4; }      // 下側とへこみを暗くする
  g.userData.shade = shade;
  return leaf && FINE && level > 1 ? leaves(g, r, seed, f, shade) : g;
}

/** 葉を1枚ずつ、外向きに少し起こして付ける */
function leaves(g, r, seed, f, shade) {
  const n = Math.round((level === 3 ? 210 : 80) * r * r + 40), len = (level === 3 ? 0.4 : 0.56) * Math.min(1, 0.5 + r * 0.3), P = [], N = [], S = [];
  const v = new Vector3(), t = new Vector3(), s = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), tip = new Vector3(), u = new Vector3(), w = new Vector3();
  const put = (x, y, z, k) => {
    u.subVectors(y, x); w.subVectors(z, x); u.cross(w).normalize(); if (u.dot(v) < 0) { [y, z] = [z, y]; u.negate(); }
    u.addScaledVector(v, 1.3).normalize();
    for (const q of [x, y, z]) { P.push(q.x, q.y, q.z); N.push(u.x, u.y, u.z); S.push(q === tip ? k * 1.16 : q === a ? k * 0.8 : k); }
  };
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, q = i * 2.39996 + seed, h = Math.sqrt(1 - y * y), R = (k) => hash(i, seed * 10 | 0, k), turn = R(1) * 6.283, k = len * (0.7 + R(2) * 0.6);
    v.set(Math.cos(q) * h, y, Math.sin(q) * h);
    const d = f(v);
    t.set(-v.z, 0, v.x); if (t.lengthSq() < 1e-4) t.set(1, 0, 0); t.normalize(); s.crossVectors(v, t);
    t.multiplyScalar(Math.cos(turn)).addScaledVector(s, Math.sin(turn)); t.y -= 0.25;
    t.addScaledVector(v, 0.42 + R(3) * 0.4).normalize(); s.crossVectors(t, v).normalize();
    a.copy(v).multiplyScalar(d * r - 0.02);
    tip.copy(a).addScaledVector(t, k);
    b.copy(a).addScaledVector(t, k * 0.45).addScaledVector(v, k * 0.1); c.copy(b).addScaledVector(s, k * -0.3); b.addScaledVector(s, k * 0.3);
    const light = (0.64 + 0.26 * (y * 0.5 + 0.5) + (d - 0.92) * 1.4) * (0.88 + R(4) * 0.34);
    put(a, b, tip, light); put(a, c, tip, light * 0.93);
  }
  const join = (x, y) => { const o = new Float32Array(x.length + y.length); o.set(x); o.set(y, x.length); return o; }, o = new BufferGeometry();
  o.setAttribute('position', new BufferAttribute(join(g.attributes.position.array, P), 3)); o.setAttribute('normal', new BufferAttribute(join(g.attributes.normal.array, N), 3));
  o.userData.shade = join(shade, S);
  return o;
}

/** 丸いサボテン。縦のみぞを付ける */
const ribbed = (r) => { const f = (v) => 0.9 + 0.1 * Math.abs(Math.cos(Math.atan2(v.z, v.x) * 7)) ** 0.6 * Math.sqrt(Math.max(0, 1 - v.y * v.y)), [g, size] = radial(level > 1 ? fit(12) : fit(4), r, f, 0.03); g.userData.shade = size.map((d) => 0.5 + (d - 0.9) * 6); return g; };

/** 岩。球を何枚かの平面で切り落とす */
function stone(r, seed) {
  const cuts = [];
  for (let k = 0; k < 17; k++) cuts.push([new Vector3(hash(k, seed, 1) - 0.5, hash(k, seed, 2) - 0.5, hash(k, seed, 3) - 0.5).normalize(), 0.7 + hash(k, seed, 4) * 0.2]);
  const f = (v) => {
    let d = 1, near = 1;                                            // near = 2番目に近い面。角を少しだけ丸める
    for (const [n, at] of cuts) { const k = v.dot(n); if (k <= 0) continue; const t = at / k; if (t < d) { near = d; d = t; } else if (t < near) near = t; }
    const h = Math.max(0, 0.04 - (near - d));
    return (d - h * h * 5) * (0.97 + noise3(v.x * 5 + seed, v.y * 5, v.z * 5) * 0.05 + noise3(v.x * 16, v.y * 16 + seed, v.z * 16) * 0.018);
  };
  return radial(level > 1 ? fit(r < 0.45 ? 3 : r < 1 ? 5 : 9) - 1 : fit(r < 0.45 ? 2 : 3), r, f, level > 1 ? 0.025 : 0.1)[0];
}

/** とがった岩。円すいや円柱の面を、内側へ削る */
function crag(top, bottom, h, seed, depth = 0.2) {
  const g = new CylinderGeometry(top, bottom, h, fit(level > 1 ? 26 : 12), fit(level > 1 ? 14 : 5)).toNonIndexed(), p = g.attributes.position, big = Math.max(top, bottom);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), c = Math.cos(a) * 1.7, s = Math.sin(a) * 1.7;
    const k = 1 - depth * (Math.abs(noise3(c + seed, y / big * 0.8, s) * 2 - 1) * 1.2 + noise3(c * 3, y / big * 3 + seed, s * 3) * 0.4);
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** 角を丸めた箱 */
function softBox(w, h, d) {
  const s = [w / 2, h / 2, d / 2], b = Math.min(0.16, Math.min(w, h, d) * 0.16), pos = [], nor = [];
  const at = (axis, sign) => { const v = s.map((k, i) => sign[i] * (i === axis ? k : k - b)), n = [0, 0, 0]; n[axis] = sign[axis]; return [v, n]; };
  const tri = (A, B, C, out) => {
    const u = B[0].map((k, i) => k - A[0][i]), v = C[0].map((k, i) => k - A[0][i]);
    const f = (u[1] * v[2] - u[2] * v[1]) * out[0] + (u[2] * v[0] - u[0] * v[2]) * out[1] + (u[0] * v[1] - u[1] * v[0]) * out[2];
    for (const q of f > 0 ? [A, B, C] : [A, C, B]) { pos.push(...q[0]); nor.push(...q[1]); }
  };
  const quad = (A, B, C, D, out) => { tri(A, B, C, out); tri(A, C, D, out); };
  for (let a = 0; a < 3; a++) {
    const [u, v] = [(a + 1) % 3, (a + 2) % 3];
    for (const k of [-1, 1]) {
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => { const g = [0, 0, 0]; g[a] = k; g[u] = p; g[v] = q; return at(a, g); }), out = [0, 0, 0]; out[a] = k;
      quad(...c, out);
      for (const m of [-1, 1]) {                                    // a と u の面の間の角
        const g0 = [0, 0, 0]; g0[a] = k; g0[u] = m; g0[v] = -1; const g1 = [...g0]; g1[v] = 1;
        const o = [0, 0, 0]; o[a] = k; o[u] = m;
        quad(at(a, g0), at(a, g1), at(u, g1), at(u, g0), o);
      }
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const g = [x, y, z]; tri(at(0, g), at(1, g), at(2, g), g); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  return g;
}

/** もみの木の段。すそを波打たせる */
function skirt(r, h) {
  const g = new ConeGeometry(r, h, fit(level > 1 ? 40 : 14), fit(level > 1 ? 5 : 2)), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = 0.5 - p.getY(i) / h, a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.13 * t * Math.sin(a * 10) - 0.12 * Math.sin(t * Math.PI);
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, p.getY(i) + 0.1 * t * h * Math.sin(a * 10));
  }
  g.computeVertexNormals();
  return g;
}

const MAKERS = { BoxGeometry, ConeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry };
/** 作ったあとで変形された形は、そのまま使う */
function touched(geo) {
  const p = geo.attributes.position.array, q = new MAKERS[geo.type](...Object.values(geo.parameters)).attributes.position.array;
  for (let i = 0; i < p.length; i++) if (Math.abs(p[i] - q[i]) > 1e-4) return true;
  return false;
}
const sides = (n, arc = Math.PI * 2) => Math.max(1, Math.ceil(((level > 1 ? n : n * 0.45) * DENSE[level] * arc) / (Math.PI * 2)));

function refine(geo, green, pale) {
  const P = geo.parameters, seed = ++count * 7.31;
  if (!level || !P) return null;
  if (geo.type === 'IcosahedronGeometry') return P.detail === 2 ? ribbed(P.radius) : P.detail ? blob(P.radius, seed, !pale) : null;
  if (geo.type === 'DodecahedronGeometry') return light ? null : stone(P.radius, count);
  if (!MAKERS[geo.type] || touched(geo)) return null;
  if (geo.type === 'BoxGeometry') return level > 1 && !light && Math.min(P.width, P.height, P.depth) > 0.18 && P.widthSegments === 1 ? softBox(P.width, P.height, P.depth) : null;
  const small = P.radius < 0.12 ? 0.24 : P.radius < 0.3 ? 0.36 : P.radius < 0.8 ? 0.75 : 1;                     // 小さい物は、面を増やしても見えない
  if (geo.type === 'SphereGeometry') return new SphereGeometry(P.radius, sides(28 * small, P.phiLength), sides(34 * small, P.thetaLength), P.phiStart, P.phiLength, P.thetaStart, P.thetaLength);
  if (geo.type === 'TorusGeometry') return new TorusGeometry(P.radius, P.tube, sides(P.tube < 0.07 ? 4 : P.tube < 0.2 ? 6 : 12), sides(P.radius < 0.6 ? 22 : P.radius < 6 ? 44 : 64, P.arc), P.arc);
  const cone = geo.type === 'ConeGeometry', bottom = cone ? P.radius : P.radiusBottom, top = cone ? 0 : P.radiusTop, whole = P.thetaLength > 6.28, n = P.radialSegments;
  if (whole && n <= 4) return null;                                   // 四角い柱や屋根
  if (whole && cone && n <= 6 && bottom > 0.55 && !light) return crag(0, bottom, P.height, seed);
  if (whole && cone && n === 8 && green) return skirt(bottom, P.height);
  if (whole && !cone && n === 5 && bottom > 0.35) return null;        // 氷の結晶
  return new CylinderGeometry(top, bottom, P.height, sides(Math.max(bottom, top) < 0.07 ? 5 : Math.max(bottom, top) < 0.2 ? 9 : 30, P.thetaLength), 1, P.openEnded, P.thetaStart, P.thetaLength);
}

const col = new Color();
/** 形に色と位置をつける */
export function part(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  col.set(color);
  const fine = refine(geo, col.g > col.r * 1.2 && col.g > col.b * 1.1, !(col.g > col.r && col.g > col.b)), base = fine || geo;
  const g = base.index ? base.toNonIndexed() : base.clone();
  g.applyMatrix4(new Matrix4().compose(new Vector3(...pos), new Quaternion().setFromEuler(new Euler(...rot)), new Vector3(...scale)));
  if (!fine) g.computeVertexNormals();
  g.deleteAttribute('uv');
  const n = g.attributes.position.count, shade = !light && base.userData.shade, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const k = shade ? shade[i] : 1; c[i * 3] = col.r * k; c[i * 3 + 1] = col.g * k; c[i * 3 + 2] = col.b * k; }
  g.setAttribute('color', new BufferAttribute(c, 3));
  return g;
}

/** 雪山。尾根と谷を刻み、高い所と平らな所に雪をのせる */
export function mountain(r, h, rock, snow, pos, seed, line = 0.45) {
  const N = fit(level > 1 ? 120 : 48), M = fit(level > 1 ? 56 : 20), p = [], at = (i, j) => {
    const a = (i / N) * Math.PI * 2, t = j / M, c = Math.cos(a), s = Math.sin(a);
    const ridge = 1 - Math.abs(noise3(c * 2.3 + seed, t * 1.5, s * 2.3) * 2 - 1), fine = noise3(c * 6 + seed, t * 7, s * 6) * 0.7 + noise3(c * 15, t * 17 + seed, s * 15) * 0.3;
    const k = t * r * (0.74 + ridge * 0.3 + fine * 0.13 * t);
    return [pos[0] + c * k, pos[1] + h * (1 - t ** 0.82) + (fine - 0.5) * h * 0.05 * (1 - t), pos[2] + s * k];
  };
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); if (j) p.push(...a, ...b, ...c); p.push(...a, ...c, ...d); }
  const g = new BufferGeometry(), A = new BufferAttribute(new Float32Array(p), 3), C = new Float32Array(p.length), dark = new Color(rock), white = new Color(snow), o = new Color();
  g.setAttribute('position', A); g.computeVertexNormals();
  for (let i = 0; i < A.count; i += 3) {
    const y = (A.getY(i) + A.getY(i + 1) + A.getY(i + 2)) / 3 - pos[1], x = A.getX(i), z = A.getZ(i), up = g.attributes.normal.getY(i);
    const k = y / h + (noise3(x * 0.35, y * 0.2, z * 0.35) - 0.5) * 0.3 + (up - 0.55) * 0.5;
    o.copy(k > line ? white : dark).multiplyScalar(k > line ? 1 : 0.86 + noise3(x * 0.5, y * 0.9, z * 0.5) * 0.28);
    for (let j = 0; j < 3; j++) C.set([o.r, o.g, o.b], (i + j) * 3);
  }
  g.setAttribute('color', new BufferAttribute(C, 3));
  return g;
}
/** 山肌を流れる溶岩。まん中ほど明るく盛り上がり、うねりながら広がる。円すいの面(高さ top で半径 r0、1m下がるごとに slope 広がる)にそう */
export function lava(angle, width, top, bottom, r0, slope, seed) {
  const N = fit(level > 1 ? 44 : 14), M = fit(level > 1 ? 8 : 4), P = [], C = [], hot = new Color(0xffe27a), warm = new Color(0xff8a22), edge = new Color(0xc93410), o = new Color();
  const at = (i, j) => {
    const t = i / N, u = (j / M) * 2 - 1, y = top + (bottom - top) * t, flow = noise3(t * 9 + seed, seed, 0) - 0.5, w = width * (0.42 + t * 0.62) * (0.8 + noise3(seed, t * 13, u > 0 ? 3 : 8) * 0.5);
    const r = r0 + (top - y) * slope, dome = Math.sqrt(1 - u * u * 0.999), a = angle + flow * 0.2 * Math.min(1, t * 4) + (u * w) / r, k = r - 0.7 + dome * (1.5 + noise3(t * 30, u * 2, seed) * 0.5);
    return [Math.sin(a) * k, y + dome * 0.5, Math.cos(a) * k, dome * 0.75 + noise3(t * 26 + seed, u * 3, 1) * 0.45 - t * 0.25];
  };
  const put = (p) => { P.push(p[0], p[1], p[2]); const h = p[3]; o.copy(edge).lerp(warm, Math.min(1, Math.max(0, h * 2.2))).lerp(hot, Math.min(1, Math.max(0, h * 2.2 - 1.15))); C.push(o.r, o.g, o.b); };
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j); [a, d, c, a, c, b].forEach(put); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3));
  return g;
}
/** 火山の山肌など、大きな岩 */
export const cragPart = (top, bottom, h, color, pos, seed, depth) => { const g = crag(top, bottom, h, seed, level ? depth : 0); g.deleteAttribute('uv'); g.translate(...pos); col.set(color); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i += 3) { const P = g.attributes.position, k = 0.72 + noise3(P.getX(i) * 0.16, P.getY(i) * 0.5, P.getZ(i) * 0.16) * 0.5 + hash(i, 3, 5) * 0.08; for (let j = 0; j < 3; j++) c.set([col.r * k, col.g * k, col.b * k], (i + j) * 3); } g.setAttribute('color', new BufferAttribute(c, 3)); return g; };
