// 対戦相手から届いたものの検査。決まった名前と、決まった範囲の数字だけを通し、それ以外は捨てる。
// 改造したゲームから変なデータを送られても、止まったり、おかしな物が出たりしないようにするため。
import { CONFIG } from './config.js';

const I = CONFIG.items, FAR = 5000;                               // コースの外側の限界(m)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const real = Number.isFinite;

// 検査の部品。合っていれば値を、だめなら undefined を返す
const num = (a, b) => (v) => (real(v) ? clamp(v, a, b) : undefined);
const int = (a, b) => (v) => (Number.isInteger(v) && v >= a && v <= b ? v : undefined);
const one = (...list) => (v) => (list.includes(v) ? v : undefined);
const flag = (v) => v === true;
const place = (v) => (real(v) && Math.abs(v) <= FAR ? v : undefined);
const maybe = (f) => Object.assign((v) => (v === undefined || v === null ? undefined : f(v)), { free: true });

const SPINS = ['spin', 'flat', 'blast'], THINGS = [...Object.keys(I.odds), 'banana', 'green', 'red', 'bomb', 'blue', 'mushroom', 'star', 'coin'];
const POINT = { x: place, y: place, z: place }, seat = int(0, CONFIG.net.max - 1), many = int(0, 999);

/** 車の出来事 */
const KART = {
  hop: {}, driftStart: {}, ramp: {}, trick: {}, zap: {}, rescueStart: {}, rescuePlaced: {}, rescueEnd: {}, bulletEnd: {}, splash: {},
  spin: { time: num(0, 6), kind: maybe(one(...SPINS)) }, hit: { kind: maybe(one(...SPINS)) },
  boost: { time: num(0, 6), kind: one('blue', 'orange', 'dash', 'trick', 'slip', 'rocket') },
  land: { power: num(0, 60) }, charge: { level: int(1, 2) }, wall: { power: num(0, 80), side: num(-1, 1) },
  coins: { lost: int(0, I.maxCoins), onRoad: flag }, bump: { ...POINT, power: num(0, 80), quiet: flag },
};
/** アイテムの出来事 */
const ITEM = {
  box: { ...POINT, i: many, row: maybe(many) }, coin: { ...POINT, i: maybe(many), index: maybe(seat) },
  orbit: POINT, bounce: POINT, hit: POINT, use: { ...POINT, id: one(...THINGS) }, pop: { ...POINT, id: maybe(one(...THINGS)) }, break: { ...POINT, id: one(...THINGS) },
  squid: { index: seat }, squirt: { index: seat }, bolt: { index: seat }, score: { index: seat },
  drop: { ...POINT, index: maybe(seat), back: flag }, throw: { ...POINT, index: seat, back: flag }, explode: { ...POINT, id: one(...THINGS), radius: num(0, 15) },
};

function pass(table, v) {
  if (!v || typeof v !== 'object' || !Object.hasOwn(table, v.type)) return null;
  const out = { type: v.type };
  for (const [name, check] of Object.entries(table[v.type])) {
    const ok = check(v[name]);
    if (ok !== undefined) out[name] = ok; else if (!check.free) return null;
  }
  return out;
}
export const kartEvent = (v) => pass(KART, v);
export const itemEvent = (v) => pass(ITEM, v);
/** 一覧の形をしていなければ空にし、長すぎる分は捨てる */
export const few = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);

/** ホストが決めた効果 ['hit', 種類, 時間] か [効果, 値] */
export function command(c) {
  if (!Array.isArray(c)) return null;
  const [what, a, b] = c;
  if (what === 'hit') return SPINS.includes(a) ? ['hit', a, real(b) ? clamp(b, 0, 6) : undefined] : null;
  return ['mushroom', 'star', 'bullet', 'bulletEnd', 'ink', 'coin', 'mini'].includes(what) ? [what, real(a) ? clamp(a, 0, I.miniTime * 1.15) : undefined] : null;
}

const LIMIT = { boost: 6, trick: 3, spin: 6, star: I.starTime, mini: I.miniTime * 1.15, ink: I.inkTime, bullet: I.bulletTime + 1, guard: 8 };
/** 車の状態。おかしな位置なら false。残り時間などは、ふつうに遊んで届く範囲に収める */
export function stateOk(s) {
  if (![s.x, s.y, s.z].every((v) => real(v) && Math.abs(v) <= FAR) || !real(s.yaw) || Math.abs(s.yaw) > 1e4 || !real(s.t) || !real(s.finishTime)) return false;
  for (const [n, max] of Object.entries(LIMIT)) s[n] = Math.min(s[n], max);
  s.coins = Math.min(s.coins, I.maxCoins); s.driftLevel = Math.min(s.driftLevel, 2); s.rescue = Math.min(s.rescue, 2);
  return true;
}

/** レースの組み合わせ。grid は 0 から人数までの数が1回ずつ入った並び */
export function planOk(m, my, carOk) {
  const n = Array.isArray(m.slots) ? m.slots.length : 0;
  return n > 0 && n <= CONFIG.net.max && int(1, 250)(m.n) !== undefined
    && m.slots.every((s) => s && typeof s === 'object' && (s.id === null || Number.isInteger(s.id)) && carOk(s.car))
    && Array.isArray(m.grid) && m.grid.length === n && [...m.grid].sort((a, b) => a - b).every((v, i) => v === i)
    && m.slots.filter((s) => s.id === my).length === 1;
}
/** グランプリの途中経過 { cup, round, total }。total は並びごとの、前のレースまでのポイント */
export function gpState(g, count, cupOf) {
  const cup = g && typeof g === 'object' ? cupOf(g.cup) : null;
  if (!cup || int(0, cup.courses.length - 1)(g.round) === undefined || few(g.total, count).length !== count || !g.total.every((v) => int(0, 999)(v) !== undefined)) return null;
  const order = few(g.order, count);
  return { cup: cup.id, round: g.round, total: g.total.slice(0, count), order: order.length === count && order.every((v) => int(0, count - 1)(v) !== undefined) ? order : null };
}
/** 結果の一覧。同じ車が2回出てくるものは通さない */
export function resultRows(rows, count) {
  const out = few(rows, count).filter((r) => r && int(0, count - 1)(r.gid) !== undefined && real(r.time) && r.time >= 0).map((r) => ({ gid: r.gid, time: r.time }));
  return new Set(out.map((r) => r.gid)).size === out.length ? out : [];
}
