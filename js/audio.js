// 音のまとめ役。効果音はその場で合成する。曲は audio/ のファイルを流す(一覧は songs.js)。
import { save } from './save.js';
import { RECORDED } from './songs.js';
import { CONFIG } from './config.js';
import { ringing } from './gimmicks.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// 車ごとの走る音。[種類, 高さ]  gas=エンジン electric=モーター wheel=車輪だけ air=浮いて進む
const ENGINES = {
  'racing-car': ['gas', 1.35], 'retro-car': ['gas', 0.95], 'offroad-car': ['gas', 0.7], motorbike: ['gas', 1.2], scooter: ['gas', 1.5], 'cruiser-bike': ['gas', 0.62],
  'police-car': ['gas', 1.05], ambulance: ['gas', 0.75], 'fire-truck': ['gas', 0.55], tricycle: ['wheel', 0.9], 'delivery-bicycle': ['wheel', 1.3], skateboard: ['wheel', 1], 'baby-car': ['wheel', 1.2],
  'ball-rider': ['wheel', 0.6], 'e-kickboard': ['electric', 1.25], 'balance-scooter': ['electric', 1.1], 'flying-cloud': ['air', 1.2], 'big-truck': ['gas', 0.48], robot: ['electric', 0.55], 'magic-carpet': ['air', 1],
  runner: ['air', 0.9], swimmer: ['air', 0.6], 'first-grader': ['air', 1.1], stilts: ['wheel', 0.8], angel: ['air', 1.4], 'dragon-rider': ['air', 0.5], 'jet-plane': ['air', 1.7], ufo: ['electric', 1.4],
  vacuum: ['electric', 0.8], 'shopping-cart': ['wheel', 1.4], jockey: ['wheel', 0.55], carriage: ['wheel', 0.5], rickshaw: ['wheel', 0.7], 'steam-loco': ['gas', 0.42], 'ramen-car': ['gas', 0.85],
};

const FINAL = { rate: 1.09 };                                    // 最終ラップの曲の速さ。高さも一緒に上がる(約1.5半音)
const SAME = { podium: 'result' };                               // 同じ曲を使う場面
const KEEP = 3;                                                  // 長い曲は広げると大きい(1曲40〜60MB)ので、最近の分だけ覚えておく

// ---------- 効果音の材料 ----------
/** 音程のある音。f から to へ、dur 秒で変わりながら消える */
function tone(c, { f, to = f, dur = 0.15, type = 'square', vol = 0.2, at = 0, attack = 0.004, hold = 0, cut = 0 }) {
  const { ctx, t, out } = c, o = ctx.createOscillator(), g = ctx.createGain(), s = t + at;
  o.type = type;
  o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + dur);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + attack);
  if (hold) g.gain.setValueAtTime(vol, s + hold);
  g.gain.exponentialRampToValueAtTime(0.0006, s + dur);
  if (cut) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.connect(l); l.connect(g); } else o.connect(g);
  g.connect(out); o.start(s); o.stop(s + dur + 0.02);
}
/** ザーッという音。f から to へ、こもり方が変わる */
function hiss(c, { f = 2000, to = f, dur = 0.2, q = 0.8, type = 'bandpass', vol = 0.25, at = 0, attack = 0.004 }) {
  const { ctx, t, out, noise } = c, n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), s = t + at;
  n.buffer = noise; n.loop = true; b.type = type; b.Q.value = q;
  b.frequency.setValueAtTime(f, s); b.frequency.exponentialRampToValueAtTime(Math.max(30, to), s + dur);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + attack); g.gain.exponentialRampToValueAtTime(0.0006, s + dur);
  n.connect(b); b.connect(g); g.connect(out); n.start(s, Math.random()); n.stop(s + dur + 0.02);
}
/** 鍵盤や鉄琴のような音。倍音のゆれ(depth)が先に消えて、やわらかい余韻が残る。ratio が整数なら電子ピアノ、半端なら鉄琴に近い */
function key(c, { f, to = f, dur = 0.4, vol = 0.2, at = 0, ratio = 1, depth = 1.3, attack = 0.003 }) {
  const { ctx, t, out } = c, s = t + at, o = ctx.createOscillator(), m = ctx.createOscillator(), d = ctx.createGain(), g = ctx.createGain();
  for (const [n, r] of [[o, 1], [m, ratio]]) { n.frequency.setValueAtTime(f * r, s); if (to !== f) n.frequency.exponentialRampToValueAtTime(to * r, s + dur * 0.7); }
  d.gain.setValueAtTime(f * ratio * depth, s); d.gain.exponentialRampToValueAtTime(f * 0.02, s + dur * 0.45);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + attack); g.gain.exponentialRampToValueAtTime(0.0005, s + dur);
  m.connect(d); d.connect(o.frequency); o.connect(g); g.connect(out);
  for (const n of [o, m]) { n.start(s); n.stop(s + dur + 0.02); }
}
/** 重ねたシンセの和音。少しずつ高さをずらした音を、こもらせてから開く */
function chord(c, notes, { dur = 0.6, vol = 0.05, at = 0, from = 900, open = 5200 }) {
  const { ctx, t, out } = c, s = t + at, l = ctx.createBiquadFilter(), g = ctx.createGain();
  l.type = 'lowpass'; l.frequency.setValueAtTime(from, s); l.frequency.exponentialRampToValueAtTime(open, s + 0.06); l.frequency.exponentialRampToValueAtTime(from, s + dur);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + 0.008); g.gain.setValueAtTime(vol, s + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0005, s + dur);
  l.connect(g); g.connect(out);
  for (const f of notes) for (const cents of [-9, 0, 9]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = cents; o.connect(l); o.start(s); o.stop(s + dur + 0.02); }
}
const kick = (c, vol = 0.6, at = 0) => { tone(c, { f: 160, to: 45, dur: 0.24, type: 'sine', vol, at }); hiss(c, { f: 3000, to: 900, dur: 0.02, vol: vol * 0.25, at }); };
const keys = (c, notes, gap, o) => notes.forEach((f, i) => key(c, { f, at: i * gap, ...o }));

/** 録音した短い音を流す。from は音の途中から始めるときの秒 */
function clip(ctx, { buffer, head }, out, vol, at, from = 0) {
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buffer; g.gain.value = vol; src.connect(g); g.connect(out);
  src.onended = () => g.disconnect(); src.start(at, head + from);
  return { src, g };
}

// ---------- 効果音の一覧 ----------
export const SFX = {
  // メニュー
  move: (c) => { key(c, { f: 392, dur: 0.12, vol: 0.13, depth: 0.8 }); hiss(c, { f: 2600, dur: 0.02, vol: 0.05 }); },
  ok: (c) => { keys(c, [523, 659, 784], 0.018, { dur: 0.45, vol: 0.12 }); hiss(c, { f: 1800, dur: 0.03, vol: 0.1 }); },
  back: (c) => keys(c, [440, 330], 0.05, { dur: 0.25, vol: 0.14, depth: 0.9 }),
  start: (c) => { kick(c, 0.5); chord(c, [262, 392, 523, 659], { dur: 1, vol: 0.055 }); keys(c, [523, 659, 784, 1047], 0.06, { dur: 0.6, vol: 0.1 }); hiss(c, { f: 900, to: 7000, dur: 0.5, vol: 0.1 }); },
  pause: (c) => keys(c, [494, 370], 0.07, { dur: 0.3, vol: 0.15 }),
  // レースの合図
  count: (c) => { kick(c, 0.32); chord(c, [220, 330, 440], { dur: 0.5, vol: 0.06 }); key(c, { f: 440, dur: 0.5, vol: 0.14 }); },
  go: (c) => { kick(c, 0.45); chord(c, [220, 440, 554, 659, 880], { dur: 1.3, vol: 0.06, open: 8000 }); hiss(c, { f: 7000, to: 3500, dur: 1, type: 'highpass', vol: 0.12 }); },
  lap: (c) => { keys(c, [587, 740, 880, 1175], 0.07, { dur: 0.6, vol: 0.13 }); chord(c, [294, 440, 587], { dur: 0.7, vol: 0.03, at: 0.21 }); },
  // 走り
  hop: (c) => { tone(c, { f: 150, to: 290, dur: 0.11, type: 'sine', vol: 0.26 }); hiss(c, { f: 900, to: 1700, dur: 0.09, vol: 0.09 }); },
  land: (c, v = 1) => { hiss(c, { f: 420, to: 130, dur: 0.14, type: 'lowpass', vol: 0.32 * v }); tone(c, { f: 120, to: 55, dur: 0.12, type: 'sine', vol: 0.34 * v }); },
  bell: (c, v = 1) => { key(c, { f: 740, dur: 0.3, vol: 0.2 * v, ratio: 3.5, depth: 2 }); key(c, { f: 620, dur: 0.3, vol: 0.14 * v, ratio: 2.8, depth: 2 }); },
  whistle: (c, v = 1) => { for (const f of [523, 659, 784]) tone(c, { f: f * 0.97, to: f, dur: 0.75, type: 'triangle', vol: 0.1 * v, attack: 0.05, hold: 0.4 }); hiss(c, { f: 2200, dur: 0.7, vol: 0.07 * v, attack: 0.05 }); },
  ramp: (c) => hiss(c, { f: 500, to: 2600, dur: 0.35, vol: 0.14, attack: 0.05 }),
  trick: (c) => { hiss(c, { f: 1200, to: 5200, dur: 0.28, vol: 0.13 }); keys(c, [659, 880, 1109], 0.04, { dur: 0.4, vol: 0.1 }); },
  charge1: (c) => { tone(c, { f: 620, to: 1240, dur: 0.16, type: 'sawtooth', vol: 0.09, cut: 4200 }); hiss(c, { f: 5200, dur: 0.12, vol: 0.12 }); },
  charge2: (c) => { tone(c, { f: 830, to: 1860, dur: 0.22, type: 'sawtooth', vol: 0.09, cut: 4200 }); hiss(c, { f: 6400, dur: 0.2, vol: 0.16 }); },
  boost: (c, v = 1) => { hiss(c, { f: 700, to: 3400, dur: 0.55, q: 0.6, vol: 0.34 * v, attack: 0.03 }); tone(c, { f: 110, to: 330, dur: 0.4, type: 'sawtooth', vol: 0.15 * v, cut: 1500 }); },
  wall: (c, v = 1) => { hiss(c, { f: 900, to: 220, dur: 0.16, type: 'lowpass', vol: 0.5 * v }); tone(c, { f: 170, to: 60, dur: 0.15, type: 'square', vol: 0.12 * v, cut: 700 }); },
  bump: (c, v = 1) => { tone(c, { f: 300, to: 110, dur: 0.12, type: 'square', vol: 0.13 * v, cut: 1300 }); hiss(c, { f: 1500, to: 500, dur: 0.07, vol: 0.22 * v }); },
  fall: (c) => { tone(c, { f: 620, to: 95, dur: 0.75, type: 'sine', vol: 0.2 }); hiss(c, { f: 2200, to: 300, dur: 0.75, vol: 0.13 }); },
  splash: (c, v = 1) => { hiss(c, { f: 700, to: 2400, dur: 0.5, q: 0.5, vol: 0.5 * v, attack: 0.03 }); hiss(c, { f: 500, to: 120, dur: 0.35, type: 'lowpass', vol: 0.5 * v }); },
  firework: (c) => { hiss(c, { f: 700, to: 70, dur: 0.55, type: 'lowpass', vol: 0.32 }); hiss(c, { f: 5200, to: 3000, dur: 0.5, type: 'highpass', vol: 0.05, at: 0.12, attack: 0.1 }); },
  lifted: (c) => keys(c, [392, 523, 659], 0.09, { dur: 0.5, vol: 0.13 }),
  stall: (c) => { for (let i = 0; i < 4; i++) tone(c, { f: 95 - i * 13, to: 48, dur: 0.12, type: 'sawtooth', vol: 0.2, at: i * 0.13, cut: 900 }); hiss(c, { f: 600, to: 200, dur: 0.5, vol: 0.16 }); },
  // コインとアイテム
  coin: (c) => { key(c, { f: 988, dur: 0.18, vol: 0.09, ratio: 3.5, depth: 0.7 }); key(c, { f: 1319, dur: 0.6, at: 0.06, vol: 0.12, ratio: 3.5, depth: 0.7 }); hiss(c, { f: 9000, dur: 0.05, type: 'highpass', vol: 0.05 }); },
  coins: (c) => keys(c, [1175, 988, 1047, 784], 0.05, { dur: 0.28, vol: 0.07, ratio: 3.5, depth: 0.9 }),
  box: (c) => { hiss(c, { f: 3800, to: 6800, dur: 0.3, type: 'highpass', vol: 0.2 }); keys(c, [784, 1175, 1568], 0.035, { dur: 0.45, vol: 0.08, ratio: 3.5, depth: 0.8 }); },
  // ルーレットが止まった音(audio/got.mp3)。回っている間の音は _spin
  got: (c) => { if (c.clips.got) clip(c.ctx, c.clips.got, c.out, 0.62, c.t); },
  throw: (c, v = 1) => { hiss(c, { f: 700, to: 2600, dur: 0.2, vol: 0.34 * v }); tone(c, { f: 190, to: 330, dur: 0.12, type: 'sine', vol: 0.16 * v }); },
  pop: (c, v = 1) => { tone(c, { f: 210, to: 620, dur: 0.1, type: 'sine', vol: 0.5 * v }); hiss(c, { f: 1900, to: 700, dur: 0.09, vol: 0.28 * v }); },
  drop: (c, v = 1) => tone(c, { f: 420, to: 190, dur: 0.12, type: 'sine', vol: 0.28 * v }),
  bounce: (c, v = 1) => { key(c, { f: 420, to: 330, dur: 0.12, vol: 0.2 * v, ratio: 2.4, depth: 1.6 }); hiss(c, { f: 2400, dur: 0.04, vol: 0.18 * v }); },
  break: (c, v = 1) => { hiss(c, { f: 2600, to: 900, dur: 0.22, vol: 0.4 * v }); keys(c, [620, 470, 350], 0.03, { dur: 0.12, vol: 0.09 * v, ratio: 2.7, depth: 2 }); },
  orbit: (c, v = 1) => { hiss(c, { f: 600, to: 2000, dur: 0.3, vol: 0.16 * v }); keys(c, [440, 554, 659], 0.06, { dur: 0.35, vol: 0.11 * v }); },
  explode: (c, v = 1) => { hiss(c, { f: 1500, to: 60, dur: 1.1, type: 'lowpass', vol: 0.95 * v }); tone(c, { f: 130, to: 28, dur: 0.75, type: 'sine', vol: 0.7 * v }); hiss(c, { f: 3400, to: 600, dur: 0.25, vol: 0.35 * v }); },
  hit: (c, v = 1) => { kick(c, 0.4 * v); hiss(c, { f: 1300, to: 380, dur: 0.22, vol: 0.45 * v }); for (let i = 0; i < 3; i++) hiss(c, { f: 1500 - i * 300, to: 700 - i * 120, q: 2.5, dur: 0.17, at: 0.12 + i * 0.16, vol: 0.2 * v }); },
  flat: (c, v = 1) => { kick(c, 0.55 * v); hiss(c, { f: 480, to: 140, dur: 0.2, type: 'lowpass', vol: 0.5 * v }); },
  thunder: (c, v = 1) => { hiss(c, { f: 6500, to: 1500, dur: 0.12, type: 'highpass', vol: 0.5 * v }); hiss(c, { f: 1100, to: 70, dur: 1.5, type: 'lowpass', vol: 0.75 * v, at: 0.05 }); tone(c, { f: 95, to: 32, dur: 1.1, type: 'sawtooth', vol: 0.22 * v, at: 0.05, cut: 320 }); },
  shrink: (c) => { tone(c, { f: 720, to: 170, dur: 0.5, type: 'sine', vol: 0.2 }); hiss(c, { f: 4000, to: 500, dur: 0.45, vol: 0.12 }); },
  grow: (c) => { tone(c, { f: 170, to: 560, dur: 0.35, type: 'sine', vol: 0.2 }); hiss(c, { f: 500, to: 3000, dur: 0.35, vol: 0.12 }); },
  squid: (c) => { for (let i = 0; i < 3; i++) tone(c, { f: 150 + i * 30, to: 290 + i * 40, dur: 0.11, at: i * 0.12, type: 'sine', vol: 0.28 }); },
  squirt: (c, v = 1) => { hiss(c, { f: 1300, to: 320, dur: 0.45, q: 1.6, vol: 0.55 * v }); tone(c, { f: 260, to: 90, dur: 0.3, type: 'sine', vol: 0.26 * v }); },
  star: (c) => { chord(c, [523, 659, 784, 1047], { dur: 0.8, vol: 0.035, open: 7000 }); hiss(c, { f: 3000, to: 9000, dur: 0.6, type: 'highpass', vol: 0.1 }); },
  bullet: (c, v = 1) => { hiss(c, { f: 260, to: 2300, dur: 1, q: 0.5, vol: 0.5 * v, attack: 0.12 }); tone(c, { f: 60, to: 210, dur: 0.9, type: 'sawtooth', vol: 0.24 * v, cut: 800 }); },
  warn: (c) => { for (const at of [0, 0.1]) { key(c, { f: 330, dur: 0.09, at, vol: 0.2, ratio: 2, depth: 1.8 }); key(c, { f: 466, dur: 0.09, at, vol: 0.12, depth: 1 }); } },
};

/** 鳴りっぱなしの音(エンジンなど)。毎フレーム音量と高さだけ動かす */
class Loop {
  constructor(ctx, out, make) {
    this.gain = ctx.createGain(); this.gain.gain.value = 0; this.gain.connect(out);
    this.ctx = ctx; this.nodes = make(this.gain); this.v = -1;
  }
  set(volume, values = {}) {
    const t = this.ctx.currentTime;
    if (Math.abs(volume - this.v) > 0.002 || (volume === 0 && this.v !== 0)) { this.v = volume; this.gain.gain.setTargetAtTime(volume, t, 0.045); }
    if (volume > 0) for (const [k, v] of Object.entries(values)) this.nodes[k].setTargetAtTime(v, t, 0.04);
  }
  stop() { this.set(0); setTimeout(() => { this.gain.disconnect(); for (const n of this.nodes.all) n.stop(); }, 300); }
}

function engineNodes(ctx, out, noise, kind) {
  const osc = (type, gain, to) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; g.gain.value = gain; o.connect(g); g.connect(to); o.start(); return o; };
  const filter = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const wind = (gain, to) => { const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = noise; n.loop = true; g.gain.value = gain; n.connect(g); g.connect(to); n.start(); return n; };
  const sum = (list) => {                                       // 1つの値で、全部の高さをそろえて動かす
    const c = ctx.createConstantSource(); c.offset.value = 60; c.start();
    for (const [o, ratio] of list) { o.frequency.value = 0; const g = ctx.createGain(); g.gain.value = ratio; c.connect(g); g.connect(o.frequency); }
    return c;
  };
  if (kind === 'gas') {
    const low = filter('lowpass', 700, 1.2, out), a = osc('sawtooth', 0.5, low), b = osc('square', 0.32, low), d = osc('sawtooth', 0.3, low), c = sum([[a, 1], [b, 0.5], [d, 1.51]]);
    return { pitch: c.offset, tone: low.frequency, all: [a, b, d, c] };
  }
  if (kind === 'electric') {
    const low = filter('lowpass', 2200, 0.7, out), a = osc('triangle', 0.4, low), b = osc('sine', 0.22, low), d = osc('sawtooth', 0.07, low), n = wind(0.05, low), c = sum([[a, 2], [b, 6.02], [d, 3.01]]);
    return { pitch: c.offset, tone: low.frequency, all: [a, b, d, n, c] };
  }
  const band = filter('bandpass', 600, kind === 'air' ? 1.4 : 0.8, out), n = wind(kind === 'air' ? 0.9 : 1.1, band);
  const a = osc(kind === 'air' ? 'sine' : 'triangle', kind === 'air' ? 0.22 : 0.16, out), c = sum([[a, kind === 'air' ? 3 : 1]]);
  return { pitch: c.offset, tone: band.frequency, all: [n, a, c] };
}

class Audio {
  constructor() {
    this.ctx = null; this.want = null; this.playing = null; this.loops = {}; this.last = {}; this.clips = {}; this.spin = null; this.paused = false;
    this.volume = { bgm: 7, sfx: 7, ...save.sound };             // 0〜10
    const wake = () => this.unlock();
    for (const e of ['pointerdown', 'pointerup', 'keydown', 'touchend']) addEventListener(e, wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (this.ctx) document.hidden ? this.ctx.suspend() : this.ctx.resume(); });
    this.files = new Map(); this.resume = null;
  }

  /** ブラウザの決まりで、最初に何か操作されるまで音は出せない */
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.setup(new AC({ latencyHint: 'interactive' })); } catch { return; }
    this.ctx.resume();
    if (this.want) this._play(this.want);
  }

  setup(ctx) {
    this.ctx = ctx;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -12; limit.ratio.value = 8; limit.attack.value = 0.003; limit.release.value = 0.18;
    limit.connect(ctx.destination);
    const bus = () => { const g = ctx.createGain(); g.connect(limit); return g; };
    this.bgm = bus(); this.sfxBus = bus(); this.raceBus = ctx.createGain(); this.raceBus.connect(this.sfxBus);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const name of ['roulette', 'got']) this._clip(name);
    this._levels(true);                                           // 最初から設定の音量にする。1から下げると、音を消していても最初に一瞬鳴る
  }

  /** 音量を反映する。now なら、なめらかに変えずにすぐ変える */
  _levels(now = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, k = (v) => (v / 10) ** 1.6;                // 耳に合わせて、小さい側を細かく
    const to = (g, v, time) => { if (now) g.value = v; else g.setTargetAtTime(v, t, time); };
    to(this.bgm.gain, k(this.volume.bgm) * 0.95 * (this.paused ? 0.35 : 1), 0.05);
    to(this.sfxBus.gain, k(this.volume.sfx) * 1.1, 0.03);
    to(this.raceBus.gain, this.paused ? 0 : 1, 0.03);
  }
  /** kind は bgm か sfx。0〜10 */
  setVolume(kind, v) { this.volume[kind] = clamp(Math.round(v), 0, 10); save.setSound(this.volume); this._levels(); }

  // ---------- 効果音 ----------
  /** gain は音量、pan は左右(-1〜1)。gap 秒以内に同じ音が続いたら鳴らさない */
  sfx(name, { gain = 1, pan = 0, gap = 0.04, race = false } = {}) {
    const { ctx } = this;
    if (!ctx || ctx.state !== 'running' || gain < 0.03 || !this.volume.sfx) return;
    const t = ctx.currentTime;
    if (t - (this.last[name] ?? -9) < gap) return;
    this.last[name] = t;
    let out = race ? this.raceBus : this.sfxBus;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1); p.connect(out); setTimeout(() => p.disconnect(), 2500);
      out = p;
    }
    SFX[name]({ ctx, t: t + 0.003, out, noise: this.noise, clips: this.clips }, gain);
  }
  /** 録音した効果音を読む。mp3 の頭には短い無音がつくので、鳴り始める所を覚えておく */
  async _clip(name) {
    try {
      const { buffer } = await this._load(name), d = buffer.getChannelData(0);
      let i = 0;
      while (i < d.length && Math.abs(d[i]) < 0.02) i++;
      this.clips[name] = { buffer, head: Math.max(0, i / buffer.sampleRate - 0.002) };
    } catch { /* 読めなければ、その音なしで続ける */ }
  }
  /** ルーレットが回っている間の音。left は残りの秒。0 で止める */
  _spin(left) {
    const { ctx, spin } = this;
    if (left > 0 && !this.paused) {
      if (!spin && this.clips.roulette && ctx.state === 'running') this.spin = clip(ctx, this.clips.roulette, this.raceBus, 0.6, ctx.currentTime, Math.max(0, CONFIG.items.roulette - left));
    } else if (spin) {
      spin.g.gain.setTargetAtTime(0, ctx.currentTime, 0.008); spin.src.stop(ctx.currentTime + 0.06);
      this.spin = null;
    }
  }

  // ---------- 曲 ----------
  /** 曲ファイルを読んで、鳴らせる形にする */
  _load(title) {
    const { files } = this, name = SAME[title] || title;
    let job = files.get(name);
    if (job) files.delete(name);
    else {
      job = fetch(`audio/${name}.mp3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => new Promise((ok, ng) => {
        const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        (this.ctx || new AC(2, 1, 44100)).decodeAudioData(b, ok, ng);
      })).then((buffer) => ({ buffer, ...RECORDED[name] }));
      job.catch(() => files.delete(name));
    }
    files.set(name, job);
    const long = [...files.keys()].filter((k) => RECORDED[k] && !RECORDED[k].once && k !== 'star');
    if (long.length > KEEP) files.delete(long[0]);
    return job;
  }
  /** 起動後のひまな間と、コースの読み込み中に、先に読んでおく */
  prepare(song = null) {
    for (const name of song ? [song, 'intro', 'final', 'star', 'win', 'lose'] : [RECORDED.title ? 'title' : 'menu', 'menu']) this._load(name).catch(() => {});
  }

  /** 今すぐ音を出せるか。音楽を消している人は、待たせなくてよいので true */
  async ready() {
    if (!this.volume.bgm) return true;
    this.unlock();
    await new Promise((r) => setTimeout(r, 150));
    return !this.ctx || this.ctx.state === 'running';
  }

  /** 曲を切り替える。null で止める。then があれば、短い曲のあとに続ける */
  music(name, options = {}) {
    const w = this.want;
    if (name === 'title' && !RECORDED.title) name = 'menu';       // タイトルの曲ファイルがないとき
    if (name && w?.name === name && w.options.rate === options.rate) return;
    this.want = name ? { name, options } : null;
    if (this.ctx) this._play(this.want);
  }
  async _play(w) {
    this._stopMusic();
    if (!w) return;
    let song;
    try { song = await this._load(w.name); } catch { return; }                 // 読めなければ、曲なしで続ける
    const { ctx } = this;
    if (w !== this.want || this.playing?.want === w) return;                   // 読んでいる間に、別の曲に変わった
    const src = ctx.createBufferSource(), out = ctx.createGain(), rate = w.options.rate || 1, since = ctx.currentTime + 0.03;
    src.buffer = song.buffer; src.playbackRate.value = rate; src.connect(out); out.connect(this.bgm);
    if (!song.once) { src.loop = true; src.loopStart = song.start; src.loopEnd = song.end; }
    // スターで中断したコースの曲は続きから、最終ラップは盛り上がる所から
    const from = this.resume?.key === `${w.name} ${rate}` ? this.resume.at : rate > 1 ? song.hot : 0;
    src.start(since, from);
    this.playing = { want: w, src, out, song, from, rate, since };
    // 短い曲は、余韻を残したまま次の曲へつなぐ
    if (song.once && w.options.then) this.timer = setTimeout(() => { if (this.want === w) { this.playing = null; this.music(...w.options.then); } }, song.length * 1000);
  }
  _stopMusic() {
    clearTimeout(this.timer);
    const p = this.playing;
    this.playing = null;
    if (!p) return;
    const t = this.ctx.currentTime, { song } = p;
    if (p.want.name === this.song) {
      let at = p.from + Math.max(0, t - p.since) * p.rate;
      if (at > song.end) at = song.start + ((at - song.start) % (song.end - song.start));
      this.resume = { key: `${p.want.name} ${p.rate}`, at };
    }
    p.out.gain.setValueAtTime(1, t); p.out.gain.linearRampToValueAtTime(0, t + 0.12);
    p.src.stop(t + 0.14); p.src.onended = () => p.out.disconnect();
  }

  // ---------- レース中 ----------
  /** レースを始めるとき。theme の曲は、GO! で鳴り始める */
  startRace(kart, song) {
    this.stopRace();
    this.music(null);
    this.resume = null;
    Object.assign(this, { song, final: false, starred: false, rolling: false, item: null, warnAt: 0, small: false, squids: 0 });
    this.kind = ENGINES[kart.car.id] || ENGINES['retro-car'];
  }
  _raceLoops() {
    const { ctx, noise } = this;
    const steady = (type, f, q) => (out) => {
      const n = ctx.createBufferSource(), b = ctx.createBiquadFilter();
      n.buffer = noise; n.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; n.connect(b); b.connect(out); n.start();
      return { tone: b.frequency, all: [n] };
    };
    this.loops = {
      engine: new Loop(ctx, this.raceBus, (out) => engineNodes(ctx, out, noise, this.kind[0])),
      rival: new Loop(ctx, this.raceBus, (out) => engineNodes(ctx, out, noise, 'gas')),
      drift: new Loop(ctx, this.raceBus, steady('bandpass', 2100, 2.2)),
      rough: new Loop(ctx, this.raceBus, steady('lowpass', 420, 0.8)),
      wind: new Loop(ctx, this.raceBus, steady('bandpass', 900, 0.5)),
      spark: new Loop(ctx, this.raceBus, steady('highpass', 5200, 0.7)),
    };
  }
  stopRace() { this._spin(0); for (const l of Object.values(this.loops)) l.stop(); this.loops = {}; }
  pause(v) { this.paused = v; this._levels(); if (v) this._spin(0); }                 // 続きは、再開したときに残りの秒から鳴る

  /** 合図。race.messages の1つずつ */
  message(m, race) {
    if (m === '3' || m === '2' || m === '1') this.sfx('count');
    else if (m === 'go') { this.sfx('go'); this.music(this.song); }
    else if (m === 'stall') this.sfx('stall');
    else if (m === 'lap') this.sfx('lap');
    else if (m === 'final') { this.sfx('lap'); this.final = true; if (!this.starred) this.music('final', { then: this._song() }); }
    else if (m === 'finish') { this.starred = false; this.music(race.player.rank <= 3 ? 'win' : 'lose', { then: ['result'] }); }
  }
  /** いまのレースの曲。最終ラップは、速く、少し高くなる */
  _song() { return [this.song, this.final ? FINAL : {}]; }

  /** 毎フレーム、出来事を消す前に呼ぶ */
  frame(race) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (!this.loops.engine) this._raceLoops();
    const me = race.player, k = me.kart, L = this.loops, done = me.laps.finished;
    const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
    /** 離れるほど小さく、左右にもずらす */
    const place = (x, z, range = 45) => {
      const dx = x - k.x, dz = z - k.z, d = Math.hypot(dx, dz), side = -dx * fz + dz * fx;
      return { gain: clamp(1 - d / range, 0, 1) ** 1.5, pan: d < 2 ? 0 : clamp(side / (d + 6), -0.8, 0.8), race: true };
    };
    const mine = { race: true };

    // 走る音
    const v = Math.abs(k.speed) / Math.max(1, k.maxSpeed), counting = race.phase === 'count', rev = k.rev ? (counting ? 0.75 : 0.5) : 0;
    const wobble = Math.sin(race.time * 41) * 0.01 + (k.grounded ? 0 : 0.12) + (k.boost > 0 ? 0.18 : 0), size = k.mini > 0 ? 1.45 : 1;
    const [kind, base] = this.kind, pitch = (52 + (v * 105) + rev * 95) * base * size * (1 + wobble);
    const level = { gas: 0.085, electric: 0.085, wheel: 0.13, air: 0.13 }[kind] * (kind === 'gas' ? 1 : 0.15 + Math.min(1, v * 1.1 + rev * 0.6));
    L.engine.set(k.rescue || done ? 0 : k.bullet > 0 ? 0 : level, { pitch, tone: kind === 'gas' ? 380 + v * 900 + rev * 700 : kind === 'electric' ? 900 + v * 2600 : (320 + v * 900) * base });
    let near = null, nd = 22;
    for (const e of race.entries) if (e !== me && !e.kart.rescue) { const d = Math.hypot(e.kart.x - k.x, e.kart.z - k.z); if (d < nd) { nd = d; near = e.kart; } }
    L.rival.set(near ? 0.04 * (1 - nd / 22) : 0, { pitch: near ? (50 + (Math.abs(near.speed) / Math.max(1, near.maxSpeed)) * 100) * 0.92 : 60, tone: 520 });
    const sliding = k.grounded && k.drift && v > 0.2;
    L.drift.set(sliding ? 0.12 : k.spin > 0 && k.grounded ? 0.1 : 0, { tone: 1900 + Math.sin(race.time * 23) * 160 });
    L.spark.set(sliding && k.driftLevel > 0 ? 0.035 + k.driftLevel * 0.02 : 0, { tone: 5200 + k.driftLevel * 900 });
    L.rough.set(k.offroad && k.grounded ? 0.34 * Math.min(1, v * 1.6) : 0, {});
    L.wind.set(k.bullet > 0 ? 0.3 : k.boost > 0 ? 0.16 : !k.grounded ? 0.09 : Math.max(0, v - 0.6) * 0.06, { tone: k.bullet > 0 ? 500 : 700 + v * 700 });

    // 踏切
    for (const g of k.track.gimmicks.list) if (g.form === 'cross') {
      const beat = ringing(g, race.time + g.phase) ? Math.floor(race.time / 0.4) : null;
      if (beat !== null && beat !== g.beat) { const at = place(g.x, g.z, 95); if (at.gain > 0.01) this.sfx(g.beat === null ? 'whistle' : 'bell', at); }
      g.beat = beat;
    }

    // 自分の出来事
    for (const e of k.events) {
      if (e.type === 'hop') this.sfx('hop', mine);
      else if (e.type === 'land') { if (e.power > 5) this.sfx('land', { gain: clamp(e.power / 14, 0.25, 1), ...mine }); }
      else if (e.type === 'ramp') this.sfx('ramp', mine);
      else if (e.type === 'trick') this.sfx('trick', mine);
      else if (e.type === 'charge') this.sfx(e.level > 1 ? 'charge2' : 'charge1', mine);
      else if (e.type === 'boost') this.sfx('boost', { gain: e.time > 1 ? 1 : 0.8, ...mine });
      else if (e.type === 'wall') { if (e.power > 2) this.sfx('wall', { gain: clamp(e.power / 14, 0.2, 1), gap: 0.12, ...mine }); }
      else if (e.type === 'bump') this.sfx('bump', { gap: 0.12, ...mine });
      else if (e.type === 'coins') this.sfx('coins', mine);
      else if (e.type === 'hit') this.sfx(e.kind === 'flat' ? 'flat' : 'hit', mine);
      else if (e.type === 'zap') this.sfx('shrink', mine);
      else if (e.type === 'rescueStart') this.sfx('fall', mine);
      else if (e.type === 'rescuePlaced') this.sfx('lifted', mine);
    }
    // まわりの出来事
    for (const e of race.items.events) {
      const at = e.x === undefined ? mine : place(e.x, e.z);
      if (e.type === 'coin') { if (e.player) this.sfx('coin', mine); }
      else if (e.type === 'explode') this.sfx('explode', { ...place(e.x, e.z, 90), gap: 0.1 });
      else if (e.type === 'use') {
        if (e.id === 'thunder') this.sfx('thunder', mine);
        else if (e.id === 'star' || e.id === 'bullet') this.sfx(e.id, at);
      } else if (e.type === 'squirt') { if (e.index === me.index) this.sfx('squirt', mine); }
      else if (['box', 'throw', 'drop', 'bounce', 'break', 'orbit', 'pop'].includes(e.type)) this.sfx(e.type, at);
      else if (e.type === 'hit') { if (Math.hypot(e.x - k.x, e.z - k.z) > 0.5) this.sfx('hit', { ...at, gain: at.gain * 0.6 }); }
    }
    if (done) { this._spin(0); return; }

    // アイテムのルーレット
    this._spin(me.roll);
    if (!me.roll && this.rolling && me.item) this.sfx('got', mine);
    this.rolling = me.roll > 0;
    // ねらわれている警告。近いほど速く鳴る
    const threat = race.items.threat(me);
    if (threat && race.time > this.warnAt) { this.sfx('warn', mine); this.warnAt = race.time + clamp(threat.dist / 70, 0.17, 0.7); }
    if (!threat || this.warnAt > race.time + 1) this.warnAt = race.time;
    const squids = race.items.squids.filter((q) => q.entry === me && !q.done).length;
    if (squids > this.squids) this.sfx('squid', mine);
    this.squids = squids;
    const small = k.mini > 0;
    if (this.small && !small) this.sfx('grow', mine);
    this.small = small;
    // スターの間は、専用の曲になる
    const star = k.star > 0.25;
    if (star !== this.starred && race.phase === 'race') { this.starred = star; this.music(...(star ? ['star'] : this._song())); }
  }
}

export const audio = new Audio();
