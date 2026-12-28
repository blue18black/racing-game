// コースの動く仕掛け(風車、コンテナ、コーヒーカップ、大岩など)の動きと当たり判定。見た目は gimmicksView.js。
// 位置はレースの時計だけで決まる。乱数を使わないので、オンラインでも全員の画面で同じ所にある。
// ぶつかった時の決まり(kind): 重くて危ない物(乗り物、船、鉄球、火など)= spin 回ってコインを落とす、
// 大岩や上から落ちてくる石 = flat つぶれる、羽根や遊具ややわらかい物 = push はね返るだけ。
// コースデータの書き方: gimmicks: [{ type, at: 点の番号, offset: 横位置, dir: 1か-1(左右の向き), phase: ずらす時間(秒) }]
import { CONFIG } from './config.js';

const mod = (a, n) => ((a % n) + n) % n;
const TAU = Math.PI * 2;
const ease = (t) => t * t * (3 - 2 * t);

/**
 * 大きさと速さ。form が動き方で、同じ動き方でも見た目(gimmicksView.js)と大きさが違う。
 * rotor=立って回る羽根 swing=ふりこ shuttle=行ったり来たり cups=回るカップ roll=転がって横切る cross=踏切や交差点
 * press=上から落ちる jet=ふき出す火 traffic=道を走る車 bolt=雷雲
 * R・L=長さ H=軸の高さ speed=回る速さや進む速さ half=[長さの半分, 幅の半分]
 */
export const SIZE = {
  mill: { form: 'rotor', R: 15.2, H: 16.2, blade: 1.3, speed: 0.42, from: 9, kind: 'push' },
  propeller: { form: 'rotor', R: 15.2, H: 16.2, blade: 1.3, speed: 0.5, from: 9, kind: 'push' },
  ship: { form: 'swing', L: 15, H: 17.4, swing: 1.0, speed: 0.85, half: 4.2, hull: 1.5, kind: 'spin' },
  anchor: { form: 'swing', L: 13.6, H: 16.4, swing: 0.95, speed: 0.9, half: 1.9, hull: 1.5, kind: 'spin' },
  axe: { form: 'swing', L: 13.4, H: 16, swing: 1.05, speed: 0.95, half: 2, hull: 1.5, kind: 'spin' },
  wreck: { form: 'swing', L: 13.6, H: 16.4, swing: 1.0, speed: 0.88, half: 0, hull: 2.2, kind: 'spin' },
  bell: { form: 'swing', L: 12.6, H: 16, swing: 0.9, speed: 0.88, half: 0.9, hull: 2.3, kind: 'spin' },
  container: { form: 'shuttle', half: [4.4, 1.9], tall: 3.75, lift: 0.25, go: 4.6, stop: 2.8, kind: 'spin' },
  forklift: { form: 'shuttle', half: [3.25, 1.4], tall: 3.4, go: 5.2, stop: 2.6, turn: true, kind: 'spin' },
  plow: { form: 'shuttle', half: [3.9, 1.9], tall: 3.7, go: 5.4, stop: 2.6, turn: true, kind: 'spin' },
  ice: { form: 'shuttle', half: [2.6, 2.2], tall: 3.4, go: 4.4, stop: 2.4, kind: 'spin' },
  statue: { form: 'shuttle', half: [2.3, 2], tall: 5.6, go: 4.8, stop: 2.8, kind: 'spin' },
  cups: { form: 'cups', orbit: 11.4, r: 3.3, tall: 3, speed: 0.3, count: 3, kind: 'push' },
  boulder: { form: 'roll', r: 2.1, speed: 7.5, count: 2, hop: 2.6, kind: 'flat' },
  lavaball: { form: 'roll', r: 2.1, speed: 7.5, count: 2, hop: 2.6, kind: 'flat' },
  hay: { form: 'roll', r: 1.7, speed: 6.5, count: 2, hop: 2.4, kind: 'push' },
  snowball: { form: 'roll', r: 2.2, speed: 7, count: 2, hop: 2.4, kind: 'push' },
  cheese: { form: 'roll', r: 1.9, speed: 7.2, count: 2, hop: 2.4, kind: 'push' },
  barrel: { form: 'roll', r: 1.5, speed: 7.2, count: 3, hop: 2.4, kind: 'push' },
  // cars: 先頭からの距離と長さの半分と高さ。cycle 秒ごとに1回来る。lead: 来る前に知らせる時間
  train: { form: 'cross', speed: 13, wide: 1.35, cycle: 11, lead: 2, kind: 'spin', cars: [[0, 2.9, 3.3], [5.3, 1.9, 2.4], [9.5, 1.9, 2.4]] },
  coastercar: { form: 'cross', speed: 16, wide: 1.35, cycle: 9.5, lead: 2, kind: 'spin', cars: [[0, 1.9, 2.5], [4.3, 1.8, 2.3], [8.4, 1.8, 2.3], [12.5, 1.8, 2.3]] },
  taxi: { form: 'cross', speed: 13, wide: 1.4, cycle: 11, lead: 2, kind: 'spin', cars: [[0, 2.5, 2.3], [12, 4.2, 3.5], [25, 2.5, 2.3]] },
  // warn: 出る前に知らせる時間(秒) turn: 出る順番(0〜1周期)。火は、道の左半分と右半分が交代で出るので、いつも片側は安全
  // bump: 火の穴の岩の大きさ。火が出ていない間は、乗りこえると小さく跳ね、ジャンプアクションができる
  // lanes: 道幅の半分に対する横位置。上がっている→ふるえる→落ちる→止まる→上がる
  pillar: { form: 'press', half: [2.6, 1.7], tall: 7, up: 8.2, cycle: 6.2, lanes: [-0.62, 0, 0.62], kind: 'flat' },
  iron: { form: 'press', half: [2.7, 1.7], tall: 3.2, up: 8.4, cycle: 6.2, lanes: [-0.62, 0, 0.62], kind: 'flat' },
  mallet: { form: 'press', half: [2.4, 1.7], tall: 3, up: 8, cycle: 6.2, lanes: [-0.62, 0, 0.62], kind: 'flat' },
  icicle: { form: 'press', r: 1.15, tall: 5, up: 9, cycle: 6.2, lanes: [-0.78, -0.4, 0, 0.4, 0.78], sink: true, kind: 'spin' },
  fire: { form: 'jet', r: 1.5, tall: 9, cycle: 8, on: 1.3, warn: 2, bump: 2.4, at: [[-6, -10.5], [-6, -4], [6, -10.5], [6, -4], [-6, 4], [-6, 10.5], [6, 4], [6, 10.5]], turn: [0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5], kind: 'spin' },
  truck: { form: 'traffic', speed: 13, half: [4.6, 1.6], tall: 4.1, run: 150, count: 3, lanes: [-5.5, 4], kind: 'spin' },
  cloud: { form: 'bolt', r: 2.3, tall: 9, go: 5.2, stop: 0.6, cycle: 5.4, on: 0.65, warn: 1.8, gap: 8, kind: 'spin' },
};
/** 道の外の、転がる物が出てくる所までの余り */
export const OUTSIDE = 9;

/** 行ったり来たり。端で少し止まる。[-1〜1 の位置, 速さ, 向き, 向きを変えている途中なら0〜1] */
export function shuttle(t, go, stop) {
  const half = go + stop, k = mod(t, half * 2), back = k >= half, u = k - (back ? half : 0), sign = back ? -1 : 1;
  if (u >= go) return [sign, 0, sign, (u - go) / stop];
  const p = u / go;
  return [sign * (ease(p) * 2 - 1), (sign * 12 * p * (1 - p)) / go, sign, 0];
}

/** 上から落ちる物。[高さ0〜1, 落ちている途中か, 落ちるまでの知らせ0〜1(0なら安全), 地面に消えていく0〜1] */
export function pressAt(g, t, i) {
  const Z = SIZE[g.type], u = mod(t + (i * Z.cycle * 2) / g.lanes.length, Z.cycle) / Z.cycle;
  if (u < 0.24) return [1, false, 0, 0];
  if (u < 0.56) return [1, false, (u - 0.24) / 0.32, 0];
  if (u < 0.61) return [1 - ((u - 0.56) / 0.05) ** 2, true, 1, 0];
  if (u < 0.72) return [0, false, 0, 0];
  if (u >= 0.92) return Z.sink ? [0, false, 0, 1] : [1, false, 0, 0];
  return Z.sink ? [0, false, 0, (u - 0.72) / 0.2] : [ease((u - 0.72) / 0.2), false, 0, 0];
}
/** ふき出す火や雷。[強さ0〜1, 出るまでの知らせ0〜1(0なら安全)] */
export function burst(g, t, i) {
  const Z = SIZE[g.type], u = mod(t + (Z.turn?.[i] ?? (i * 5) / 12) * Z.cycle, Z.cycle);
  return u < Z.on ? [Math.min(1, u / 0.12, (Z.on - u) / 0.25), false] : [0, Math.max(0, 1 - (Z.cycle - u) / Z.warn)];
}
/** 道を走る車 i 番の [道にそった位置, 横位置, 横への向き]。side の外から合流して、side の外へ出ていく */
export function truckAt(g, t, i) {
  const Z = SIZE[g.type], all = Z.run + 24, p = mod(t * Z.speed + (i * all) / Z.count, all) - 12, out = g.fence + 5.5, lane = Z.lanes[i % Z.lanes.length] * g.dir;
  const k = p < Z.run / 2 ? (p - 4) / 32 : (Z.run - 4 - p) / 32, e = Math.max(0, Math.min(1, k)), way = (6 * e * (1 - e) * (lane - g.dir * out)) / 32;
  return [p, g.dir * out + (lane - g.dir * out) * ease(e), p < Z.run / 2 ? way : -way];
}
/** 雷雲 k(-1か1)の横位置と速さ */
export const cloudAt = (g, t, k) => { const Z = SIZE[g.type], [p, v] = shuttle(t + (k > 0 ? 2.1 : 0), Z.go, Z.stop), far = g.hw - 3; return [g.dir * k * p * far, g.dir * k * v * far]; };

/** 形の一覧を作る。1つの形は { a: 道にそった位置, d: 横位置, y: 底の高さ, h: 高さ, va, vd: 速さ, r: 丸の半径 か half+rot: 箱, kind } */
const SHAPES = {
  rotor(g, t, put, Z) {
    for (let i = 0; i < 4; i++) {
      const a = Z.speed * t + (i * TAU) / 4, s = Math.sin(a), c = Math.cos(a);
      if (c < 0.4) continue;
      for (let k = 0; k <= 4; k++) { const q = Z.from + ((Z.R - Z.blade - Z.from) * k) / 4; put({ a: 0, d: g.d + g.dir * s * q, y: Z.H - c * q - Z.blade, h: Z.blade * 2, r: Z.blade, va: 0, vd: g.dir * c * q * Z.speed, kind: Z.kind }); }
    }
  },
  swing(g, t, put, Z) {
    const a = Z.swing * Math.sin(Z.speed * t), w = Z.swing * Z.speed * Math.cos(Z.speed * t), s = Math.sin(a), c = Math.cos(a);
    for (const k of Z.half ? [-1, -0.5, 0, 0.5, 1] : [0]) { const u = k * Z.half; put({ a: 0, d: g.d + g.dir * (s * Z.L + c * u), y: Z.H - c * Z.L + s * u - Z.hull + (g.type === 'ship' ? Math.abs(u) * 0.12 : 0), h: Z.hull * 2, r: Z.hull, va: 0, vd: g.dir * w * c * Z.L, kind: Z.kind }); }
  },
  shuttle(g, t, put, Z) {
    const [p, v, sign, turn] = shuttle(t, Z.go, Z.stop), far = Z.turn ? g.fence - Z.half[0] - 1.2 : g.hw - Z.half[0] + 2.4;
    put({ a: 0, d: g.dir * p * far, y: Z.lift || 0, h: Z.tall, half: Z.half, rot: Z.turn ? turn * Math.PI : 0, side: sign * g.dir, va: 0, vd: g.dir * v * far, kind: Z.kind });
  },
  cups(g, t, put, Z) {
    for (let i = 0; i < Z.count; i++) {
      const a = Z.speed * t + (i * TAU) / Z.count, s = Math.sin(a), c = Math.cos(a), v = Z.orbit * Z.speed;
      put({ a: c * Z.orbit, d: g.d + g.dir * s * Z.orbit, y: 0, h: Z.tall, r: Z.r, va: -s * v, vd: g.dir * c * v, kind: Z.kind });
    }
  },
  /** 柵を飛びこえて、道を横切って転がる物。道の上では低く、柵の所で高くはねる */
  roll(g, t, put, Z) {
    const end = g.fence + OUTSIDE, gap = (end * 2) / Z.count, step = (g.fence * 2) / 3;
    for (let i = 0; i < Z.count; i++) {
      const p = mod(t * Z.speed + i * gap, end * 2) - end, high = Math.abs(p) > step ? Z.hop : 0.25;
      put({ a: 0, d: g.dir * p, y: high * Math.abs(Math.sin((p * Math.PI) / step)), h: Z.r * 2, r: Z.r, va: 0, vd: g.dir * Z.speed, kind: Z.kind });
    }
  },
  cross(g, t, put, Z) {
    const p = trainAt(g, t);
    for (const [back, long, tall] of Z.cars) if (Math.abs(p - back) < g.fence + 5) put({ a: 0, d: g.dir * (p - back), y: 0, h: tall, half: [long, Z.wide], rot: 0, va: 0, vd: g.dir * Z.speed, kind: Z.kind });
  },
  press(g, t, put, Z) {
    g.lanes.forEach((q, i) => {
      const [up, fall, , gone] = pressAt(g, t, i);
      if (up > 0.6 || gone > 0.5) return;
      put({ a: 0, d: q * g.hw, y: gone ? -gone * Z.tall : up * Z.up, h: Z.tall, ...(Z.half ? { half: Z.half, rot: 0 } : { r: Z.r }), va: 0, vd: 0, crush: fall, kind: fall ? Z.kind : 'push' });      // 落ちてくる時だけ危ない。止まっている間は壁と同じ
    });
  },
  jet(g, t, put, Z) { Z.at.forEach(([a, d], i) => { const [on] = burst(g, t, i); if (on > 0.35) put({ a, d: g.dir * d, y: 0, h: Z.tall * on, r: Z.r, va: 0, vd: 0, soft: true, kind: Z.kind }); }); },
  traffic(g, t, put, Z) {
    for (let i = 0; i < Z.count; i++) { const [a, d, way] = truckAt(g, t, i); put({ a, d, y: 0, h: Z.tall, half: Z.half, rot: Math.PI / 2 - Math.atan(way), way, va: Z.speed, vd: way * Z.speed, kind: Z.kind }); }
  },
  bolt(g, t, put, Z) {
    for (const k of [-1, 1]) { const [on] = burst(g, t, k > 0 ? 1 : 0), [d, vd] = cloudAt(g, t, k); if (on > 0.35) put({ a: (k * Z.gap) / 2, d, y: 0, h: Z.tall, r: Z.r, va: 0, vd, soft: true, kind: Z.kind }); }
  },
};
/** 列車の先頭の横位置。左右のトンネルの間を走る */
export const trainAt = (g, t) => (mod(t, SIZE[g.type].cycle) - SIZE[g.type].lead) * SIZE[g.type].speed - g.fence - 6;
/** 踏切が鳴っているか */
export const ringing = (g, t) => trainAt(g, t) < g.fence + SIZE[g.type].cars.at(-1)[0] + 2.5;

export class Gimmicks {
  constructor(track) {
    this.track = track; this.time = 0;
    this.list = (track.def.gimmicks || []).map((o) => {
      const s = track.sAt(o.at), p = track.pointAt(s), Z = SIZE[o.type], lane = o.lane ? (o.lane === 'L' ? -1 : 1) : 0, q = track.laneAt(s, lane);      // lane: 分かれ道の片方だけに置く
      const reach = ({ cups: Z.orbit + Z.r, jet: 11, traffic: Z.run + 12, bolt: Z.gap / 2 + 3 }[Z.form] ?? Z.half?.[1] ?? Z.r ?? Z.blade ?? 2) + 6;
      return { type: o.type, form: Z.form, s, x: p.x, z: p.z, d: (o.offset || 0) * CONFIG.course.widthScale, dir: o.dir || 1, look: o.look, phase: o.phase || 0, lane, c: q.c, hw: q.b, lanes: lane ? [-0.5, 0.5] : Z.lanes, fence: lane ? q.b + 1.2 : p.hw + Math.min(track.shL[p.i], track.shR[p.i]), reach, live: [] };
    });
    for (const g of this.list) g.bumps = SIZE[g.type].bump ? SIZE[g.type].at.map(([a, d]) => track.pointAt(g.s + a, g.c + g.dir * d)) : [];
    this.update(0);
  }

  /** 車 k の前 far メートルまでに、乗りこえられる岩があるか */
  bumpAhead(k, far) {
    const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
    return this.list.some((g) => g.bumps.some((p) => {
      const dx = p.x - k.x, dz = p.z - k.z, along = dx * fx + dz * fz;
      return along > 0 && along < far + SIZE[g.type].bump && Math.abs(dx * fz - dz * fx) < SIZE[g.type].bump && Math.abs(p.y - k.y) < 2;
    }));
  }

  update(time) { this.time = time; for (const g of this.list) this.shapes(g, time, g.live); }

  /** 時刻 time の形を、画面の座標つきで返す */
  shapes(g, time, out = []) {
    out.length = 0;
    SHAPES[g.form](g, time + g.phase, (o) => {
      o.d += g.c;
      const p = this.track.pointAt(g.s + o.a, o.d), tx = Math.sin(p.yaw), tz = Math.cos(p.yaw);
      o.x = p.x; o.z = p.z; o.ground = p.y; o.y += p.y; o.yaw = p.yaw;
      o.vx = tx * o.va - tz * o.vd; o.vz = tz * o.va + tx * o.vd;
      out.push(o);
    }, SIZE[g.type]);
    return out;
  }

  /** スタートからの距離 s の近くで、今ある形を順番に渡す */
  near(s, extra, visit) {
    for (const g of this.list) {
      const a = mod(s - g.s + this.track.length / 2, this.track.length) - this.track.length / 2;
      if (Math.abs(a) < g.reach + extra) for (const o of g.live) visit(o, g);
    }
  }

  /** 道を走る車のうち、追いつく物の横の範囲 */
  _trucks(g, ahead, v, wide) {
    const out = [], Z = SIZE[g.type];
    for (const o of g.live) {
      const da = o.a + ahead;                                   // CPU の車から見て何m先か
      if (da < -Z.half[0] - 4 || da > 48) continue;
      const w = Math.max(0, da - Z.half[0]) / Math.max(4, v - Z.speed);
      for (const more of [0, 0.5]) { const d = this.shapes(g, this.time + Math.min(2.5, w + more), []).reduce((b, q) => (Math.abs(q.a - o.a - Z.speed * w) < Math.abs(b.a - o.a - Z.speed * w) ? q : b)).d; out.push([d - Z.half[1] - wide - 0.4, d + Z.half[1] + wide + 0.4]); }
    }
    return out;
  }

  /** CPU用。速さ v で走ると、この先の仕掛けに着く時に、ふさがっている横の範囲 [[左, 右], …]。wide は車の幅の半分と余裕 */
  blocked(g, ahead, v, wide) {
    if (g.form === 'traffic') return this._trucks(g, ahead, v, wide);
    const Z = SIZE[g.type], out = [], span = g.form === 'jet' ? [-6, 6] : g.form === 'bolt' ? [-Z.gap / 2, Z.gap / 2] : g.type === 'cups' ? [-1, -0.5, 0, 0.5, 1].map((k) => k * SIZE.cups.orbit) : [0];
    for (const a of span) for (const more of [-0.18, 0, 0.18]) for (const o of this.shapes(g, this.time + Math.max(0, ahead + a) / v + more, [])) {
      if (Math.abs(o.a - a) > 5 || o.y - o.ground > 2.6) continue;
      const r = (o.half ? o.half[0] : o.r) + wide;
      out.push([o.d - r, o.d + r]);
    }
    return out;
  }
}

/** 車体の箱(k)と形(o)の重なり。{ nx, nz: 車から形への向き, over: 深さ } か null */
export function overlap(k, o) {
  if (o.y > k.y + k.tall || o.y + o.h < k.y) return null;
  const dx = o.x - k.x, dz = o.z - k.z, fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
  if (!o.half) {
    const along = dx * fx + dz * fz, across = dx * fz - dz * fx, a = along - Math.max(-k.halfL, Math.min(k.halfL, along)), c = across - Math.max(-k.halfW, Math.min(k.halfW, across)), gap = Math.hypot(a, c);
    let na, nc, over;
    if (gap >= o.r) return null;
    if (gap > 1e-4) { na = a / gap; nc = c / gap; over = o.r - gap; } else { na = 0; nc = Math.sign(across) || 1; over = k.halfW - Math.abs(across) + o.r; }
    return { nx: fx * na + fz * nc, nz: fz * na - fx * nc, over };
  }
  // 箱どうし。重なりが一番浅い向きを探す。o の長い方(half[0])は道を横切る向き
  const [ux, uz, vx, vz] = boxAxes(o), spreadK = (x, z) => k.halfL * Math.abs(fx * x + fz * z) + k.halfW * Math.abs(fz * x - fx * z), spreadO = (x, z) => o.half[0] * Math.abs(ux * x + uz * z) + o.half[1] * Math.abs(vx * x + vz * z);
  let best = null;
  for (const [x, z] of [[fx, fz], [fz, -fx], [ux, uz], [vx, vz]]) {
    const gap = dx * x + dz * z, over = spreadK(x, z) + spreadO(x, z) - Math.abs(gap), sign = gap < 0 ? -1 : 1;
    if (over <= 0) return null;
    if (!best || over < best.over) best = { nx: x * sign, nz: z * sign, over };
  }
  return best;
}
function boxAxes(o) { const a = o.yaw - Math.PI / 2 + (o.rot || 0), x = Math.sin(a), z = Math.cos(a); return [x, z, z, -x]; }

/** 点(こうらなど)と形の重なり */
export const touch = (x, y, z, r, o) => overlap({ x, y, z, yaw: o.yaw + (o.rot || 0), tall: r * 2, halfW: r * 0.7, halfL: r * 0.7 }, o);
