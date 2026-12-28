// コースデータから中心線を作り、「今どこを走っているか」「地面の高さ」を答える。
// 描画には依存しない(見た目は trackMesh.js)。
import { CatmullRomCurve3, Vector3 } from 'three';
import { CONFIG } from './config.js';
import { Gimmicks } from './gimmicks.js';

export const EDGE_WALL = 0;
export const EDGE_DROP = 1;
export const CURB_WIDTH = 0.8;
export const ISLAND_EDGE = 1.2;                 // 分かれ道の間の島で、路面の端から柵までの幅
export const NOSE = 2.6;                        // 島がこの幅になった所から柵を立てる。その先に丸いクッションを置く
const CUSHION = 1.1;
const FAIR = new Set(['box', 'coin']);          // 分かれ道の両方に、必ず同じだけ置く物
export const GATE_AFTER = 8, GATE_OUT = 1.7;     // 入口の門。島の先からの距離と、路面の端から柱までの幅
export const CUSHION_BACK = 0.6;               // 柵の始まりより、少し手前に置く

const SPACING = 2;                       // 中心線のサンプル間隔(m)
const mod = (a, n) => ((a % n) + n) % n;
const smooth = (t) => t * t * (3 - 2 * t);

/** 道をまたぐ大きな飾りの柱 [横, 前後, 半径]。形は props.js と同じ。神殿は、2本の柱のすき間に車の鼻がはまらないよう、間も埋める */
const COLUMNS = {
  portico: [-21, -19.5, -18, 18, 19.5, 21].flatMap((x) => [-2.2, 0, 2.2].map((z) => [x, z, 1.15])),
  castlegate: [[-25, 0, 5], [25, 0, 5]],
  pylon: [[-17.5, 0, 1.75], [17.5, 0, 1.75]],
  arch: [[-21, 0, 1.6], [21, 0, 1.6]],
};
/** 橋の縁に立つ柱の、太さ(半径)と高さ */
export const POST = { radius: 0.95, tall: 9.4 };

export class Track {
  constructor(def) {
    this.def = def;
    this.warnings = [];
    this._sampleCenterline();
    this._buildForks();
    this._buildEdges();
    this._buildGimmicks();
    this.gimmicks = new Gimmicks(this);            // 動く仕掛け
    this._buildSolids();
    this._validate();
  }

  // ---------- 作成 ----------
  _sampleCenterline() {
    const pts = this.def.points;
    const n = pts.length;
    const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(p[0], p[2] || 0, p[1])), true, 'centripetal');

    // 細かく刻んで長さを測り、等間隔に取り直す
    const FINE = 60;
    const fine = [];
    let len = 0;
    for (let i = 0; i <= n * FINE; i++) {
      const p = curve.getPoint((i / (n * FINE)) % 1);
      if (i > 0) len += Math.hypot(p.x - fine[i - 1].p.x, p.z - fine[i - 1].p.z);
      fine.push({ p, len });
    }
    this.length = len;
    const count = (this.count = Math.round(len / SPACING));
    this.ds = len / count;

    const f = () => new Float32Array(count);
    Object.assign(this, { px: f(), py: f(), pz: f(), tx: f(), tz: f(), rx: f(), rz: f(), hw: f(), curve: f(), u: f() });

    let k = 0;
    for (let i = 0; i < count; i++) {
      const target = i * this.ds;
      while (fine[k + 1].len < target) k++;
      const a = fine[k], b = fine[k + 1];
      const t = (target - a.len) / Math.max(1e-6, b.len - a.len);
      this.px[i] = a.p.x + (b.p.x - a.p.x) * t;
      this.py[i] = a.p.y + (b.p.y - a.p.y) * t;
      this.pz[i] = a.p.z + (b.p.z - a.p.z) * t;
      const u = (k + t) / FINE;
      this.u[i] = u;
      const c = Math.floor(u) % n;
      const w0 = pts[c][3] || 16, w1 = pts[(c + 1) % n][3] || 16;
      this.hw[i] = (w0 + (w1 - w0) * smooth(u - Math.floor(u))) / 2 * CONFIG.course.widthScale;
    }
    for (let i = 0; i < count; i++) {
      const a = mod(i - 1, count), b = (i + 1) % count;
      const dx = this.px[b] - this.px[a], dz = this.pz[b] - this.pz[a];
      const l = Math.hypot(dx, dz);
      this.tx[i] = dx / l; this.tz[i] = dz / l;
      this.rx[i] = -dz / l; this.rz[i] = dx / l;      // 右方向
    }
    // 曲がり具合。プラスが右カーブ
    for (let i = 0; i < count; i++) {
      const a = mod(i - 2, count), b = (i + 2) % count;
      this.curve[i] = ((this.tx[b] - this.tx[a]) * this.rx[i] + (this.tz[b] - this.tz[a]) * this.rz[i]) / (4 * this.ds);
    }
  }

  /**
   * 分かれ道。道をふくらませて、真ん中に島を置く。中心線は1本のままなので、順位やオンラインの計算は変わらない。
   * forks: [{ from, to: 点の番号, gap: 島の幅(m), L, R: { width: 道の幅(m), up: 高さ(m), jump: 出口が段差でジャンプになる, sign: 看板の絵 },
   *     dash, ramp: ダッシュ板、ジャンプ台の場所の一覧(0=入口 1=出口) },
   *   box, coin: アイテムの箱とコインの場所の一覧。左右の道の両方に同じだけ置く。不公平にならないよう、片方だけには置けない
   *   cpu: CPUが左を選ぶ割合, hole: 島のかわりに穴, decor: [{ type, every, scale }] 島に置く飾り }]
   */
  _buildForks() {
    const { count, ds } = this, f = () => new Float32Array(count);
    Object.assign(this, { fork: new Int8Array(count).fill(-1), il: f(), ir: f(), upL: f(), upR: f(), lip: f() });
    this.forks = (this.def.forks || []).map((o, n) => {
      const s = this.sAt(o.from), len = mod(this.sAt(o.to) - s, this.length), E = Math.min(o.ease || 50, len * 0.4), wide = (o.L.width + o.R.width + o.gap) / 2;
      const first = Math.floor(s / ds) - 1, total = Math.ceil(len / ds) + 2, open = (g) => { let k = 0; while (k < total && this.ir[mod(first + k, count)] - this.il[mod(first + k, count)] < g) k++; return k; };
      for (let k = 0; k <= total; k++) {
        const i = mod(first + k, count), a = k * ds - ds, e = smooth(Math.min(1, Math.max(0, Math.min(a, len - a) / E))), h0 = this.hw[i], part = (w) => (2 * h0 * w) / (o.L.width + o.R.width);
        this.fork[i] = n;
        this.hw[i] = h0 + (wide - h0) * e;
        this.il[i] = -this.hw[i] + part(o.L.width) + (o.L.width - part(o.L.width)) * e;
        this.ir[i] = this.hw[i] - part(o.R.width) - (o.R.width - part(o.R.width)) * e;
      }
      const nose = open(NOSE), top = open(4);                       // 島の先。柵が始まる所と、門を立てる所
      for (const [side, up, w] of [[o.L, this.upL, -1], [o.R, this.upR, 1]]) {
        if (!side.up) continue;
        const rise = Math.max(26, Math.abs(side.up) * 7) / ds, from = top + 3, to = side.jump ? total - Math.round((E + 30) / ds) : total - top - 3;
        for (let k = from; k <= to; k++) {
          const i = mod(first + k, count);
          up[i] = side.up * smooth(Math.min(1, (k - from) / rise)) * (side.jump ? 1 : smooth(Math.min(1, (to - k) / rise)));
          if (side.jump && to - k < 5) this.lip[i] = w;
        }
      }
      return { box: [0.4], coin: [0.26, 0.6], ...o, n, s, len, ease: E, nose: mod(first + nose, count), top: mod(first + top, count), end: mod(first + total - nose, count) };
    });
  }

  /** 分かれ道の、サンプル i の横位置 d の高さ(中心線から) */
  upAt(i, d) {
    if (this.fork[i] < 0) return 0;
    const a = this.upL[i], b = this.upR[i];
    if (!a && !b) return 0;
    const ins = Math.min(ISLAND_EDGE, (this.ir[i] - this.il[i]) / 2), l = this.il[i] + ins, r = this.ir[i] - ins;
    return d <= l ? a : d >= r ? b : a + ((b - a) * (d - l)) / (r - l);
  }

  /** 距離 s で、side(-1=左 1=右 0=分かれていない道)の道の、真ん中の横位置 c と幅の半分 b */
  laneAt(s, side, out = {}) {
    const i = Math.round(mod(s, this.length) / this.ds) % this.count, h = this.hw[i];
    if (!side || this.fork[i] < 0) { out.c = 0; out.b = h; return out; }
    out.b = (side < 0 ? this.il[i] + h : h - this.ir[i]) / 2;
    out.c = side * (h - out.b);
    return out;
  }

  /** s の先 far メートル以内に始まるか、今いる分かれ道 */
  forkNear(s, far) { return this.forks.find((f) => { const a = mod(f.s - s, this.length); return a < far || this.length - a < f.len; }); }

  /** 横位置の表 a の、道にそった傾き(1m進むと何m横へ動くか) */
  _slope(a, i) { return (a[(i + 1) % this.count] - a[mod(i - 1, this.count)]) / (2 * this.ds); }
  /** 外側の柵の傾き。分かれ道の中だけ */
  outerSlope(i, side) { return this.fork[i] < 0 ? 0 : side * (this._slope(this.hw, i) + this._slope(side < 0 ? this.shL : this.shR, i)); }

  /** 島の柵へのめり込み。extent は車体の半分の幅。{ over: 深さ, dir: 島へ向かう横の向き, slope: 柵の傾き } か null */
  islandHit(l, extent, out = {}) {
    if (!l.gap) return null;
    if (l.gap < NOSE) return null;                                 // 柵のない所では何もしない。島の先はクッション(posts)に当たる
    const a = l.il + ISLAND_EDGE, b = l.ir - ISLAND_EDGE;
    out.dir = l.d < (a + b) / 2 ? 1 : -1;
    out.over = extent + (out.dir > 0 ? l.d - a : b - l.d);
    out.slope = this._slope(out.dir > 0 ? this.il : this.ir, l.i);
    return out.over > 0 ? out : null;
  }

  /** 置く物の一覧 [{ s, d, lane, room: 道の幅, o: データ }]。分かれ道の中は、コース全体の一覧のかわりに、左右の道に書いた物を置く */
  spots(list, key) {
    const k = CONFIG.course.widthScale;
    const main = (list || []).map((o) => ({ o, s: this.sAt(o.at), d: (o.offset || 0) * k, lane: 0 })).filter((v) => !this.forks.some((f) => mod(v.s - f.s + 6, this.length) < f.len + 6));
    const side = this.forks.flatMap((f) => [[f.L, -1], [f.R, 1]].flatMap(([o, lane]) => (FAIR.has(key) ? f[key] : o[key] || []).map((t) => { const s = mod(f.s + f.len * t, this.length); return { o: key === 'box' ? { count: 3 } : {}, s, d: this.laneAt(s, lane).c, lane }; })));
    return [...main, ...side].map((v) => ({ ...v, room: this.laneAt(v.s, v.lane).b * 2 }));
  }

  _buildEdges() {
    const { def, count } = this;
    const make = (side) => {
      const type = new Uint8Array(count);
      const width = new Float32Array(count).fill(def.shoulder ?? 6);
      const hit = (r, i) => (r.side === 'both' || !r.side || r.side === side) && this.inRange(this.u[i], r.from, r.to);
      for (let i = 0; i < count; i++) {
        for (const r of def.shoulders || []) if (hit(r, i)) width[i] = r.width;
        for (const r of def.edges || []) if (hit(r, i)) type[i] = r.type === 'drop' ? EDGE_DROP : EDGE_WALL;
        if (this.fork[i] >= 0) type[i] = EDGE_WALL;                 // 分かれ道では、どちらの道からも落ちない
        // 急カーブの内側は、面が裏返らない幅までに抑える
        const c = side === 'R' ? this.curve[i] : -this.curve[i];
        if (c > 0) width[i] = Math.min(width[i], Math.max(CURB_WIDTH + 0.4, 0.8 / c - this.hw[i]));
      }
      // 幅の変化をなめらかに(狭い側を優先)
      const R = 5;
      const min = width.map((_, i) => {
        let m = Infinity;
        for (let j = -R; j <= R; j++) m = Math.min(m, width[mod(i + j, count)]);
        return m;
      });
      const out = min.map((_, i) => {
        let s = 0;
        for (let j = -R; j <= R; j++) s += min[mod(i + j, count)];
        return s / (2 * R + 1);
      });
      return { type, width: out };
    };
    const L = make('L'), R = make('R');
    this.edgeL = L.type; this.shL = L.width;
    this.edgeR = R.type; this.shR = R.width;
    this.bridge = Uint8Array.from({ length: count }, (_, i) => (def.bridges || []).some((r) => this.inRange(this.u[i], r.from, r.to)));     // 橋。下に地面を作らない
  }

  _buildGimmicks() {
    const k = CONFIG.course.widthScale;
    this.dashPanels = this.spots(this.def.dashPanels, 'dash').map(({ o: p, s, d, room }) => ({ s, d, length: p.length || 5, width: Math.min((p.width || 5) * k, room * 0.7) }));
    this.ramps = this.spots(this.def.ramps, 'ramp').map(({ o: p, s, d, room }) => ({ s, d, length: p.length || 8, width: Math.min((p.width || 10) * k, room * 0.86), height: p.height || 1.8 }));
    // 橋の縁に立つ柱。ぶつかる。立てる場所は trackMesh.js の placeProps と同じ
    this.posts = [];
    for (const f of this.forks) for (const [i, turn] of [[f.nose, -1], [f.end, 1]]) { const q = this.pointAt(i * this.ds + turn * CUSHION_BACK, (this.il[i] + this.ir[i]) / 2); this.posts.push({ x: q.x, y: q.base, z: q.z, r: CUSHION, slip: true }); }      // 島の先のクッション
    for (const d of (this.def.decor || []).filter((v) => v.onRoad)) {
      const from = this.sAt(d.from), n = this.def.points.length;
      let len = this.sAt(d.to) - from;
      if (d.to - d.from >= n) len = this.length; else if (len <= 0) len += this.length;
      for (const side of [-1, 1]) {
        if ((d.side === 'L' && side > 0) || (d.side === 'R' && side < 0)) continue;
        for (let s = 0; s < len; s += d.every) {
          const p = this.pointAt(from + s), q = this.pointAt(from + s, side * (p.hw + (side < 0 ? this.shL : this.shR)[p.i] + d.dist[0]));
          this.posts.push({ x: q.x, y: q.y, z: q.z });
        }
      }
    }
  }

  /** 柱と段差。柱は、柵の内側にはみ出している物だけ */
  _buildSolids() {
    const add = (x, z, r, hint) => {
      const l = this.locate(x, z, hint ?? this.nearest(x, z).i);
      if (Math.abs(l.d) - r < l.limit) this.posts.push({ x, y: l.y, z, r, s: l.s, d: l.d, solid: true });
    };
    const beside = (s, d, r) => { const p = this.pointAt(s, d); add(p.x, p.z, r, p.i); };
    for (const p of this.def.props || []) for (const [x, z, r] of COLUMNS[p.type] || []) { const k = p.scale || 1, c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0); add(p.x + (x * c + z * s) * k, p.z + (z * c - x * s) * k, r * k); }
    for (const e of [-1, 1]) beside(0, e * (this.hw[0] + 2.2), 0.95);                                                     // スタートの門
    for (const f of this.forks) for (const e of [-1, 1]) { const s = f.top * this.ds + GATE_AFTER, q = this.laneAt(s, e); beside(s, q.c + e * (q.b + GATE_OUT), 0.5); }      // 分かれ道の門の、外側の柱
    for (const g of this.gimmicks.list) {
      if (g.form === 'cross') for (const e of [-1, 1]) beside(g.s - 5.4, e * (g.hw + 1.1), 0.4);                           // 踏切や信号の柱
      if (g.form === 'press' && g.lane) beside(g.s, g.c + g.lane * (g.fence + 1.7), 1.6);                                  // 片方の道の仕掛けの台
    }
    // 段差。ジャンプ台の裏と横、高い道の出口。下から来た車は壁にぶつかる
    this.ledges = [];
    const box = (s0, s1, d, wide, height, low) => { const p = this.pointAt((s0 + s1) / 2, d), y = this.pointAt(low, d).base; this.ledges.push({ s0, s1, d, wide, height, x: p.x, z: p.z, yaw: p.yaw, y: y - 1, h: height + 0.7, half: [wide, (s1 - s0) / 2], rot: 0 }); return this.ledges.at(-1); };
    for (const r of this.ramps) if (r.height > 0.8) box(r.s + (r.length * 0.7) / r.height, r.s + r.length, r.d, r.width / 2, r.height, r.s + r.length + 0.1).ramp = r;
    for (const f of this.forks) for (const e of [-1, 1]) for (let i = 0; i < this.count; i++) {
      const up = e < 0 ? this.upL : this.upR, j = (i + 1) % this.count;
      if (this.fork[i] === f.n && this.lip[i] === e && this.lip[j] !== e) { const s = (i + 1) * this.ds, q = this.laneAt(s, e); box(s - 4, s, q.c, q.b + 6, up[i], s + 0.1); }
    }
  }

  /** 段差の、下から来た車が当たる物を順に渡す。上を走っているか、飛びこえている車には渡さない */
  ledgesNear(l, y, visit) {
    for (const o of this.ledges) {
      const a = mod(l.s - o.s1 + this.length / 2, this.length) - this.length / 2, long = o.s1 - o.s0;
      if (a > 8 || a < -long - 8) continue;
      const top = o.ramp ? o.height * Math.min(1, Math.max(0, (a + o.ramp.length) / o.ramp.length)) : a > -this.ds ? o.height : -9;
      if (y < (o.ramp ? l.y - l.ramp + top - 0.45 : o.y + top)) visit(o);          // 台の高さは、その場の地面から測る(坂道の台もあるため)
    }
  }

  _validate() {
    const { count, warnings } = this;
    let tight = 0;
    for (let i = 0; i < count; i++) if (Math.abs(this.curve[i]) * (this.hw[i] + CURB_WIDTH) > 0.95) tight++;
    if (tight) warnings.push(`カーブが急すぎて路面が重なる場所があります(${tight}か所)`);
    // 離れた区間どうしの重なり。高さが十分違えば立体交差として許可
    const skip = Math.ceil(70 / this.ds);
    for (let i = 0; i < count; i += 3) {
      for (let j = i + skip; j < count; j += 3) {
        if (count - j + i < skip || Math.abs(this.py[i] - this.py[j]) > 6) continue;
        const need = this.hw[i] + this.hw[j] + Math.max(this.shL[i], this.shR[i]) + Math.max(this.shL[j], this.shR[j]);
        if (Math.hypot(this.px[i] - this.px[j], this.pz[i] - this.pz[j]) < need) {
          warnings.push(`点${this.u[i].toFixed(1)} と 点${this.u[j].toFixed(1)} の道が近すぎます`);
          i += 15; break;
        }
      }
    }
    for (const w of warnings) console.warn(`[コース ${this.def.id}] ${w}`);
  }

  // ---------- 問い合わせ ----------
  inRange(u, from, to) {
    return from <= to ? u >= from && u < to : u >= from || u < to;
  }

  /** 点の番号(小数可)→ スタートからの距離 */
  sAt(at) {
    const n = this.def.points.length;
    const u = mod(at, n);
    let lo = 0, hi = this.count - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.u[m] <= u) lo = m; else hi = m - 1; }
    const next = lo + 1 < this.count ? this.u[lo + 1] : n;
    return (lo + (u - this.u[lo]) / Math.max(1e-6, next - this.u[lo])) * this.ds;
  }

  /** (x, z) から reach + 柱の太さ の近さにある柱を順に渡す */
  postsNear(x, y, z, reach, visit) {
    for (const p of this.posts) { const far = reach + (p.r || POST.radius); if (Math.abs(p.x - x) < far && Math.abs(p.z - z) < far && y > p.y - 1.5 && y < p.y + POST.tall) visit(p); }
  }

  /** 距離s・横位置d の座標と向き */
  pointAt(s, d = 0, out = {}) {
    const f = mod(s, this.length) / this.ds;
    const i = Math.floor(f) % this.count, j = (i + 1) % this.count, t = f - Math.floor(f);
    const L = (a) => a[i] + (a[j] - a[i]) * t;
    out.x = L(this.px) + L(this.rx) * d;
    out.z = L(this.pz) + L(this.rz) * d;
    out.base = L(this.py) + this.upAt(i, d) * (1 - t) + this.upAt(j, d) * t;      // ジャンプ台を含まない高さ
    out.y = out.base + this.rampHeight(mod(s, this.length), d);
    out.yaw = Math.atan2(L(this.tx), L(this.tz));
    out.hw = L(this.hw);
    out.i = i;
    return out;
  }

  /**
   * 座標をコース上の位置に直す。hint は前回の i。
   * 前回の場所から順にたどるので、立体交差でも別の道に飛ばない。
   */
  locate(x, z, hint, out = {}) {
    const { count, px, pz, tx, tz } = this;
    const f = (i) => (x - px[i]) * tx[i] + (z - pz[i]) * tz[i];
    let i = mod(hint | 0, count);
    let fi = f(i);
    let j = (i + 1) % count, fj = f(j);
    for (let n = 0; n < 40; n++) {
      if (fi < 0) { j = i; fj = fi; i = mod(i - 1, count); fi = f(i); }
      else if (fj >= 0) { i = j; fi = fj; j = (j + 1) % count; fj = f(j); }
      else break;
    }
    const t = Math.min(1, Math.max(0, fi / Math.max(1e-6, fi - fj)));
    const L = (a) => a[i] + (a[j] - a[i]) * t;
    out.i = i;
    out.s = (i + t) * this.ds;
    if (out.s >= this.length) out.s -= this.length;
    let rx = L(this.rx), rz = L(this.rz);
    const rl = Math.hypot(rx, rz); rx /= rl; rz /= rl;
    out.rx = rx; out.rz = rz;
    out.tx = rz; out.tz = -rx;
    out.d = (x - L(px)) * rx + (z - L(pz)) * rz;
    out.hw = L(this.hw);
    out.limit = out.hw + (out.d < 0 ? L(this.shL) : L(this.shR));
    out.edge = out.d < 0 ? this.edgeL[i] : this.edgeR[i];
    const a = Math.abs(out.d);
    out.gap = 0; out.lane = 0; out.c = 0; out.b = out.hw;
    if (this.fork[i] >= 0) {
      out.il = L(this.il); out.ir = L(this.ir); out.gap = Math.max(0, out.ir - out.il);
      if (out.gap > 0.5) { out.lane = out.d < (out.il + out.ir) / 2 ? -1 : 1; out.b = (out.lane < 0 ? out.il + out.hw : out.hw - out.ir) / 2; out.c = out.lane * (out.hw - out.b); }
    }
    out.onRoad = a <= out.hw + CURB_WIDTH && !(out.gap && out.d > out.il + CURB_WIDTH && out.d < out.ir - CURB_WIDTH);
    out.void = out.edge === EDGE_DROP && a > out.limit;
    out.ramp = this.rampHeight(out.s, out.d, out.wide);
    out.y = L(this.py) + this.upAt(i, out.d) * (1 - t) + this.upAt(j, out.d) * t + out.ramp;
    if (out.lane && this.lip[i] === out.lane) out.ramp = Math.max(out.ramp, 0.01);             // 高い道の出口。ジャンプ台と同じにあつかう
    return out;
  }

  /** ジャンプ台の高さ。wide は車の幅の分で、中心が台の外でも、車体がかかっていれば乗れる */
  rampHeight(s, d, wide = 0) {
    for (const r of this.ramps) {
      const a = mod(s - r.s, this.length);
      if (a > r.length) continue;
      const side = r.width / 2 + wide - Math.abs(d - r.d);
      if (side <= 0) continue;
      return r.height * (a / r.length) * Math.min(1, side / 0.5);
    }
    return 0;
  }

  dashPanelAt(s, d) {
    return this.dashPanels.some((p) => mod(s - p.s, this.length) < p.length && Math.abs(d - p.d) < p.width / 2 + 0.4);
  }

  /** 道から一番近い場所(飾りや地形の配置用。遅いので読み込み時だけ使う) */
  nearest(x, z, step = 2) {
    let best = Infinity, idx = 0;
    for (let i = 0; i < this.count; i += step) {
      const dx = x - this.px[i], dz = z - this.pz[i], q = dx * dx + dz * dz;
      if (q < best) { best = q; idx = i; }
    }
    return { i: idx, dist: Math.sqrt(best) };
  }
}
