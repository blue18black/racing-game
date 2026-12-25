// 音のまとめ役。効果音はすべてその場で合成し、音声ファイルは使わない。曲は music.js。
import { RATE, bake } from './music.js';
import { save } from './save.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// 車ごとの走る音。[種類, 高さ]  gas=エンジン electric=モーター wheel=車輪だけ air=浮いて進む
const ENGINES = {
  'racing-car': ['gas', 1.35], 'retro-car': ['gas', 0.95], 'offroad-car': ['gas', 0.7], motorbike: ['gas', 1.2], scooter: ['gas', 1.5], 'cruiser-bike': ['gas', 0.62],
  'police-car': ['gas', 1.05], ambulance: ['gas', 0.75], 'fire-truck': ['gas', 0.55], tricycle: ['wheel', 0.9], 'delivery-bicycle': ['wheel', 1.3], skateboard: ['wheel', 1], 'baby-car': ['wheel', 1.2],
  'ball-rider': ['wheel', 0.6], 'e-kickboard': ['electric', 1.25], 'balance-scooter': ['electric', 1.1], 'flying-cloud': ['air', 1.2], 'big-truck': ['gas', 0.48], robot: ['electric', 0.55], 'magic-carpet': ['air', 1],
};

const FINAL = { tempo: 1.18, shift: 1 };                         // 最終ラップの曲の速さと高さ
const SHORT = new Set(['menu', 'intro', 'final', 'star', 'win', 'lose', 'result', 'podium']);

// 曲は別の場所(Web Worker)で作り、走りをじゃましない。使えないブラウザでは、ここで少しずつ作る
let worker = null, count = 0;
const waiting = new Map();
try {
  worker = new Worker(new URL('./musicWorker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => { waiting.get(data.id)?.resolve(data.song); waiting.delete(data.id); };
  worker.onerror = () => { worker = null; for (const w of waiting.values()) w.resolve(bake(w.name, w.options)); waiting.clear(); };
} catch { /* 使えない */ }
function bakeAside(name, options) {
  if (!worker) return bake(name, options);
  return new Promise((resolve) => { waiting.set(++count, { resolve, name, options }); worker.postMessage({ id: count, name, options }); });
}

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
const run = (c, notes, gap, o) => notes.forEach((f, i) => tone(c, { f, at: i * gap, ...o }));

// ---------- 効果音の一覧 ----------
export const SFX = {
  // メニュー
  move: (c) => tone(c, { f: 760, to: 880, dur: 0.05, type: 'triangle', vol: 0.16 }),
  ok: (c) => run(c, [660, 990], 0.06, { dur: 0.14, type: 'triangle', vol: 0.26 }),
  back: (c) => run(c, [620, 415], 0.06, { dur: 0.13, type: 'triangle', vol: 0.22 }),
  start: (c) => { run(c, [523, 659, 784, 1047], 0.07, { dur: 0.28, type: 'triangle', vol: 0.26 }); hiss(c, { f: 900, to: 7000, dur: 0.4, vol: 0.08 }); },
  pause: (c) => run(c, [880, 660, 880], 0.07, { dur: 0.1, vol: 0.09 }),
  // レースの合図
  count: (c) => { tone(c, { f: 440, dur: 0.42, hold: 0.2, vol: 0.13 }); tone(c, { f: 880, dur: 0.42, hold: 0.2, type: 'triangle', vol: 0.16 }); },
  go: (c) => { for (const f of [880, 1109, 1319]) tone(c, { f, dur: 0.95, hold: 0.45, vol: 0.08 }); tone(c, { f: 1760, dur: 0.9, hold: 0.4, type: 'triangle', vol: 0.1 }); },
  lap: (c) => run(c, [784, 988, 1175, 1568], 0.075, { dur: 0.24, type: 'triangle', vol: 0.24 }),
  // 走り
  hop: (c) => tone(c, { f: 250, to: 520, dur: 0.12, type: 'triangle', vol: 0.24 }),
  land: (c, v = 1) => { hiss(c, { f: 420, to: 130, dur: 0.14, type: 'lowpass', vol: 0.32 * v }); tone(c, { f: 120, to: 55, dur: 0.12, type: 'sine', vol: 0.34 * v }); },
  ramp: (c) => hiss(c, { f: 500, to: 2600, dur: 0.35, vol: 0.14, attack: 0.05 }),
  trick: (c) => run(c, [784, 1047, 1319, 1568], 0.045, { dur: 0.13, type: 'triangle', vol: 0.2 }),
  charge1: (c) => { tone(c, { f: 620, to: 1240, dur: 0.16, type: 'sawtooth', vol: 0.09, cut: 4200 }); hiss(c, { f: 5200, dur: 0.12, vol: 0.12 }); },
  charge2: (c) => { tone(c, { f: 830, to: 1860, dur: 0.22, type: 'sawtooth', vol: 0.1, cut: 5200 }); tone(c, { f: 1245, to: 2490, dur: 0.22, vol: 0.035 }); hiss(c, { f: 6400, dur: 0.2, vol: 0.14 }); },
  boost: (c, v = 1) => { hiss(c, { f: 700, to: 3400, dur: 0.55, q: 0.6, vol: 0.34 * v, attack: 0.03 }); tone(c, { f: 110, to: 330, dur: 0.4, type: 'sawtooth', vol: 0.15 * v, cut: 1500 }); },
  wall: (c, v = 1) => { hiss(c, { f: 900, to: 220, dur: 0.16, type: 'lowpass', vol: 0.5 * v }); tone(c, { f: 170, to: 60, dur: 0.15, type: 'square', vol: 0.12 * v, cut: 700 }); },
  bump: (c, v = 1) => { tone(c, { f: 300, to: 110, dur: 0.12, type: 'square', vol: 0.13 * v, cut: 1300 }); hiss(c, { f: 1500, to: 500, dur: 0.07, vol: 0.22 * v }); },
  fall: (c) => tone(c, { f: 1100, to: 170, dur: 0.75, type: 'triangle', vol: 0.22 }),
  splash: (c, v = 1) => { hiss(c, { f: 700, to: 2400, dur: 0.5, q: 0.5, vol: 0.5 * v, attack: 0.03 }); hiss(c, { f: 500, to: 120, dur: 0.35, type: 'lowpass', vol: 0.5 * v }); },
  firework: (c) => { hiss(c, { f: 700, to: 70, dur: 0.55, type: 'lowpass', vol: 0.32 }); hiss(c, { f: 5200, to: 3000, dur: 0.5, type: 'highpass', vol: 0.05, at: 0.12, attack: 0.1 }); },
  lifted: (c) => run(c, [523, 784, 1047], 0.09, { dur: 0.2, type: 'sine', vol: 0.2 }),
  stall: (c) => { for (let i = 0; i < 4; i++) tone(c, { f: 95 - i * 13, to: 48, dur: 0.12, type: 'sawtooth', vol: 0.2, at: i * 0.13, cut: 900 }); hiss(c, { f: 600, to: 200, dur: 0.5, vol: 0.16 }); },
  // コインとアイテム
  coin: (c) => { tone(c, { f: 1319, dur: 0.06, vol: 0.07 }); tone(c, { f: 1760, dur: 0.3, at: 0.055, vol: 0.075 }); tone(c, { f: 3520, dur: 0.2, at: 0.055, type: 'sine', vol: 0.05 }); },
  coins: (c) => run(c, [1480, 1245, 988, 740], 0.055, { dur: 0.09, vol: 0.06 }),
  box: (c) => { hiss(c, { f: 3800, to: 6800, dur: 0.22, type: 'highpass', vol: 0.2 }); run(c, [1568, 2093, 2637, 3136], 0.03, { dur: 0.16, type: 'sine', vol: 0.12 }); },
  tick: (c) => tone(c, { f: 1175, dur: 0.035, vol: 0.055 }),
  got: (c) => run(c, [988, 1319, 1976], 0.06, { dur: 0.22, type: 'triangle', vol: 0.22 }),
  throw: (c, v = 1) => { hiss(c, { f: 900, to: 2600, dur: 0.16, vol: 0.24 * v }); tone(c, { f: 380, to: 760, dur: 0.13, type: 'triangle', vol: 0.15 * v }); },
  drop: (c, v = 1) => tone(c, { f: 420, to: 190, dur: 0.12, type: 'sine', vol: 0.28 * v }),
  bounce: (c, v = 1) => { tone(c, { f: 1250, to: 820, dur: 0.07, type: 'triangle', vol: 0.24 * v }); hiss(c, { f: 3200, dur: 0.04, vol: 0.16 * v }); },
  break: (c, v = 1) => { hiss(c, { f: 2600, to: 900, dur: 0.2, vol: 0.34 * v }); run(c, [1100, 740, 520], 0.035, { dur: 0.08, vol: 0.07 * v }); },
  orbit: (c, v = 1) => run(c, [523, 659, 784], 0.07, { dur: 0.13, type: 'triangle', vol: 0.18 * v }),
  explode: (c, v = 1) => { hiss(c, { f: 1500, to: 60, dur: 1.1, type: 'lowpass', vol: 0.95 * v }); tone(c, { f: 130, to: 28, dur: 0.75, type: 'sine', vol: 0.7 * v }); hiss(c, { f: 3400, to: 600, dur: 0.25, vol: 0.35 * v }); },
  hit: (c, v = 1) => { hiss(c, { f: 1300, to: 380, dur: 0.18, vol: 0.4 * v }); for (let i = 0; i < 4; i++) tone(c, { f: 720 - i * 95, to: 420 - i * 60, dur: 0.15, at: 0.05 + i * 0.14, type: 'triangle', vol: 0.18 * v }); },
  flat: (c, v = 1) => { tone(c, { f: 480, to: 85, dur: 0.24, type: 'square', vol: 0.15 * v, cut: 1300 }); hiss(c, { f: 480, to: 140, dur: 0.16, type: 'lowpass', vol: 0.4 * v }); },
  thunder: (c, v = 1) => { hiss(c, { f: 6500, to: 1500, dur: 0.12, type: 'highpass', vol: 0.5 * v }); hiss(c, { f: 1100, to: 70, dur: 1.5, type: 'lowpass', vol: 0.75 * v, at: 0.05 }); tone(c, { f: 95, to: 32, dur: 1.1, type: 'sawtooth', vol: 0.22 * v, at: 0.05, cut: 320 }); },
  shrink: (c) => tone(c, { f: 1500, to: 260, dur: 0.5, type: 'triangle', vol: 0.2 }),
  grow: (c) => tone(c, { f: 260, to: 1100, dur: 0.35, type: 'triangle', vol: 0.18 }),
  squid: (c) => run(c, [330, 392, 330, 440], 0.1, { dur: 0.1, type: 'sine', vol: 0.24 }),
  squirt: (c, v = 1) => { hiss(c, { f: 1300, to: 320, dur: 0.45, q: 1.6, vol: 0.55 * v }); tone(c, { f: 260, to: 90, dur: 0.3, type: 'sine', vol: 0.26 * v }); },
  star: (c) => run(c, [1047, 1319, 1568, 2093, 2637], 0.05, { dur: 0.2, type: 'triangle', vol: 0.18 }),
  bullet: (c, v = 1) => { hiss(c, { f: 260, to: 2300, dur: 1, q: 0.5, vol: 0.5 * v, attack: 0.12 }); tone(c, { f: 60, to: 210, dur: 0.9, type: 'sawtooth', vol: 0.24 * v, cut: 800 }); },
  warn: (c) => run(c, [1245, 1245], 0.075, { dur: 0.055, vol: 0.075 }),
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
    this.ctx = null; this.want = null; this.playing = null; this.loops = {}; this.last = {}; this.paused = false;
    this.volume = { bgm: 7, sfx: 7, ...save.sound };             // 0〜10
    const wake = () => this.unlock();
    for (const e of ['pointerdown', 'pointerup', 'keydown', 'touchend']) addEventListener(e, wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (this.ctx) document.hidden ? this.ctx.suspend() : this.ctx.resume(); });
    this.baked = new Map(); this.queue = Promise.resolve();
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
    this._levels();
  }

  _levels() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, k = (v) => (v / 10) ** 1.6;                // 耳に合わせて、小さい側を細かく
    this.bgm.gain.setTargetAtTime(k(this.volume.bgm) * 0.95 * (this.paused ? 0.35 : 1), t, 0.05);
    this.sfxBus.gain.setTargetAtTime(k(this.volume.sfx) * 1.1, t, 0.03);
    this.raceBus.gain.setTargetAtTime(this.paused ? 0 : 1, t, 0.03);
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
    SFX[name]({ ctx, t: t + 0.003, out, noise: this.noise }, gain);
  }

  // ---------- 曲 ----------
  /** 曲の波形を用意する。1曲ずつ順番に作り、作ったものは取っておく */
  _bake(name, { tempo = 1, shift = 0 } = {}) {
    const key = `${name} ${tempo}`, { baked } = this;
    if (!baked.has(key)) {
      const job = this.queue.then(() => bakeAside(name, { tempo, shift }));
      baked.set(key, job);
      this.queue = job.catch(() => baked.delete(key));
      if (baked.size > 14) baked.delete([...baked.keys()].find((k) => !SHORT.has(k.split(' ')[0])));      // 古いコースの曲から忘れる
    }
    return baked.get(key);
  }
  /** 起動後のひまな間と、コースの読み込み中に、先に作っておく */
  prepare(song = null) {
    if (!song) { this._bake('menu'); return; }
    this._bake('intro'); this._bake(song); this._bake(song, FINAL);
    for (const s of ['final', 'star', 'win', 'lose', 'result', 'podium']) this._bake(s);
  }

  /** 曲を切り替える。null で止める。then があれば、短い曲のあとに続ける */
  music(name, options = {}) {
    const w = this.want;
    if (name && w?.name === name && w.options.tempo === options.tempo) return;
    this.want = name ? { name, options } : null;
    if (this.ctx) this._play(this.want);
  }
  async _play(w) {
    this._stopMusic();
    if (!w) return;
    const song = await this._bake(w.name, w.options), { ctx } = this;
    if (w !== this.want || this.playing?.want === w) return;                   // 作っている間に、別の曲に変わった
    const buffer = ctx.createBuffer(1, song.data.length, RATE), src = ctx.createBufferSource(), out = ctx.createGain();
    buffer.copyToChannel(song.data, 0);
    src.buffer = buffer; src.loop = !song.once; src.connect(out); out.connect(this.bgm);
    src.start(ctx.currentTime + 0.03);
    this.playing = { want: w, src, out };
    // 短い曲は、余韻を残したまま次の曲へつなぐ
    if (song.once && w.options.then) this.timer = setTimeout(() => { if (this.want === w) { this.playing = null; this.music(...w.options.then); } }, song.length * 1000);
  }
  _stopMusic() {
    clearTimeout(this.timer);
    const p = this.playing;
    this.playing = null;
    if (!p) return;
    const t = this.ctx.currentTime;
    p.out.gain.setValueAtTime(1, t); p.out.gain.linearRampToValueAtTime(0, t + 0.12);
    p.src.stop(t + 0.14); p.src.onended = () => p.out.disconnect();
  }

  // ---------- レース中 ----------
  /** レースを始めるとき。theme の曲は、GO! で鳴り始める */
  startRace(kart, song) {
    this.stopRace();
    this.music(null);
    Object.assign(this, { song, final: false, starred: false, reel: -1, item: null, warnAt: 0, small: false, squids: 0 });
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
  stopRace() { for (const l of Object.values(this.loops)) l.stop(); this.loops = {}; }
  pause(v) { this.paused = v; this._levels(); }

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
      else if (['box', 'throw', 'drop', 'bounce', 'break', 'orbit'].includes(e.type)) this.sfx(e.type, at);
      else if (e.type === 'hit') { if (Math.hypot(e.x - k.x, e.z - k.z) > 0.5) this.sfx('hit', { ...at, gain: at.gain * 0.6 }); }
    }
    if (done) return;

    // アイテムのルーレット。絵が1つ進むたびに鳴る(hud.js の _reel と同じ進み方)
    const reel = me.roll > 0 ? Math.floor(4 * me.roll ** 1.7) : -1;
    if (reel !== this.reel && reel >= 0) this.sfx('tick', { gap: 0.03, ...mine });
    if (reel < 0 && this.reel >= 0 && me.item) this.sfx('got', mine);
    this.reel = reel;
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
