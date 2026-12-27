// コースデータから中心線を作り、「今どこを走っているか」「地面の高さ」を答える。
// 描画には依存しない(見た目は trackMesh.js)。
import { CatmullRomCurve3, Vector3 } from 'three';
import { CONFIG } from './config.js';

export const EDGE_WALL = 0;
export const EDGE_DROP = 1;
export const CURB_WIDTH = 0.8;

const SPACING = 2;                       // 中心線のサンプル間隔(m)
const mod = (a, n) => ((a % n) + n) % n;
const smooth = (t) => t * t * (3 - 2 * t);

/** 橋の縁に立つ柱の、太さ(半径)と高さ */
export const POST = { radius: 0.95, tall: 9.4 };

export class Track {
  constructor(def) {
    this.def = def;
    this.warnings = [];
    this._sampleCenterline();
    this._buildEdges();
    this._buildGimmicks();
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

  _buildEdges() {
    const { def, count } = this;
    const make = (side) => {
      const type = new Uint8Array(count);
      const width = new Float32Array(count).fill(def.shoulder ?? 6);
      const hit = (r, i) => (r.side === 'both' || !r.side || r.side === side) && this.inRange(this.u[i], r.from, r.to);
      for (let i = 0; i < count; i++) {
        for (const r of def.shoulders || []) if (hit(r, i)) width[i] = r.width;
        for (const r of def.edges || []) if (hit(r, i)) type[i] = r.type === 'drop' ? EDGE_DROP : EDGE_WALL;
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
    this.dashPanels = (this.def.dashPanels || []).map((p) => ({
      s: this.sAt(p.at), length: p.length || 5, width: (p.width || 5) * k, d: (p.offset || 0) * k,
    }));
    this.ramps = (this.def.ramps || []).map((p) => ({
      s: this.sAt(p.at), length: p.length || 8, width: (p.width || 10) * k, height: p.height || 1.8, d: (p.offset || 0) * k,
    }));
    // 橋の縁に立つ柱。ぶつかる。立てる場所は trackMesh.js の placeProps と同じ
    this.posts = [];
    for (const d of (this.def.decor || []).filter((v) => v.onRoad)) {
      const from = this.sAt(d.from), n = this.def.points.length;
      let len = this.sAt(d.to) - from;
      if (d.to - d.from >= n) len = this.length; else if (len <= 0) len += this.length;
      for (const side of [-1, 1]) {
        if ((d.side === 'L' && side > 0) || (d.side === 'R' && side < 0)) continue;
        for (let s = 0; s < len; s += d.every) {
          const p = this.pointAt(from + s), q = this.pointAt(from + s, side * (p.hw + (side < 0 ? this.shL : this.shR)[p.i] + d.dist[0]));
          this.posts.push({ x: q.x, y: p.y, z: q.z });
        }
      }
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

  /** (x, z) から reach の近さにある柱。なければ null */
  postNear(x, y, z, reach) {
    for (const p of this.posts) if (Math.abs(p.x - x) < reach && Math.abs(p.z - z) < reach && y > p.y - 1.5 && y < p.y + POST.tall) return p;
    return null;
  }

  /** 距離s・横位置d の座標と向き */
  pointAt(s, d = 0, out = {}) {
    const f = mod(s, this.length) / this.ds;
    const i = Math.floor(f) % this.count, j = (i + 1) % this.count, t = f - Math.floor(f);
    const L = (a) => a[i] + (a[j] - a[i]) * t;
    out.x = L(this.px) + L(this.rx) * d;
    out.z = L(this.pz) + L(this.rz) * d;
    out.y = L(this.py) + this.rampHeight(mod(s, this.length), d);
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
    out.onRoad = a <= out.hw + CURB_WIDTH;
    out.void = out.edge === EDGE_DROP && a > out.limit;
    out.ramp = this.rampHeight(out.s, out.d, out.wide);
    out.y = L(this.py) + out.ramp;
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
