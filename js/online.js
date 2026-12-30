// オンライン対戦の画面と進行。部屋を作る、入る、待合室、レース、結果。通信は net.js、レース中の同期は netRace.js。
import { CONFIG } from './config.js';
import { CUPS, courseDef, courseName, courseReady, cupOf } from './courses/index.js';
import { Link } from './net.js';
import { few, gpState, planOk, resultRows } from './netCheck.js';
import { NetRace } from './netRace.js';
import { formatTime } from './race.js';
import { save } from './save.js';
import { cupArt, h, mapSvg, photoOf } from './ui.js';

// 画面の大きさ。毎コマ読むと、そのたびに画面の配置を計算し直すことになるので、変わったときだけ読む
let W = innerWidth, H = innerHeight;
addEventListener('resize', () => { W = innerWidth; H = innerHeight; });
const N = CONFIG.net, VERSION = 5;
const CLASS = { 50: '50cc', 100: '100cc', 150: '150cc', mirror: 'ミラー' };
const ERRORS = {
  offline: 'つながりませんでした。インターネットの接続を確かめて、もう一度お試しください',
  nobody: 'その番号の部屋は見つかりませんでした。番号を確かめてください',
  blocked: '部屋は見つかりましたが、直接つなげませんでした。別の Wi-Fi やスマホ回線でお試しください',
  full: 'この部屋はいっぱいです',
  version: 'ゲームの版が違います。全員、ページを再読み込みしてください',
  closed: '部屋を作った人との接続が切れました',
};
const $ = (id) => document.getElementById(id);
const classOk = (id) => Object.hasOwn(CLASS, id);
const carOf = (id) => CONFIG.cars.find((c) => c.id === id);
const cleanName = (v) => Array.from(String(v ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '').trim()).slice(0, 8).join('') || 'プレイヤー';
const thumb = (id) => h('img', { src: `${CONFIG.modelDir}thumbs/${id}.webp`, alt: '', draggable: false });

export class Online {
  constructor(flow) { this.flow = flow; this.app = flow.app; this.ui = flow.ui; this.link = null; this.net = null; this.tags = new Map(); }

  get isHost() { return !!this.link?.isHost; }

  // ---------- 部屋を作る、入る ----------
  _nameField() { const el = h('input.field', { type: 'text', maxLength: 8, value: save.last.name || '', placeholder: 'プレイヤー', ariaLabel: 'なまえ', autocomplete: 'off', spellcheck: false, autocapitalize: 'off', oninput: () => save.remember({ name: el.value }) }); return el; }

  /** さそうリンクから来たとき。名前を入れて押すだけで、部屋に入れる。部屋がもうなければ、開いた時に知らせる */
  invited(code) {
    this.app.menu('title');
    const name = this._nameField(), text = h('p.note', { role: 'status' }), state = h('span', {}, '部屋をさがしています…'), mine = (this.visit = {});
    const go = h('button.go', { onclick: async () => {
      if (this.trying) return;
      const turn = (this.turn = (this.turn || 0) + 1);
      this.trying = go.disabled = true; text.textContent = 'つないでいます…'; text.classList.remove('bad');
      try { await this._join(code, turn); } catch (e) {
        if (turn !== this.turn) return;
        if (e.message === 'nobody') { this._missing(code); return; }
        text.textContent = ERRORS[e.message] || ERRORS.offline; text.classList.add('bad'); go.disabled = false;
      } finally { if (turn === this.turn) this.trying = false; }
    } }, '部屋に入る');
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); name.blur(); } });
    this.ui.open('list online', { art: true, title: 'オンライン', back: () => { this.visit = null; this._cancel(); this.menu(code); }, focus: go },
      h('div.guest', {}, h('h2.rich.gold', { 'data-t': '一緒に遊ぼう!' }, '一緒に遊ぼう!'), h('p', {}, state, h('span', {}, '部屋', h('b', {}, code))), h('label.line', {}, h('b', {}, 'なまえ'), name), go), text);
    Link.exists(code).then((found) => {
      if (this.visit !== mine || this.trying || this.link) return;       // もう別の画面にいるか、入る所
      if (found === false) this._missing(code); else state.textContent = found ? '友だちが部屋で待っています。' : '下のボタンで部屋に入れます。';
    });
  }

  /** さそうリンクの部屋が、もうなかったとき */
  _missing(code) {
    this.visit = null;
    const again = h('button', { onclick: () => this.invited(code) }, 'もう一度さがす'), make = h('button.go', { onclick: () => this.menu() }, '自分で部屋をつくる');
    this.ui.open('list online', { art: true, title: 'オンライン', back: () => this.menu(), focus: make },
      h('div.guest', { role: 'alert' }, h('h2.lost', {}, '部屋が見つかりませんでした'), h('p', {}, '友だちが部屋を閉じたみたいです。', h('br', {}), '新しいリンクを送ってもらうか、自分で部屋をつくって遊ぼう!'), make, again));
  }

  menu(code = '', note = '') {
    this.app.menu('title');
    const name = this._nameField();
    const digits = h('input.field.code', { type: 'text', inputMode: 'numeric', maxLength: 6, value: code, placeholder: '6けたの番号', ariaLabel: '部屋の番号', autocomplete: 'off', spellcheck: false });
    const text = h('p.note', { role: 'status' }, note);
    const go = async (work, label) => {
      if (this.trying) return;
      this.trying = true; text.textContent = label; text.classList.remove('bad');
      for (const b of buttons) b.disabled = true;
      const turn = (this.turn = (this.turn || 0) + 1);
      try { await work(turn); } catch (e) {
        if (turn !== this.turn) return;
        text.textContent = ERRORS[e.message] || ERRORS.offline; text.classList.add('bad');
        for (const b of buttons) b.disabled = false;
      } finally { if (turn === this.turn) this.trying = false; }
    };
    const enter = () => {
      const to = digits.value.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/\D/g, '');
      if (to.length !== 6) { text.textContent = '部屋の番号(6けた)を入れてください'; text.classList.add('bad'); digits.focus(); return; }
      go((turn) => this._join(to, turn), 'つないでいます…');
    };
    const buttons = [h('button.go', { onclick: () => go((turn) => this._create(turn), '部屋を作っています…') }, '部屋をつくる'), h('button.go', { onclick: enter }, '部屋に入る')];
    for (const el of [name, digits]) el.addEventListener('keydown', (e) => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); if (el === digits) enter(); else el.blur(); });
    this.ui.open('list online', { art: true, title: 'オンライン', back: () => { this._cancel(); this.flow.modeSelect(); }, focus: buttons[code ? 1 : 0] },
      h('label.line', {}, h('b', {}, 'なまえ'), name),
      h('div.line', {}, h('b', {}, 'はじめる人'), buttons[0]),
      h('div.line', {}, h('b', {}, 'さそわれた人'), digits, buttons[1]), text);
    if (note) text.classList.add('bad');
  }

  _handlers() {
    return {
      message: (id, m) => (this.isHost ? this._fromPlayer(id, m) : this._fromHost(m)),
      fast: (id, b) => this.net?.fast(id, b),
      left: (id) => this._left(id),
      closed: () => this._lost('closed'),
    };
  }
  _me() { return { name: cleanName(save.last.name), car: this.flow.car }; }

  async _create(turn) {
    const link = await Link.host(this._handlers());
    if (turn !== this.turn) { link.close(); return; }
    this.link = link; this.code = link.code; this.my = 0; this.number = 0; this.racing = false;
    this.players = [{ id: 0, ...this._me(), points: 0 }];
    this.set = { course: courseReady(this.flow.course) ? this.flow.course : CONFIG.race.defaultCourse, classId: this.flow.classId, cpu: true, gp: false, cup: cupOf(this.flow.cup) ? this.flow.cup : CUPS[0].id };
    this.room();
  }

  async _join(code, turn) {
    const link = await Link.join(code, this._handlers());
    if (turn !== this.turn) { link.close(); return; }
    this.link = link; this.code = code; this.players = []; this.set = null; this.racing = false;
    const reply = new Promise((ok, ng) => { this.welcome = ok; this.refuse = ng; setTimeout(() => ng(new Error('blocked')), 10000); });
    link.send({ k: 'hi', v: VERSION, ...this._me() });
    try { await reply; } catch (e) { link.close(); if (this.link === link) this.link = null; throw e; }
    if (this.ui.name === 'list online') this.room();
  }

  /** 部屋から出る */
  leave(note = '') {
    this._endRace(); clearTimeout(this.limit);
    this.link?.close(); this.link = null; this.racing = false; this.players = [];
    this.menu('', note);
  }
  _lost(why) {
    if (!this.link) return;
    if (this.players.length) this.leave(ERRORS[why]); else { this.refuse?.(new Error(why)); this.link = null; }
  }
  /** つないでいる途中でやめる。部屋に自分だけ残らないように、線も切る */
  _cancel() { this.turn = (this.turn || 0) + 1; this.trying = false; this.link?.close(); this.link = null; }
  _endRace() { clearTimeout(this.auto); this.net?.stop(); this.net = null; this.gp = null; this._clearTags(); }

  // ---------- 待合室 ----------
  room() {
    if (!this.link) { this.menu(); return; }
    this._endRace();
    this.app.menu();
    this.flow.mode = 'online';
    const host = this.isHost, S = this.set, me = this.players.find((p) => p.id === this.my), cup = S.gp ? cupOf(S.cup) : null, first = cup ? cup.courses[0][0] : S.course;
    if (me && carOf(me.car)) this.flow.car = me.car;
    const list = h('div.members', {}, this.players.map((p) => h(`div${p.id === this.my ? '.me' : ''}`, {}, thumb(p.car), h('b', {}, p.name), p.id === 0 && h('em', {}, 'ホスト'), h('strong', {}, `${p.points}`))),
      Array.from({ length: Math.max(0, N.max - this.players.length) }, () => h('div.empty', {}, S.cpu ? 'CPU' : 'あき')));
    const invite = h('button.invite', { onclick: () => this._invite(invite) }, 'さそうリンクを送る');
    const start = h(`button.go${host || this.racing ? '' : '.long'}`, { onclick: () => this._start(), disabled: !host || this.racing || (this.players.length < 2 && !S.cpu) }, this.racing ? 'レース中…' : host ? 'レースをはじめる' : 'ホストが始めるのを待っています');
    const classes = Object.keys(CLASS).filter((c) => c !== 'mirror' || save.mirrorOpen);
    const next = () => { S.classId = classes[(classes.indexOf(S.classId) + 1) % classes.length]; this._changed(); };
    this.ui.open('room', { scenery: true, sub: 'オンライン', title: `部屋 ${this.code}`, back: () => this.leave(), focus: host && !start.disabled ? start : invite },
      h('div.party', {}, list, h('div.pair', {}, invite, h('button.mycar', { onclick: () => this.flow.carSelect() }, 'マシンをかえる'))),
      h('div.plan', {},
        h('button.course', { disabled: !host, onclick: () => { if (cup) this.flow.cup = cup.id; this.flow.cupSelect(); } }, cup ? h('span.map', {}, cupArt(cup.id)) : h('span.map', { html: mapSvg(courseDef(S.course, S.classId === 'mirror')) }),
          h('span', {}, h('small', {}, `${cup ? 'カップ' : 'コース'}${host ? '(押すとかえられます)' : ''}`), h('b', {}, cup ? cup.name : courseName(S.course)))),
        h('div.pair', {}, h('button.style.rule', { disabled: !host, onclick: () => { S.gp = !S.gp; this._changed(); } }, h('small', {}, 'あそびかた'), h('b', {}, S.gp ? 'グランプリ' : '1レース')),
          h('button.kind.rule', { disabled: !host, onclick: next }, h('small', {}, 'クラス'), h('b', {}, CLASS[S.classId])),
          h('button.cpus.rule', { disabled: !host, onclick: () => { S.cpu = !S.cpu; this._changed(); } }, h('small', {}, 'CPU'), h('b', {}, S.cpu ? 'いれる' : 'いれない'))),
        start));
    this.ui.scenery.show(first, S.classId === 'mirror');
  }
  /** 待合室を見ているときだけ描き直す。選んでいたボタンはそのまま */
  _redraw() {
    if (this.ui.name !== 'room') return;
    const cls = document.activeElement?.className, quiet = this.ui.readyAt;
    this.room();
    this.ui.readyAt = quiet;
    if (cls) document.querySelector(`#menu button.${cls.split(' ')[0]}:not(:disabled)`)?.focus();
  }
  /** ホストの設定や顔ぶれが変わった */
  _changed() { this._tellRoom(); this._redraw(); }
  _tellRoom() { for (const p of this.players) if (p.id) this.link.send({ k: 'room', you: p.id, players: this.players, set: this.set, racing: this.racing }, p.id); }

  pickCar(id) {
    save.remember({ car: id });
    if (this.isHost) { this.players[0].car = id; this._tellRoom(); } else { const me = this.players.find((p) => p.id === this.my); if (me) me.car = id; this.link?.send({ k: 'me', ...this._me() }); }
    this.room();
  }
  pickCourse(id) { if (this.isHost) { this.set.course = id; this._tellRoom(); } this.room(); }

  pickCup(id) { if (this.isHost) { this.set.cup = id; this._tellRoom(); } this.room(); }

  async _invite(button) {
    const url = `${new URL('join/', location.origin + location.pathname)}?${this.code}`, label = button.textContent;
    const text = `ポリゴンカートで一緒に遊ばない?\n${url}\n↑このURLをタップすると、同じ部屋に入って一緒に対戦できるよ!`;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); button.textContent = 'リンクをコピーしました'; }
    } catch (e) { if (e.name !== 'AbortError') button.textContent = `番号 ${this.code} を伝えてください`; }
    setTimeout(() => { button.textContent = label; }, 2500);
  }

  // ---------- ホスト側 ----------
  _fromPlayer(id, m) {
    const p = this.players.find((q) => q.id === id);
    if (m.k === 'hi' && !p) {
      const no = m.v !== VERSION ? 'version' : this.players.length >= N.max ? 'full' : '';
      if (no) { this.link.send({ k: 'no', why: no }, id); setTimeout(() => this.link?.drop(id), 1500); return; }
      this.link.admit(id);
      this.players.push({ id, name: cleanName(m.name), car: carOf(m.car) ? m.car : CONFIG.race.defaultCar, points: 0 });
      this._changed();
      return;
    }
    if (!p) return;
    if (m.k === 'me') { const name = cleanName(m.name), car = carOf(m.car) ? m.car : p.car; if (name !== p.name || car !== p.car) { p.name = name; p.car = car; this._changed(); } }
    else if (m.k === 'loaded' && m.n === this.number) { this.waiting?.delete(id); this._startWhenReady(); }
    else this.net?.message(id, m);
  }

  _left(id) {
    if (!this.players.some((p) => p.id === id)) return;
    this.players = this.players.filter((p) => p.id !== id);
    this.waiting?.delete(id);
    this.net?.replace(id);
    this._startWhenReady();
    this._changed();
  }

  _start() {
    if (!this.isHost || this.racing) return;
    const people = this.players.slice(0, N.max), used = new Set(people.map((p) => p.car)), mix = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((v) => v[1]);
    const spare = mix(CONFIG.cars.map((c) => c.id).filter((c) => !used.has(c)));
    const slots = people.map((p) => ({ id: p.id, name: p.name, car: p.car }));
    if (this.set.cpu) while (slots.length < N.max) { const car = spare.pop(); slots.push({ id: null, name: carOf(car).name, car }); }
    // 並びは、人どうしの差がつかないように、後ろのほうに固める
    const all = slots.map((_, i) => i), grid = [...mix(all.filter((i) => slots[i].id === null)), ...mix(all.filter((i) => slots[i].id !== null))];
    this._launch(slots, grid, this.set.gp ? { cup: this.set.cup, round: 0, total: slots.map(() => 0), order: null } : null);
  }

  /** グランプリの次のコースへ。車と並びは同じまま。抜けた人の車は、CPUが引き継ぐ */
  _next() {
    const g = this.gp;
    if (!this.isHost || !g?.after || !this.net) return;
    const slots = this.net.slots.map((s) => ({ id: s.id, car: s.car, name: s.id === null ? carOf(s.car).name : s.name }));
    this._launch(slots, g.after.order, { cup: g.cup, round: g.round + 1, ...g.after });
  }

  _launch(slots, grid, gp) {
    this.racing = true;
    this.number = (this.number % 250) + 1;
    this.waiting = new Set(slots.filter((s) => s.id !== null).map((s) => s.id));
    const plan = { k: 'race', n: this.number, course: gp ? cupOf(gp.cup).courses[gp.round][0] : this.set.course, classId: this.set.classId, slots, grid, gp };
    this._tellRoom();
    this.link.send(plan);
    clearTimeout(this.limit);
    const n = this.number;
    this.limit = setTimeout(() => { if (n === this.number) { this.waiting = new Set(); this._startWhenReady(); } }, N.loadWait * 1000);
    this._race(plan);
  }

  _startWhenReady() {
    const net = this.net;
    if (!this.isHost || !net || net.startAt !== null || this.waiting?.size || !net.race) return;
    clearTimeout(this.limit);
    const at = this.link.now() + N.intro * 1000;
    this.link.send({ k: 'start', n: this.number, at });
    net.begin(at);
  }

  // ---------- 参加した側 ----------
  _fromHost(m) {
    if (m.k === 'no') { this.refuse?.(new Error(Object.hasOwn(ERRORS, m.why) ? m.why : 'full')); return; }
    if (m.k === 'room') {
      const players = few(m.players, N.max).filter((p) => p && Number.isInteger(p.id));
      if (!players.some((p) => p.id === m.you) || !m.set || !courseReady(m.set.course) || !classOk(m.set.classId)) return;
      this.my = m.you; this.set = { course: m.set.course, classId: String(m.set.classId), cpu: m.set.cpu === true, gp: m.set.gp === true, cup: cupOf(m.set.cup) ? m.set.cup : CUPS[0].id }; this.racing = !!m.racing;
      this.players = players.map((p) => ({ id: p.id, name: cleanName(p.name), car: carOf(p.car) ? p.car : CONFIG.race.defaultCar, points: Math.min(99999, Math.max(0, Math.round(Number(p.points)) || 0)) }));
      this.welcome?.();
      this._redraw();
    } else if (m.k === 'race') {
      if (planOk(m, this.my, carOf) && courseReady(m.course) && classOk(m.classId)) this._race({ n: m.n, course: m.course, classId: String(m.classId), grid: m.grid, gp: gpState(m.gp, m.slots.length, cupOf), slots: m.slots.map((s) => ({ id: s.id, car: s.car, name: s.id === null ? carOf(s.car).name : cleanName(s.name) })) });
    } else if (m.k === 'start') { if (this.net?.number === m.n && Math.abs(m.at - this.link.now()) < 60000) this.net.begin(m.at); }
    else if (m.k === 'end') { if (this.net?.number === m.n && Array.isArray(m.rows)) this._result(resultRows(m.rows, this.net.slots.length)); }
    else this.net?.message(0, m);
  }

  // ---------- レース ----------
  _race(plan) {
    this._endRace();
    this.gp = plan.gp;
    const cup = plan.gp && cupOf(plan.gp.cup);
    const my = plan.slots.findIndex((s) => s.id === this.my), net = (this.net = new NetRace(this.link, plan.n, plan.slots, my)), mirror = plan.classId === 'mirror';
    net.onEnd = (rows) => this._result(rows);
    net.loaded = () => { if (this.isHost) { this.waiting?.delete(0); this._startWhenReady(); } else this.link?.send({ k: 'loaded', n: plan.n }); };
    this.rows = null;
    const name = courseName(plan.course), def = courseDef(plan.course, mirror);
    this.app.race({
      def, classId: mirror ? '150' : plan.classId, cars: net.order.map((g) => plan.slots[g].car), best: null, canRestart: false, title: name, photo: photoOf(plan.course), net,
      options: { net, grid: plan.grid.map((g) => net.local(g)) },
      intro: () => this.ui.open('intro', {}, h('div.banner', {}, h('span.map', { html: mapSvg(def) }), h('div', {}, h('small', {}, cup ? `${cup.name}  ${plan.gp.round + 1} / ${cup.courses.length}` : `オンライン  ${plan.slots.filter((s) => s.id !== null).length}人`), h('b', {}, name), h('small', {}, CLASS[plan.classId])))),
    });
  }

  /** 自分がゴールした後 */
  finished(race) {
    $('pause').hidden = true;
    if (this.rows) return;                                          // もう結果を見ている
    const left = race.entries.filter((e) => e.human && !e.laps.finished).length;
    this.ui.open('result wait', { wait: 0.6 }, h('div.card', {}, h('h2', {}, `${race.player.rank}位でゴール`), h('p', {}, left ? `あと${left}人が走っています。結果が出るまでお待ちください` : '結果を集計しています')));
  }

  /** 読み込んでいる間にレースが終わっていたとき */
  late() { if (this.rows) this._show(); }

  _result(rows) {
    const net = this.net;
    if (!net || this.rows) return;
    net.over = true;
    this.rows = rows.filter((r) => net.slots[r.gid]).map((r, i) => ({ ...r, index: r.gid, rank: i + 1, car: net.slots[r.gid].car, name: net.slots[r.gid].name, id: net.slots[r.gid].id, isPlayer: r.gid === net.my, points: CONFIG.race.points[i] || 0 }));
    if (this.isHost) {
      for (const r of this.rows) { const p = this.players.find((q) => q.id === r.id); if (p) p.points += r.points; }
    }
    const g = this.gp, last = !g || g.round + 1 >= cupOf(g.cup).courses.length;
    if (g) {                                                       // ここまでの合計と、次のコースの並び
      const total = [...g.total];
      for (const r of this.rows) total[r.gid] += r.points;
      g.after = { total, order: [...this.rows].sort((a, b) => total[b.gid] - total[a.gid] || a.rank - b.rank).map((r) => r.gid) };
      if (this.isHost && !last) this.auto = setTimeout(() => this._next(), N.nextWait * 1000);          // ホストが離れていても、先へ進む
    }
    if (this.isHost) { this.racing = !last; this._tellRoom(); }
    this._show();
  }

  _show() {
    $('pause').hidden = true;
    const me = this.rows.find((r) => r.isPlayer);
    this.ui.open('result', { wait: 0.6 }, h('div.card', {}, h('h2', {}, me ? (me.time ? `${me.rank}位でゴール${me.rank === 1 ? '!' : ''}` : 'タイムアップ') : '結果'),
      this.flow._table(this.rows, (r) => [r.time ? formatTime(r.time) : '--:--.---', `+${r.points}`]), h('div.buttons', {}, h('button.go', { onclick: () => (this.gp ? this._standings() : this.room()) }, this.gp ? 'つぎへ' : '部屋にもどる'))));
  }

  /** グランプリの総合順位。次のコースへはホストが進める */
  _standings() {
    const g = this.gp, all = cupOf(g.cup).courses.length, last = g.round + 1 >= all;
    this.flow._board(this.rows, { points: [...g.total], order: g.order }, `総合順位  ${g.round + 1} / ${all}`, (now) => h('div.buttons', {},
      last ? h('button.go', { onclick: () => this._podium(now, g.cup) }, '表彰式へ')
        : this.isHost ? h('button.go', { onclick: () => this._next() }, 'つぎのコースへ') : h('p', {}, 'ホストが、つぎのコースへ進めるのを待っています')));
  }

  async _podium(rows, cupId) {
    const rank = rows.findIndex((r) => r.isPlayer) + 1, words = rank === 1 ? '総合優勝!' : `総合${rank}位`, link = this.link;
    this._endRace();
    this.ui.close();
    this.app.look('podium');
    await this.app.showroom.podium(rows.map((r) => r.car), rank);
    if (this.net || !link || this.link !== link) return;           // 待っている間に、次のレースが始まったか、部屋を出た
    this.ui.open('podium', { wait: 1.2 },
      h('div.praise', {}, h('small', {}, `${cupOf(cupId).name} ${CLASS[this.set.classId]}`), h(`b.rich.${['gold', 'silver', 'bronze'][rank - 1] || 'blue'}`, { 'data-t': words }, words),
        h('span', {}, rank === 1 ? 'おめでとう!' : `優勝は ${rows[0]?.name ?? ''}`)),
      h('div.buttons', {}, h('button.go', { onclick: () => this.room() }, '部屋にもどる')));
  }

  // ---------- 車の上の名前 ----------
  _clearTags() { for (const el of this.tags.values()) el.remove(); this.tags.clear(); }
  names(camera, views, V) {
    const race = this.net?.race;
    if (!race) return;
    for (const e of race.entries) {
      if (e.isPlayer) continue;
      let el = this.tags.get(e.gid);
      if (!e.human) { if (el) { el.remove(); this.tags.delete(e.gid); } continue; }
      if (!el) { el = h('div.tag', {}, e.name); $('tags').append(el); this.tags.set(e.gid, el); }
      const v = views[e.index], d = camera.position.distanceTo(v.pos), p = V.set(v.pos.x, v.pos.y + e.kart.tall + 0.9, v.pos.z).project(camera), on = p.z < 1 && d < 75 && Math.abs(p.x) < 1.1;
      if (on || el.shown !== false) el.style.opacity = on ? Math.min(1, (75 - d) / 15).toFixed(2) : 0;
      el.shown = on;
      if (on) el.style.transform = `translate(${(((p.x + 1) / 2) * W).toFixed(1)}px,${(((1 - p.y) / 2) * H).toFixed(1)}px) translate(-50%,-100%) scale(${Math.max(0.6, Math.min(1, 14 / d)).toFixed(3)})`;
    }
  }
}
