// 画面の文字とミニマップ
import { formatTime } from './race.js';
import { ITEM_NAMES } from './itemsView.js';
import { CONFIG } from './config.js';

const css = (c) => `#${c.toString(16).padStart(6, '0')}`;

const $ = (id) => document.getElementById(id);

/** 飛び散ったスミの絵を1枚作る。丸をたくさん溶け合わせ、厚みに光を当ててぬれた感じにする */
function inkSplat(seed) {
  const N = 384, f = new Float32Array(N * N);
  let r0 = seed * 7919;
  const rnd = () => { r0 = (r0 * 16807) % 2147483647; return r0 / 2147483647; };
  const dot = (x, y, r) => {                          // 中心からなめらかに薄くなる丸を足す
    r *= 1.5 * N; x *= N; y *= N;
    for (let j = Math.max(0, Math.ceil(y - r)); j <= Math.min(N - 1, y + r); j++) for (let i = Math.max(0, Math.ceil(x - r)); i <= Math.min(N - 1, x + r); i++) {
      const q = 1 - ((i - x) ** 2 + (j - y) ** 2) / (r * r);
      if (q > 0) f[j * N + i] += q * q;
    }
  };
  const C = 0.44;
  dot(0.5, C, 0.17);
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + rnd(), d = 0.09 + rnd() * 0.06; dot(0.5 + Math.cos(a) * d, C + Math.sin(a) * d, 0.07 + rnd() * 0.05); }
  const arms = 11 + (seed % 3);
  for (let i = 0; i < arms; i++) {                    // 外へ飛び散った筋と、その先のしずく
    const a = ((i + rnd() * 0.7) / arms) * Math.PI * 2, end = 0.25 + rnd() * 0.13, w = 0.016 + rnd() * 0.016, c = Math.cos(a), s = Math.sin(a);
    for (let d = 0.16; d < end; d += 0.012) dot(0.5 + c * d, C + s * d, w * (1.7 - (1.1 * (d - 0.16)) / (end - 0.16)));
    dot(0.5 + c * end, C + s * end, w * 1.35);
    if (rnd() < 0.7) { const d = Math.min(0.42, end + 0.05 + rnd() * 0.05); dot(0.5 + c * d, C + s * d, 0.009 + rnd() * 0.013); }
  }
  for (let i = 0; i < 3; i++) {                       // 下へたれる筋
    const x = 0.38 + i * 0.12 + rnd() * 0.04, end = 0.72 + rnd() * 0.2;
    for (let y = 0.5; y < end; y += 0.012) dot(x, y, 0.017);
    dot(x, end, 0.028);
  }
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N), h = new Float32Array(N * N);
  for (let i = 0; i < h.length; i++) h[i] = Math.sqrt(Math.min(1, Math.max(0, (f[i] - 0.3) / 0.75)));
  const at = (x, y) => h[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, v = f[i];
    if (v < 0.26) continue;
    let nx = (at(x - 3, y) - at(x + 3, y)) * 2.2, ny = (at(x, y - 3) - at(x, y + 3)) * 2.2;
    const l = Math.hypot(nx, ny, 1), nz = 1 / l; nx /= l; ny /= l;
    const lit = Math.max(0, -0.42 * nx - 0.62 * ny + 0.66 * nz), shine = lit ** 26 * (1 - nz ** 10), sky = Math.max(0, -ny) * 0.34;
    img.data[i * 4] = Math.min(255, 9 + sky * 95 + shine * 235);
    img.data[i * 4 + 1] = Math.min(255, 8 + sky * 105 + shine * 238);
    img.data[i * 4 + 2] = Math.min(255, 14 + sky * 170 + shine * 250);
    img.data[i * 4 + 3] = Math.min(1, (v - 0.26) / 0.07) * 250;
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL();
}

export class Hud {
  constructor(icons) {
    $('coinBox').style.setProperty('--coin', `url(${icons.coin})`);
    this.icons = icons; this.ids = Object.keys(ITEM_NAMES);
    this.slots = ['itemSlot', 'btnItem'].map((id) => [...$(id).querySelectorAll('.itemIcon')]);
    this._ink();
  }

  /** レースごとの準備。best はタイムアタックで比べるタイム */
  setTrack(track, best = null) {
    this.track = track;
    this.cache = {};
    this.blown = this.inked = 0;
    // 前のレースの文字や光を片づける。残すと、画面を戻したときに「GOAL!」などがもう一度動く
    $('message').className = 'rich'; $('message').textContent = $('message').dataset.t = '';
    $('flash').className = '';
    this._minimap();
    $('bestBox').hidden = best === null;
    $('best').textContent = best ? formatTime(best) : '--:--.---';
  }

  /** 画面にかかるスミ。真ん中の道が少し見えるように、位置を散らす */
  _ink() {
    const art = [1, 2, 3, 4].map((n) => inkSplat(n));
    //  横%, 縦%, 大きさvmin
    const at = [[23, 30, 65], [78, 34, 69], [50, 11, 49], [19, 78, 62], [82, 80, 65], [53, 100, 41], [3, 52, 44], [98, 56, 44], [37, 46, 28], [64, 56, 30]];
    at.forEach(([x, y, size], i) => {
      const b = document.createElement('i');
      b.style.cssText = `left:${x}%;top:${y}%;width:${size}vmin;background-image:url(${art[i % 4]});--flip:${i % 3 === 1 ? -1 : 1};animation-delay:${i * 0.035}s,${0.3 + (i % 4) * 0.25}s`;
      // 風で飛ぶときの向き。走っていく先(画面の真ん中の少し上)から外へ
      const out = Math.atan2(y - 40, x - 50 || 1), way = `--a:${out.toFixed(2)}rad;--d:${85 + (i % 3) * 14}vmax;--late:${((i * 7) % 10) * 0.024}s`;
      b.style.cssText += `;${way}`;
      $('ink').append(b);
      for (let n = 0; n < 2; n++) {                    // ちぎれて、あとを追うしずく
        const s = document.createElement('b'), side = (n ? 1 : -1) * size * 0.16;
        s.style.cssText = `left:calc(${x}% - ${(Math.sin(out) * side).toFixed(1)}vmin);top:calc(${y}% + ${(Math.cos(out) * side).toFixed(1)}vmin);width:${2.4 + ((i + n) % 3) * 1.1}vmin;${way}`;
        $('ink').append(s);
      }
    });
  }

  /** サンダーの光。自分に落ちたときは強く、暗転を入れる */
  flash(mine) { const f = $('flash'); f.className = ''; void f.offsetWidth; f.className = mine ? 'mine' : 'on'; }

  /** 絵が上から下へ流れるリール。だんだん遅くなり、決まった絵がちょうど真ん中で止まる */
  _reel(rolling, left, result, button) {
    const n = rolling ? 4 * left ** 1.7 : 0, i = Math.floor(n), f = n - i;
    const pick = (k) => (k === 0 ? result : this.ids[(k * 5 + 3) % this.ids.length]);
    const now = pick(i), next = rolling ? pick(i + 1) : null;
    for (const [n, [a, b]] of this.slots.entries()) {              // 画面のボタンでは回さず、決まった物だけを出す
      for (const [el, id, y] of n ? [[a, button, 0], [b, null, 0]] : [[a, now, -f], [b, next, 1 - f]]) {
        if (el.dataset.id !== (id || '')) { el.dataset.id = id || ''; el.hidden = !id; if (id) el.src = this.icons[id]; }
        const move = y ? `translateY(${(y * 112).toFixed(1)}%)` : '';
        if (id && el.style.transform !== move) el.style.transform = move;
      }
    }
  }

  _item(race) {
    const e = race.player, k = e.kart;
    // 構えている物や回っている物は車のそばに見えるので、枠には次に使う物だけを出す
    const id = e.item, rolling = e.roll > 0;
    // トリプルキノコは、残りの数だけ絵に出す
    const left = id === 'mushroom3' ? ['mushroom', 'mushroom', 'mushroom2', 'mushroom3'][e.count] : id;
    // ボタンには、押すと使う物を出す。構えている物や回っている物があれば、それが先
    const ring = e.orbit.length ? e.orbit[0].type + ['', '', '2', '3'][Math.min(3, e.orbit.length)] : null, hand = ring || e.held?.type;
    // 回っている物は、使うたびに絵の数が 3、2、1 と減る。スマホではボタンにだけ出す。ボタンのないパソコンでは、上の枠に、次のアイテムを取るまで出しておく
    const top = document.body.classList.contains('touch') ? null : ring;
    this._reel(rolling, e.roll, rolling ? e.next : left || top, hand || (rolling ? null : left));
    const cls = rolling ? 'rolling' : id ? 'full' : top ? 'ring' : '', ready = hand || (id && !rolling) ? 'full' : '';
    if (this.cache.slot !== cls) { this.cache.slot = cls; $('itemSlot').className = cls; }
    if (this.cache.ready !== ready) { this.cache.ready = ready; $('btnItem').dataset.state = ready; }
    if (this.cache.coins !== k.coins) {
      const up = k.coins > (this.cache.coins ?? 0), box = $('coinBox');
      this._text('coins', k.coins);
      box.classList.toggle('max', k.coins >= CONFIG.items.maxCoins);
      box.classList.remove('up', 'down'); void box.offsetWidth; box.classList.add(up ? 'up' : 'down');
    }
    // キノコとスターでは、風で外へ飛んでいく。スミの残り時間より長く動くので、動き終わるまで続ける
    const wind = k.rush > 0 || k.star > 0, t0 = race.time;
    if (wind && !this.blown && (k.ink > 0 || this.inked > 0)) { this.blown = t0; $('ink').style.setProperty('--wait', this.inked > 0 ? '0s' : '.24s'); }       // 加速中に浴びたら、付いてすぐ飛ぶ
    if (this.blown && (t0 > this.blown + 1.3 || t0 < this.blown || k.rescue || (k.ink > 1 && !wind))) this.blown = 0;
    this.inked = this.blown ? 0 : Math.max(0, k.ink);
    const ink = this.blown ? 'on blow' : k.ink > 0 ? (k.ink > 1.2 ? 'on' : k.ink > 0.3 ? 'on fade' : 'on gone') : '';
    if (this.cache.ink !== ink) { this.cache.ink = ink; $('ink').className = ink; }
    const small = k.mini > 0;
    if (this.cache.small !== small) { this.cache.small = small; $('zap').hidden = !small; }
    const t = race.items.threat(e), warn = t ? t.type : '';
    if (this.cache.warn !== warn) { this.cache.warn = warn; $('warn').hidden = !t; if (t) $('warnIcon').src = this.icons[warn]; }
    if (t) $('warn').style.setProperty('--near', Math.max(0.12, Math.min(0.5, t.dist / 90)) + 's');
  }

  _text(id, v) { if (this.cache[id] !== v) { this.cache[id] = v; $(id).textContent = v; } }

  _minimap() {
    const c = $('minimap'), t = this.track;
    const dpr = Math.min(2, devicePixelRatio || 1), size = 180;
    c.width = c.height = size * dpr;
    this.ctx = c.getContext('2d');
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < t.count; i++) {
      x0 = Math.min(x0, t.px[i]); x1 = Math.max(x1, t.px[i]); z0 = Math.min(z0, t.pz[i]); z1 = Math.max(z1, t.pz[i]);
    }
    const s = (c.width - 34 * dpr) / Math.max(x1 - x0, z1 - z0);
    // スタート直後の進行方向が上になる向き(上から見た図なので左右は反転しない)
    this.map = (x, z) => [c.width / 2 - (x - (x0 + x1) / 2) * s, c.height / 2 - (z - (z0 + z1) / 2) * s];
    this.dpr = dpr;
    this.bg = document.createElement('canvas');
    this.bg.width = this.bg.height = c.width;
    const g = this.bg.getContext('2d');
    g.lineJoin = 'round';
    for (const [w, col] of [[11, 'rgba(20,40,80,.55)'], [7, '#fff']]) {
      g.beginPath();
      for (const side of t.forks.length ? [-1, 1] : [0]) {          // 分かれ道は2本に見えるよう、少し広げてかく
        for (let i = 0; i < t.count; i += 3) { const d = t.laneAt(i * t.ds, side).c * 1.7 * Math.min(1, Math.max(0, t.ir[i] - t.il[i]) / 6); g[i ? 'lineTo' : 'moveTo'](...this.map(t.px[i] + t.rx[i] * d, t.pz[i] + t.rz[i] * d)); }
        g.closePath();
      }
      g.lineWidth = w * dpr; g.strokeStyle = col; g.stroke();
    }
    const [sx, sz] = this.map(t.px[0], t.pz[0]);
    g.fillStyle = '#ff4b4b'; g.fillRect(sx - 6 * dpr, sz - 1.5 * dpr, 12 * dpr, 3 * dpr);
  }

  update(race) {
    const { kart, laps, rank } = race.player;
    if (this.cache.rank !== rank) {
      this.cache.rank = rank;
      $('rank').textContent = $('rank').dataset.t = rank;
      const box = $('rankBox'), color = ['gold', 'silver', 'bronze'][rank - 1] || '';
      for (const el of box.children) el.className = `rich ${color}`;
      box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump');
    }
    this._text('lap', `${Math.max(1, laps.lap)}/${laps.laps}`);
    this._text('time', formatTime(laps.time));
    this._item(race);
    const wrong = laps.wrongWay;
    if (this.cache.wrong !== wrong) { this.cache.wrong = wrong; $('wrongWay').hidden = !wrong; }

    if ((this.turn = !this.turn)) return;                            // コースの地図は、2コマに1回だけ描き直す
    const g = this.ctx, c = g.canvas, d = this.dpr;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(this.bg, 0, 0);
    for (let i = race.order.length - 1; i >= 0; i--) {
      const e = race.order[i];
      if (e.isPlayer) continue;
      const [ex, ey] = this.map(e.kart.x, e.kart.z);
      g.beginPath(); g.arc(ex, ey, 4.5 * d, 0, 7); g.fillStyle = css(e.kart.car.color); g.strokeStyle = '#fff'; g.lineWidth = 1.5 * d; g.fill(); g.stroke();
    }
    for (const s of race.items.shots) if (s.type === 'blue') {
      const [ux, uy] = this.map(s.x, s.z);
      g.beginPath(); g.arc(ux, uy, 5 * d, 0, 7); g.fillStyle = '#ff4fa0'; g.strokeStyle = '#1b2a4a'; g.lineWidth = 2 * d; g.fill(); g.stroke();
    }
    const [x, y] = this.map(kart.x, kart.z);
    g.save(); g.translate(x, y); g.rotate(-kart.yaw);
    g.beginPath(); g.moveTo(0, -9 * d); g.lineTo(7 * d, 7 * d); g.lineTo(0, 3 * d); g.lineTo(-7 * d, 7 * d); g.closePath();
    g.fillStyle = '#ff4b4b'; g.strokeStyle = '#fff'; g.lineWidth = 2.5 * d; g.stroke(); g.fill();
    g.restore();
  }

  message(text, cls = '') {
    const m = $('message');
    m.textContent = m.dataset.t = text;
    m.className = 'rich';
    void m.offsetWidth;          // アニメーションを最初からやり直す
    m.className = `rich show ${cls}`;
  }

  iris(closed) { $('iris').classList.toggle('closed', closed); }
}
