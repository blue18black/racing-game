// レースの進行。カウントダウン、周回、順位、車どうしの衝突、スリップストリーム、結果。
import { CONFIG } from './config.js';
import { CpuDriver } from './cpu.js';
import { Items } from './items.js';
import { freeKart } from './netRace.js';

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
   * options: grid=前から並ぶ順番(kartsの番号)、demo=全部CPUが走り続ける、solo=タイムアタック、net=オンライン対戦の同期(netRace.js)
   */
  constructor(track, karts, classId, { grid, demo = false, solo = false, net = null } = {}) {
    this.net = net;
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
    this.track.gimmicks.update(0);
    this.grid(karts, grid);
    if (demo) this.phase = 'race';
    net?.attach(this);
    if (solo) { this.items.boxes = []; Object.assign(this.player, { item: 'mushroom3', count: 3 }); }
  }

  grid(karts, grid) {
    // 指定がなければ、プレイヤーは最後尾から
    const order = grid ? grid.map((i) => karts[i]) : [...karts.slice(1), karts[0]];
    this.entries = karts.map((kart, i) => {
      const slot = order.indexOf(kart);
      const hw = this.track.pointAt(0).hw;
      freeKart(kart);
      kart.placeAt(-R.gridFront - slot * R.gridGap, (slot % 2 ? 1 : -1) * hw * 0.36);
      kart.events.length = 0;
      kart.speedMul = 1;
      const e = { kart, index: i, isPlayer: i === 0, laps: new LapTracker(this.track, this.demo ? 999 : R.laps), progress: 0, rank: slot + 1, slip: 0, finishTime: 0, driver: null, remote: this.net?.kind(i) === 'remote' };
      if ((i > 0 || this.demo) && !e.remote) {                       // CPUは番号が小さいほど速い
        e.driver = new CpuDriver(kart, this.track, this.level, karts.length > 2 ? Math.max(0, i - 1) / (karts.length - 2) : 0);
        e.start = Math.random() < this.level.rocket ? 1 : 0;
      }
      return e;
    });
    this.player = this.entries[0];
    this._rank();
    this.items = this.net ? this.net.items(this) : new Items(this);
  }

  /** アイテムを構えている間のブレーキは「後ろへ」の合図だけにして、速さは落とさない。離すまで続く */
  _drive(input) {
    const e = this.player;
    if (!input.brake || input.pedal) this.brakeUse = '';
    else if (!this.brakeUse) this.brakeUse = input.item && (e.held || e.orbit.length) ? 'aim' : 'brake';
    return this.brakeUse === 'aim' ? { ...input, brake: false } : input;
  }

  step(dt, input) {
    this.time += dt;
    this.track.gimmicks.update(this.time);
    this.net?.before(dt, input);
    if (this.phase === 'count') { this._countdown(input); this.net?.after(); return; }

    for (const e of this.entries) {
      if (e.remote) continue;                              // ほかの人の端末で動いている車
      if (!e.isPlayer) this._catchUp(e);
      e.kart.step(dt, e.driver ? e.driver.update(dt, this.karts) : this._drive(input));
    }
    this._collide();
    for (const e of this.entries) {
      if (e.remote) continue;
      this._slipstream(dt, e);
      const what = e.laps.update(dt, e.kart);
      if (what === 'finish') this._finish(e);
      if (e.isPlayer && what) this.messages.push(what);
    }
    this._rank();
    this.items.step(dt, input);
    this.net?.after();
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
    for (const e of this.entries) if (!e.isPlayer && !e.remote) e.kart.rev = t < S.beat * (e.start ? 1.1 : 2.4) + e.index * 0.06 ? '' : e.start ? 'good' : 'late';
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
    const lead = this.net ? this.entries.filter((o) => o.human && !o.laps.finished).sort((a, b) => b.progress - a.progress)[0] : this.player.laps.finished ? null : this.player;
    const gap = lead ? lead.progress - e.progress : 0;   // プラス=CPUが後ろ
    const want = gap > 0 ? C.catchUp * clamp((gap - C.freeGap) / C.fullGap, 0, 1) : -C.waitUp * clamp((-gap - C.freeGap) / C.fullGap, 0, 1);
    e.kart.speedMul = e.driver.baseSpeed + want;
  }

  // ---------- 車どうしの衝突 ----------
  _collide() {
    const C = CONFIG.collision, k = this.karts, judge = !this.net || this.net.host;       // 対戦では、攻撃の判定はホストだけがする
    for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) {
      const a = k[i], b = k[j];
      if (a.rescue || b.rescue || a.flat || b.flat || (!judge && a.remote && b.remote) || (a.y > b.y ? a.y - b.y > b.tall : b.y - a.y > a.tall)) continue;
      const cx = b.x - a.x, cz = b.z - a.z;
      if (Math.hypot(cx, cz) > a.halfW + a.halfL + b.halfW + b.halfL) continue;
      // 車体の箱どうし。重なりが一番浅い向きへ押し戻す。どれか1つの向きで離れていれば、当たっていない
      const af = [Math.sin(a.yaw), Math.cos(a.yaw)], bf = [Math.sin(b.yaw), Math.cos(b.yaw)];
      const spread = (k, f, n) => k.halfL * Math.abs(f[0] * n[0] + f[1] * n[1]) + k.halfW * Math.abs(f[1] * n[0] - f[0] * n[1]);
      let over = Infinity, dx = 0, dz = 0;
      for (const n of [af, [af[1], -af[0]], bf, [bf[1], -bf[0]]]) {
        const gap = cx * n[0] + cz * n[1], deep = spread(a, af, n) + spread(b, bf, n) - Math.abs(gap), sign = gap < 0 ? -1 : 1;
        if (deep < over) { over = deep; dx = n[0] * sign; dz = n[1] * sign; }
      }
      if (over <= 0) continue;
      // 小さくなった車は、普通の大きさの車に踏まれてペタンコになる。踏んだ側はそのまま通り過ぎる
      if ((a.mini > 0) !== (b.mini > 0)) {
        const small = a.mini > 0 ? a : b;
        if (!small.mighty && (!judge || small.hit('flat'))) continue;
      }
      // 無敵の車は、押し戻されも遅くもならずに突き抜ける。当たった車はスピンして横へはじき出される
      if (a.mighty !== b.mighty) {
        const [p, q] = a.mighty ? [a, b] : [b, a], sx = Math.cos(p.yaw), sz = -Math.sin(p.yaw);
        const side = (q.x - p.x) * sx + (q.z - p.z) * sz < 0 ? -1 : 1, out = (q.vx * sx + q.vz * sz) * side;
        if (!q.remote && out < C.toss) { q.vx += sx * side * (C.toss - out); q.vz += sz * side * (C.toss - out); }
        if (judge && q.hit('spin')) {
          const at = { power: C.toss, x: (a.x + b.x) / 2, y: a.y + 0.5, z: (a.z + b.z) / 2 };
          p.emit('bump', at); q.emit('bump', { ...at, quiet: true });
        }
        continue;
      }
      // 重い側ほど動かされない
      const share = b.weight / (a.weight + b.weight);
      if (!a.remote) { a.x -= dx * over * share; a.z -= dz * over * share; }
      if (!b.remote) { b.x += dx * over * (1 - share); b.z += dz * over * (1 - share); }
      const closing = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz;
      if (closing <= 0) continue;
      const push = closing * (1 + C.bounce) + C.kick;
      if (!a.remote) { a.vx -= dx * push * share; a.vz -= dz * push * share; }
      if (!b.remote) { b.vx += dx * push * (1 - share); b.vz += dz * push * (1 - share); }
      const power = { power: closing, x: (a.x + b.x) / 2, y: a.y + 0.5, z: (a.z + b.z) / 2 };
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
    if (this.net) { this.finishers.sort((a, b) => a.finishTime - b.finishTime); e.item = null; e.roll = 0; }     // 知らせの届いた順ではなく、タイムの順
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
      return { rank: i + 1, index: e.index, car: e.kart.car.id, name: e.name || e.kart.car.name, isPlayer: e.isPlayer, time, points: R.points[i] || 0 };
    });
  }
}

export function formatTime(t) {
  const ms = Math.floor(t * 1000 + 1e-6);
  const pad = (v, n) => String(v).padStart(n, '0');
  return `${Math.floor(ms / 60000)}:${pad(Math.floor(ms / 1000) % 60, 2)}.${pad(ms % 1000, 3)}`;
}
