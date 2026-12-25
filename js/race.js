// レースの進行。カウントダウン、周回、順位、車どうしの衝突、スリップストリーム、結果。
import { CONFIG } from './config.js';
import { CpuDriver } from './cpu.js';
import { Items } from './items.js';

const R = CONFIG.race;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mod = (a, n) => ((a % n) + n) % n;

/**
 * 周回・タイム・逆走の判定。
 * 全チェックポイントを順番に通らないと周回にならないので、逆走やショートカットでは増えない。
 */
export class LapTracker {
  constructor(track, laps = R.laps) {
    this.track = track;
    this.laps = laps;
    this.n = R.checkpoints;
    this.checkpoint = this.n - 1;     // スタートラインの手前から始まる
    this.lap = 0;                     // ラインを越えると1周目
    this.time = 0;
    this.lapStart = 0;
    this.lapTimes = [];
    this.finished = false;
    this.wrongWay = false;
    this.wrongTime = 0;
  }

  /** 起きたことを返す: 'lap' / 'final' / 'finish' / null */
  update(dt, kart) {
    if (this.finished) return null;
    this.time += dt;
    const l = kart.loc;

    const facing = Math.sin(kart.yaw) * l.tx + Math.cos(kart.yaw) * l.tz;
    const moving = kart.vx * l.tx + kart.vz * l.tz;
    const wrong = !kart.rescue && facing < -0.3 && moving < -3;
    this.wrongTime = wrong ? this.wrongTime + dt : 0;
    this.wrongWay = this.wrongTime > R.wrongWayDelay;

    if (kart.rescue) return null;
    const cp = this._cp(l.s);
    if (cp !== (this.checkpoint + 1) % this.n) return null;
    this.checkpoint = cp;
    if (cp !== 0) return null;

    this.lap++;
    if (this.lap === 1) return null;
    this.lapTimes.push(this.time - this.lapStart);
    this.lapStart = this.time;
    if (this.lap > this.laps) { this.lap = this.laps; this.finished = true; this.wrongWay = false; return 'finish'; }
    return this.lap === this.laps ? 'final' : 'lap';
  }

  _cp(s) { return Math.min(this.n - 1, Math.floor((s / this.track.length) * this.n)); }

  /** スタートラインからの通算距離。順位の比較に使う */
  progress(kart) {
    const L = this.track.length, s = kart.loc.s;
    let p = (this.lap - 1) * L + s;
    if (this.lap > 0 && this._cp(s) - this.checkpoint > this.n / 2) p -= L;   // ラインを後ろに戻った
    // 通過済みのチェックポイントより先には進めない
    return Math.min(p, (this.lap - 1) * L + ((this.checkpoint + 2) / this.n) * L);
  }
}

export class Race {
  /**
   * karts[0] がプレイヤー。
   * options: grid=前から並ぶ順番(kartsの番号)、demo=全部CPUが走り続ける、solo=タイムアタック
   */
  constructor(track, karts, classId, { grid, demo = false, solo = false } = {}) {
    this.demo = demo;
    this.track = track;
    this.karts = karts;
    this.classId = classId;
    this.level = CONFIG.cpu.levels[classId];
    this.phase = 'count';
    this.time = 0;
    this.shown = 0;
    this.pressedAt = -1;
    this.finishers = [];
    this.messages = [];                 // 画面に出してほしいこと
    this.grid(karts, grid);
    if (demo) this.phase = 'race';
    if (solo) { this.items.boxes = []; Object.assign(this.player, { item: 'mushroom3', count: 3 }); }
  }

  grid(karts, grid) {
    // 指定がなければ、プレイヤーは最後尾から
    const order = grid ? grid.map((i) => karts[i]) : [...karts.slice(1), karts[0]];
    this.entries = karts.map((kart, i) => {
      const slot = order.indexOf(kart);
      const hw = this.track.pointAt(0).hw;
      kart.placeAt(-R.gridFront - slot * R.gridGap, (slot % 2 ? 1 : -1) * hw * 0.36);
      kart.events.length = 0;
      kart.speedMul = 1;
      const e = { kart, index: i, isPlayer: i === 0, laps: new LapTracker(this.track, this.demo ? 999 : R.laps), progress: 0, rank: slot + 1, slip: 0, finishTime: 0, driver: null };
      if (i > 0 || this.demo) {                       // CPUは番号が小さいほど速い
        e.driver = new CpuDriver(kart, this.track, this.level, karts.length > 2 ? Math.max(0, i - 1) / (karts.length - 2) : 0);
        e.start = Math.random() < this.level.rocket ? 1 : 0;
      }
      return e;
    });
    this.player = this.entries[0];
    this._rank();
    this.items = new Items(this);
  }

  /** アイテムを構えている間の↓は「後ろへ」の合図だけにして、ブレーキをかけない。↓を離すまで続く */
  _drive(input) {
    const e = this.player;
    if (!input.brake || input.pedal) this.brakeUse = '';
    else if (!this.brakeUse) this.brakeUse = input.item && (e.held || e.orbit.length) ? 'aim' : 'brake';
    return this.brakeUse === 'aim' ? { ...input, brake: false } : input;
  }

  step(dt, input) {
    this.time += dt;
    if (this.phase === 'count') { this._countdown(input); return; }

    for (const e of this.entries) {
      if (!e.isPlayer) this._catchUp(e);
      e.kart.step(dt, e.driver ? e.driver.update(dt, this.karts) : this._drive(input));
    }
    this._collide();
    for (const e of this.entries) {
      this._slipstream(dt, e);
      const what = e.laps.update(dt, e.kart);
      if (what === 'finish') this._finish(e);
      if (e.isPlayer && what) this.messages.push(what);
    }
    this._rank();
    this.items.step(dt, input);
  }

  // ---------- カウントダウン ----------
  _countdown(input) {
    const S = CONFIG.start;
    if (this.time < S.wait) { this.pressedAt = input.accel ? this.time : -1; this.player.kart.rev = input.accel ? 'early' : ''; return; }
    const t = this.time - S.wait;                 // 0で「3」、beatごとに「2」「1」「GO」
    const n = Math.floor(t / S.beat);
    if (input.accel) { if (this.pressedAt < 0) this.pressedAt = this.time; } else this.pressedAt = -1;
    if (this.shown !== n + 1 && n < 3) { this.shown = n + 1; this.messages.push(['3', '2', '1'][n]); }
    // 空ぶかし。今のままGOになったときの結果を、車の見た目で知らせる
    this.player.kart.rev = this.pressedAt < 0 ? '' : this._startResult();
    for (const e of this.entries) if (!e.isPlayer) e.kart.rev = t < S.beat * (e.start ? 1.1 : 2.4) + e.index * 0.06 ? '' : e.start ? 'good' : 'late';
    if (n < 3) return;

    this.phase = 'race';
    this.messages.push('go');
    const result = this.player.kart.rev;
    for (const e of this.entries) e.kart.rev = '';
    if (result) {
      if (result === 'early') { this.player.kart.spinOut(S.spinTime); this.messages.push('stall'); }
      else if (result === 'perfect') { this.player.kart.addBoost(S.bigBoost, 'rocket'); this.messages.push('rocket'); }
      else if (result === 'good') this.player.kart.addBoost(S.smallBoost, 'dash');
    }
    for (const e of this.entries) if (e.start) e.kart.addBoost(S.smallBoost + Math.random() * (S.bigBoost - S.smallBoost), 'rocket');
  }

  /** アクセルを押し始めた時刻から、スタートの結果を決める */
  _startResult() {
    const S = CONFIG.start, late = this.pressedAt - S.wait - S.beat;    // 「2」が出てからの時間
    return late < 0 ? 'early' : late <= S.perfect ? 'perfect' : late <= S.good ? 'good' : 'late';
  }

  // ---------- 差がつきすぎない補正 ----------
  _catchUp(e) {
    const C = CONFIG.cpu;
    const gap = this.player.laps.finished ? 0 : this.player.progress - e.progress;   // プラス=CPUが後ろ
    const want = gap > 0 ? C.catchUp * clamp((gap - C.freeGap) / C.fullGap, 0, 1) : -C.waitUp * clamp((-gap - C.freeGap) / C.fullGap, 0, 1);
    e.kart.speedMul = e.driver.baseSpeed + want;
  }

  // ---------- 車どうしの衝突 ----------
  _collide() {
    const C = CONFIG.collision, k = this.karts;
    for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) {
      const a = k[i], b = k[j];
      if (a.rescue || b.rescue || a.flat || b.flat || Math.abs(a.y - b.y) > 1.4) continue;
      let dx = b.x - a.x, dz = b.z - a.z;
      const min = a.radius + b.radius;
      if (Math.hypot(dx, dz) > min + a.reach + b.reach) continue;
      // 前後に伸びた2台の、一番近い点どうしで判定する
      const afx = Math.sin(a.yaw), afz = Math.cos(a.yaw), bfx = Math.sin(b.yaw), bfz = Math.cos(b.yaw);
      let ta = 0, tb = 0;
      for (let n = 0; n < 4; n++) {
        ta = clamp((dx + bfx * tb) * afx + (dz + bfz * tb) * afz, -a.reach, a.reach);
        tb = clamp((afx * ta - dx) * bfx + (afz * ta - dz) * bfz, -b.reach, b.reach);
      }
      const px = a.x + afx * ta, pz = a.z + afz * ta;
      dx += bfx * tb - afx * ta; dz += bfz * tb - afz * ta;
      const d = Math.hypot(dx, dz);
      if (d >= min) continue;
      if (d < 1e-3) { dx = 1; dz = 0; } else { dx /= d; dz /= d; }
      // 小さくなった車は、普通の大きさの車に踏まれてペタンコになる。踏んだ側はそのまま通り過ぎる
      if ((a.mini > 0) !== (b.mini > 0)) {
        const small = a.mini > 0 ? a : b;
        if (!small.mighty && small.hit('flat')) continue;
      }
      // 重い側ほど動かされない
      const share = b.weight / (a.weight + b.weight), over = min - d;
      a.x -= dx * over * share; a.z -= dz * over * share;
      b.x += dx * over * (1 - share); b.z += dz * over * (1 - share);
      // 無敵の車に当たるとスピンする
      for (const [p, q] of [[a, b], [b, a]]) if (p.mighty && !q.mighty) q.hit('spin');
      const closing = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz;
      if (closing <= 0) continue;
      const push = closing * (1 + C.bounce) + C.kick;
      a.vx -= dx * push * share; a.vz -= dz * push * share;
      b.vx += dx * push * (1 - share); b.vz += dz * push * (1 - share);
      const power = { power: closing, x: px + dx * a.radius, y: a.y + 0.5, z: pz + dz * a.radius };
      a.emit('bump', power); b.emit('bump', { ...power, quiet: true });
    }
  }

  // ---------- スリップストリーム ----------
  _slipstream(dt, e) {
    const S = CONFIG.slipstream, k = e.kart;
    let behind = false;
    if (k.grounded && !k.offroad && !k.boost && !k.spin && k.speed > k.topSpeed * 0.7) {
      const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
      for (const o of this.karts) {
        if (o === k || o.rescue || o.speed < o.topSpeed * 0.6) continue;
        const dx = o.x - k.x, dz = o.z - k.z, ahead = dx * fx + dz * fz - k.radius - k.reach - o.radius - o.reach;
        if (ahead > S.near && ahead < S.far && Math.abs(dx * fz - dz * fx) < Math.max(S.width, o.radius)) { behind = true; break; }
      }
    }
    e.slip = behind ? e.slip + dt : Math.max(0, e.slip - dt * 2);
    k.slipping = e.slip / S.time;
    if (e.slip >= S.time) { e.slip = 0; k.addBoost(S.boost, 'slip'); }
  }

  // ---------- 順位 ----------
  _rank() {
    for (const e of this.entries) if (!e.laps.finished) e.progress = e.laps.progress(e.kart);
    this.order = [...this.entries].sort((a, b) => {
      const fa = this.finishers.indexOf(a), fb = this.finishers.indexOf(b);
      if (fa >= 0 || fb >= 0) return (fa < 0 ? 99 : fa) - (fb < 0 ? 99 : fb);
      return b.progress - a.progress;
    });
    this.order.forEach((e, i) => { e.rank = i + 1; });
  }

  _finish(e) {
    this.finishers.push(e);
    e.finishTime = e.laps.time;
    if (e.isPlayer) {
      // ゴール後はCPUが代わりに運転する
      e.driver = new CpuDriver(e.kart, this.track, this.level, 0.5);
      e.driver.targetD = e.kart.loc.d;
      e.driver.items = this.items;
      e.item = null; e.roll = 0;
      e.kart.endDrift(false);
    }
  }

  /** 順位表。まだ走っている車は、残りの距離からタイムを見積もる */
  results() {
    const total = this.track.length * R.laps;
    let last = 0;
    return this.order.map((e, i) => {
      let time = e.finishTime;
      if (!e.laps.finished) time = Math.max(e.laps.time, last) + Math.max(0.05, (total - e.progress) / (e.kart.topSpeed * 1.05) - Math.max(0, last - e.laps.time));
      last = time = Math.max(time, last);
      return { rank: i + 1, index: e.index, car: e.kart.car.id, name: e.kart.car.name, isPlayer: e.isPlayer, time, points: R.points[i] || 0 };
    });
  }
}

export function formatTime(t) {
  const ms = Math.floor(t * 1000 + 1e-6);
  const pad = (v, n) => String(v).padStart(n, '0');
  return `${Math.floor(ms / 60000)}:${pad(Math.floor(ms / 1000) % 60, 2)}.${pad(ms % 1000, 3)}`;
}
