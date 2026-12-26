// 乗り手を動かす部品。three.js 用。使い方は README.md の「乗り手の動き」
//   const rider = new Rider(gltf.scene);
//   毎フレーム: rider.update(dt, { steer: -1〜1(+が右), speed: 0〜1, air: ジャンプ中か });
//   動き: trick() throwFront(手の位置=>{}) throwBack(手の位置=>{}) cheer() hit() lookBack() glare(1|-1) boost() win() lose() reset()
//   const motion = new Motion(gltf.scene, gltf.animations);  車輪・足・羽・煙などをまとめて動かす。ドラゴンは motion.fire() と motion.roar()
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), M = () => new THREE.Matrix4();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t), back = t => { const c = 1.9, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
const N = ['hips', 'spine', 'chest', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const WHITE = new THREE.Color(1, 1, 1), UP = V(0, 1, 0), S01 = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// 足運び。st=地面につく割合, F/B=前と後ろへの歩幅, kick=かかとの上がり, knee=ひざを上げた時の足の高さ, bob=はずみ, lean=前傾, cad=速さ
// クロールの手の通り道: [位相, 外, 上, 前](腕の長さが1、肩から)。入水→伸び→水をつかむ→かく→ももまで押す→ひじを高く上げて戻す
const CRAWL = [[0, .40, -.04, .90], [.16, .36, -.16, .93], [.27, .34, -.46, .74], [.37, .20, -.72, .28], [.46, .22, -.66, -.24], [.54, .30, -.34, -.72], [.60, .40, -.02, -.82], [.69, .62, .16, -.52], [.79, .74, .22, -.02], [.89, .62, .20, .52], [1, .40, -.04, .90]];
const crawlAt = t => { t = ((t % 1) + 1) % 1; let i = 0; while (i < CRAWL.length - 2 && CRAWL[i + 1][0] <= t) i++; const n = CRAWL.length - 1, g = j => { const q = ((j % n) + n) % n; return [CRAWL[q][0] + Math.floor(j / n), CRAWL[q]]; }, [t1, b] = g(i), [t2, c] = g(i + 1), [t0, a] = g(i - 1), [t3, d] = g(i + 2), h = t2 - t1, u = (t - t1) / h, u2 = u * u, u3 = u2 * u; return [1, 2, 3].map(k => { const m1 = (c[k] - a[k]) / (t2 - t0) * h, m2 = (d[k] - b[k]) / (t3 - t1) * h; return (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * c[k] + (u3 - u2) * m2; }); };
const FLH = -.05; // 浮いている時の頭の上げ下げ
const MOTION = new WeakMap(); // root → Motion。泳ぐ手の波紋や、ドラゴンの声に使う
const GAIT = {
  run: { st: .30, F: .20, B: .34, kick: .34, knee: .20, bob: .060, up: .034, lean: .17, cad: 17.5, arm: 1 },
  walk: { st: .44, F: .20, B: .29, kick: .20, knee: .11, bob: .030, up: .008, lean: .07, cad: 14, arm: 1 },
  sweep: { st: .46, F: .18, B: .25, kick: .17, knee: .10, bob: .028, up: .006, lean: .05, cad: 13, arm: 1 },
};
// 位相 a(ラジアン)での足の [前後, 高さ, つま先の下がり]
const foot = (g, a) => {
  const t = ((a / (Math.PI * 2)) % 1 + 1) % 1; if (t < g.st) { const u = t / g.st; return [g.F - (g.F + g.B) * u, 0, u < .2 ? -.22 * (1 - u / .2) : .75 * S01(.50, 1, u)]; }
  const u = (t - g.st) / (1 - g.st), e = u * u * (3 - 2 * u); // けった足は、かかとから上がり、ひざを前へ高く運んで下ろす
  return [-g.B - .05 * Math.sin(Math.min(1, u * 2.4) * Math.PI) + (g.F + g.B) * (.35 * u + .65 * e) + .07 * Math.sin(u * Math.PI) * u, g.kick * Math.sin(Math.min(1, u * 1.35) * Math.PI) ** .9 * (1 - .35 * u) + g.knee * Math.sin(S01(.25, 1, u) * Math.PI), (.75 + .75 * Math.sin(Math.min(1, u * 2.2) * Math.PI)) * (1 - S01(.30, .75, u)) - .22 * S01(.8, 1, u)];
};

// ポーズ。手は肩から見た方向(外, 上, 前)で、1 が腕を伸ばした長さ。省略した手はハンドルを握ったまま
// chest / head は [前へ倒す, 左へ向く, 右へ傾く](ラジアン)
const POSES = {
  rest: {},
  banzai: { L: [.42, .88, .12], R: [.42, .88, .12], hip: [0, .10, 0], chest: [-.16, 0, 0], head: [-.30, 0, 0], wave: 1 },
  punch: { R: [.16, .97, .16], hip: [.02, .09, 0], chest: [-.10, .22, .13], head: [-.26, -.10, .08], wave: .6 },
  wave: { L: [.55, .80, .05], hip: [-.02, .08, 0], chest: [-.08, -.18, -.12], head: [-.14, .22, -.12], wave: 2 },
  star: { L: [.94, .32, .02], R: [.94, .32, .02], fL: [.15, .10, 0], fR: [-.15, .10, 0], hip: [0, .10, 0], chest: [-.10, 0, 0], head: [-.22, 0, 0], wave: .6 },
  kick: { L: [.40, .88, .10], fR: [-.26, .12, .02], hip: [.03, .11, 0], chest: [-.06, .10, -.16], head: [-.16, 0, .12], wave: .8 },
  layback: { R: [.55, .62, -.42], hip: [0, .07, -.05], chest: [-.42, -.16, .06], head: [.10, .1, 0], wave: .5 },
  cheerIn: { L: [.46, .36, .62], R: [.46, .36, .62], hip: [0, .03, 0], chest: [-.05, 0, 0], head: [-.16, 0, 0], wave: 2 },
  fistIn: { R: [.34, .42, .66], hip: [0, .03, 0], chest: [-.04, .16, .06], head: [-.12, -.12, .08], wave: 2 },
  fistRace: { R: [.02, .66, .55], chest: [0, .06, .03], head: [-.14, -.08, .10], wave: 1.5 },
  // 投げる: 振りかぶる → 振り抜く
  // 前: 腕を後ろへ大きく引き、体ごと前へ投げ下ろす
  windF: { R: [.46, .56, -.62], L: [.16, .22, .80], hip: [0, .05, -.04], chest: [-.26, -.50, .10], head: [-.02, .38, 0] },
  thrF: { R: [-.06, .16, .98], hip: [0, .06, .05], chest: [.40, .46, -.08], head: [-.26, -.34, 0] },
  endF: { R: [-.30, -.34, .70], hip: [0, .02, .03], chest: [.34, .40, -.06], head: [-.24, -.30, 0] },
  // 後ろ: 前を向いたまま胸の前にかかえ、振り返って肩ごしに後ろへ放る
  windB: { R: [-.34, .06, .56], hip: [0, -.01, 0], chest: [.20, .40, -.06], head: [.10, -.10, 0] },
  thrB: { R: [.44, .52, -.80], hip: [0, .06, -.02], chest: [-.20, -.62, .14], head: [-.04, -1.00, .08] },
  endB: { R: [.62, .06, -.70], hip: [0, .03, 0], chest: [-.10, -.60, .10], head: [.04, -1.05, .06] },
  windSF: { L: [.30, .62, .50], hip: [0, .03, 0], chest: [-.04, -.30, .10], head: [0, .10, 0] }, thrSF: { L: [.97, .16, .06], hip: [0, .02, 0], chest: [.04, .12, -.14], head: [0, .25, -.05] },
  windSB: { R: [.30, .62, .50], hip: [0, .03, 0], chest: [-.04, .30, -.10], head: [0, -.30, 0] }, thrSB: { R: [.97, .16, .06], hip: [0, .02, 0], chest: [.04, -.12, .14], head: [0, -.60, .05] },
  windIn: { R: [.36, .40, .20], chest: [-.06, -.12, .04], head: [0, 0, 0] },
  thrIn: { R: [.16, .22, .80], chest: [.10, .14, 0], head: [-.06, 0, 0] },
  windInB: { R: [-.10, .10, .50], chest: [.06, .12, 0], head: [.06, 0, 0] },
  thrInB: { R: [.74, .42, .10], chest: [-.04, -.30, .06], head: [0, -.80, .04] },
  windRace: { R: [.05, .55, .35] }, thrRace: { R: [.0, .35, .72], head: [-.05, 0, 0] },
  windRaceB: { R: [.0, .18, .62], head: [.08, 0, 0] }, thrRaceB: { R: [.10, .86, -.30], head: [-.06, -.40, .10] },
  // 当てて喜ぶ: 引く → 突き上げる
  pumpA: { R: [.40, .10, .52], hip: [0, .0, 0], chest: [.12, -.10, .04], head: [.10, 0, 0] },
  pumpB: { R: [.16, .97, .20], hip: [0, .10, 0], chest: [-.12, .24, .10], head: [-.28, -.08, .06] },
  pumpInA: { R: [.36, .06, .60], chest: [.06, 0, 0], head: [.12, 0, 0] },
  pumpRaceA: { R: [.02, .25, .62], head: [.10, 0, 0] },
  nod: { head: [.24, 0, 0], chest: [.03, 0, 0] },
  backR: { chest: [.02, -.50, 0], head: [0, -.95, .04] }, backL: { chest: [.02, .50, 0], head: [0, .95, -.04] },
  glareR: { chest: [.05, -.12, .03], head: [.13, -.92, .06] }, glareL: { chest: [.05, .12, -.03], head: [.13, .92, -.06] },
  boost: { hip: [0, .01, -.03], chest: [-.20, 0, 0], head: [.06, 0, 0] },
  lose: { hip: [0, -.02, 0], chest: [.30, 0, 0], head: [.52, 0, 0] },
  hitA: { L: [.70, .70, .15], R: [.80, .20, .30], fL: [.10, .06, 0], hip: [0, .06, 0], chest: [-.22, .2, .18], head: [.22, -.2, .30], wave: 3 },
  hitB: { L: [.80, .20, .30], R: [.70, .70, .15], fR: [-.10, .06, 0], hip: [0, .06, 0], chest: [-.22, -.2, -.18], head: [.22, .2, -.30], wave: 3 },
};
// 乗り物の種類ごとの、体の傾きと使うポーズ
const OUT = { win: ['banzai', 'pumpA', 'pumpB', 'pumpA'], cheer: [['pumpA', 'pumpB', 'pumpA', 'pumpB'], ['banzai', 'pumpA', 'banzai'], ['star', 'pumpA', 'pumpB']], front: ['windF', 'thrF', 'endF'], back: ['windB', 'thrB', 'endB'] };
const IN = { win: ['cheerIn', 'pumpInA', 'fistIn', 'pumpInA'], cheer: [['pumpInA', 'fistIn', 'pumpInA', 'fistIn'], ['cheerIn', 'nod', 'cheerIn']], front: ['windIn', 'thrIn'], back: ['windInB', 'thrInB'] };
const KIND = {
  ride: { roll: .24, shift: .040, yaw: .12, head: .17, look: .42, tricks: ['banzai', 'punch', 'kick', 'star', 'layback'], ...OUT },
  stand: { roll: .30, shift: .075, yaw: .12, head: .15, look: .36, tricks: ['banzai', 'star', 'punch', 'wave'], ...OUT },
  sit: { roll: .34, shift: 0, yaw: .10, head: .18, look: .32, tricks: ['banzai', 'punch', 'star', 'wave'], ...OUT },
  cab: { roll: .24, shift: .012, yaw: .06, head: .24, look: .32, tricks: ['cheerIn', 'fistIn'], ...IN },
  race: { roll: .035, shift: 0, yaw: .02, head: .20, look: .22, tricks: ['fistRace'], win: ['fistRace', 'pumpRaceA'], cheer: [['pumpRaceA', 'fistRace', 'pumpRaceA', 'fistRace']], front: ['windRace', 'thrRace'], back: ['windRaceB', 'thrRaceB'] },
  run: { roll: .22, shift: .05, yaw: .12, head: .16, look: .42, tricks: ['banzai', 'star', 'punch', 'wave'], ...OUT },
  swim: { roll: .30, shift: .05, yaw: .10, head: .10, look: .40, tricks: ['banzai', 'punch', 'star', 'wave'], ...OUT },
  mech: { roll: .11, shift: .02, yaw: .10, head: .06, look: .30, tricks: ['banzai', 'punch', 'star'], ...OUT },
};
const Z3 = () => [0, 0, 0], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), blank = () => ({ L: null, R: null, wL: 0, wR: 0, hip: Z3(), chest: Z3(), head: Z3(), fL: Z3(), fR: Z3(), wave: 0 });
class Spring { constructor(k, c) { this.k = k; this.c = c; this.x = 0; this.v = 0; } to(t, dt) { for (let n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; n--;) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }

export class Rider {
  constructor(root, only = null) {
    this.root = root; this.ok = false; let node = only; const all = []; if (!only) { root.traverse(o => { if (o.userData?.rider) all.push(o); }); node = all.find(o => o.name === 'driver') ?? all[0]; }
    this.mates = all.filter(o => o !== node).map(o => new Rider(root, o)).filter(m => m.ok); if (!node) return; this.node = node; const cfg = node.userData.rider; this.kind = KIND[cfg.kind] ? cfg.kind : 'stand'; this.K = KIND[this.kind]; this.hands = cfg.hands; this.lock = !!cfg.lock;
    root.updateMatrixWorld(true); this.b = {}; this.p = {};
    node.traverse(o => { const m = /^rig_([a-zA-Z]+)/.exec(o.name); if (m && N.includes(m[1])) this.b[m[1]] ??= o; }); this.gait = cfg.gait ?? null; this.mouth = []; node.traverse(o => { const d = o.morphTargetDictionary; if (d && 'mouth_close' in d) this.mouth.push([o.morphTargetInfluences, d.mouth_close]); }); this.mo = 0; this.ph = 0; this.gw = 0; this.sw = 0;
    if (!this.b.hips) return;
    const inv = node.matrixWorld.clone().invert(); for (const n in this.b) this.p[n] = V().setFromMatrixPosition(this.b[n].matrixWorld).applyMatrix4(inv);
    this.legs = !!this.b.thighL; this.u = (this.p.armL.distanceTo(this.p.foreL) + this.p.foreL.distanceTo(this.p.handL)) / .36; this.u = Math.min(this.u, 1.2);
    // 乗り物の向きから見た乗り手の向き(スケボーは横向き)
    this.dq = Q().setFromRotationMatrix(M().extractRotation(this._rel(node))); this.dqi = this.dq.clone().invert();
    this.side = Math.abs(this.dq.y) > .5; if (this.side) this.K = { ...this.K, front: ['windSF', 'thrSF'], back: ['windSB', 'thrSB'] };
    this.nd0 = this._rel(node); this.link = {}; // 手足が付いていく部品
    for (const [k, n] of Object.entries(this.hands === 'bar' ? { L: 'steer_F', R: 'steer_F' } : cfg.hold ?? {})) { const o = root.getObjectByName(n); if (o) this.link[k] = { o, i: this._rel(o).invert(), p: o.position.clone(), q: o.quaternion.clone() }; }
    this.push = []; if (this.gait === 'sweep') root.traverse(o => { const d = o.morphTargetDictionary; if (d && 'push' in d) this.push.push([o.morphTargetInfluences, d.push]); });
    this.s = { roll: new Spring(95, 7.5), head: new Spring(70, 5), pitch: new Spring(80, 7), look: new Spring(60, 11), drop: new Spring(150, 11), arm: new Spring(60, 5) };
    this.t = Math.random() * 9; this.speed = 0; this.air = false; this.cur = blank(); this.from = blank(); this.q = []; this.pt = 0; this.busy = false; this.last = ''; this.look = new Spring(60, 11); this.R = {}; this.W = {}; for (const n of N) { this.R[n] = Q(); this.W[n] = V(); } this.ok = true; this.update(0);
  }
  _rel(o) { return this.root.matrixWorld.clone().invert().multiply(o.matrixWorld); }
  _mates(f, on = true) { if (on) for (const m of this.mates) f(m); }
  // 右手に道具を持つ人(掃除機)は、片手のポーズを左手でする
  _side(p) { if (this.gait !== 'sweep' || !p.R) return p; if (p.L) return { ...p, R: undefined, hip: p.hip?.map(v => v * .5), chest: p.chest?.map(v => v * .6) }; // 右手は決して離さない
    const m = a => a && [a[0] * .7, -a[1] * .45, -a[2] * .45], h = a => a && [-a[0], a[1], a[2]]; return { ...p, R: undefined, L: p.R, fL: h(p.fR), fR: h(p.fL), hip: h(p.hip), chest: m(p.chest), head: m(p.head) }; }
  // steps: [[ポーズ名, 移る秒数, 保つ秒数, 終わりに呼ぶ関数]]
  _go(steps, loop = false, trick = false) { if (!this.ok) return; this.q = steps.map(([n, a = .15, h = .1, f]) => ({ p: this._side(POSES[n] ?? {}), o: POSES[n], a, h, f })); this.loop = loop ? this.q.slice() : null; this.trk = trick; this.busy = true; this._next(); }
  _next() { const c = this.cur; this.from = { ...c, L: c.L && [...c.L], R: c.R && [...c.R] }; this.pt = 0; if (!this.q.length) { if (this.loop) this.q = this.loop.slice(); else { this.step = { p: {}, a: .24, h: 0, end: true }; return; } } this.step = this.q.shift(); }
  // ジャンプアクション。name を省くと毎回ちがうポーズ。空中(air: true)の間は続き、着地で戻る
  trick(name, hold = .5) { if (!this.ok) return ''; if (!name) { const l = this.K.tricks.filter(n => n !== this.last || this.K.tricks.length < 2); name = l[Math.floor(Math.random() * l.length)]; } this.last = name; this._go([[name, .16, hold]], false, true); MOTION.get(this.root)?.act('trick'); this._mates(m => m.trick(null, hold)); return name; }
  // アイテムを投げる。dir: 'front' か 'back'。手を離す瞬間に onRelease(手の位置) を呼ぶ
  throwItem(dir = 'front', onRelease) { if (!this.ok) { onRelease?.(V()); return; } MOTION.get(this.root)?.act(dir === 'back' ? 'back' : 'front'); const [a, b, c] = this.K[dir] ?? this.K.front, B = dir === 'back'; this._go([[a, B ? .16 : .17, .03], [b, B ? .13 : .085, c ? .03 : .18], ...(c ? [[c, .12, B ? .22 : .10]] : [])]); this._mates(m => m.lookBack(1, .5), B); this.rel = onRelease ? { p: POSES[b], f: onRelease } : null; }
  throwFront(onRelease) { this.throwItem('front', onRelease); }
  throwBack(onRelease) { this.throwItem('back', onRelease); }
  // 投げたアイテムが相手に当たった
  cheer() { if (!this.ok) return; MOTION.get(this.root)?.act('cheer'); const l = this.K.cheer, s = l[Math.floor(Math.random() * l.length)]; this._go(s.map((n, i) => [n, i % 2 ? .11 : .15, i % 2 ? .16 : .06])); this._mates(m => m.cheer()); }
  // 攻撃を受けた。sec 秒もがく
  hit(sec = 1) { MOTION.get(this.root)?.act('hit', sec); const n = Math.max(2, Math.round(sec / .24)); this._go([...Array(n)].map((_, i) => [i % 2 ? 'hitB' : 'hitA', .14, .10])); this._mates(m => m.hit(sec)); }
  // 後ろを見る。side: 1=右から, -1=左から
  lookBack(side = 1, sec = .9) { MOTION.get(this.root)?.act('look', { side, sec }); if (this.side) side = 1; this._go([[side > 0 ? 'backR' : 'backL', .20, sec]]); }
  // 追い抜いた相手を横目で見る。side: 1=相手が右, -1=左
  glare(side = 1, sec = 1.1) { MOTION.get(this.root)?.act('glare', { side, sec }); if (this.side) { this._go([[side > 0 ? 'nod' : 'backR', .28, sec]]); return; } this._go([[side > 0 ? 'glareR' : 'glareL', .28, sec]]); }
  boost(sec = .5) { MOTION.get(this.root)?.act('boost', sec); this._go([['boost', .10, sec]]); this._mates(m => m.boost(sec)); }
  win() { MOTION.get(this.root)?.act('win'); this._go(this.ok ? this.K.win.map(n => [n, .16, .22]) : [], true); this._mates(m => m.win()); } lose() { MOTION.get(this.root)?.act('lose'); this._go([['lose', .5, 1e9]]); this._mates(m => m.lose()); }
  reset() { MOTION.get(this.root)?.act('reset'); if (this.busy) { this.q = []; this.loop = null; this._next(); } this._mates(m => m.reset()); }
  handPosition(target = V(), side = 'R') { const b = this.b?.['hand' + side]; return b ? b.getWorldPosition(target) : this.root.getWorldPosition(target); }
  update(dt, { steer = 0, speed = 0, air = false, drift = 0, march = false } = {}) { // march: その場で足踏み
    for (const m of this.mates) m.update(dt, { steer, speed, air, drift }); if (!this.ok) return; { const g = MOTION.get(this.root)?.dragon; if (g) g.steer = clamp(steer + drift * .6, -1.3, 1.3); } dt = Math.min(dt, .1); this.t += dt; const { K, s, p, R, W, u, t } = this, D = dt > 0 ? dt : 1e-3;
    const acc = clamp((speed - this.speed) / D, -3, 3); this.speed = speed;
    if (air && !this.air) s.drop.v += .9; if (!air && this.air) { s.drop.v -= 2.6; if (this.trk && this.busy && !this.step?.end) this.reset(); } this.air = air;
    // ポーズからポーズへなめらかに移る
    const cur = this.cur; let done = null; if (this.busy) {
      const st = this.step, P = st.p, F = this.from; this.pt += dt; const k = clamp(this.pt / st.a, 0, 1), e = st.end || st.a > .19 ? ease(k) : back(k), z = Z3();
      for (const n of ['hip', 'chest', 'head', 'fL', 'fR']) cur[n] = mix(F[n], P[n] ?? z, e); cur.wave = F.wave + ((P.wave ?? 0) - F.wave) * k;
      for (const S of ['L', 'R']) { const a = F[S] ?? P[S], b = P[S] ?? F[S]; cur[S] = a ? mix(a, b, e) : null; const wa = F['w' + S], wb = P[S] ? 1 : 0; cur['w' + S] = clamp(wa + (wb - wa) * (wb > wa ? e : ease(k)), 0, 1.1); }
      if (this.rel && this.rel.p === st.o && k >= .7) { done = this.rel.f; this.rel = null; }
      if (k >= 1 && this.pt >= st.a + (this.trk && air ? 1e9 : st.h)) { if (st.end) { this.busy = false; this.trk = false; this.cur = blank(); } else this._next(); }
    }
    const P = this.cur, wc = 1, w = 1, wob = Math.sin(t * 13) * P.wave, lat = clamp(clamp(steer, -1, 1) * (.25 + .75 * clamp(speed, 0, 1)) + clamp(drift, -1, 1) * .55, -1.45, 1.45), loop = this.loop ? Math.abs(Math.sin(t * 7)) * .05 : 0;
    const roll = s.roll.to(lat * K.roll, dt), hr = s.head.to(lat * K.head, dt) + (s.roll.x - lat * K.roll) * -.5, pit = s.pitch.to(clamp(-acc * .10, -.12, .16), dt), look = s.look.to(-lat * K.look, dt), drop = clamp(s.drop.to(0, dt), -.09, .10);
    const run = clamp(speed, 0, 1), bob = Math.sin(t * 9.5) * .004 * run + Math.sin(t * 2.2) * .0025, pc = P.chest, ph = P.head, hp = P.hip, twist = this.kind === 'race' ? .3 : 1;
    // 乗り物の向きで決めた回転を、乗り手の向きに直す。+roll で右へ傾く
    const turn = (x, y, z) => { const q = Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')); return this.dqi.clone().multiply(q).multiply(this.dq); }, own = (x, y, z) => Q().setFromEuler(new THREE.Euler(x * wc, y * wc, z * wc, 'YXZ'));
    const move = (x, y, z) => V(x, y, z).multiplyScalar(u).applyQuaternion(this.dqi);
    // 空を飛ぶ人: 進むほど体を前へ倒し、足を後ろへ流す
    let tip = 0; if (this.gait === 'fly') { this.fly = (this.fly ?? 0) + ((this.busy && !this.trk ? .55 : 1) * run - (this.fly ?? 0)) * Math.min(1, dt * 4); tip = .95 * this.fly; const n = this.node, h = p.hips; this.p0 ??= n.position.clone(); n.quaternion.setFromAxisAngle(V(1, 0, 0), tip); n.position.copy(this.p0).add(h).sub(h.clone().applyQuaternion(n.quaternion)); }
    // 泳ぐ人: 止まると体を起こし、顔を出してぷかぷか浮く(立ち泳ぎ)
    let ft = 0; if (this.gait === 'swim') { this.fl = (this.fl ?? 0) + ((run < .06 && !air && !(this.busy && !this.step?.end) ? 1 : 0) - (this.fl ?? 0)) * Math.min(1, dt * (run < .06 ? 2.6 : 5)); ft = ease(clamp(this.fl, 0, 1)); const n = this.node, h = p.head, a = -1.42 * ft + .05 * ft * Math.sin(t * 1.5), q = Q().setFromAxisAngle(V(1, 0, 0), a); this.p0 ??= n.position.clone(); this.q0 ??= n.quaternion.clone(); n.quaternion.copy(q).multiply(this.q0);
      const hp0 = h.clone().applyQuaternion(this.q0); n.position.copy(this.p0).add(hp0).sub(hp0.clone().applyQuaternion(q)); n.position.y += ft * (.035 + .022 * Math.sin(t * 2.1)) * u; n.position.z -= ft * .10 * u; const mt = MOTION.get(this.root); if (mt) { mt.float = ft; if (ft > .6 && (this.fr = (this.fr ?? 0) + dt) > .85) { this.fr = 0; mt.ripple(0, W.head.z - .10 * u, .75); } } }
    const bob2 = V(); // 走る・歩く・泳ぐ: ph が足運びの位相。止まると立ち止まり、空中では大またのまま
    const G = this.gait, tumble = this.busy && (this.step?.o === POSES.hitA || this.step?.o === POSES.hitB); this.gw += ((G === 'swim' ? (.35 + .65 * run) * (1 - ft) : Math.min(1, run * 1.6)) * (tumble ? .25 : 1) - this.gw) * Math.min(1, dt * 7);
    this.mz = (this.mz ?? 1) + ((march ? .22 : 1) - (this.mz ?? 1)) * Math.min(1, dt * 9); const mz = this.mz, my = 1 + (1 - mz) * .5; // 足踏みは、前後の歩幅を小さく、上げる高さを大きく
    const step = G && G !== 'swim' && G !== 'fly', gw = step || G === 'swim' ? this.gw : 0, GP = GAIT[G], cad = GP?.cad ?? { stilt: 17.5, swim: 6.6 }[G] ?? 0; this.ph += dt * cad * (air ? .3 : G === 'swim' ? .45 + .55 * run : .55 + .45 * run); const h0 = this.ph, cph = Math.cos(h0), sph = Math.sin(h0), SA = { run: .30, walk: .23, sweep: .20, stilt: .40 }[G] ?? 0, SL = { run: .21, walk: .13, sweep: .11, stilt: .24 }[G] ?? 0;
    if (G === 'swim') { bob2.y = .010 * Math.sin(h0 * 2); bob2.z = .025 * Math.sin(h0 * 2 + 1); this.up = (this.up ?? 0) + ((this.busy && !this.step?.end ? 1 : 0) - (this.up ?? 0)) * Math.min(1, dt * 9); bob2.multiplyScalar(1 - ft); } else if (GP) { const q = (h0 / (Math.PI * 2) - GP.st / 2) * Math.PI * 4; bob2.y = gw * (GP.up - GP.bob * Math.cos(q)) * (air ? .3 : 1); bob2.z = gw * GP.lean * .10; } else if (step) { bob2.y = gw * (.055 * Math.cos(2 * h0) - .030) * (air ? .2 : 1); bob2.z = gw * .02; }
    if (G === 'sweep') { const w = this.link.R; this.sw += dt * 5.2 * (.5 + .5 * run); const z = (Math.sin(this.sw) * .075 + .035) * (.35 + .65 * gw); if (w) w.o.position.z = w.p.z + z * u; for (const [f, i] of this.push) f[i] = z * u; }
    if (G === 'stilt') for (const [k, S] of [[1, 'fL'], [-1, 'fR']]) { const w = this.link[S]; if (!w) continue; const a = h0 + (k > 0 ? 0 : Math.PI), len = w.o.userData.len ?? 1; w.o.position.y = w.p.y + (Math.max(0, Math.sin(a)) * SL * gw * my + (air ? .05 : 0)) * u; w.o.rotation.x = Math.asin(clamp(SA * 1.25 * mz * gw * u * Math.cos(a) / len, -.6, .6)); }
    // 腰
    const free = !this.lock, legs = this.legs || this.kind === 'sit' || this.kind === 'mech', lift = (hp[1] * w + loop + drop + bob) * u * (this.kind === 'mech' ? .5 : this.kind === 'race' ? .1 : 1);
    W.hips.copy(p.hips); if (free && legs) { W.hips.add(move(-roll / (K.roll || 1) * K.shift, 0, 0)); W.hips.y += this.kind === 'ride' || this.kind === 'cab' ? Math.max(lift, -.012 * u) : lift; W.hips.x += hp[0] * w * u; W.hips.z += hp[2] * w * u; } W.hips.addScaledVector(bob2, u);
    R.hips.copy(free ? turn(pit * .2, look * .10, roll * (this.kind === 'sit' ? .15 : .28)) : Q()); if (step) R.hips.multiply(own(0, .16 * cph * gw, -.05 * sph * gw)); const cy = h0 / (Math.PI * 2), upx = G === 'swim' ? this.up : 0, sr = G === 'swim' ? .66 * Math.cos((cy - .78) * Math.PI * 2) * gw * (1 - .8 * upx) : 0; // 腕を戻す側の肩が水から上がる
    let br = 0; if (G === 'swim') { const m = Math.round((cy - .24) * 2), d = Math.abs(cy - .24 - m / 2); if (m % 4 === 0) br = -(1 - S01(.10, .215, d)) * (1 - upx) * gw; } // 息つぎはいつも右側。4かきに1回
    this.breath = br; if (this.mouth.length) { const w = Math.max(S01(.30, .72, Math.abs(br)), upx * .75, ft * .34 * S01(.1, 1, Math.sin(t * 2.1))); this.mo += (w - this.mo) * Math.min(1, dt * 22); for (const [f, i] of this.mouth) f[i] = 1 - this.mo; } const wm = G === 'swim' ? MOTION.get(this.root) : null; if (wm) wm.exhale = gw * (1 - Math.min(1, Math.abs(br) * 1.5)) * (1 - upx); if (sr) R.hips.multiply(own(0, 0, sr * .60));
    const tw = .10 * Math.sin(t * 1.7) * run * .25;
    const joint = (n, par) => W[n].copy(p[n]).sub(p[par]).applyQuaternion(R[par]).add(W[par]);
    joint('spine', 'hips'); R.spine.copy(turn(pit * .45, look * .2, roll * .62)).multiply(own(pc[0] * .5, pc[1] * .5, pc[2] * .5 + sr * .85));
    joint('chest', 'spine'); R.chest.copy(turn(pit * .8, look * .3 + tw, roll)).multiply(own(pc[0] - upx * .42 + (GP ? (GP.lean * .6 + .03 * Math.sin(2 * h0)) * gw : step ? .06 * gw : 0), pc[1] - (step ? .12 * cph * gw * (this.hands === 'free' ? 1 : .35) : 0), pc[2] + wob * .02 + sr));
    // 頭: 体の傾きを少し打ち消しながら、曲がる先を見る。少し遅れて揺れる
    joint('head', 'chest'); R.head.copy(turn(pit * 1.1 - drop * 1.6 + bob * 2, look, roll * .35 + hr)).multiply(own(pc[0] * .5 + ph[0], pc[1] * .5 + ph[1], pc[2] * .4 + ph[2] + wob * .05)); if (G === 'swim') R.head.multiply(own((-.22 - 1.05 * upx - .12 * Math.abs(br)) * (1 - ft) + ft * (FLH + .05 * Math.sin(t * 2.1 + .6)), ft * .22 * Math.sin(t * .7), sr * .10 + br * 1.50)); if (tip) R.head.multiply(own(-tip * .80, 0, 0));
    // 腕
    const links = {}; let any = false; for (const S in this.link) { if (!any) { this.root.updateMatrixWorld(true); any = this._rel(this.node).invert(); } const l = this.link[S]; links[S] = any.clone().multiply(this._rel(l.o)).multiply(l.i).multiply(this.nd0); }
    const fl = s.arm.to(lat, dt);
    for (const [k, S] of [[1, 'L'], [-1, 'R']]) {
      const A = 'arm' + S, F = 'fore' + S, H = 'hand' + S; joint(A, 'chest'); const l1 = p[A].distanceTo(p[F]), l2 = p[F].distanceTo(p[H]), T = V(), rq = Q(), bar = links[S]; let crawl = null, own2 = false;
      if (bar) { T.copy(p[H]).applyMatrix4(bar); rq.setFromRotationMatrix(M().extractRotation(bar)); }
      else if (this.hands === 'free') { T.copy(p[H]).sub(p.chest).applyQuaternion(R.chest).add(W.chest); const sw = (Math.sin(t * 2.6 + k) * .018 * (.4 + run) + drop * -1.2) * u; T.add(V(0, sw, 0)).add(move(0, k * (this.dq.y ? 1 : 1) * fl * .10 * (this.kind === 'mech' ? .6 : 1), 0)); rq.copy(R.chest); }
      else { T.copy(p[H]); if (this.kind === 'sit') T.add(V(0, W.hips.y - p.hips.y, 0)); }
      const g = P[S], pw = P['w' + S]; let rel = 0;
      if (step && this.hands === 'free') { // 腕を前後に振る(足と逆)
        const f = clamp(Math.cos(h0 - .30) * k * 1.1, -1, 1), e = Math.abs(f), D3 = f > 0 ? [-.08, -.04, .58] : [.10, -.52, -.16], m0 = [.05, -.44, .33], D2 = V(k * (m0[0] + (D3[0] - m0[0]) * e), m0[1] + (D3[1] - m0[1]) * e, m0[2] + (D3[2] - m0[2]) * e).multiplyScalar(l1 + l2).applyQuaternion(R.chest).add(W[A]); T.lerp(D2, gw); own2 = true; crawl = 'run'; }
      else if (G === 'swim') { const a = h0 + (k > 0 ? 0 : Math.PI), c = Math.cos(a), sn = Math.sin(a), up = sn < 0; const nw = Math.floor(a / (Math.PI * 2)); if ((this.entry ??= {})[S] !== nw) { if (this.entry[S] !== undefined && !air && ft < .4) MOTION.get(this.root)?.splash(k * .13, .50, 1, true); this.entry[S] = nw; } if (!air && dt > 0 && ft < .4) { const w = ((a / (Math.PI * 2)) % 1 + 1) % 1, mt = MOTION.get(this.root); if (w > .59 && w < .93 && Math.random() < dt * (w < .70 ? 130 : 60)) mt?.drop(W[H].x, W[H].y - .01, W[H].z, k * .25 * Math.random(), w < .70 ? .5 + .7 * Math.random() : .05, w < .70 ? -.2 : .7, .75); if (k > 0) for (let n = 0; n < 3; n++) if (Math.random() < dt * 60 * (.3 + .7 * run)) mt?.drop((Math.random() - .5) * .30, .01, -.80 - Math.random() * .12, (Math.random() - .5) * .9, 1.0 + 1.2 * Math.random(), -.4 - .5 * Math.random(), .8); if (k > 0 && Math.random() < dt * 60 * run) mt?.drop((Math.random() - .5) * .34, .02, .44, (Math.random() - .5) * 1.0, .5 + .5 * Math.random(), .5, .55); } // 水の中をかいて、ひじを高く上げて戻す
        const h = crawlAt(a / (Math.PI * 2)); T.set(k * h[0], h[1], h[2]).multiplyScalar(l1 + l2).add(W[A]); own2 = true; crawl = V(k * .10, .17, .01); if (ft > 0) { const w = t * 3.1, o = V(k * (.74 + .14 * Math.sin(w)), -.38 + .30 * Math.cos(w), -.16 + .05 * Math.sin(w * 2)).multiplyScalar(l1 + l2).add(W[A]); T.lerp(o, ft); crawl.lerp(V(k * .06, .04, -.16), ft); } } // 浮いている時は、両手で水を横にかく
      if (g && pw > .001) { const G = V(k * (g[0] + wob * .05), g[1] + wob * .03 * k, g[2]).multiplyScalar((l1 + l2) * .985).applyQuaternion(R.chest).add(W[A]); // 弧を描いて手を上げる
        const wg = clamp(pw, 0, 1), arc = Math.sin(Math.PI * wg) * .10 * u * (G === 'sweep' && k < 0 ? -.35 : 1), m = pw; T.lerp(G, m); T.x += k * arc; T.z += arc * .6; rel = wg; }
      const pole = p[F].clone().sub(p[A].clone().lerp(p[H], l1 / (l1 + l2))).applyQuaternion(R.chest);
      if (crawl === 'run') { const d = T.clone().sub(W[A]).normalize(); crawl = V(k * .16, -d.z, d.y).multiplyScalar(.15); } // ひじは体の横で後ろへ引く
      if (crawl) pole.lerp(crawl.multiplyScalar(u), G === 'swim' ? 1 : gw); if (g) pole.lerp(V(k * .10, -.03, -.06).multiplyScalar(u), rel * .8);
      const need = T.distanceTo(W[A]) * 1.004, ext = !own2 && this.hands !== 'free' && need > l1 + l2 ? Math.min(1.6, need / (l1 + l2)) : 1; // 持ち手が遠い時は腕を少し伸ばし、手が離れないようにする
      this._limb(A, F, H, W[A], T, pole, l1 * ext, l2 * ext, 0);
      const fr = R[F]; if (own2) rq.slerp(fr, G === 'swim' ? 1 : gw); R[H].copy(rq).slerp(fr, ease(rel));
    }
    // 足: 足裏は動かさず、ひざで吸収する
    if (this.legs) for (const [k, S] of [[1, 'L'], [-1, 'R']]) {
      const A = 'thigh' + S, F = 'shin' + S, H = 'foot' + S; joint(A, 'hips'); const l1 = p[A].distanceTo(p[F]), l2 = p[F].distanceTo(p[H]), T = p[H].clone(), f = P['f' + S], fw = this.kind === 'mech' || (this.kind === 'stand' && !this.air && !this.trk) ? 0 : 1;
      const fl2 = links['f' + S]; let fp = 0; if (fl2) T.applyMatrix4(fl2); else if (step) { const a = h0 + (k > 0 ? 0 : Math.PI), c = Math.cos(a), sn = Math.sin(a), up = Math.max(0, sn); if (GP) { const w = foot(GP, a), j = air ? 1.1 : 1; T.z += w[0] * j * gw * u * mz; T.y += (w[1] * my + (air ? .08 : 0)) * gw * u; fp = w[2] * gw; } else { T.z += (-c * SA * (air ? 1.15 : 1) - .03) * gw * u; T.y += ((up * (1 + .55 * c) * SL) + (air ? .07 : 0)) * gw * u; fp = (1.15 * Math.max(0, Math.sin(a + .75)) * Math.max(0, c) - .30 * up * Math.max(0, -c)) * gw; } } else if (G === 'swim') { const q = Math.sin(h0 * 3 + (k > 0 ? 0 : Math.PI)) * (.35 + .65 * run); T.y += (q * .062 - .012) * u * (1 - ft); if (ft) { const w = t * 3.4 + (k > 0 ? 0 : Math.PI); T.y += (-.12 + .13 * Math.sin(w)) * u * ft; T.z += (.10 + .07 * Math.cos(w)) * u * ft; } T.x += (W.hips.x - p.hips.x); fp = Math.cos(h0 * 3 + (k > 0 ? 0 : Math.PI)) * .28; }
      if (G === 'fly') { const q = Math.sin(t * 2.6 + k * 1.3) * .03; T.z += (-.065 + q) * this.fly * u; T.y += (.01 + q * .5) * this.fly * u; fp = .55 * this.fly; }
      if (f && fw && this.kind !== 'cab' && !fl2) T.add(V(f[0], f[1], f[2]).multiplyScalar(u * fw)); const pole = p[F].clone().sub(p[A].clone().lerp(p[H], l1 / (l1 + l2))); if (pole.length() < .02 * u) pole.set(0, 0, .05 * u); pole.x += k * roll * k * -.05; if (GP) { const d = T.clone().sub(W[A]).normalize(); pole.lerp(V(k * .05, d.z, -d.y).multiplyScalar(.12 * u), Math.min(1, gw * 1.6)); } // ひざはいつも前へ曲げる
      if (G === 'swim') { T.sub(W.hips).applyQuaternion(R.hips).add(W.hips); pole.set(0, -.05 * u, 0).applyQuaternion(R.hips); } this._limb(A, F, H, W[A], T, pole, l1, l2, 1); R[H].copy(own(fp, 0, f[0] * 1.6 * fw)); if (G === 'swim') { R[H].premultiply(R.hips); for (const [a, b] of [[A, F], [F, H]]) R[a].setFromUnitVectors(p[b].clone().sub(p[a]).applyQuaternion(R.hips).normalize(), W[b].clone().sub(W[a]).normalize()).multiply(R.hips); } if (fl2) R[H].premultiply(Q().setFromRotationMatrix(M().extractRotation(fl2)));
    }
    this._write(); if (done) { this.root.updateMatrixWorld(true); done(this.handPosition(V(), this.gait === 'sweep' || (this.side && this.step?.o === POSES.thrSF) ? 'L' : 'R')); }
  }
  // 2本の骨で目標へ届かせる。sq=1 は伸びきらないよう少し余裕を残す
  _limb(A, F, H, S, T, pole, l1, l2, sq) {
    const { p, R, W } = this, d = T.clone().sub(S); let L = d.length(); const max = (l1 + l2) * (sq ? .9995 : .999), min = Math.abs(l1 - l2) * 1.05 + .01; const c = clamp(L, min, max); if (L < 1e-6) d.set(0, -1, 0); else d.multiplyScalar(1 / L); L = c;
    const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), e = pole.clone().addScaledVector(d, -pole.dot(d)); if (e.lengthSq() < 1e-8) e.set(0, 0, 1).addScaledVector(d, -d.z); e.normalize();
    W[F].copy(S).addScaledVector(d, a).addScaledVector(e, h); W[H].copy(S).addScaledVector(d, L);
    const n0 = p[F].clone().sub(p[A]).cross(p[H].clone().sub(p[F])); const n1 = W[F].clone().sub(W[A]).cross(W[H].clone().sub(W[F]));
    const basis = (x, n) => { const X = x.clone().normalize(), Y = n.clone().addScaledVector(X, -n.dot(X)).normalize(); return M().makeBasis(X, Y, X.clone().cross(Y)); };
    const rot = (x0, x1) => { if (n0.lengthSq() < 1e-10 || n1.lengthSq() < 1e-10) return Q().setFromUnitVectors(x0.clone().normalize(), x1.clone().normalize()); return Q().setFromRotationMatrix(basis(x1, n1).multiply(basis(x0, n0).transpose())); };
    R[A].copy(rot(p[F].clone().sub(p[A]), W[F].clone().sub(W[A]))); R[F].copy(rot(p[H].clone().sub(p[F]), W[H].clone().sub(W[F])));
  }
  _write() {
    const { R, W, b } = this, par = { spine: 'hips', chest: 'spine', head: 'chest', armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR' };
    for (const n of N) { if (!b[n]) continue; const q = par[n]; if (!q) { b[n].position.copy(W[n]); b[n].quaternion.copy(R[n]); continue; } const i = R[q].clone().invert(); b[n].position.copy(W[n]).sub(W[q]).applyQuaternion(i); b[n].quaternion.copy(i).multiply(R[n]); }
  }
}

// 火と煙。粒の板を重ね、うねる模様で炎の形に削る
class Flames {
  constructor(parent, n = 190) {
    this.n = n; this.i = 0; this.P = Array.from({ length: n }, () => ({ p: V(), v: V(), a: 9, l: 1, s0: 0, s1: 0, k: 0, r: 0 })); this.live = 0;
    const g = this.g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); this.B = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.A); g.setAttribute('aD', this.B); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 aP, aD; varying vec2 vU; varying vec4 vD; void main(){ vU = uv - .5; vD = aD; float c = cos(aD.z), s = sin(aD.z); vec4 p = modelViewMatrix * vec4(aP.xyz, 1.); p.xy += mat2(c, s, -s, c) * position.xy * aP.w; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec2 vU; varying vec4 vD; float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
void main(){ float t = vD.x, k = vD.w; vec2 q = vU * 4.2 + vD.z * 7.; float f = n(q + vec2(0., -t * 3.)) * .6 + n(q * 2.3 + t * 2.) * .28 + n(q * 5.) * .12; float r = length(vU) * 2.; float b = (1. - r) * 1.35 + (f - .5) * 1.5;
  if (k > .5) { float a = smoothstep(.10, .75, b) * smoothstep(0., .15, t) * pow(1. - t, 1.4) * .42; gl_FragColor = vec4(vec3(.22, .20, .20) * a, a); }
  else { float e = mix(-.05, .85, t * t); float a = smoothstep(e, e + .28, b) * smoothstep(1., .82, r); float w = clamp((b - e) * 1.15 - t * 1.0 + .06, 0., 1.); vec3 c = mix(vec3(.75, .045, .004), vec3(1., .26, .015), smoothstep(0., .32, w)); c = mix(c, vec3(1., .66, .09), smoothstep(.28, .62, w)); c = mix(c, vec3(1., .95, .68), smoothstep(.62, 1., w)); a *= 1. - smoothstep(.72, 1., t); gl_FragColor = vec4(c * a * 1.5, a * mix(.62, .85, t)); }
  if (gl_FragColor.a < .003) discard;
  #include <colorspace_fragment>
}` });
    this.o = new THREE.Mesh(g, m); this.o.name = 'fire'; this.o.frustumCulled = false; this.o.renderOrder = 5; this.o.visible = false; parent.add(this.o);
  }
  add(p, v, life, s0, s1, kind = 0) { const q = this.P[this.i++ % this.n]; q.p.copy(p); q.v.copy(v); q.a = 0; q.l = life; q.s0 = s0; q.s1 = s1; q.k = kind; q.r = Math.random() * 6.283; }
  update(dt) { let c = 0; for (const q of this.P) { if (q.a >= q.l) continue; q.a += dt; const t = q.a / q.l; if (t >= 1) continue; q.v.multiplyScalar(Math.exp(-dt * (q.k ? 1.6 : 1.5))); q.v.y += dt * (q.k ? .9 : 1.7 * t); q.p.addScaledVector(q.v, dt); this.A.setXYZW(c, q.p.x, q.p.y, q.p.z, q.s0 + (q.s1 - q.s0) * Math.pow(t, .75)); this.B.setXYZW(c++, t, 0, q.r + t * (q.r > 3 ? 1.2 : -1.2), q.k); } this.g.instanceCount = this.live = c; this.o.visible = c > 0; if (c) { this.A.needsUpdate = this.B.needsUpdate = true; } }
}

// ドラゴンの生き物らしい動き。首・頭・しっぽ・息・まばたき・火・ほえる
//   ポーズ: [首1, 首2, 首3, 頭] の上下(+で下向き)
const DP = { idle: [0, 0, 0, 0], wind: [-.10, -.12, .02, .40], fire: [.26, .16, -.08, -.32], sky: [.10, .02, -.20, -.44], roar: [.20, .06, -.22, -.40], low: [.34, .22, .02, -.42], droop: [.34, .30, .20, .10], duck: [.12, .16, .10, .16] };
class Dragon {
  constructor(motion, root) {
    const f = n => root.getObjectByName(n); this.m = motion; this.root = root; this.n = ['neck_1', 'neck_2', 'neck_3', 'neck_head'].map(f); this.tail = ['tail_1', 'tail_2', 'tail_3'].map(f); this.chest = f('chest'); this.mouth = f('mouth'); this.lids = [['lidU_L', 1, 1], ['lidU_R', -1, 1], ['lidD_L', 1, -1], ['lidD_R', -1, -1]].map(([n, k, u]) => ({ o: f(n), k, u })); this.hp = this.lids[0].o?.rotation.x ?? .16;
    this.fl = new Flames(root); this.yaw = [0, 1, 2, 3].map(() => new Spring(70, 11)); this.pit = [0, 1, 2, 3].map(() => new Spring(120, 14)); this.tl = [0, 1, 2].map(i => new Spring(46 - i * 8, 9.5 - i * 1.2)); this.tv = [0, 1, 2].map(i => new Spring(46 - i * 9, 7 - i)); this.rol = new Spring(60, 9);
    this.t = Math.random() * 9; this.q = []; this.st = null; this.blink = 1.5; this.bl = 0; this.gl = 2; this.look = [0, 0]; this.steer = 0; this.em = 0; this.sq = 0; this.count = 0; this.puff = 0; this.loop = null; this.whip = 0; this.shake = 0; this.burst = 0;
    // ほえた時に広がる空気の輪
    this.rings = [0, 1, 2, 3].map(() => { const o = new THREE.Mesh(new THREE.RingGeometry(.90, 1, 56), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); o.visible = false; o.name = 'ring'; root.add(o); return { o, a: 9, d: V() }; }); this.rg = 0;
  }
  // steps: [{ p:ポーズ, s:秒, jaw:0=大きく開く〜1=閉じる, fire, roar, yaw, blink, shake, whip }]
  play(steps, loop = false) { this.q = steps.slice(); this.loop = loop ? steps : null; this._next(); }
  _next() { if (!this.q.length && this.loop) this.q = this.loop.slice(); this.st = this.q.shift() ?? null; this.u = 0; if (this.st?.whip) this.whip = this.st.whip; }
  fire(sec = .9, up = false) { this.play([{ p: 'wind', s: .24, jaw: .95, squint: .35, glow: 1 }, { p: up ? 'sky' : 'fire', s: sec, jaw: 0, fire: 1, squint: .3 }, { p: 'idle', s: .45, jaw: .45, smoke: 1 }]); }
  roar(sec = 1) { this.play([{ p: 'wind', s: .20, jaw: .95, squint: .3 }, { p: 'roar', s: sec, jaw: 0, roar: 1, squint: .55 }, { p: 'idle', s: .3, jaw: .5, smoke: 1 }]); }
  act(n, a) {
    if (n === 'trick') { this.count++ % 2 ? this.roar(.75) : this.fire(.75); this.whip = this.count % 2 ? 1 : -1; }
    else if (n === 'front') this.fire(.55); else if (n === 'back') this.play([{ p: 'low', s: .22, yaw: .5 }, { p: 'idle', s: .55, yaw: -1.0, jaw: .15, whip: 1.6, squint: .4 }]);
    else if (n === 'cheer') this.play([{ p: 'wind', s: .20, jaw: .95, squint: .3, glow: 1 }, { p: 'sky', s: .85, jaw: 0, fire: 1, roar: 1, squint: .5 }, { p: 'idle', s: .4, jaw: .4, smoke: 1 }]);
    else if (n === 'hit') this.play([{ p: 'duck', s: a ?? 1, jaw: .1, shut: 1, shake: 1, whip: -1.2 }, { p: 'idle', s: .7, jaw: .5, smoke: 1, shake: .4 }]);
    else if (n === 'look') this.play([{ p: 'idle', s: a.sec + .15, yaw: -1.25 * a.side, jaw: .7 }]); else if (n === 'glare') this.play([{ p: 'low', s: a.sec, yaw: -.85 * a.side, jaw: .42, squint: .5, smoke: 1, growl: 1 }]);
    else if (n === 'boost') this.play([{ p: 'low', s: Math.max(.5, a ?? .5), jaw: 0, fire: 1, squint: .4 }, { p: 'idle', s: .3, jaw: .5, smoke: 1 }]);
    else if (n === 'win') this.play([{ p: 'wind', s: .3, jaw: .95, glow: 1 }, { p: 'sky', s: 1.0, jaw: 0, fire: 1, roar: 1, squint: .4 }, { p: 'idle', s: 1.1, jaw: .5, smoke: 1 }, { p: 'roar', s: .8, jaw: 0, roar: 1, squint: .5, whip: 1 }, { p: 'idle', s: .9, jaw: .6 }], true);
    else if (n === 'lose') this.play([{ p: 'droop', s: 1e9, jaw: .85, squint: .35 }]); else if (n === 'reset' && (this.loop || this.st?.s > 1e8)) { this.loop = null; this.q = []; this.st = null; }
  }
  get breathing() { return !!this.st?.fire; }
  update(dt, speed) {
    if (!this.n[3]) return; dt = Math.min(dt, .05); this.t += dt; const t = this.t, S = this.st ?? {}, s = Math.sin; if (this.st && dt > 0 && (this.u += dt) >= this.st.s) this._next();
    // 何もしていない時も、首をゆらし、ときどき左右を見る
    if ((this.gl -= dt) < 0) { this.gl = 1.6 + Math.random() * 2.8; this.look = Math.random() < .35 ? [0, 0] : [(Math.random() - .5) * 1.1, (Math.random() - .6) * .26]; }
    const calm = this.st ? .25 : 1, P = DP[S.p ?? 'idle'], fire = S.fire ? 1 : 0, roar = S.roar ? 1 : 0, br = t * (1.9 + 1.5 * speed), sh = (S.shake ?? 0), lean = -this.steer * (.35 + .65 * speed);
    const Y = lean * .95 + this.look[0] * calm * (1 - .35 * speed) + (S.yaw ?? 0) + sh * .75 * s(t * 17) + fire * .20 * s(t * 5.2) + s(t * .83) * .07 * calm, W = [.16, .24, .26, .34], ph = this.m.ph;
    this.n.forEach((o, i) => { const y = this.yaw[i].to(Y * W[i], dt), x = this.pit[i].to(P[i] + (this.look[1] * calm + s(t * 1.13) * .03) * W[i], dt), wob = s(ph - .9 - i * .55) * .030 * (.5 + .5 * speed) * (i === 3 ? -1.7 : 1), jit = i > 1 ? (roar * .020 + (S.growl ? .012 : 0)) * s(t * 71 + i * 2) : 0; o.rotation.set(x + wob + jit + s(br) * .012, y + jit * .6, i === 3 ? this.rol.to(-lean * .28 + (S.shake ? s(t * 17 + 1) * .30 : 0) + s(t * .61) * .05 * calm, dt) : 0, 'YXZ'); });
    this.chest?.scale.set(1 + .045 * s(br), 1 + .055 * s(br), 1); if (fire) this.chest?.scale.set(.985, .97, 1);
    // しっぽ: 曲がると外へ振れ、技の時はむちのようにしなる
    this.whip *= Math.exp(-dt * 2.4); this.tail.forEach((o, i) => { if (!o) return; const y = this.tl[i].to(lean * .24 + this.whip * .75 * s(t * 11 - i * 1.0) + (sh ? .3 * s(t * 14 - i) : 0), dt), x = this.tv[i].to((roar || fire ? -.10 : 0) + s(ph - 1.6 - i * .8) * .05, dt); o.rotation.set(x, y, 0, 'YXZ'); });
    // まばたき。ほえる時は目を細める
    if ((this.blink -= dt) < 0) { this.blink = 1.6 + Math.random() * 3.2; this.bl = .20; } this.bl = Math.max(0, this.bl - dt); const c = Math.max(S.shut ? 1 : 0, S.squint ?? 0, this.bl > 0 ? s(this.bl / .20 * Math.PI) ** .6 : 0); this.sq += (c - this.sq) * Math.min(1, dt * 34); for (const { o, k, u } of this.lids) if (o) o.rotation.set(this.hp, 0, k * (u > 0 ? .62 - .74 * this.sq : -.55 + .45 * this.sq));
    this.jaw = this.st ? S.jaw ?? .7 : .78 + .12 * s(br); this.hot = fire ? 1 : S.glow ? .7 : 0; this._emit(dt, S, fire, roar); this.fl.update(dt);
  }
  _emit(dt, S, fire, roar) {
    if (dt <= 0) return; const inv = this.root.matrixWorld.clone().invert(); this.root.updateWorldMatrix(true, false); inv.copy(this.root.matrixWorld).invert(); this.mouth.updateWorldMatrix(true, false); const m = inv.multiply(this.mouth.matrixWorld), p = V().setFromMatrixPosition(m), d = V(0, 0, 1).transformDirection(m), r = k => (Math.random() - .5) * k;
    if (fire && this.u > .05) { this.em += dt * 125; while (this.em > 1) { this.em--; const v = 4.6 + Math.random() * 1.7; this.fl.add(p.clone().addScaledVector(d, Math.random() * .10 - .06), d.clone().multiplyScalar(v).add(V(r(.75), r(.6), r(.5))), .50 + Math.random() * .30, .13, .62 + Math.random() * .34); if (Math.random() < .10) this.fl.add(p.clone().addScaledVector(d, 1.5 + Math.random() * .8).add(V(r(.4), .15 + r(.3), r(.3))), d.clone().multiplyScalar(1.6).add(V(r(.5), .5, r(.5))), .8 + Math.random() * .5, .30, .85, 1); } }
    // 鼻からの息と、火をはいたあとの煙
    if (S.smoke) { this.puff += dt * 26; while (this.puff > 1) { this.puff--; const k = Math.random() < .5 ? 1 : -1; this.fl.add(V(k * .045, .115, .10).applyMatrix4(m), d.clone().multiplyScalar(.7).add(V(k * .25 + r(.2), .15 + r(.2), r(.2))), .55 + Math.random() * .4, .06, .30, 1); } }
    if (roar && (this.rg -= dt) < 0) { this.rg = .16; const q = this.rings.find(q => q.a >= .5); if (q) { q.a = 0; q.d.copy(d); q.o.position.copy(p).addScaledVector(d, .08); q.o.quaternion.setFromUnitVectors(V(0, 0, 1), d); } }
    for (const q of this.rings) { q.a += dt; const u = q.a / .5; q.o.visible = u < 1; if (u < 1) { q.o.position.addScaledVector(q.d, dt * 3.4); q.o.scale.setScalar(.10 + .75 * u); q.o.material.opacity = .60 * (1 - u) ** 1.5; } }
  }
}

// ジェットの炎。白い芯、青い火、オレンジの外炎を重ね、中に光る節(ショックダイヤ)が並ぶ。速いほど長く、ジャンプや加速で強くなる
class Plume {
  constructor(node, i) {
    this.k = i; this.u = { uT: { value: i * 3.7 }, uP: { value: .3 }, uB: { value: 0 } }; node.children.forEach(c => { c.visible = false; }); const g = this.g = new THREE.Group(); g.name = 'plume'; g.position.copy(node.position); g.quaternion.copy(node.quaternion); node.parent.add(g);
    const NS = `float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }`;
    // [太さ, 長さ, 種類]。0=オレンジの外炎 1=青い火 2=白い芯
    [[.098, 1.18, 0], [.080, .92, 1], [.050, .74, 2]].forEach(([R, L, K], j) => {
      const G = new THREE.CylinderGeometry(1, 1, 1, 40, 48, true); G.rotateX(Math.PI / 2); G.translate(0, 0, -.5);
      const m = new THREE.ShaderMaterial({ uniforms: this.u, defines: { KIND: K }, transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
        vertexShader: `uniform float uT, uP, uB; varying vec3 vN, vV; varying float vU, vA; ${NS}
float rad(float u){ float t = 1. - u;
#if KIND == 0
  return ${R.toFixed(3)} * (.94 + .52 * sin(min(1., u * 1.5) * 3.1416) * (.55 + .45 * uP)) * pow(t, .62) + .004 * t;
#elif KIND == 1
  return ${R.toFixed(3)} * (1. + .16 * sin(u * 25.) * t) * pow(t, .50);
#else
  return ${R.toFixed(3)} * (.72 + .30 * abs(cos(u * 12.5))) * pow(t, .55);
#endif
}
void main(){ float u = clamp(-position.z, 0., 1.); vec2 d = position.xy; float a = atan(d.y, d.x), L = ${L.toFixed(3)} * (.34 + .66 * uP + .55 * uB) * (1. + .05 * sin(uT * 47.) + .04 * sin(uT * 31.));
  float w = (n(vec2(a * 1.6 + 9., u * 5. - uT * 9.)) - .5) * u * ${K === 0 ? '.75' : '.28'}; float r = rad(u) * (1. + w) * (1. + .18 * uB), e = .01; float s = (rad(min(1., u + e)) - rad(max(0., u - e))) / (2. * e * L);
  vec3 p = vec3(d * r, -u * L); p.x += sin(uT * 23. + u * 7.) * .010 * u * u; p.y += cos(uT * 19. + u * 6.) * .010 * u * u; vN = normalMatrix * normalize(vec3(d, s)); vec4 q = modelViewMatrix * vec4(p, 1.); vV = -q.xyz; vU = u; vA = a; gl_Position = projectionMatrix * q; }`,
        fragmentShader: `uniform float uT, uP, uB; varying vec3 vN, vV; varying float vU, vA; ${NS}
void main(){ float f = abs(dot(normalize(vN), normalize(vV))), u = vU; float q = n(vec2(vA * 2.2 + 20., u * 7. - uT * 13.)) * .6 + n(vec2(vA * 5. + 40., u * 17. - uT * 22.)) * .4; vec3 c; float a;
#if KIND == 0
  float e = 1. - u; c = mix(vec3(1., .42, .05), vec3(.86, .06, .005), smoothstep(.10, .85, u + (.5 - q) * .5)); c = mix(vec3(.80, .05, .004), c, smoothstep(.10, .60, f)); a = smoothstep(.02, .62, f) * smoothstep(.10, .50, q + .62 * e - .10) * smoothstep(1., .70, u) * .80;
#elif KIND == 1
  c = mix(vec3(.10, .34, 1.), vec3(.22, .10, .85), smoothstep(.1, .6, u)); c = mix(c, vec3(1., .40, .05), smoothstep(.45, .85, u)); a = pow(f, 1.2) * smoothstep(1., .40, u) * (.62 + .38 * q) * .86;
#else
  float dm = pow(abs(cos(u * 12.5)), 5.); c = mix(vec3(.30, .62, 1.), vec3(1., .96, .84), dm); c = mix(c, vec3(1., .72, .26), smoothstep(.45, .9, u)); a = pow(f, 1.1) * smoothstep(1., .50, u) * (.42 + .58 * dm);
#endif
  a *= .62 + .38 * uP; gl_FragColor = vec4(c * a, a * ${K === 0 ? '.96' : '.82'});
  #include <colorspace_fragment>
}` });
      const o = new THREE.Mesh(G, m); o.name = 'plume_' + j; o.renderOrder = 4 + j; o.frustumCulled = false; g.add(o);
    });
  }
  update(dt, speed, boost) { const U = this.u; U.uT.value += dt; U.uP.value += (speed - U.uP.value) * Math.min(1, dt * 4); U.uB.value += (boost - U.uB.value) * Math.min(1, dt * (boost ? 14 : 3)); }
}

// 乗り物じたいの動き。車輪、ピストン、馬の足、羽、煙、波、サイレンを名前で見つけてまとめて動かす
//   const motion = new Motion(gltf.scene, gltf.animations);
//   毎フレーム: motion.update(dt, { velocity: 秒速m, speed: 0〜1 });  rider.update より先に呼ぶ
const TURN = { pedal: .4, drive: 1 }; // 車輪の回転に合わせるアニメと、その倍率
export class Motion {
  constructor(root, animations = []) {
    this.root = root; MOTION.set(root, this); this.jaw = []; this.rt = 0; this.jt = 2; this.jx = .7; this.wheels = []; this.waves = []; this.spin = []; this.siren = []; this.glow = []; this.t = Math.random() * 9; this.ph = 0; this.turn = 0; this.sync = [];
    root.traverse(o => {
      if (/^wheel_/.test(o.name)) this.wheels.push({ o, r: o.userData.radius ?? o.parent.position.y }); if (/^spin_/.test(o.name)) this.spin.push([o, o.userData.rate ?? 3]); if (/^siren_/.test(o.name)) this.siren.push(o); if (o.isMesh && o.material.name === 'flame') this.glow.push(o.material);
      const d = o.morphTargetDictionary; if (d && 'jaw' in d) this.jaw.push([o.morphTargetInfluences, d.jaw]); if (d) for (const n of ['wave', 'puff', 'flag']) if (n + '_sin' in d) this.waves.push([o.morphTargetInfluences, d[n + '_sin'], d[n + '_cos'], n]);
    });
    this.pool = root.getObjectByName('liquid'); root.traverse(o => { if (o.isMesh && o.material.name === 'liquid') { this.liquid = o.material; o.castShadow = false; } }); this._melt(); this.poolY = this.pool?.position.y ?? 0; // 泳ぐ人の水面は、跳んでも地面に残す
    this.plumes = []; this.bt = 0; { const L = []; root.traverse(o => { if (/^puff_[LR]$/.test(o.name)) L.push(o); }); L.forEach((o, i) => { if (o.isMesh) { const g = new THREE.Group(); g.name = o.name + '_at'; o.parent.add(g); g.position.copy(o.position); g.quaternion.copy(o.quaternion); o.visible = false; o = g; } this.plumes.push(new Plume(o, i)); }); }
    if (root.getObjectByName('neck_head')) this.dragon = new Dragon(this, root);
    this.main = this.wheels.find(w => w.o.userData.main) ?? this.wheels[0]; this.k = root.getObjectByName('wheel_RL') && root.getObjectByName('crank') ? 1 : TURN.pedal;
    for (const c of animations) { const m = new THREE.AnimationMixer(root), a = m.clipAction(c); a.play(); this.sync.push({ m, c, a, w: 0, turn: c.name === 'drive' ? 1 : c.name === 'pedal' ? this.k : 0 }); } if (this.sync.length) this.update(0, {});
  }
  // 水面: 何もない所は透明。手が入るたびに波紋が生まれ、その場に残って後ろへ流れていく
  _melt() {
    const m = this.pool; if (!m?.isMesh || !this.liquid || m.name !== 'liquid') return; const N = 14, G = new THREE.PlaneGeometry(2.6, 4.6, 104, 184); G.rotateX(-Math.PI / 2); G.translate(0, 0, -1.15);
    const U = this.uw = { uR: { value: Array.from({ length: N }, () => new THREE.Vector4(0, 0, 99, 0)) }, uS: { value: 0 }, uT: { value: 0 }, uV: { value: 0 }, uB: { value: 0 }, uG: { value: 1 } }; this.ri = 0; this.near = 0;
    const F = `uniform vec4 uR[${N}]; uniform float uS, uT, uV, uB, uG; varying vec3 vP; varying mat3 vN3;
float hs(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1., 0.)), f.x), mix(hs(i + vec2(0., 1.)), hs(i + vec2(1., 1.)), f.x), f.y); }
// 泡: 手が入った所、バタ足のあと、吐いた息
float foam(vec2 p){ float a = 0.; for (int i = 0; i < ${N}; i++) { vec4 r = uR[i]; if (r.z > 1.7) continue; float d = length(p - r.xy); a += r.w * 30. * exp(-pow(d / (.07 + .22 * r.z), 2.)) * exp(-r.z * 1.9); }
  a += smoothstep(-.60, -.84, p.y) * exp(-pow(p.x / (.12 + .07 * max(0., -.7 - p.y)), 2.)) * exp(min(0., p.y + .9) * 1.0) * (.25 + .95 * uV) * uG;
  a += uG * uB * .75 * exp(-pow(length((p - vec2(0., .36)) / vec2(.24, .13)), 2.)); a += uG * .55 * uV * exp(-pow((abs(p.x) - .17) / .05, 2.)) * smoothstep(.22, .05, p.y) * smoothstep(-.75, -.1, p.y);
  vec2 q = p + vec2(0., uS); float n = ns(q * 34.) * .55 + ns(q * 83. + uT * .6) * .45; return smoothstep(.36, .62, n * (.30 + .95 * min(a, 1.25))) * min(1., a * 1.6); }
float wv(vec2 p){ float h = 0.;
  for (int i = 0; i < ${N}; i++) { vec4 r = uR[i]; if (r.z > 1.7) continue; float d = length(p - r.xy), R = .05 + r.z * .46, q = (d - R) / (.055 + .05 * r.z); h += r.w * exp(-q * q) * cos((d - R) * 42.) * exp(-r.z * 2.1); }
  float hd = length(p - vec2(0., .24)); h += uG * .030 * exp(-pow((hd - .235) / .055, 2.)) * smoothstep(-.12, .12, p.y - .20) * (.75 + .25 * sin(uT * 7.)) * (.35 + .65 * uV);
  float bk = .30 - p.y, arm = abs(abs(p.x) - .20 - bk * .24), en = smoothstep(0., .35, bk) * exp(-bk * .85) * uV; h += uG * .017 * en * exp(-pow(arm / (.05 + .05 * bk), 2.)) * sin((p.y + uS) * 17. - abs(p.x) * 13.);
  float ft = smoothstep(-.55, -.80, p.y) * exp(-pow(p.x / (.13 + .10 * max(0., -.7 - p.y)), 2.)) * exp(min(0., p.y + .8) * 1.1); h += uG * .012 * ft * (.4 + .6 * uV) * sin(p.x * 34. + sin((p.y + uS) * 15.) * 2.) * sin((p.y + uS) * 23. + uT * 3.);
  return h; }`;
    const M = this.poolMat = new THREE.MeshStandardMaterial({ color: this.liquid.color.clone(), roughness: .17, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); M.name = 'liquid';
    M.onBeforeCompile = c => {
      Object.assign(c.uniforms, U); c.vertexShader = c.vertexShader.replace('#include <common>', '#include <common>\n' + F).replace('#include <begin_vertex>', 'vec3 transformed = position; vP = position; vN3 = normalMatrix; transformed.y = .006 + max(-.004, wv(position.xz));');
      c.fragmentShader = c.fragmentShader.replace('#include <common>', '#include <common>\n' + F)
        .replace('#include <color_fragment>', `vec2 p0 = vP.xz; float w0 = wv(p0); vec2 gd = vec2(wv(p0 + vec2(.006, 0.)) - w0, wv(p0 + vec2(0., .006)) - w0) / .006; float sl = length(gd);
  float body = 1. - smoothstep(.45, 1., length(vec2(p0.x / .34, (p0.y + .22) / .80))); float a = clamp(max(body * .62 * uG, smoothstep(.02, .30, sl) * .92), 0., .95);
  a *= smoothstep(1.28, .85, abs(p0.x)) * smoothstep(-3.4, -2.2, p0.y) * smoothstep(1.1, .8, p0.y); diffuseColor.a = a; diffuseColor.rgb *= .56 * (1. + 1.1 * smoothstep(.004, .034, w0) - .25 * smoothstep(0., -.02, w0)); float fo = foam(p0) * smoothstep(1.28, .85, abs(p0.x)) * smoothstep(-3.4, -2.2, p0.y); diffuseColor.rgb = mix(diffuseColor.rgb, min(vec3(1.), diffuseColor.rgb * 1.25 + .42), fo); diffuseColor.a = max(diffuseColor.a, fo * .95);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, .85, fo);')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vN3 * normalize(vec3(-gd.x * 1.25, 1., -gd.y * 1.25)));');
    };
    const w = new THREE.Mesh(G, M); w.name = 'water'; w.receiveShadow = true; w.renderOrder = 1; w.frustumCulled = false; m.visible = false; this.root.add(w); this.pool = w; this.poolY = 0;
    // しぶきの粒
    this.root.traverse(o => { if (/^puff_/.test(o.name)) o.visible = false; }); const dm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .08, metalness: 0 }); this.dropMat = dm; this.di = 0; this.drops = Array.from({ length: 420 }, () => ({ p: V(), v: V(), s: 1, on: false })); this.inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.0068, 1), dm, this.drops.length); this.inst.frustumCulled = false; this.inst.name = 'spray'; w.add(this.inst); w.matrixAutoUpdate = false; this.rel = 0; this.gUp = V(0, 1, 0); this.wasUp = 0;
  }
  // 水は進む向き(heading)に固定する。体が回転しても波紋と泡は回らず、曲がった時はその場に残る
  _anchor(dt, velocity, height, heading) {
    const R = this.root, w = this.pool; if (!this.uw) return; R.updateWorldMatrix(true, false); const p = V(), q = Q(), s = V(); R.matrixWorld.decompose(p, q, s); const f = V(0, 0, 1).applyQuaternion(q), yaw = Math.atan2(f.x, f.z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); let h = this.hd ?? heading ?? yaw;
    if (heading !== undefined) h = heading; else if (this.lp && dt > 0) { const dx = p.x - this.lp.x, dz = p.z - this.lp.z, l = Math.hypot(dx, dz); if (l < 5 && l > .15 * Math.abs(velocity) * dt && l > .02 * dt) h = Math.atan2(dx, dz) + (velocity < 0 ? Math.PI : 0); else if (Math.abs(velocity) < .1 && height < .03) h += wrap(yaw - h) * Math.min(1, dt * 4); }
    (this.lp ??= V()).copy(p); const dh = wrap(h - (this.hd ?? h)); this.hd = h; this.rel = wrap(yaw - h); this.hg = height;
    if (dh) { const c = Math.cos(dh), n = Math.sin(dh), t = o => { const x = o.x * c - o.z * n; o.z = o.x * n + o.z * c; o.x = x; }; for (const r of this.uw.uR.value) { const x = r.x * c - r.y * n; r.y = r.x * n + r.y * c; r.x = x; } for (const d of this.drops) { t(d.p); t(d.v); } }
    if (height < .03) this.gUp.lerp(V(0, 1, 0).applyQuaternion(q), Math.min(1, dt * 10 + (this.set ? 0 : 1))).normalize(); this.set = true;
    const Y = this.gUp, X = V().crossVectors(Y, V(Math.sin(h), 0, Math.cos(h))).normalize(), Z = V().crossVectors(X, Y); w.matrix.makeBasis(X, Y, Z).scale(s).setPosition(p.addScaledVector(Y, -height)).premultiply(R.matrixWorld.clone().invert()); w.matrixWorldNeedsUpdate = true;
    // 体が水に触れて前を向いている時だけ、頭の波とバタ足の泡を出す。跳んだ時と着水した時は大きなしぶき
    const g = (1 - (this.float ?? 0)) * (1 - S01(.03, .15, height)) * (1 - S01(.30, 1, Math.abs(this.rel))); this.uw.uG.value += (g - this.uw.uG.value) * Math.min(1, dt * 7); this.contact = g; const big = pw => { for (const z of [.35, 0, -.45]) this._ring(0, z, pw, 30); };
    if (height > .12 && !this.wasUp) { this.wasUp = 1; big(1.0); } else if (height < .05 && this.wasUp) { this.wasUp = 0; big(1.5); }
    if (Math.abs(this.rel) > .5 && height < .22) { this.sp = (this.sp ?? 0) + dt; if (this.sp > .10) { this.sp = 0; const a = this.rel; this._ring(Math.sin(a) * .4, Math.cos(a) * .4, .7, 10); this._ring(-Math.sin(a) * .6, -Math.cos(a) * .6, .7, 10); } }
  }
  _ring(x, z, power, n) { this.uw.uR.value[this.ri++ % this.uw.uR.value.length].set(x, z, 0, .034 * power); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * .4, v = (.35 + .55 * Math.random()) * power; this._drop(x + Math.sin(a) * .03, .01, z + Math.cos(a) * .04, Math.sin(a) * v, (.9 + 1.0 * Math.random()) * Math.sqrt(power), Math.cos(a) * v * .8 + .25, .6 + .6 * Math.random()); } }
  _turn(x, z) { const c = Math.cos(this.rel), n = Math.sin(this.rel); return [x * c + z * n, z * c - x * n]; }
  // 波紋を1つ起こす。x, z は乗り物から見た位置
  splash(x, z, power = 1, crown = false) { if (!this.uw || this.hg > .06) return; [x, z] = this._turn(x, z); this._ring(x, z, power, crown ? 46 : 0); }
  // しぶきの出ない静かな波紋
  ripple(x, z, power = .6) { if (!this.uw || this.hg > .06) return; [x, z] = this._turn(x, z); this._ring(x, z, power, 0); }
  // しぶきを1粒飛ばす
  drop(x, y, z, vx, vy, vz, s = 1) { if (!this.uw) return; [x, z] = this._turn(x, z); [vx, vz] = this._turn(vx, vz); this._drop(x, y + (this.hg || 0), z, vx, vy, vz, s); }
  _drop(x, y, z, vx, vy, vz, s = 1) { const D = this.drops; if (!D) return; const d = D[this.di++ % D.length]; d.p.set(x, y, z); d.v.set(vx, vy, vz); d.s = s * (.7 + .6 * Math.random()); d.on = true; }
  _drops(dt, velocity) {
    const I = this.inst, m = M(), q = Q(), s = V(), n = V(); this.drops.forEach((d, i) => { if (d.on) { d.v.y -= 7.2 * dt; d.p.addScaledVector(d.v, dt); d.p.z -= velocity * .22 * dt; if (d.p.y < -.01 && d.v.y < 0) d.on = false; } if (!d.on) { I.setMatrixAt(i, m.makeScale(0, 0, 0)); return; } const l = d.v.length(); n.copy(d.v).divideScalar(l || 1); q.setFromUnitVectors(UP, n); s.set(1, 1 + Math.min(2.4, l * .8), 1).multiplyScalar(d.s); I.setMatrixAt(i, m.compose(d.p, q, s)); }); I.instanceMatrix.needsUpdate = true;
  }
  _flow(dt, velocity, speed) {
    const U = this.uw; if (!U) return; this._drops(dt, velocity); U.uB.value += ((this.exhale ?? 0) - U.uB.value) * Math.min(1, dt * 8); U.uS.value += velocity * dt; U.uT.value += dt; U.uV.value += (speed - U.uV.value) * Math.min(1, dt * 4); for (const r of U.uR.value) { r.z += dt; r.y -= velocity * dt; }
    this.near += dt * (1 + speed * 3); if (this.near > 1) { this.near = 0; if (this.contact > .5) this.splash((Math.random() - .5) * .16, -.80 - Math.random() * .1, .35 + .3 * speed); }
  }
  // 口のある乗り物(ドラゴン): ほえる
  roar(sec = 1) { this.rt = sec; this.dragon?.roar(sec); }
  // ドラゴン: 火をふく。up=true で空へ。ほかの乗り物では何も起きない
  fire(sec = .9, up = false) { this.dragon?.fire(sec, up); }
  act(name, arg) { this.dragon?.act(name, arg); if (this.plumes.length) this.bt = { trick: .8, boost: Math.max(.6, arg ?? 0), cheer: .9, win: 1.2 }[name] ?? this.bt; }
  // 泳ぐ人: 水面としぶきを、今いる地面の色にする。毎フレーム呼んでよい。色はなめらかに移る
  setGround(color) { if (!this.liquid) return; (this.ground ??= new THREE.Color()).set(color).multiplyScalar(1 / .56); if (!this.tinted) { this.tinted = true; this.liquid.color.copy(this.ground); this.poolMat?.color.copy(this.ground); } }
  update(dt, { velocity = 0, speed = 0, height = 0, heading, march = false } = {}) { // height: 跳んでいる高さ(m)
    if (this.ground) { this.liquid.color.lerp(this.ground, Math.min(1, dt * 6)); this.poolMat?.color.copy(this.liquid.color); this.dropMat?.color.copy(this.liquid.color).multiplyScalar(.80).lerp(WHITE, .22); } if (this.pool && !this.uw) this.pool.position.y = this.poolY - height; this._anchor(dt, velocity, height, heading); this._flow(dt, velocity, speed);
    this.t += dt; this.ph += dt * (1.6 + 4.2 * speed); const fl = this.sync.find(q => q.c.name === 'fly'); if (fl) this.ph = fl.m.time / fl.c.duration * Math.PI * 2; // 羽ばたきと体の揺れをそろえる
    if (this.jaw.length) { // 口: ふだんは半分閉じて息をし、ときどきほえる
      const G = this.dragon; this.rt -= dt; if ((this.jt -= dt) < 0) { this.jt = 7 + Math.random() * 6; if (G) { if (!G.st) G.roar(.8); } else this.rt = Math.max(this.rt, .9); } const want = G?.jaw !== undefined ? G.jaw : this.rt > 0 ? .02 + .05 * Math.sin(this.t * 34) : .74 + .12 * Math.sin(this.t * 2.1); this.jx += (want - this.jx) * Math.min(1, dt * (this.rt > 0 || G?.st ? 16 : 5)); for (const [f, i] of this.jaw) f[i] = this.jx; }
     if (this.main) this.turn += velocity * dt / this.main.r / (Math.PI * 2);
    for (const w of this.wheels) w.o.rotation.x += velocity * dt / w.r; for (const [o, r] of this.spin) o.rotation.y += r * dt * (.35 + .65 * speed);
    this.fp = (this.fp ?? 0) + dt * (3.2 + 10 * speed); const fa = .30 + .70 * Math.min(1, speed); // マフラーは速いほど速く大きくはためく
    for (const [f, a, b, n] of this.waves) { const p = n === 'flag' ? this.fp : this.ph, w = n === 'flag' ? fa * (1 + .18 * Math.sin(this.t * 5.3)) : 1; f[a] = Math.sin(p) * w; f[b] = Math.cos(p) * w; }
    for (const q of this.sync) if (q.c.name === 'gallop') { q.w += ((march ? .5 : Math.min(1, speed * 5)) - q.w) * Math.min(1, dt * 5); q.a.setEffectiveWeight(q.w); } // 止まると馬は立ち止まる
    for (const { m, c, turn } of this.sync) if (turn) m.setTime(((this.turn * turn % 1) + 1) % 1 * c.duration); else m.update(dt * (c.name === 'gallop' ? (speed < .02 ? 0 : .45 + .75 * speed) : c.name === 'fly' ? .55 + .65 * speed : c.name === 'smoke' ? .35 + .65 * speed : speed));
    this.bt -= dt; for (const q of this.plumes) q.update(dt, speed, this.bt > 0 ? 1 : 0);
    this.siren.forEach((o, i) => { o.material.emissiveIntensity = speed > .02 && (this.t * 4 + i) % 2 < 1 ? 2.6 : .25; }); for (const g of this.glow) g.emissiveIntensity = this.dragon ? .25 + 3.2 * (this.dragon.hot ?? 0) + .4 * Math.sin(this.t * 31) * (this.dragon.hot ?? 0) : 1.2 + .5 * Math.sin(this.t * 31) + speed; this.dragon?.update(dt, speed);
  }
}
