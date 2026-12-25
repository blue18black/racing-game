// メニュー画面の部品。ボタンの選択を、キーボード・ゲームパッド・マウス・タッチで同じように扱う。
import { CatmullRomCurve3, Vector2, Vector3 } from 'three';
import { audio } from './audio.js';

const $ = (id) => document.getElementById(id);

/** 要素を作る。h('button.tile', { onclick }, 子...) */
export function h(tag, props = {}, ...children) {
  const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (k === 'style') el.style.cssText = v; else if (k === 'html') el.innerHTML = v; else if (k in el) el[k] = v; else el.setAttribute(k, v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

/** コースの風景写真。small は小さい絵 */
export const photoOf = (id, small = false) => `img/courses/${id}${small ? '.s' : ''}.webp`;

/** メニューの後ろに出す風景。先に小さい絵を出し、大きい絵が届いたら重ねる */
class Scenery {
  constructor(root) { this.root = root; this.id = null; this.timer = 0; }
  show(id, flip = false) {
    this.root.hidden = false;
    this.root.classList.toggle('flip', flip);
    if (this.id === id) return;
    this.id = id;
    const img = (small) => { const el = new Image(); el.alt = ''; el.src = photoOf(id, small); return el; };
    const layer = h('div', {}, img(true)), full = img(false), old = [...this.root.children];
    this.root.append(layer);
    full.decode().then(() => { layer.append(full); }, () => {});
    setTimeout(() => old.forEach((o) => o.remove()), 700);
  }
  hide() { this.stop(); this.root.hidden = true; this.root.replaceChildren(); this.id = null; }
  /** 一定の時間ごとに fn を呼ぶ。画面を移ると止まる */
  every(ms, fn) { this.stop(); this.timer = setInterval(fn, ms); }
  stop() { clearInterval(this.timer); }
}

const usable = (b) => !b.disabled && b.tabIndex >= 0 && b.getClientRects().length > 0;

export class Ui {
  constructor() {
    this.root = $('menu');
    this.scenery = new Scenery($('scenery'));
    this.back = null; this.readyAt = 0; this.quietUntil = 0;
    // マウスを乗せたら選ぶ
    addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') { const b = e.target.closest?.('button'); if (b && this.active?.contains(b) && usable(b)) b.focus(); } });
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    // 選んだとき、押したときの音
    for (const root of [this.root, $('pause')]) {
      root.addEventListener('focusin', () => { if (performance.now() > this.quietUntil) audio.sfx('move'); });
      root.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled && !b.matches('.skip')) audio.sfx(b.matches('.back') ? 'back' : b.matches('.press') ? 'start' : 'ok'); });
    }
    // 開いた直後の押し間違いを無視する
    this.root.addEventListener('click', (e) => { if (performance.now() < this.readyAt) { e.stopPropagation(); e.preventDefault(); } }, true);
  }

  /** 操作の対象になっている画面。一時停止が一番上 */
  get active() { return !$('pause').hidden ? $('pause') : !this.root.hidden ? this.root : null; }

  /** 画面を切り替える。back は「戻る」、focus は最初に選ぶボタン、wait は押し間違いを無視する時間。後ろは、scenery=コースの写真、art=タイトルの絵 */
  open(name, { title = '', sub = '', back = null, focus = null, wait = 0.15, scenery = false, art = false }, ...body) {
    $('key').hidden = !art;
    if (scenery) this.scenery.stop(); else this.scenery.hide();
    this.back = back;
    this.name = name;
    this.readyAt = performance.now() + wait * 1000;
    this.quietUntil = performance.now() + 120;
    this.root.className = name;
    this.root.replaceChildren(
      ...(back || title ? [h('header', {}, back && h('button.back', { onclick: () => back(), tabIndex: -1, ariaLabel: '戻る' }, 'もどる'), title && h('h1', {}, sub && h('small', {}, sub), title))] : []),
      h('main', {}, ...body),
      ...(back ? [h('footer', { html: '<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>えらぶ</span><span><kbd>L</kbd><kbd>Enter</kbd>けってい</span><span><kbd>K</kbd><kbd>Esc</kbd>もどる</span>' })] : []),
    );
    this.root.hidden = false;
    (focus || [...this.root.querySelectorAll('button')].find(usable))?.focus();
  }
  close() { $('key').hidden = true; this.scenery.hide(); this.root.hidden = true; this.root.replaceChildren(); this.back = null; this.name = ''; document.activeElement?.blur?.(); }

  /** 毎フレーム呼ぶ。onPauseBack は一時停止中の「戻る」 */
  handle(menu, onPauseBack) {
    const root = this.active;
    if (!root || !menu.size) return;
    if (menu.has('back')) { if (root.id === 'pause') onPauseBack(); else if (this.back && performance.now() >= this.readyAt) { audio.sfx('back'); this.back(); } return; }
    const now = root.contains(document.activeElement) && usable(document.activeElement) ? document.activeElement : null;
    const all = [...root.querySelectorAll('button')].filter(usable);
    if (!now) { all[0]?.focus(); if (!menu.has('ok')) return; }
    for (const d of ['up', 'down', 'left', 'right']) if (menu.has(d)) { const b = document.activeElement; if (b.adjust && (d === 'left' || d === 'right')) b.adjust(d === 'left' ? -1 : 1); else this._move(all, b, d); }
    if (menu.has('ok')) document.activeElement?.click?.();
  }

  /** 押した向きで一番近いボタンへ移る。なければ反対側の端へ回る */
  _move(all, now, dir) {
    const mid = (b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; };
    const [x, y, r] = mid(now), side = dir === 'left' || dir === 'right', sign = dir === 'left' || dir === 'up' ? -1 : 1;
    let best = null, far = null;
    for (const b of all) {
      if (b === now) continue;
      const [bx, by, q] = mid(b), along = (side ? bx - x : by - y) * sign, off = Math.abs(side ? by - y : bx - x);
      const lined = side ? q.top < r.bottom - 4 && q.bottom > r.top + 4 : q.left < r.right - 4 && q.right > r.left + 4;     // 同じ行・列にある
      if (along > 4 && (!side || lined)) { const cost = along + off * (lined ? 0.6 : 2.5); if (!best || cost < best.cost) best = { b, cost }; }
      if (along < -4 && lined) { const cost = along + off * 0.6; if (!far || cost < far.cost) far = { b, cost }; }
    }
    let to = best?.b || far?.b;
    if (to && to.parentNode !== now.parentNode && to.parentNode.current) to = to.parentNode.current;       // ほかの列から戻るときは、その列で選んであるもの
    if (to) { to.focus(); to.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
}

/** 音量のボタン。左右のキーか、目盛りを押して変える */
export function volumeButtons() {
  const all = [['bgm', 'おんがく'], ['sfx', 'こうかおん']].map(([kind, label]) => {
    const marks = Array.from({ length: 10 }, () => h('u')), meter = h('i', {}, marks), mute = h('s', {}, '0'), num = h('em', {});
    const set = (v) => { audio.setVolume(kind, v); document.dispatchEvent(new Event('volume')); if (kind === 'sfx') audio.sfx('coin'); };
    const draw = () => { const v = audio.volume[kind]; marks.forEach((m, i) => { m.className = i < v ? 'on' : ''; }); num.textContent = v; b.classList.toggle('off', !v); };
    const b = h('button.volume', { ariaLabel: `${label}の音量`, onclick: (e) => {
      const r = meter.getBoundingClientRect();                       // キーやパッドの決定では、1つずつ上げて、最大の次は0へ戻る
      if (mute.contains(e.target)) set(0);
      else if (e.detail && e.clientX >= r.left - 14) set(Math.ceil(((e.clientX - r.left) / r.width) * 10));
      else set((audio.volume[kind] + 1) % 11);
    } }, h('b', {}, label), mute, meter, num);
    b.adjust = (d) => set(audio.volume[kind] + d);
    document.addEventListener('volume', function redraw() { if (b.isConnected) draw(); else document.removeEventListener('volume', redraw); });
    draw();
    return b;
  });
  return all;
}

// ---------- 絵 ----------
/** トロフィーの絵。rank: 1=金 2=銀 3=銅 0=まだ */
export function trophySvg(rank) {
  const [a, b] = [['#dbe4f0', '#c3cfdf'], ['#ffd93b', '#f0a000'], ['#eef3fa', '#a9b8cb'], ['#f0a468', '#bd6a32']][rank];
  const line = rank ? '#1b2a4a' : '#9fb0c6';
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="${line}" stroke-width="3" stroke-linejoin="round"><path d="M12 11H5c0 9 4 13 10 14M36 11h7c0 9-4 13-10 14" fill="none"/><path d="M11 6h26c0 14-4 22-13 23C15 28 11 20 11 6z" fill="${a}"/><path d="M21 28h6l2 8H19z" fill="${b}"/><path d="M14 36h20v6H14z" fill="${b}"/></g>${rank ? '<path d="M16 10c0 7 1 11 4 14" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>' : ''}</svg>`;
}

/** カップの絵。多角形の立体 */
export function cupSvg(id, color) {
  const f = (d, o) => `<path d="${d}" fill="#fff" fill-opacity="${o}"/>`, base = (d) => `<path d="${d}" fill="${color}" stroke="#1b2a4a" stroke-width="3.5" stroke-linejoin="round"/>`;
  const art = {
    cube: base('M32 5 56 18v28L32 59 8 46V18z') + f('M32 5 56 18 32 31 8 18z', 0.45) + f('M8 18 32 31v28L8 46z', 0.15),
    pyramid: base('M32 6 59 46 32 58 5 46z') + f('M32 6 32 58 5 46z', 0.4),
    sphere: base('M23 6h18l15 13 3 19-13 16-14 5-14-5L5 38l3-19z') + f('M23 6h18l-9 14z', 0.55) + f('M23 6 32 20 17 34 8 19z', 0.35) + f('M41 6 32 20 47 34 56 19z', 0.2) + f('M17 34 32 20 47 34 32 48z', 0.4),
    diamond: base('M18 9h28l14 16L32 59 4 25z') + f('M18 9 24 25H4z', 0.35) + f('M18 9h28l-6 16H24z', 0.55) + f('M24 25h16l-8 34z', 0.3),
  }[id];
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${art}</svg>`;
}

/** コースの形の絵 */
export function mapSvg(def) {
  const n = 90, curve = new CatmullRomCurve3(def.points.map((p) => new Vector3(p[0], 0, p[1])), true, 'centripetal');
  const p = Array.from({ length: n }, (_, i) => curve.getPoint(i / n)).map((v) => new Vector2(-v.x, -v.z));
  const x0 = Math.min(...p.map((v) => v.x)), x1 = Math.max(...p.map((v) => v.x)), y0 = Math.min(...p.map((v) => v.y)), y1 = Math.max(...p.map((v) => v.y)), k = 80 / Math.max(x1 - x0, y1 - y0);
  const at = (v) => `${(50 + (v.x - (x0 + x1) / 2) * k).toFixed(1)} ${(50 + (v.y - (y0 + y1) / 2) * k).toFixed(1)}`;
  const d = `M${p.map(at).join('L')}Z`, s = at(new Vector2(-def.points[0][0], -def.points[0][1])).split(' ');
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${d}" fill="none" stroke="#1b2a4a" stroke-width="13" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><circle cx="${s[0]}" cy="${s[1]}" r="6" fill="#ff4b4b" stroke="#1b2a4a" stroke-width="3"/></svg>`;
}
