// キーボード・タッチ・ゲームパッドを、同じ形の入力にまとめる。
import { CONFIG } from './config.js';

const KEYS = {
  ArrowUp: 'accel', KeyW: 'accel', Space: 'accel', ArrowDown: 'down', KeyS: 'down',      // down は、アイテムを後ろへ使う合図だけ。ブレーキは K
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  // 右手用。左手の WASD と組み合わせる
  KeyL: 'accel', KeyK: 'brake', KeyJ: 'jump', KeyI: 'item',
  // 3つの同時押しを受け付けないキーボードがあるので、ジャンプは複数のキーに割り当てる
  ShiftLeft: 'jump', ShiftRight: 'jump', KeyZ: 'jump', KeyX: 'jump',
  KeyE: 'item', KeyF: 'item', KeyC: 'item',
  KeyM: 'rear',                                    // 押している間、後ろを見る
  Enter: 'ok', Escape: 'pause', KeyP: 'pause',
};

// 画面を選ぶときの操作
const MENU = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'ok', Space: 'ok', KeyL: 'ok', KeyK: 'back', Escape: 'back', Backspace: 'back',
};
const DIRS = ['up', 'down', 'left', 'right'];

export class Input {
  constructor() {
    this.state = { accel: false, brake: false, steer: 0, jump: false, jumpPressed: false, item: false, itemPressed: false, itemBack: false, rear: false };
    this.keys = {};
    this.queue = new Set();         // このフレームで押された操作
    this.menu = new Set();          // このフレームで押された、画面を選ぶ操作
    this.padHold = { dir: '', wait: 0 };
    this.touch = { steer: 0, jump: false, brake: false, item: false, back: false, used: false, keep: false };      // keep = 指を離しても構えたまま
    this.kept = { at: 0, seen: false }; this.hand = '';        // hand = 手元の様子
    this.padPrev = {};
    this.hanging = false;           // コースアウトから復帰して、着地するまで(同上)
    this.starting = false;          // カウントダウン中(スマホは右ボタンがアクセルになる)
    this.override = null;           // 動作確認用
    this._keyboard();
    this._touch();
  }

  _keyboard() {
    addEventListener('keydown', (e) => {
      const k = KEYS[e.code], m = MENU[e.code];
      if ((!k && !m) || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.ctrlKey || e.altKey || e.metaKey) return;
      // ボタンを選んでいるときの Enter / Space は、ブラウザの動作に任せる。押しっぱなしでは何度も反応させない
      if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) { if (e.repeat) e.preventDefault(); return; }
      e.preventDefault();
      if (m && (!e.repeat || DIRS.includes(m))) this.menu.add(m);
      if (k && !e.repeat) { this.keys[e.code] = true; this.queue.add(k); }
    });
    addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; this._resetTouch(); });
  }

  _down(name) {
    for (const c in KEYS) if (KEYS[c] === name && this.keys[c]) return true;
    return false;
  }

  _resetTouch() { this.touch.steer = 0; this.touch.jump = this.touch.brake = this.touch.item = false; }

  _touch() {
    const root = document.getElementById('touch');
    if (matchMedia('(pointer: coarse)').matches) { document.body.classList.add('touch'); this.touch.used = true; }
    addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });

    const pad = document.getElementById('steerPad'), knob = document.getElementById('steerKnob');
    let id = null, startX = 0;
    const move = (x) => {
      const r = CONFIG.input.touchSteerRange;
      const dx = Math.max(-r, Math.min(r, x - startX));
      this.touch.steer = dx / r;
      knob.style.transform = `translateX(${dx}px)`;
    };
    pad.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      id = e.pointerId; pad.setPointerCapture(id);
      startX = e.clientX; this.touch.used = true;
      const b = pad.getBoundingClientRect();
      knob.style.left = `${e.clientX - b.left}px`; knob.style.top = `${e.clientY - b.top}px`;
      knob.classList.add('on'); move(e.clientX);
    });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e.clientX); });
    const end = (e) => { if (e.pointerId === id) { id = null; this.touch.steer = 0; knob.classList.remove('on'); knob.style.transform = ''; knob.style.left = knob.style.top = ''; } };
    pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end); pad.addEventListener('lostpointercapture', end);

    for (const b of root.querySelectorAll('[data-hold]')) {
      const name = b.dataset.hold;
      if (name === 'item') { this._itemButton(b); continue; }
      const set = (v) => { this.touch[name] = v; b.classList.toggle('on', v); };
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); this.touch.used = true; set(true); this.queue.add(name); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => set(false));
    }
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** アイテムのボタンと、後ろに構えるボタン */
  _itemButton(b) {
    const t = this.touch, SLIDE = 24;
    let now = null;                                    // アイテムのボタンを押している指 { id, y }
    const release = (back) => { t.back = back; t.item = t.keep = false; };          // 離したことになり、その向きへ飛ぶ
    const down = (el, e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); t.used = true; el.classList.add('on'); };
    // 軽く押すか、上へなぞると前。下へなぞると後ろ
    b.addEventListener('pointerdown', (e) => {
      if (now) return;
      down(b, e);
      now = { id: e.pointerId, y: e.clientY };
      if (t.keep) return;                              // もう構えている。向きが決まるのを待つ
      t.back = false; t.item = true; this.queue.add('item');
    });
    b.addEventListener('pointermove', (e) => {
      if (now?.id !== e.pointerId || now.done) return;
      const d = e.clientY - now.y;
      if (Math.abs(d) > SLIDE) { now.done = true; release(d > 0); }
    });
    const end = (e) => {
      if (now?.id !== e.pointerId) return;
      if (!now.done) release(false);
      now = null;
      b.classList.remove('on');
    };
    // 押した瞬間に構え、指を離しても構えたまま。もう一度押すと、後ろへ使う
    const keep = document.getElementById('btnKeep');
    keep.addEventListener('pointerdown', (e) => {
      down(keep, e);
      if (t.keep) { release(true); return; }
      if (this.hand !== 'can') return;
      t.back = false; t.keep = true; this.kept = { at: performance.now(), seen: false };
      this.queue.add('item');
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) { b.addEventListener(n, end); keep.addEventListener(n, () => keep.classList.remove('on')); }
  }

  _gamepad() {
    const out = { steer: 0, accel: false, brake: false, jump: false, item: false, down: false, rear: false };
    for (const p of navigator.getGamepads?.() || []) {
      if (!p || !p.connected) continue;
      const b = (i) => !!p.buttons[i]?.pressed;
      const x = p.axes[0] || 0, dz = CONFIG.input.gamepadDeadzone;
      if (Math.abs(x) > dz) out.steer = Math.sign(x) * (Math.abs(x) - dz) / (1 - dz);
      if (b(14)) out.steer = -1;
      if (b(15)) out.steer = 1;
      out.accel = b(0); out.brake = b(1) || b(2); out.jump = b(5) || b(7); out.item = b(4) || b(6) || b(3); out.rear = b(11);
      const now = { ok: b(0), jump: out.jump, item: out.item, pause: b(9) };
      // 画面の選択。倒したままにすると、少し待ってから続けて動く
      const y = p.axes[1] || 0;
      const dir = b(12) || y < -0.55 ? 'up' : b(13) || y > 0.55 ? 'down' : b(14) || x < -0.55 ? 'left' : b(15) || x > 0.55 ? 'right' : '';
      out.down = b(13) || y > 0.55;
      const h = this.padHold, t = performance.now();
      if (dir !== h.dir) { h.dir = dir; h.wait = t + 380; if (dir) this.menu.add(dir); } else if (dir && t > h.wait) { h.wait = t + 130; this.menu.add(dir); }
      if (b(0) && !this.padPrev.ok) this.menu.add('ok');
      if (b(1) && !this.padPrev.back) this.menu.add('back');
      this.padPrev.back = b(1);
      for (const k in now) { if (now[k] && !this.padPrev[k]) this.queue.add(k); this.padPrev[k] = now[k]; }
      break;
    }
    return out;
  }

  /** 1フレームに1回呼ぶ */
  poll() {
    const g = this._gamepad(), t = this.touch, s = this.state;
    const key = (this._down('right') ? 1 : 0) - (this._down('left') ? 1 : 0);
    s.steer = Math.max(-1, Math.min(1, key || g.steer || t.steer));
    s.brake = this._down('brake') || g.brake || t.brake;
    s.accel = this._down('accel') || g.accel || (this.starting || this.hanging ? t.jump : t.used && CONFIG.input.touchAutoAccel && !t.brake);
    s.jump = this._down('jump') || g.jump || t.jump;
    if (this.queue.has('jump') && !this.starting && !(this.hanging && t.used)) s.jumpPressed = true;   // 物理計算が受け取るまで残す
    s.item = this._down('item') || g.item || t.item || t.keep;
    s.itemBack = t.back || g.down || this._down('down');
    s.rear = this._down('rear') || g.rear;
    s.pedal = t.brake;                 // 画面のブレーキボタンは、いつでもブレーキ
    if (this.queue.has('item') && !this.starting) s.itemPressed = true;
    if (this.override) Object.assign(s, this.override(s));
    return s;
  }

  /** 手元の様子(items.js の grip)を、毎コマ受け取る。ボタンの絵は、手元の物とぴったり同じコマで変わる */
  grip(state) {
    const t = this.touch;
    if (t.keep) {
      if (state === 'held') this.kept.seen = true;
      else if (this.kept.seen || performance.now() - this.kept.at > 1500) t.keep = false;      // 攻撃を防いでなくなった、または構えられなかった
    }
    if (this.hand === state) return;
    this.hand = state;
    for (const id of ['btnItem', 'btnKeep']) document.getElementById(id).dataset.grip = state;
  }

  pressed(name) { return this.queue.has(name); }
  endFrame() { this.queue.clear(); this.menu.clear(); }
}
