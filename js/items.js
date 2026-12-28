// アイテムとコインのルール。見た目は itemsView.js、数値は config.js の items。
import { CONFIG } from './config.js';
import { POST } from './track.js';
import { touch } from './gimmicks.js';

const I = CONFIG.items, P = CONFIG.physics;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mod = (a, n) => ((a % n) + n) % n;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** 後ろに構えて盾にしたり、投げたりできるもの */
/** 投げた物にかかる重力。ばらまかれた物は軽い */
export const weight = (s) => (s.loose ? P.gravity : I.throwGravity * (s.vy < 0 ? I.throwFall : 1));
const THROW = new Set(['banana', 'green', 'red', 'bomb']);
/** 落ちているとき、触ると得をするもの */
const GOOD = new Set(['mushroom', 'star', 'coin']);

/** 点から車体(見た目と同じ大きさの箱)までの距離。中に入っていれば0 */
function distance(k, x, z) {
  const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), dx = x - k.x, dz = z - k.z;
  return Math.hypot(Math.max(0, Math.abs(dx * fz - dz * fx) - k.halfW), Math.max(0, Math.abs(dx * fx + dz * fz) - k.halfL));
}
/** 高さが車体に届いているか。飛び越えたものや、下を通ったものは当たらない */
const level = (k, y) => y - k.y < k.tall + 0.25 && k.y - y < 1.4;

/** 車の周りを回る物の位置(車からのずれ)。車の形に合わせただ円 */
export function orbitOffset(k, yaw, angle) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), f = Math.cos(angle) * (k.reach + k.radius + 0.85), r = Math.sin(angle) * (k.radius + 1.05);
  return [fx * f - fz * r, fz * f + fx * r];
}

export class Items {
  constructor(race) {
    this.race = race;
    this.track = race.track;
    this.events = [];                  // 効果用に「何が起きたか」を伝える
    this.shots = [];                   // 飛んでいるもの、置いてあるもの
    this.squids = [];                  // スミを吐きに来たイカ
    this.blasts = [];                  // まだ残っている爆風
    this.time = 0;
    this.miniReady = I.miniDelay;
    const t = this.track, def = t.def, w = CONFIG.course.widthScale;
    const spot = (s, d, lift, row) => { const p = t.pointAt(s, d); return { x: p.x, y: p.y + lift, z: p.z, s: mod(s, t.length), d, wait: 0, row }; };
    this.boxes = t.spots(def.itemBoxes, 'box').flatMap(({ o: b, s, d, room }, row) => {
      const n = Math.min(b.count || I.boxCount, Math.floor((room * 0.85) / I.boxGap) + 1);
      return Array.from({ length: n }, (_, i) => spot(s, d + (i - (n - 1) / 2) * I.boxGap, I.boxSize * 0.62 + 0.15, row));
    });
    this.coins = t.spots(def.coins, 'coin').flatMap(({ o: c, s, d, lane }) => Array.from({ length: c.count || 3 }, (_, i) => {
      const at = s + i * (c.gap || 5);
      return spot(at, lane ? t.laneAt(at, lane).c : d + (c.slide || 0) * i * w, 0.75);
    }));
    for (const e of race.entries) {
      e.kart.resetItems();
      Object.assign(e, { item: null, next: null, count: 0, roll: 0, held: null, orbit: [], pressing: false, think: 0, holdTime: 0 });
      if (e.driver) e.driver.items = this;
    }
  }

  step(dt, input) {
    this.time += dt;
    this.miniReady -= dt;
    for (const list of [this.boxes, this.coins]) for (const o of list) if (o.wait > 0) o.wait -= dt;
    for (const e of this.race.entries) {
      this._pickUp(e);
      if (e.roll > 0 && e.roll < 0.6 && !e.next) e.next = this._draw(e);       // 止まる絵は少し前に決める
      if (e.roll > 0 && (e.roll -= dt) <= 0) { e.roll = 0; e.item = e.next || this._draw(e); e.next = null; e.count = e.item.endsWith('3') ? 3 : 1; e.think = 0.6 + Math.random() * 3.5; }
      if (e.kart.bullet > 0) {
        this._dropAll(e);
        e.pressing = !!input.item;
        if (e.rank === 1 && e.kart.bullet > 0.8) e.kart.give('bulletEnd');      // 1位になったら早めに終わる
      } else if (e.kart.rescue) this._dropAll(e);
      else if (e.kart.spin > 0) { e.armed = false; if (e.held) this._remove(e.held); }      // 回っている物は、攻撃を受けても残る
      else if (e.driver) this._cpu(dt, e);
      else if (e.remote) { this._player(e, e.input); e.input.itemPressed = false; }
      else this._player(e, input);
    }
    for (const e of this.race.entries) if (e.kart.spilled) this._spill(e);
    for (const s of this.shots) if (!s.gone) this._move(dt, s);
    this._squids(dt);
    this._blasts(dt);
    this._contacts();
    this.shots = this.shots.filter((s) => !s.gone);
  }

  // ---------- 拾う ----------
  _pickUp(e) {
    const k = e.kart;
    if (k.rescue) return;
    for (const [i, b] of this.boxes.entries()) {
      if (b.wait > 0 || Math.abs(b.x - k.x) > 6 || Math.abs(b.z - k.z) > 6 || Math.abs(b.y - k.y) > 2.5 || distance(k, b.x, b.z) > I.boxReach) continue;
      b.wait = I.boxWait;
      this.events.push({ type: 'box', i, x: b.x, y: b.y, z: b.z, row: b.row });
      if (!e.item && !e.roll && !e.laps.finished) e.roll = I.roulette;
    }
    for (const [i, c] of this.coins.entries()) {
      if (c.wait > 0 || Math.abs(c.x - k.x) > 6 || Math.abs(c.z - k.z) > 6 || Math.abs(c.y - k.y) > 2.2 || distance(k, c.x, c.z) > 0.7) continue;
      c.wait = I.coinWait;
      k.give('coin');
      this.events.push({ type: 'coin', i, x: c.x, y: c.y, z: c.z, index: e.index, player: e.isPlayer });
    }
  }

  /** 順位に応じた抽選。後ろの順位ほど強いものが出やすい */
  _draw(e) {
    const n = this.race.entries.length, at = n > 1 ? ((e.rank - 1) / (n - 1)) * 7 : 4;
    const i = Math.floor(at), f = at - i;
    const list = Object.entries(I.odds).map(([id, w]) => {
      let v = w[i] + ((w[i + 1] ?? w[i]) - w[i]) * f;
      if (id === 'blue' && (e.rank === 1 || this.shots.some((s) => s.type === 'blue') || this.race.entries.some((o) => o.item === 'blue' || o.next === 'blue'))) v = 0;
      if (id === 'thunder' && this.miniReady > 0) v = 0;
      return [id, v];
    });
    let r = Math.random() * list.reduce((a, [, v]) => a + v, 0);
    for (const [id, v] of list) if ((r -= v) <= 0 && v > 0) return id;
    return 'mushroom';
  }

  // ---------- 使う ----------
  /** 手元の様子。can=後ろに構えられる held=構えている orbit=回っている */
  grip(e) { return e.orbit.length ? 'orbit' : e.held ? 'held' : !e.roll && THROW.has(e.item) ? 'can' : ''; }

  _player(e, input) {
    const press = input.itemPressed || (input.item && !e.pressing);
    e.pressing = !!input.item;
    if (press && !e.orbit.length && !e.held && e.roll > I.rouletteStop && e.roll <= I.roulette - I.rouletteSkip) {      // ルーレットの早止め。早く決まるだけで、ねらうことはできない
      e.next ||= this._draw(e); e.roll = I.rouletteStop;
      return;
    }
    if (e.orbit.length) {                                      // 回っている物は、押して離したときに1つ使う
      if (press) e.armed = true;
      if (e.armed && !input.item) { e.armed = false; this._fire(e, input.brake || input.itemBack); }
      return;
    }
    e.armed = false;
    if (press && e.item && !e.held) this._use(e);
    if (e.held && !input.item) this._throw(e, input.brake || input.itemBack);
  }

  _use(e) {
    const id = e.item.replace('3', ''), k = e.kart;          // トリプルキノコは、同じ物を3回使える
    if (e.item.endsWith('3') && THROW.has(id)) {               // こうらとバナナのトリプルは、周りを回って守る
      e.item = null; e.count = 0;
      e.orbit = [0, 1, 2].map((i) => Object.assign(this._spawn(id, e), { held: true, phase: (i * Math.PI * 2) / 3 }));
      for (const s of e.orbit) this._follow(s);
      this.events.push({ type: 'orbit', x: k.x, y: k.y, z: k.z });
      return;
    }
    if (--e.count <= 0) e.item = null;
    if (THROW.has(id)) { e.held = this._spawn(id, e); e.held.held = true; this._follow(e.held); return; }
    this.events.push({ type: 'use', id, x: k.x, y: k.y, z: k.z });
    if (GOOD.has(id)) this._power(id, k);
    else if (id === 'bullet') k.give('bullet');
    else if (id === 'blue') { const s = this._spawn('blue', e), out = k.reach + k.radius + 1; s.x += Math.sin(k.yaw) * out; s.z += Math.cos(k.yaw) * out; }
    else if (id === 'ink') {
      for (const o of this.race.entries) if (o.rank < e.rank && !o.laps.finished && !o.kart.mighty) { this.squids.push({ entry: o, t: 0, done: false }); this.events.push({ type: 'squid', index: o.index }); }
    } else if (id === 'thunder') {
      this.miniReady = I.miniDelay;
      for (const o of this.race.entries) {
        if (o === e || o.laps.finished || !o.kart.hit('spin', 0.7)) continue;
        this._scatter(o);
        o.item = o.next = null; o.count = 0; o.roll = 0;
        this.events.push({ type: 'bolt', index: o.index, player: o.isPlayer });
        o.kart.give('mini', I.miniTime * (1.15 - o.rank * 0.06));   // 上の順位ほど長い
      }
    }
  }

  _power(id, k) {
    k.give(id);
    if (id === 'mushroom') k.mushroomAt = this.time - (k.lag || 0);      // 通信の遅れの分だけ、押したのは前
  }

  /** サンダーを受けて、持っている物を道にばらまく。残りの個数だけ落ちる */
  _scatter(e) {
    const k = e.kart, id = e.item?.replace('3', '');
    const list = [...(e.held ? [e.held.type] : []), ...e.orbit.map((s) => s.type)];
    if (id && (THROW.has(id) || GOOD.has(id))) for (let i = 0; i < (e.item === 'mushroom3' ? e.count : e.item.endsWith('3') ? 3 : 1); i++) list.push(id);
    this._dropAll(e);
    list.forEach((type, i) => {
      const s = this._spawn(type, e), a = k.yaw + Math.PI + (i - (list.length - 1) / 2) * 1.1 + (Math.random() - 0.5) * 0.4;
      Object.assign(s, { loose: true, safe: 2, vx: k.vx * 0.45 + Math.sin(a) * 5, vz: k.vz * 0.45 + Math.cos(a) * 5, vy: 8, y: k.y + 0.8 });
    });
  }

  /** 攻撃を受けて失ったコインを、まわりの道にばらまく。だれでも拾える */
  _spill(e) {
    const k = e.kart, n = k.spilled, turn = Math.random() * 6.3;
    k.spilled = 0;
    for (let i = 0; i < n; i++) {
      const s = this._spawn('coin', e), a = turn + (i / n) * Math.PI * 2, v = 3.5 + Math.random() * 2;
      Object.assign(s, { loose: true, vx: k.vx * 0.5 + Math.sin(a) * v, vz: k.vz * 0.5 + Math.cos(a) * v, vy: 9 + Math.random() * 2, y: k.y + 0.8 });
    }
  }

  _spawn(type, e) {
    const k = e.kart, s = { type, owner: e, x: k.x, y: k.y, z: k.z, vx: 0, vy: 0, vz: 0, loc: { i: k.loc.i }, age: 0, bounce: 0, held: false, gone: false, still: false, open: 0, yaw: k.yaw };
    this.shots.push(s);
    return s;
  }

  /** 回っている物を1つ使う */
  _fire(e, back) {
    const s = e.orbit.pop();
    s.phase = undefined;
    this._follow(s);
    this._throw(e, back, s);
  }

  _dropAll(e) { if (e.held) this._remove(e.held); for (const s of [...e.orbit]) this._remove(s); }

  /** イカは目の前に現れ、少ししてからスミを吐いて去る */
  _squids(dt) {
    for (const q of this.squids) {
      q.t += dt;
      if (q.done || q.t < I.squidTime) continue;
      q.done = true;
      const k = q.entry.kart;
      if (k.mighty || k.rescue || q.entry.laps.finished) continue;
      k.give('ink');
      this.events.push({ type: 'squirt', index: q.entry.index });
    }
    if (this.squids.length) this.squids = this.squids.filter((q) => q.t < I.squidTime + 0.75);
  }

  _throw(e, back, s = e.held) {
    const k = e.kart, fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
    e.held = null;
    s.held = false; s.age = 0;
    if (back && (s.type === 'banana' || s.type === 'bomb')) {      // すぐ後ろの床に置く
      const l = this.track.locate(s.x, s.z, k.loc.i, s.loc);     // 空中で置いても、真下の地面に置く
      if (l.void) { this._remove(s); return; }
      s.y = l.y; s.still = s.type === 'banana'; this.events.push({ type: 'drop', x: s.x, y: s.y, z: s.z, index: e.index, back: true });
      return;
    }
    const dir = back ? -1 : 1, out = k.reach + k.radius + 0.9;
    s.x = k.x + fx * dir * out; s.z = k.z + fz * dir * out; s.y = k.y;
    if (s.type === 'banana') {                                   // 前へ山なりに投げ、落ちた所に残る
      s.vx = k.vx + fx * I.throwSpeed; s.vz = k.vz + fz * I.throwSpeed; s.vy = I.throwRise; s.y += 1;
      s.safe = 0.3;                                              // 手を離れたら、投げた本人もくらう
    } else if (s.type === 'bomb') {
      s.vx = k.vx + fx * I.throwSpeed; s.vz = k.vz + fz * I.throwSpeed; s.vy = I.throwRise; s.y += 1;
    } else {
      const v = (s.type === 'green' ? I.greenSpeed : I.redSpeed) * dir;
      s.vx = fx * v; s.vz = fz * v;
      if (s.type === 'red' && !back) s.target = this._ahead(e);
    }
    if (s.type === 'green' || s.type === 'red') {                // 台のそばで投げたとき、台の中から出ないように、投げた人の位置から調べる
      s.from = { s: k.loc.s, d: k.loc.d };
      if (k.loc.ramp > 0) { const l = this.track.locate(s.x, s.z, k.loc.i, s.loc); if (!l.void) s.y = Math.max(s.y, l.y); }
    }
    this.events.push({ type: 'throw', x: s.x, y: s.y, z: s.z, index: e.index, back });
  }

  _ahead(e) { const o = this.race.order[e.rank - 2]; return o && !o.laps.finished ? o : null; }

  // ---------- 動き ----------
  _follow(s) {
    const k = s.owner.kart, out = k.reach + k.radius + 0.75;
    if (s.phase !== undefined) {
      const [dx, dz] = orbitOffset(k, k.yaw, this.time * I.orbitSpeed + s.phase);
      s.x = k.x + dx; s.z = k.z + dz; s.y = k.y; s.yaw = k.yaw; s.loc.i = k.loc.i;
      return;
    }
    s.x = k.x - Math.sin(k.yaw) * out; s.z = k.z - Math.cos(k.yaw) * out; s.y = k.y; s.yaw = k.yaw;
    s.loc.i = k.loc.i;
  }

  _move(dt, s) {
    s.age += dt;
    if (s.held) { this._follow(s); return; }
    if (s.still) {
      if (s.loose && s.age > I.looseLife) { this.events.push({ type: 'pop', id: s.type, x: s.x, y: s.y, z: s.z }); this._remove(s); }
      else if (s.age > I.bananaLife) this._remove(s);
      return;
    }
    if (s.loose) {                                             // ばらまかれた物は、落ちた所に残る
      s.vy -= P.gravity * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      const l = this.track.locate(s.x, s.z, s.loc.i, s.loc);
      this._bounce(s, l);
      this._post(s);
      if (s.vy < 0 && !l.void && s.y <= l.y && s.y > l.y - 2) { s.y = l.y; s.vx = s.vy = s.vz = 0; s.still = true; if (s.type !== 'coin') this.events.push({ type: 'drop', x: s.x, y: s.y, z: s.z }); }
      if (s.y < l.y - 8) this._remove(s);
      return;
    }
    if (s.type === 'blue') { this._blue(dt, s); return; }
    if (s.type === 'red' && s.target) this._chase(dt, s, s.target.kart, I.redSpeed, I.redTurn);
    const was = s.from || { s: s.loc.s, d: s.loc.d };
    s.from = null;
    s.x += s.vx * dt; s.z += s.vz * dt;
    const l = this.track.locate(s.x, s.z, s.loc.i, s.loc);
    this._bounce(s, l);
    this._post(s);
    this._gimmick(s);
    if (!s.gone && (s.type === 'green' || s.type === 'red')) this._rampSide(s, l, was);
    if (s.gone) return;
    s.yaw = Math.atan2(s.vx, s.vz);
    const ground = l.void ? -Infinity : l.y;
    if (s.type === 'bomb') {
      s.vy -= weight(s) * dt; s.y += s.vy * dt;
      if (s.y <= ground + 0.02 && s.y > ground - 2) { s.y = ground; const f = s.vy < -5 ? 0.55 : Math.exp(-2.2 * dt); s.vy = s.vy < -5 ? -s.vy * 0.26 : 0; s.vx *= f; s.vz *= f; }
      if (s.age > I.bombFuse) this._explode(s, I.bombRadius);
    } else if (s.type === 'banana') {
      s.vy -= weight(s) * dt; s.y += s.vy * dt;
      if (s.vy < 0 && s.y <= ground && s.y > ground - 2) { s.y = ground; s.vx = s.vy = s.vz = 0; s.still = true; this.events.push({ type: 'drop', x: s.x, y: s.y, z: s.z }); }
    } else if (s.y > ground + 0.4 || ground === -Infinity) { s.vy -= weight(s) * dt; s.y = Math.max(ground, s.y + s.vy * dt); }
    else { s.y = ground; s.vy = 0; }
    if (s.y < l.y - 8 || s.age > I.shotLife) this._remove(s);
  }

  /** 壁で跳ね返る。ミドリは決まった回数で、アカは1回で壊れる */
  _bounce(s, l) {
    const isle = this.track.islandHit(l, 0.45);
    if (isle) { this._reflect(s, l.rx * isle.dir, l.rz * isle.dir, isle.over); return; }
    const over = Math.abs(l.d) - (l.limit - 0.45);
    if (l.edge !== 0 || over <= 0 || over > 4) return;
    const side = Math.sign(l.d);
    this._reflect(s, l.rx * side, l.rz * side, over);
  }

  /** 橋の縁の柱でも跳ね返る */
  _post(s) {
    if (s.gone) return;
    this.track.postsNear(s.x, s.y, s.z, 0.4, (p) => {
      const wide = (p.r || POST.radius) + 0.4, dx = p.x - s.x, dz = p.z - s.z, far = Math.hypot(dx, dz);
      if (!s.gone && far < wide && far > 1e-4) this._reflect(s, dx / far, dz / far, wide - far);
    });
    if (s.loc.s !== undefined) this.track.ledgesNear(s.loc, s.y, (o) => {                        // 高い道の出口の段差
      const c = !s.gone && !o.ramp && touch(s.x, s.y, s.z, 0.45, o);
      if (c) this._reflect(s, c.nx, c.nz, c.over);
    });
  }

  /** 動く仕掛けでも跳ね返る */
  _gimmick(s) {
    if (s.gone) return;
    this.track.gimmicks.near(s.loc.s, 1, (o) => {
      const c = !s.gone && !o.soft && touch(s.x, s.y, s.z, 0.45, o);
      if (c) this._reflect(s, c.nx, c.nz, c.over);
    });
  }

  /** 向き (nx, nz) にある壁から over だけ押し戻し、はね返す */
  _reflect(s, nx, nz, over) {
    const vn = s.vx * nx + s.vz * nz;
    s.x -= nx * over; s.z -= nz * over;
    if (vn <= 0) return;
    s.vx -= 2 * nx * vn; s.vz -= 2 * nz * vn;
    this.events.push({ type: 'bounce', x: s.x, y: s.y + 0.5, z: s.z });
    if (!s.loose && (s.type === 'red' || (s.type === 'green' && ++s.bounce >= I.shellBounces))) this._break(s);
  }

  /** ジャンプ台の横と後ろの面でも跳ね返る。was は1つ前の位置。低い所は乗り越え、正面からは台に乗る */
  _rampSide(s, l, was) {
    const t = this.track, R = 0.4;                               // R = こうらの半径
    for (const r of t.ramps) {
      const along = (v) => mod(v - r.s + t.length / 2, t.length) - t.length / 2, a = along(l.s), a0 = along(was.s ?? l.s), d = l.d - r.d, d0 = (was.d ?? l.d) - r.d;
      const half = r.width / 2 + R, end = r.length + R;
      if (a <= 0 || a >= end || Math.abs(d) >= half) continue;
      if (s.y > l.y - l.ramp + r.height * Math.min(1, a / r.length) - 0.35) continue;       // 台の上にいるか、面が低い
      if (a0 >= end && Math.abs(d0) < half) this._reflect(s, -l.tx, -l.tz, end - a);
      else if (Math.abs(d0) >= half || half - Math.abs(d) < 0.9) { const side = Math.sign(Math.abs(d0) >= half ? d0 : d); this._reflect(s, -l.rx * side, -l.rz * side, half - d * side); }
      else continue;
      t.locate(s.x, s.z, l.i, l);
      return;
    }
  }

  /** 道なりに進み、近づいたら相手へまっすぐ向かう */
  _chase(dt, s, k, speed, turn) {
    const t = this.track, gap = mod(k.loc.s - s.loc.s + 5, t.length) - 5;
    let x = k.x, z = k.z;
    if (gap > 22 || gap < -4) { const at = (s.loc.s ?? 0) + 14, q = t.laneAt(at, s.loc.lane || k.loc.lane || 1); const p = t.pointAt(at, q.c + clamp(k.loc.d - k.loc.c, -4, 4)); x = p.x; z = p.z; }
    const now = Math.atan2(s.vx, s.vz) || s.yaw, want = Math.atan2(x - s.x, z - s.z);
    const yaw = now + clamp(wrap(want - now), -turn * dt, turn * dt), v = Math.max(speed, k.speed + 9);
    s.vx = Math.sin(yaw) * v; s.vz = Math.cos(yaw) * v;
  }

  /** アオこうら。地面を走って1位を追い、途中でぶつかった車もはね飛ばす */
  _blue(dt, s) {
    if (s.dive) { this._dive(dt, s); return; }
    const o = this.race.order.find((e) => !e.laps.finished);
    if (!o || s.age > 45) { this._remove(s); return; }
    const k = o.kart, t = this.track;
    if (s.loc.s === undefined) t.locate(s.x, s.z, s.loc.i, s.loc);
    this._chase(dt, s, k, I.blueSpeed, I.blueTurn);
    s.x += s.vx * dt; s.z += s.vz * dt; s.yaw = Math.atan2(s.vx, s.vz);
    const l = t.locate(s.x, s.z, s.loc.i, s.loc);
    const far = Math.hypot(k.x - s.x, k.z - s.z), gap = mod(k.loc.s - l.s + t.length / 2, t.length) - t.length / 2;
    if (far < 7 || (gap < 0 && gap > -40 && far < 40)) { s.dive = o; s.fall = 0; return; }
    if (!l.void) s.y = Math.max(l.y, s.y + (l.y - s.y) * (1 - Math.exp(-10 * dt)));
    for (const e of this.race.entries) {
      const c = e.kart;
      if (c.rescue || (e === s.owner && s.age < 1) || e === o || distance(c, s.x, s.z) > 0.7 || !level(c, s.y)) continue;
      this._hit(e, 'blast');
    }
    for (const b of this.shots) if (b !== s && !b.gone && b.type !== 'coin' && b.owner !== s.owner && Math.abs(b.y - s.y) < 1.6 && Math.hypot(b.x - s.x, b.z - s.z) < 1.2) { this._break(b); if (b.type === 'bomb') this._explode(b, I.bombRadius); }
  }

  /** 1位の頭の上を飛び、沈んでためてから高く跳び上がり、急降下する。落ちる瞬間にキノコを使われると、置いていかれる */
  _dive(dt, s) {
    const k = s.dive.kart;
    if (s.dive.laps.finished) { this._break(s); return; }
    if (k.rescue?.phase === 'close') s.miss ||= { y: k.loc.y, vx: 0, vz: 0 };      // 相手がコースから落ちたら、その場で爆発する
    s.fall += dt;
    const up = Math.min(1, s.fall / I.blueRise), lift = Math.min(1, Math.max(0, (s.fall - I.blueRise - I.blueWait) / I.blueLift)), fall = s.fall - I.blueRise - I.blueWait - I.blueLift, drop = Math.max(0, fall / I.blueDrop);
    s.phase = drop > 0 ? 'drop' : lift > 0 ? 'lift' : 'hover';
    if (s.fall <= dt) s.from = [s.x - k.x, s.y - k.y, s.z - k.z];
    const top = I.blueHeight + I.blueLiftHeight, e = up * up * (3 - 2 * up), jump = Math.max(0, (lift - 0.3) / 0.7), was = s.y;
    const h = drop > 0 ? top - (top - 0.5) * drop ** 2.6 : I.blueHeight - I.blueDip * Math.sin(Math.PI * Math.min(1, lift / 0.3)) + I.blueLiftHeight * (1 - (1 - jump) ** 3);
    if (!s.miss && drop > 0 && k.mushroomAt !== undefined && this.time - k.mushroomAt <= fall + I.blueDodge) s.miss = { y: k.y, vx: k.vx * 0.3, vz: k.vz * 0.3 };
    if (s.miss) {
      s.x += s.miss.vx * dt; s.z += s.miss.vz * dt;
      const l = this.track.locate(s.x, s.z, s.loc.i, s.loc);
      s.y = (l.void ? s.miss.y : l.y) + h; s.vy = (s.y - was) / dt;
      if (drop >= 1) this._explode(s, I.blueRadius, null, s.dive);
      return;
    }
    s.x = k.x + s.from[0] * (1 - e); s.z = k.z + s.from[2] * (1 - e); s.y = k.y + s.from[1] * (1 - e) + h * e;
    s.vx = k.vx; s.vz = k.vz; s.vy = (s.y - was) / dt;
    this.track.locate(s.x, s.z, k.loc.i, s.loc);
    if (drop >= 1) this._explode(s, I.blueRadius, s.dive);
  }

  // ---------- 当たり ----------
  /** 車のまわりを3等分したエリアが、回っている物と一緒に回る。sの方向を受け持つ物を返す。輪の外なら undefined、空きエリアなら null */
  _sector(e, s) {
    const k = e.kart, fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), dx = s.x - k.x, dz = s.z - k.z;
    const f = dx * fx + dz * fz, r = dz * fx - dx * fz, a = k.reach + k.radius + 0.85, b = k.radius + 1.05;   // orbitOffset と同じ輪
    if (Math.hypot(f / (a + 0.5), r / (b + 0.5)) > 1) return undefined;
    const angle = Math.atan2(r / b, f / a) - this.time * I.orbitSpeed;
    return e.orbit.find((o) => Math.abs(wrap(angle - o.phase)) <= Math.PI / 3 + 1e-6) || null;
  }

  /** 回っている物で防ぐ。輪に入った瞬間のエリアで決まり、空きエリアから入った物はそのまま通る */
  _shield(e, s) {
    if (!e.orbit.length) return false;
    const o = this._sector(e, s), bit = 1 << e.index;
    if (o === undefined) { s.open &= ~bit; return false; }
    if (!o) { s.open |= bit; return false; }
    if (s.open & bit) return false;
    this._break(o); this._break(s);
    const bomb = s.type === 'bomb' ? s : o.type === 'bomb' ? o : null;
    if (bomb) this._explode(bomb, I.bombRadius);
    return true;
  }

  _contacts() {
    const list = this.shots;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (s.gone || s.type === 'blue') continue;
      if (GOOD.has(s.type)) {                                    // 落ちているキノコとスターは、触った車に効く
        const e = s.still && this.race.entries.find(({ kart: k }) => !k.rescue && !(k.spin > 0) && !(k.bullet > 0) && level(k, s.y) && distance(k, s.x, s.z) < 0.6);
        if (e && s.type === 'coin') { this._remove(s); e.kart.give('coin'); this.events.push({ type: 'coin', x: s.x, y: s.y + 0.7, z: s.z, index: e.index, player: e.isPlayer }); }
        else if (e) { this._remove(s); this._power(s.type, e.kart); this.events.push({ type: 'use', id: s.type, x: s.x, y: s.y, z: s.z }); }
        continue;
      }
      // もの同士: 構えたアイテムで防げる
      for (let j = i + 1; j < list.length; j++) {
        const o = list[j];
        if (o.gone || o.type === 'blue' || GOOD.has(o.type) || (s.still && o.still) || (s.loose && o.loose) || (s.held && o.held) || (s.owner === o.owner && Math.min(s.age, o.age) < 0.5 && (s.held || o.held))) continue;
        if (Math.abs(s.y - o.y) > 1.6 || Math.hypot(s.x - o.x, s.z - o.z) > 1.15) continue;
        const bomb = s.type === 'bomb' ? s : o.type === 'bomb' ? o : null;
        this._break(s); this._break(o);
        if (bomb) this._explode(bomb, I.bombRadius);
        break;
      }
      if (s.gone) continue;
      if (s.loose && !s.still) continue;
      for (const e of this.race.entries) {
        const k = e.kart;
        if (k.rescue || (e === s.owner && (s.held || s.age < (s.safe ?? 0.7))) || !level(k, s.y)) continue;
        if (!s.held && this._shield(e, s)) break;
        if (Math.abs(s.x - k.x) > 6 || Math.abs(s.z - k.z) > 6 || distance(k, s.x, s.z) > 0.45) continue;
        if (s.held && this._shield(e, s)) break;                 // ほかの車が構えている物は、車に当たるときだけ防ぐ
        if (s.type === 'bomb') this._explode(s, I.bombRadius);
        else if (!(k.guard > 0) || k.mighty) { this._hit(e, 'spin', false, s.loose ? null : s.owner); this._break(s); }
        else if (s.type === 'red' && !s.held) this._break(s);   // くらっている最中の相手に当たったアカは、割れるだけ
        else continue;
        break;
      }
    }
  }

  /** by = ガッツポーズする人。バナナ、ミドリ、アカが防がれずに当たったときだけ渡す。自分で当たったときは喜ばない */
  _hit(e, kind, force, by) {
    if (!e.kart.hit(kind, undefined, force)) return;
    this.events.push({ type: 'hit', x: e.kart.x, y: e.kart.y, z: e.kart.z });
    if (by && by !== e) this.events.push({ type: 'score', index: by.index });
  }
  _break(s) { this.events.push({ type: 'break', id: s.type, x: s.x, y: s.y, z: s.z }); this._remove(s); }
  _remove(s) { s.gone = true; const e = s.owner; if (e.held === s) e.held = null; if (e.orbit.length) e.orbit = e.orbit.filter((o) => o !== s); }

  /** force: 攻撃直後の保護を無視して必ず当てる相手。spare: 当てない相手 */
  _explode(s, radius, force = null, spare = null) {
    this._remove(s);
    this.events.push({ type: 'explode', id: s.type, x: s.x, y: s.y + 0.5, z: s.z, radius });
    for (const e of this.race.entries) if (e !== spare && !e.kart.rescue && Math.abs(e.kart.y - s.y) < 4 && distance(e.kart, s.x, s.z) < radius) this._hit(e, 'blast', e === force);
    this.blasts.push({ x: s.x, y: s.y, z: s.z, radius, spare, time: I.blastStay });
    for (const o of this.shots) if (!o.gone && o.type !== 'blue' && o.type !== 'coin' && Math.hypot(o.x - s.x, o.z - s.z) < radius) this._break(o);
  }

  /** 爆発のあと少しの間は、炎に入った車も巻き込む */
  _blasts(dt) {
    for (const b of this.blasts) {
      b.time -= dt;
      for (const e of this.race.entries) if (e !== b.spare && !e.kart.rescue && Math.abs(e.kart.y - b.y) < 4 && distance(e.kart, b.x, b.z) < b.radius * 0.92) this._hit(e, 'blast');
    }
    if (this.blasts.length) this.blasts = this.blasts.filter((b) => b.time > 0);
  }

  // ---------- CPU ----------
  _cpu(dt, e) {
    const k = e.kart, L = this.track.length, order = this.race.order;
    const ahead = order[e.rank - 2], behind = order[e.rank];
    const front = ahead ? ahead.progress - e.progress : 999, rear = behind ? e.progress - behind.progress : 999;
    if (e.orbit.length) {
      e.holdTime -= dt;
      if ((e.think -= dt) > 0) return;
      const type = e.orbit[0].type, aim = front < 32 && ahead && Math.abs(wrap(Math.atan2(ahead.kart.x - k.x, ahead.kart.z - k.z) - k.yaw)) < 0.09;
      if (type === 'banana' ? rear < 12 : type === 'green' ? aim : front < 60) { this._fire(e, type === 'banana'); e.think = 1 + Math.random() * 2; }
      else if (e.holdTime <= 0) { this._fire(e, type === 'banana' || rear < 25); e.think = 1.5; }
      return;
    }
    if (e.held) {
      e.holdTime -= dt;
      const s = e.held, aimed = front < 32 && ahead && Math.abs(wrap(Math.atan2(ahead.kart.x - k.x, ahead.kart.z - k.z) - k.yaw)) < 0.09;
      const go = s.type === 'banana' ? rear < 9 && e.holdTime < 5 : s.type === 'green' ? aimed : s.type === 'red' ? front < 70 : front < 42 && front > 18;
      if (go || e.holdTime <= 0) this._throw(e, s.type === 'banana' || (!go && rear < 25));
      return;
    }
    if (!e.item || (e.think -= dt) > 0 || e.laps.finished || k.airTime > 0.3) return;
    const straight = Math.abs(e.driver._curve(k.loc.s + 8, 34)) < 1 / 140;
    if (e.item.startsWith('mushroom') && (!straight || k.boost > 0 || k.loc.ramp > 0 || k.drift)) return;
    if (e.item === 'ink' && e.rank === 1) { e.item = null; return; }
    if (e.item === 'star' && k.boost > 0.5) return;
    const base = e.item.replace('3', '');
    if (THROW.has(base)) e.holdTime = base === 'red' && e.rank > 1 ? 1 : 2 + Math.random() * 6;
    if (THROW.has(base) && e.item.endsWith('3')) e.holdTime = 8 + Math.random() * 6;
    this._use(e);
    e.think = 1 + Math.random() * 1.5;
  }

  /** CPUがよけるもの。前方にあるワナの横位置を返す */
  trapAhead(k, range) {
    for (const s of this.shots) {
      if (!s.still || s.gone || GOOD.has(s.type)) continue;
      const ahead = (s.x - k.x) * k.loc.tx + (s.z - k.z) * k.loc.tz;
      if (ahead < 1 || ahead > range || Math.abs(s.y - k.y) > 3) continue;
      const d = k.loc.d + (s.x - k.x) * k.loc.rx + (s.z - k.z) * k.loc.rz;
      if (Math.abs(d - k.loc.d) < k.radius + 1.4) return d;
    }
    return null;
  }

  /** プレイヤーをねらって近づいているもの(警告用) */
  threat(e) {
    let best = null;
    for (const s of this.shots) {
      if (s.held || s.still || s.loose || s.gone || s.type === 'bomb') continue;
      const aimed = s.type === 'blue' ? this.race.order[0] === e : s.type === 'red' ? s.target === e : s.owner !== e;
      if (!aimed) continue;
      const k = e.kart, dx = s.x - k.x, dz = s.z - k.z, dist = Math.hypot(dx, dz);
      if (dist > (s.type === 'green' ? 22 : 60) || (s.type !== 'blue' && dx * Math.sin(k.yaw) + dz * Math.cos(k.yaw) > 0)) continue;
      if (!best || dist < best.dist) best = { type: s.type, dist };
    }
    return best;
  }
}
