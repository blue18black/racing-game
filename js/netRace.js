// 対戦中の同期。自分の車は自分の端末で動かし、アイテムの判定とCPUの車はホストの端末で動かす。
// ほかの車は、届いた位置と速度から「今いるはずの所」を計算して動かす。
import { CONFIG } from './config.js';
import { CpuDriver } from './cpu.js';
import { Items, weight } from './items.js';
import { Kart } from './kart.js';
import { command, few, itemEvent, kartEvent, stateOk } from './netCheck.js';

const I = CONFIG.items, N = CONFIG.net, P = CONFIG.physics;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const REV = ['', 'early', 'perfect', 'good', 'late'], SPIN = ['spin', 'flat', 'blast'], SHOTS = ['banana', 'green', 'red', 'bomb', 'blue', 'mushroom', 'star', 'coin'];
const ITEMS = Object.keys(I.odds), PHASES = ['hover', 'lift', 'drop'];
const at = (list, v) => Math.max(0, list.indexOf(v));

// ---------- 車1台の状態の並び。[名前, 倍率] は、倍率を掛けて2バイトで送る ----------
const FLOATS = ['x', 'y', 'z', 'yaw'];
const SHORTS = [['vx', 100], ['vy', 100], ['vz', 100], ['speed', 100], ['steer', 30000]];
const TIMERS = ['driftCharge', 'boost', 'trick', 'spin', 'star', 'mini', 'ink', 'bullet', 'guard'];          // 毎回少しずつ減る残り時間(driftCharge だけは増える)
const STATUS = new Set(['spin', 'star', 'mini', 'ink', 'bullet', 'guard']);
const SIZE = 1 + 4 + 16 + 10 + 18 + 2 + 2 + 4 + 10;

function pack(v, o, gid, e, race, ack, input) {
  const k = e.kart, l = e.laps;
  v.setUint8(o, gid); v.setFloat32(o + 1, race.time); o += 5;
  for (const n of FLOATS) { v.setFloat32(o, k[n]); o += 4; }
  for (const [n, m] of SHORTS) { v.setInt16(o, clamp(Math.round(k[n] * m), -32768, 32767)); o += 2; }
  for (const n of TIMERS) { v.setUint16(o, clamp(Math.round(k[n] * 100), 0, 65535)); o += 2; }
  v.setUint16(o, k.loc.i || 0); v.setUint16(o + 2, ack & 65535); v.setFloat32(o + 4, e.finishTime || 0); o += 8;
  const flags = (k.grounded ? 1 : 0) | (k.offroad ? 2 : 0) | (l.finished ? 4 : 0) | (input?.item ? 8 : 0) | (input?.brake ? 16 : 0) | (input?.itemBack ? 32 : 0);
  for (const b of [flags, k.drift + 1, k.driftLevel, at(SPIN, k.spinKind), at(REV, k.rev), k.rescue ? (k.rescue.phase === 'close' ? 1 : 2) : 0, k.coins, l.lap, l.checkpoint, (input?.presses || 0) & 255]) v.setUint8(o++, b);
  return o;
}

function unpack(v, o) {
  const s = { gid: v.getUint8(o), t: v.getFloat32(o + 1) }; o += 5;
  for (const n of FLOATS) { s[n] = v.getFloat32(o); o += 4; }
  for (const [n, m] of SHORTS) { s[n] = v.getInt16(o) / m; o += 2; }
  for (const n of TIMERS) { s[n] = v.getUint16(o) / 100; o += 2; }
  s.i = v.getUint16(o); s.ack = v.getUint16(o + 2); s.finishTime = v.getFloat32(o + 4); o += 8;
  const b = (n) => v.getUint8(o + n), f = b(0);
  Object.assign(s, { grounded: !!(f & 1), offroad: !!(f & 2), finished: !!(f & 4), item: !!(f & 8), brake: !!(f & 16), itemBack: !!(f & 32),
    drift: clamp(b(1) - 1, -1, 1), driftLevel: b(2), spinKind: SPIN[b(3)] || 'spin', rev: REV[b(4)] || '', rescue: b(5), coins: b(6), lap: b(7), checkpoint: b(8), presses: b(9) });
  return stateOk(s) ? s : null;
}

/** ホスト以外の端末のアイテム。判定はせず、届いたものを映す */
class MirrorItems extends Items {
  step(dt) {
    this.time += dt;
    for (const list of [this.boxes, this.coins]) for (const o of list) if (o.wait > 0) o.wait -= dt;
    for (const q of this.squids) { q.t += dt; if (q.t >= I.squidTime) q.done = true; }
    this.squids = this.squids.filter((q) => q.t < I.squidTime + 0.75);
    for (const e of this.race.entries) if (e.roll > 0) e.roll = Math.max(0.001, e.roll - dt);
    for (const s of this.shots) {
      s.age += dt;
      if (s.held) { this._follow(s); continue; }
      if (s.still) continue;
      this._glide(s, dt);
      for (const n of ['x', 'y', 'z']) { s.err[n] *= Math.exp(-14 * dt); s[n] = s.sim[n] + s.err[n]; }
      if (s.type !== 'blue') s.yaw = Math.atan2(s.vx, s.vz);
    }
  }

  _glide(s, dt) {
    const p = s.sim;
    p.x += s.vx * dt; p.z += s.vz * dt;
    const l = this.track.locate(p.x, p.z, s.loc.i, s.loc);
    if (s.type === 'blue') { if (s.phase !== undefined) p.y += s.vy * dt; else if (!l.void) p.y = l.y; return; }
    const ground = l.void ? -Infinity : l.y;
    if (p.y > ground + 0.1) { s.vy -= weight(s) * dt; p.y += s.vy * dt; }
    if (p.y < ground && p.y > ground - 2) { p.y = ground; s.vy = Math.max(0, s.vy); }
  }

  /** 届いた一覧に合わせる。list の1つは { id, type, held, still, loose, owner, target, x, y, z, vx, vy, vz, phase, age } */
  sync(list, late) {
    const old = new Map(this.shots.map((s) => [s.id, s]));
    this.shots = list.map((d) => {
      const was = old.get(d.id), s = was || { ...d, gone: false, open: 0, yaw: d.owner.kart.yaw, loc: { i: d.owner.kart.loc.i }, err: { x: 0, y: 0, z: 0 } };
      const shown = was && !was.held ? { x: s.x, y: s.y, z: s.z } : null;
      Object.assign(s, d);
      if (s.held) return s;
      s.sim = { x: d.x, y: d.y, z: d.z };
      if (s.still) { this.track.locate(s.x, s.z, s.loc.i, s.loc); return s; }
      this._glide(s, late);
      if (shown) for (const n of ['x', 'y', 'z']) s.err[n] = shown[n] - s.sim[n];
      if (Math.hypot(s.err.x, s.err.y, s.err.z) > 7) s.err = { x: 0, y: 0, z: 0 };
      for (const n of ['x', 'y', 'z']) s[n] = s.sim[n] + s.err[n];
      return s;
    });
    for (const e of this.race.entries) { e.held = null; e.orbit = []; }
    for (const s of this.shots) if (s.held) { if (s.phase !== undefined) s.owner.orbit.push(s); else s.owner.held = s; }
  }
}

export class NetRace {
  /** slots = 全員に共通の並びの { id, name, car }(id が null ならCPU)。my はその中の自分の位置 */
  constructor(link, number, slots, my) {
    this.link = link; this.host = link.isHost; this.number = number; this.slots = slots; this.my = my;
    this.order = [my, ...slots.keys()].filter((g, i) => !i || g !== my);       // この端末での並び。自分が先頭
    this.ready = new Promise((r) => { this._go = r; });
    this.startAt = null; this.closed = false; this.ended = false;
    this.presses = 0; this.input = {}; this.sentAt = 0; this.shotId = 0; this.outItems = []; this.outKarts = [];
  }
  local(gid) { return this.order.indexOf(gid); }
  begin(at) { this.startAt = at; this._go(); }
  stop() { this.closed = true; this._go(); }
  /** レースの時計(秒)。0でカウントダウンが始まる。全員の端末でそろう */
  clock() { return this.startAt === null ? -1 : (this.link.now() - this.startAt) / 1000; }

  // ---------- race.js から呼ばれる ----------
  /** 並びの i 番目を、この端末で動かすか */
  kind(i) { const g = this.order[i]; return g === this.my ? 'me' : this.slots[g].id === null && this.host ? 'cpu' : 'remote'; }
  items(race) { return this.host ? new Items(race) : new MirrorItems(race); }

  attach(race) {
    this.race = race; this.first = null; this.lastEnd = null;
    this.entries = this.slots.map((s, g) => race.entries[this.local(g)]);        // 共通の並び
    this.entries.forEach((e, g) => {
      const k = e.kart;
      Object.assign(e, { gid: g, name: this.slots[g].name, human: this.slots[g].id !== null, seq: 0, state: null, input: { presses: 0 } });
      if (!e.remote) return;
      k.remote = true;
      k.emit = (type, data) => { if (type === 'splash') k.events.push({ type, ...data }); };          // 出来事は、動かしている端末から届く
      if (!this.host) { k.hit = () => false; return; }
      // ホストが決めた効果は、手元の見本にも当て、動かしている人へも伝える
      const tell = (...cmd) => { e.seq++; this.link.send({ k: 'cmd', n: this.number, s: e.seq, c: cmd }, this.slots[g].id); };
      k.hit = (kind, time, force) => { const ok = Kart.prototype.hit.call(k, kind, time, force); if (ok) tell('hit', kind, time ?? null); return ok; };
      k.give = (what, v) => { Kart.prototype.give.call(k, what, v); tell(what, v ?? null); };
    });
  }

  /** 1刻みの最初に呼ぶ */
  before(dt, input) {
    if (input.itemPressed) this.presses++;
    this.input = { item: input.item, brake: input.brake, itemBack: input.itemBack, presses: this.presses };
    for (const e of this.entries) if (e.remote) this._puppet(e, dt);
  }

  /** ほかの人の車を、今いるはずの所へ動かす */
  _puppet(e, dt) {
    const k = e.kart, s = e.state, l = k.loc;
    k.savePrev();
    if (this.race.phase === 'race' && !e.laps.finished) e.laps.time += dt;
    if (!s) return;
    for (const n of TIMERS) if (n !== 'driftCharge') k[n] = Math.max(0, k[n] - dt);
    if ((k.mini > 0) !== k.size < 1) k._scale(k.mini > 0 ? I.miniScale : 1);
    const age = clamp(this.race.time - s.t, 0, N.predict), yaw = s.yaw + s.turn * age, mid = s.turn * age * 0.5, c = Math.cos(mid), n = Math.sin(mid);
    const vx = s.vx * c + s.vz * n, vz = s.vz * c - s.vx * n;
    const x = s.x + vx * age, z = s.z + vz * age;
    // 見た目の位置は、速度で進めながら、正しい位置へなめらかに寄せる
    k.x += vx * dt; k.z += vz * dt;
    const pull = 1 - Math.exp(-N.smooth * dt), far = Math.hypot(x - k.x, z - k.z) > N.snap;
    if (far) { k.x = x; k.z = z; k.yaw = yaw; } else { k.x += (x - k.x) * pull; k.z += (z - k.z) * pull; k.yaw += s.turn * dt + wrap(yaw - k.yaw) * pull; }
    k.track.locate(k.x, k.z, far ? s.i : l.i, l);
    const ground = l.void ? -Infinity : l.y;
    let y = s.y + (s.grounded || s.rescue ? 0 : s.vy * age - 0.5 * P.gravity * age * age);
    if (s.grounded && ground > -Infinity) y = ground; else if (!s.rescue) y = Math.max(y, ground);
    k.y = far || (s.grounded && ground > -Infinity && Math.abs(k.y - y) < 0.6) ? y : k.y + (y - k.y) * (1 - Math.exp(-22 * dt));
    k.vx = vx; k.vz = vz; k.vy = s.vy; k.speed = s.speed; k.steer += (s.steer - k.steer) * (1 - Math.exp(-18 * dt));
    k.airTime = s.grounded ? 0 : k.airTime + dt;
    if (far) k.savePrev();
  }

  /** 1刻みの最後に呼ぶ。この端末で起きた出来事を集める */
  after() {
    for (const e of this.entries) for (const v of e.kart.events) {
      if (v.sent) continue;
      v.sent = true;
      if (!e.remote && v.type !== 'splash') this.outKarts.push([e.gid, v]);
    }
    if (!this.host) return;
    for (const v of this.race.items.events) {
      if (v.sent) continue;
      v.sent = true;
      this.outItems.push(v.index === undefined ? v : { ...v, index: this.order[v.index] });
    }
  }

  /** 1コマに1回呼ぶ。間隔をあけて送る */
  flush() {
    const now = performance.now(), race = this.race;
    if (this.closed || !race || now - this.sentAt < (this.host ? N.hostEvery * (1 + Math.max(0, this.link.others.size - 3) * 0.1) : N.playerEvery)) return;          // 人数が多いほど、ホストは少し間をあける
    this.sentAt = now;
    if (this.outKarts.length || this.outItems.length) {
      this.link.send({ k: 'ev', n: this.number, c: tidy(this.outKarts), i: tidy(this.outItems) });
      this.outKarts = []; this.outItems = [];
    }
    if (!this.host) {
      const v = new DataView(new ArrayBuffer(2 + SIZE));
      v.setUint8(0, 1); v.setUint8(1, this.number & 255);
      pack(v, 2, this.my, race.player, race, this.done || 0, this.input);
      this.link.sendFast(v.buffer);
      return;
    }
    this.link.sendFast(this._snapshot());
    this._judge();
  }

  _snapshot() {
    const race = this.race, shots = race.items.shots.filter((s) => !s.gone).slice(0, 90);
    const v = new DataView(new ArrayBuffer(7 + this.entries.length * (SIZE + 5) + 1 + shots.length * 28));
    v.setUint8(0, 2); v.setUint8(1, this.number & 255); v.setFloat32(2, race.time); v.setUint8(6, this.entries.length);
    let o = 7;
    for (const e of this.entries) {
      if (e.remote && e.raw) { new Uint8Array(v.buffer, o, SIZE).set(e.raw); o += SIZE; }             // 本人から届いたものを、そのまま回す
      else o = pack(v, o, e.gid, e, race, 0, null);
      for (const b of [e.item ? at(ITEMS, e.item) + 1 : 0, e.next ? at(ITEMS, e.next) + 1 : 0, e.count]) v.setUint8(o++, b);
      v.setUint16(o, Math.round(Math.max(0, e.roll) * 1000)); o += 2;
    }
    v.setUint8(o++, shots.length);
    for (const s of shots) {
      const blue = s.type === 'blue', phase = s.phase === undefined ? 0 : blue ? at(PHASES, s.phase) + 1 : 1;
      v.setUint16(o, (s.id ||= ++this.shotId)); v.setUint8(o + 2, at(SHOTS, s.type));
      v.setUint8(o + 3, (s.held ? 1 : 0) | (s.still ? 2 : 0) | (s.loose ? 4 : 0) | (phase << 3));
      v.setUint8(o + 4, s.owner.gid); v.setUint8(o + 5, s.target ? s.target.gid : 255);
      v.setFloat32(o + 6, s.x); v.setFloat32(o + 10, s.y); v.setFloat32(o + 14, s.z);
      [s.vx, s.vy, s.vz].forEach((n, i) => v.setInt16(o + 18 + i * 2, clamp(Math.round(n * 100), -32768, 32767)));
      v.setInt16(o + 24, blue ? 0 : Math.round((s.phase || 0) * 1000)); v.setUint16(o + 26, Math.min(65535, Math.round(s.age * 100)));
      o += 28;
    }
    return v.buffer;
  }

  /** 人が全員ゴールするか、最初の人のゴールから時間がたったら、終わりにする */
  _judge() {
    const race = this.race, people = this.entries.filter((e) => e.human), done = people.filter((e) => e.laps.finished);
    if (this.ended || !done.length) return;
    this.first ??= race.time;
    if (done.length === people.length) this.lastEnd ??= race.time;
    if ((this.lastEnd === null || race.time < this.lastEnd + N.endDelay) && race.time < this.first + N.wait) return;
    this.ended = true;
    const rows = race.results().map((r) => { const e = race.entries[r.index]; return { gid: e.gid, time: e.human && !e.laps.finished ? 0 : r.time }; });
    this.link.send({ k: 'end', n: this.number, rows: tidy(rows) });
    this.onEnd?.(rows);
  }

  // ---------- 届いたもの ----------
  /** from = 送ってきた人の id(ホストが受けるときだけ使う) */
  fast(from, buffer) {
    const v = new DataView(buffer), race = this.race;
    if (!race || this.closed || v.byteLength < 2 || v.getUint8(1) !== (this.number & 255)) return;
    if (this.host) {
      if (v.getUint8(0) !== 1 || v.byteLength !== 2 + SIZE) return;
      const s = unpack(v, 2), e = s && this.entries[s.gid];
      if (!e?.remote || this.slots[s.gid].id !== from || !this._take(e, s)) return;          // 他人の車は動かせない
      e.raw = new Uint8Array(buffer, 2, SIZE);
      const i = e.input;
      if (i.last !== undefined && s.presses !== i.last) i.itemPressed = true;
      Object.assign(i, { last: s.presses, item: s.item, brake: s.brake, itemBack: s.itemBack });
      e.kart.lag = (this.link.others.get(from)?.rtt || 0) / 1000;
      return;
    }
    if (v.getUint8(0) !== 2 || v.byteLength < 8) return;
    const t = v.getFloat32(2), n = v.getUint8(6);
    if (t <= (this.heard ?? -1) || n !== this.entries.length) return;
    let o = 7 + n * (SIZE + 5);
    if (!Number.isFinite(t) || v.byteLength <= o || v.byteLength !== o + 1 + v.getUint8(o) * 28) return;          // 長さが合わないものは読まない
    this.heard = t;
    o = 7;
    for (let j = 0; j < n; j++) {
      const s = unpack(v, o), e = this.entries[j]; o += SIZE;
      if (s && e.remote) this._take(e, s);
      const item = ITEMS[v.getUint8(o) - 1] || null, next = ITEMS[v.getUint8(o + 1) - 1] || null, roll = v.getUint16(o + 3) / 1000;
      Object.assign(e, { item, next, count: v.getUint8(o + 2), roll: roll > 0 ? Math.max(0.001, roll - Math.max(0, race.time - t)) : 0 });
      o += 5;
    }
    const list = [];
    for (let j = v.getUint8(o++); j > 0; j--, o += 28) {
      const type = SHOTS[v.getUint8(o + 2)], f = v.getUint8(o + 3), p = f >> 3, owner = this.entries[v.getUint8(o + 4)];
      if (!type || !owner || ![6, 10, 14].every((d) => Math.abs(v.getFloat32(o + d)) < 5000)) continue;
      list.push({ id: v.getUint16(o), type, held: !!(f & 1), still: !!(f & 2), loose: !!(f & 4), owner, target: this.entries[v.getUint8(o + 5)],
        x: v.getFloat32(o + 6), y: v.getFloat32(o + 10), z: v.getFloat32(o + 14), vx: v.getInt16(o + 18) / 100, vy: v.getInt16(o + 20) / 100, vz: v.getInt16(o + 22) / 100,
        phase: !p ? undefined : type === 'blue' ? PHASES[p - 1] : v.getInt16(o + 24) / 1000, age: v.getUint16(o + 26) / 100 });
    }
    race.items.sync(list, clamp(race.time - t, 0, N.predict));
  }

  _take(e, s) {
    const k = e.kart, was = e.state;
    if (was && s.t <= was.t) return false;
    const gap = was ? s.t - was.t : 0, turn = gap > 0.005 && gap < 0.4 ? clamp(wrap(s.yaw - was.yaw) / gap, -4, 4) : 0;
    s.turn = was ? was.turn * 0.35 + turn * 0.65 : 0;
    if (s.rescue !== (was?.rescue || 0) || s.spin > 0) s.turn = 0;
    e.state = s;
    const fresh = !this.host || s.ack >= e.seq;                  // こちらが当てた効果を、本人がまだ知らない間の古い状態は使わない
    for (const n of TIMERS) if (fresh || !STATUS.has(n)) k[n] = s[n];
    if (fresh) { k.coins = s.coins; k.spinKind = s.spinKind; }
    for (const n of ['grounded', 'offroad', 'drift', 'driftLevel', 'rev']) k[n] = s[n];
    k.rescue = s.rescue ? { phase: s.rescue === 1 ? 'close' : 'drop', t: k.rescue?.t || 0 } : null;
    const l = e.laps;
    l.lap = s.lap; l.checkpoint = s.checkpoint;
    if (s.finished && !l.finished) { l.finished = true; l.time = s.finishTime; this.race._finish(e); }
    return true;
  }

  /** 確実に届くほうの知らせ */
  message(from, m) {
    const race = this.race;
    if (!race || this.closed || m.n !== this.number) return;
    if (m.k === 'cmd' && !this.host && Number.isInteger(m.s)) {
      const k = race.player.kart, c = command(m.c);
      if (c?.[0] === 'hit') k.hit(c[1], c[2], true); else if (c) k.give(...c);
      this.done = m.s;
    }
    if (m.k === 'ev') {
      for (const pair of few(m.c, 60)) {
        const [gid, raw] = few(pair, 2), e = Number.isInteger(gid) ? this.entries[gid] : null, v = kartEvent(raw);
        if (!e?.remote || !v || (this.host && this.slots[gid].id !== from)) continue;
        e.kart.events.push({ ...v, sent: true });
        if (this.host) this.outKarts.push([gid, v]);
      }
      if (!this.host) for (const v of few(m.i, 120)) this._itemEvent(itemEvent(v));
    }
  }

  _itemEvent(v) {
    if (!v || (v.index !== undefined && !this.entries[v.index])) return;
    const items = this.race.items, e = v.index === undefined ? null : this.entries[v.index];
    if (v.type === 'box' && items.boxes[v.i]) items.boxes[v.i].wait = I.boxWait;
    if (v.type === 'coin' && items.coins[v.i]) items.coins[v.i].wait = I.coinWait;
    if (v.type === 'squid') { if (e) items.squids.push({ entry: e, t: 0, done: false }); return; }
    items.events.push({ ...v, sent: true, ...(e && { index: e.index, player: e.isPlayer }) });
  }

  /** 抜けた人の車は、CPUが引き継ぐ */
  replace(id) {
    const g = this.slots.findIndex((s) => s.id === id), e = this.entries?.[g];
    if (g < 0) return;
    this.slots[g] = { ...this.slots[g], id: null };
    if (!e) return;
    const k = e.kart;
    freeKart(k);
    e.remote = e.human = false; e.raw = null;
    if (k.rescue) k.startRescue();
    e.driver = new CpuDriver(k, this.race.track, this.race.level, 0.5);
    e.driver.items = this.race.items;
  }
}

/** 対戦のために差し替えたものを、元に戻す */
export function freeKart(k) { delete k.emit; delete k.hit; delete k.give; k.remote = false; k.lag = 0; }

/** 数字を短くして送る */
function tidy(list) { return JSON.parse(JSON.stringify(list, (key, v) => (key === 'sent' ? undefined : typeof v === 'number' ? Math.round(v * 1000) / 1000 : v))); }
