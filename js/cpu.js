// CPUの運転。人間と同じ入力(アクセル・ハンドル・ジャンプ)を作るだけで、走りの計算は Kart に任せる。
import { CONFIG } from './config.js';
import { SIZE } from './gimmicks.js';

const P = CONFIG.physics, D = CONFIG.drift;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mod = (a, n) => ((a % n) + n) % n;

export class CpuDriver {
  /** rank01: 0が一番速いCPU、1が一番遅いCPU */
  constructor(kart, track, level, rank01) {
    this.kart = kart; this.track = track; this.level = level;
    this.baseSpeed = level.speed[1] + (level.speed[0] - level.speed[1]) * rank01;
    this.lane = Math.random() * 1.3 - 0.65;       // 走る位置の好み(-1=左端、1=右端)
    this.phase = Math.random() * 100;
    this.targetD = kart.loc.d;
    this.input = { accel: true, brake: false, steer: 0, jump: false, jumpPressed: false };
    this.driftDir = 0; this.driftTime = 0; this.endTime = 0;
    this.inCorner = false; this.wantDrift = false;
    this.onRamp = false; this.stuck = 0; this.back = 0;
    this.time = 0;
  }

  /** s0 から len メートルの平均の曲がり具合(プラスが右) */
  _curve(s0, len) {
    const t = this.track, i0 = Math.floor(mod(s0, t.length) / t.ds), n = Math.max(1, Math.round(len / t.ds));
    let c = 0;
    for (let i = 0; i < n; i++) c += t.curve[(i0 + i) % t.count];
    return c / n;
  }

  _line(dt, v, others) {
    const { kart: k, track: t } = this, l = k.loc;
    // 分かれ道の前で、どちらへ行くか決める
    const f = t.forkNear(l.s, 85);
    if (f !== this.fork) { this.fork = f; this.side = f ? (Math.random() < (f.cpu ?? 0.5) ? -1 : 1) : 0; }
    if (l.lane) this.side = l.lane;
    const way = t.laneAt(l.s + (l.gap ? 8 + v * 0.45 : v * 1.5), this.side || 0, this.way ||= {});
    const inside = clamp(this._curve(l.s + 6, v * 1.2) * 20, -0.45, 0.45);
    const wobble = Math.sin(this.time * 0.5 + this.phase) * 0.14 * this.level.wobble * (k.ink > 0 ? 3 : 1);
    let d = (this.lane * 0.65 + inside + wobble) * way.b + way.c;
    for (const p of t.dashPanels) {
      const ahead = mod(p.s - l.s, t.length);
      if (ahead < 48 && Math.abs(p.d - l.d) < 10 && Math.abs(p.d - way.c) < way.b && this.lane * 0.5 + 0.5 < this.level.panel) d = p.d + this.lane * p.width * 0.3;
    }
    if (this.items) {
      // 箱やコインの列へ寄り、置いてあるワナはよける
      const e = this.items;
      const seek = (list, range) => {
        let best = null;
        for (const o of list) {
          const ahead = mod(o.s - l.s, t.length);
          if (o.wait > 0 || ahead < 4 || ahead > range || Math.abs(o.d - l.d) > 9) continue;
          if (!best || Math.abs(o.d - d) < Math.abs(best.d - d)) best = o;
        }
        if (best) d = best.d;
      };
      if (k.coins < 10) seek(e.coins, 26);
      seek(e.boxes, 38);
      const trap = e.trapAhead(k, 26);
      if (trap !== null) d = trap + (trap > 0 ? -1 : 1) * (k.radius + 2.2);
    }
    // 前の車が近くて遅ければ、空いている側へよける
    for (const o of others) {
      if (o === k || o.rescue) continue;
      const ahead = mod(o.loc.s - l.s, t.length) - o.reach - k.reach, side = o.loc.d - l.d, wide = o.radius + k.radius;
      if (ahead > 0 && ahead < 9 && Math.abs(side) < wide + 0.5 && o.speed < k.speed + 1) {
        const dir = Math.abs(o.loc.d - l.c) > l.b * 0.5 ? -Math.sign(o.loc.d - l.c) : side >= 0 ? -1 : 1;
        d = o.loc.d + dir * (wide + 1.1);
      }
    }
    const room = Math.max(1, way.b - 1.8), keep = (x) => clamp(x, way.c - room, way.c + room);
    d = keep(d);
    for (const p of t.posts) {                                       // 道にはみ出した柱の内側を通る
      if (!p.solid || Math.abs(p.d) > l.hw + 1) continue;
      const a = mod(p.s - l.s + 3, t.length) - 3, in1 = Math.abs(p.d) - p.r - k.halfW - 0.8;
      if (a < v * 1.6) d = p.d > 0 ? Math.min(d, in1) : Math.max(d, -in1);
    }
    const dodge = this._dodge(d, v), quick = f ? 16 : dodge === null ? 7 : 12;
    this.targetD += clamp((dodge === null ? d : keep(dodge)) - this.targetD, -quick * dt, quick * dt);
  }

  /** 動く仕掛けをよける横位置。着く頃にふさがっている所を先に調べる。よけなくてよければ null。たまに見落とす */
  _dodge(d, v) {
    const { kart: k, track: t } = this, l = k.loc, G = t.gimmicks;
    let near = null, ahead = Infinity;
    for (const g of G.list) { if (g.lane && g.lane !== this.side) continue; const past = { cups: 14, jet: 7, bolt: 5, traffic: SIZE.truck.run + 12 }[g.form] ?? 2.5, a = mod(g.s - l.s + past, t.length) - past; if (a < v * 1.9 && a < ahead) { near = g; ahead = a; } }
    if (near !== this.seen) { this.seen = near; this.careless = Math.random() > this.level.dodge; }
    if (!near || this.careless || k.bullet > 0) return null;
    const bad = G.blocked(near, ahead, v, k.halfW + 0.9), g0 = near.c, edge = (near.lane ? near.hw : l.hw) - 1.4, free = (x) => bad.every(([a, b]) => x <= a || x >= b);
    if (!bad.length || free(d) && free(l.d)) return null;
    let best = null, cost = Infinity;
    for (const x of [d, l.d, ...bad.flat()]) {
      if (Math.abs(x - g0) > edge || !free(x)) continue;
      const c = Math.abs(x - l.d) + Math.abs(x - d) * 0.3 + Math.abs(x - this.targetD) * 0.3;
      if (c < cost) { cost = c; best = x; }
    }
    return best;
  }

  update(dt, others) {
    const { kart: k, track: t, input: o, level } = this, l = k.loc;
    this.time += dt;
    const v = Math.max(8, k.speed);
    this._line(dt, v, others);

    // 目標の点へ向かうのに必要な回転の速さ
    const look = 8 + v * 0.45;
    const p = t.pointAt(l.s + look, this.targetD);
    const move = k.speed > 4 ? Math.atan2(k.vx, k.vz) : k.yaw;
    const slip = Math.atan2(Math.sin(move - k.yaw), Math.cos(move - k.yaw));
    const a = Math.atan2(p.x - k.x, p.z - k.z) - k.yaw - slip * 0.5;
    const e = -Math.atan2(Math.sin(a), Math.cos(a));                 // プラスが右
    const need = (2 * v * Math.sin(clamp(e, -1.5, 1.5))) / look;
    const gripRate = P.turnRate * (1 - P.turnHighSpeedLoss) * k.turnMul;

    o.accel = true; o.brake = false; o.jumpPressed = false;
    o.steer = clamp((need / gripRate) * 1.15, -1, 1);
    this._drift(dt, v, need);
    // 曲がり切れないときだけアクセルを抜く
    if (Math.abs(need) > gripRate * 1.35 && v > k.topSpeed * 0.7) o.accel = false;

    if (l.ramp > 0) {
      if (!this.onRamp && Math.random() < level.trick) this.trick = true;
      this.onRamp = true;
      if (this.trick && !this.driftDir) o.jumpPressed = true;
    } else { this.onRamp = false; this.trick = false; }
    if (k.bumped) { k.bumped = false; if (!k.grounded && !k.trickReady && Math.random() < level.trick) o.jumpPressed = true; }

    // 壁に向かって動けなくなったら、少し下がってやり直す
    this.stuck = k.speed < 3 && k.grounded && !k.rescue && !k.spin && !this.seen ? this.stuck + dt : 0;
    if (this.stuck > 1.4) { this.back = 0.9; this.stuck = 0; }
    if (this.back > 0) { this.back -= dt; o.accel = false; o.brake = true; o.jump = false; o.steer = -Math.sign(e || 1); }
    return o;
  }

  _drift(dt, v, need) {
    const { kart: k, input: o } = this, l = k.loc;
    const c = this._curve(l.s + v * 0.25, v * 0.9);
    const maxRate = D.turnMax * k.turnMul;
    if (!this.driftDir) {
      o.jump = false;
      const corner = Math.abs(c) > 1 / 105;
      if (corner && !this.inCorner) this.wantDrift = Math.random() < this.level.drift;
      this.inCorner = corner;
      // ドリフトで曲がれる緩さのカーブだけで使う
      if (corner && this.wantDrift && k.grounded && l.onRoad && l.ramp === 0 && k.speed > D.minSpeed * 1.4
        && Math.abs(c) * v < maxRate * 0.98 && need * c > 0) {
        this.driftDir = Math.sign(c);
        this.driftTime = this.endTime = 0;
        o.jumpPressed = o.jump = true;
        o.steer = this.driftDir * 0.7;
        this.wantDrift = false;
      }
      return;
    }
    this.driftTime += dt;
    o.jump = true;
    const want = need * this.driftDir;
    const over = want > maxRate * 1.25 || want < D.turnMin - 0.06 || Math.abs(this._curve(l.s + v * 0.2, v * 0.5)) < 1 / 170;
    this.endTime = over ? this.endTime + dt : 0;
    if (!k.drift) {
      o.steer = this.driftDir * 0.7;
      if (this.driftTime > 0.7) this.driftDir = 0;                   // うまく入れなかった
    } else {
      o.steer = this.driftDir * clamp(((want / k.turnMul - D.turnMin) / (D.turnMax - D.turnMin)) * 2 - 1, -1, 1);
      if (this.endTime > 0.2) this.driftDir = 0;
    }
    if (!this.driftDir) o.jump = false;
  }
}
