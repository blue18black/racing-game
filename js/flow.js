// 画面の流れ。タイトルからカップ選択、グランプリの進行、結果と表彰台まで。
import { CONFIG } from './config.js';
import { CUPS, courseDef, courseName, courseReady, cupOf } from './courses/index.js';
import { formatTime } from './race.js';
import { Online } from './online.js';
import { save } from './save.js';
import { cupArt, h, mapSvg, photoOf, trophySvg, volumeButtons } from './ui.js';

const MODES = {
  gp: { color: '#ffc61a', name: 'グランプリ', text: '4コースの合計ポイントで優勝をめざす' },
  time: { color: '#35b4ff', name: 'タイムアタック', text: 'ひとりで走って、最速タイムにいどむ' },
  vs: { color: '#ff5a4d', name: 'VSレース', text: `好きなコースを${CONFIG.race.vsRaces}つ走り、合計ポイントで競う` },
  online: { color: '#43d17c', name: 'オンライン', text: '友達とリアルタイムで対戦。8人まで' },
};
const CLASSES = {
  50: { color: '#43d17c', name: '50cc', text: 'ゆっくり。はじめての人に' },
  100: { color: '#35b4ff', name: '100cc', text: 'ちょうどいい速さ' },
  150: { color: '#ff5a4d', name: '150cc', text: 'とても速い。CPUも手ごわい' },
  mirror: { color: '#b07bff', name: 'ミラー', text: '150ccの速さで、左右が逆のコース' },
};
const STATS = [['speed', '最高速'], ['accel', '加速'], ['weight', '重さ'], ['handling', '曲がりやすさ'], ['offroad', 'オフロード']];
const MEDAL = ['', '金', '銀', '銅'];
const carOf = (id) => CONFIG.cars.find((c) => c.id === id);
const thumb = (id) => h('img', { src: `${CONFIG.modelDir}thumbs/${id}.webp`, alt: '', draggable: false, onerror: (e) => { e.target.style.visibility = 'hidden'; } });
/** コースの写真のカード */
const shot = (tag, id, label, props) => h(tag, props, h('img', { src: photoOf(courseReady(id) ? id : 'soyokaze', true), alt: '', draggable: false }), h('b', {}, label));
/** タイムアタックの記録の名前。コースの形が変わったら、前の記録は残したまま、新しく付ける */
const timeId = (id) => { const c = recordId(id), rev = courseDef(c).rev; return rev ? `${c}@${rev}` : c; };
const recordId = (id) => (courseReady(id) ? id : 'soyokaze');        // 代わりのコースで走ったタイムは、走ったコースに残す

export class Flow {
  /** app = { ui, showroom, menu(), look(), race(setup), skipIntro(), restart() } */
  constructor(app) {
    this.app = app; this.ui = app.ui;
    const l = save.last;
    this.mode = Object.hasOwn(MODES, l.mode ?? '') ? l.mode : 'gp';
    this.classId = Object.hasOwn(CLASSES, l.classId ?? '') && (l.classId !== 'mirror' || save.mirrorOpen) ? l.classId : '100';
    this.car = carOf(l.car) ? l.car : CONFIG.race.defaultCar;
    this.cup = cupOf(l.cup) ? l.cup : CUPS[0].id;
    this.course = CUPS[0].courses[0][0];
    this.gp = null; this.rivals = null;
    this.online = new Online(this);
  }

  _sub() { return this.mode === 'online' ? 'オンライン' : `${MODES[this.mode].name}  ${CLASSES[this.classId].name}`; }
  get mirror() { return (this.mode === 'online' ? this.online.set?.classId : this.classId) === 'mirror'; }

  // ---------- レース前の画面 ----------
  title() {
    this.gp = null;
    this.app.menu('title');
    this.app.showroom.prepare(this.car);                             // マシン選択ですぐ出せるように、今のうちに用意する
    this.ui.open('title', { art: true, wait: 0.5 },
      h('img.logo', { src: 'img/logo.webp', alt: 'ポリゴンカート' }),
      h('button.press', { onclick: () => this.modeSelect() }, h('span', {}, 'PRESS START')));
  }

  modeSelect() {
    this.app.menu('title');
    const list = Object.entries(MODES).map(([id, m], i) => h('button.big', { style: `--c:${m.color};--i:${i}`, onclick: () => { this.mode = id; if (id === 'online') this.online.menu(); else this.classSelect(); } }, h('img', { src: `img/modes/${id}.webp`, alt: '', draggable: false }), h('b', {}, m.name), h('small', {}, m.text)));
    this.ui.open('list modes', { art: true, title: 'モードをえらぶ', back: () => this.title(), focus: list[Object.keys(MODES).indexOf(this.mode)] }, list, h('div.extra', {}, h('button.sound', { onclick: () => this.soundSelect() }, 'おとの大きさ')));
  }

  soundSelect() {
    this.ui.open('list sound', { art: true, title: 'おとの大きさ', back: () => this.modeSelect() }, volumeButtons(), h('button.go', { onclick: () => this.modeSelect() }, 'とじる'));
  }

  classSelect() {
    this.app.menu('title');
    const ids = ['50', '100', '150', 'mirror'];
    const list = ids.map((id, i) => {
      const locked = id === 'mirror' && !save.mirrorOpen;
      return h(`button.big${locked ? '.locked' : ''}`, { style: `--c:${CLASSES[id].color};--i:${i}`, onclick: () => { this.classId = id; this.carSelect(); }, disabled: locked },
        h('b', {}, CLASSES[id].name), h('small', {}, locked ? '150ccの全カップで優勝すると、えらべます' : CLASSES[id].text),
        this.mode === 'gp' && !locked && h('span.medals', { html: CUPS.map((c) => trophySvg(save.trophy(id, c.id))).join('') }));
    });
    this.ui.open('list classes', { art: true, sub: MODES[this.mode].name, title: 'クラスをえらぶ', back: () => this.modeSelect(), focus: list[ids.indexOf(this.classId)] }, list);
  }

  carSelect() {
    this.app.look('car');
    const name = h('h2', {}), bars = STATS.map(([, label]) => h('li', {}, h('span', {}, label), h('i', {}, ...Array.from({ length: 5 }, () => h('u')))));
    const pick = (id) => {
      this.car = id;
      const cfg = carOf(id);
      name.textContent = cfg.name;
      STATS.forEach(([key], i) => bars[i].lastChild.childNodes.forEach((u, n) => { u.className = n < cfg.stats[key] ? 'on' : ''; }));
      for (const t of tiles) t.classList.toggle('picked', t.dataset.id === id);
      this.app.showroom.show(id);
    };
    const go = () => { if (this.mode === 'online') { this.online.pickCar(this.car); return; } save.remember({ mode: this.mode, classId: this.classId, car: this.car }); this.rivals = null; this.cupSelect(); };
    let before = null;                                              // タッチでは、1回目で選び、もう1回で決まる
    const tiles = CONFIG.cars.map((c) => {
      const b = h('button.tile', { title: c.name, ariaLabel: c.name, onpointerdown: (e) => { before = e.pointerType === 'mouse' ? c.id : this.car; }, onfocus: () => pick(c.id), onclick: () => { const same = before === null || before === c.id; before = null; pick(c.id); if (same) go(); } }, thumb(c.id));
      b.dataset.id = c.id;
      return b;
    });
    this.ui.open('cars', { sub: this._sub(), title: 'マシンをえらぶ', back: () => (this.mode === 'online' ? this.online.room() : this.classSelect()), focus: tiles.find((t) => t.dataset.id === this.car) },
      h('div.grid', {}, tiles), h('aside', {}, name, h('ul', {}, bars), h('button.go', { onclick: go, tabIndex: -1 }, 'けってい')));
    pick(this.car);
  }

  /** 選んでいるコースの風景と名前を出す */
  _view(now, id, label, extra) {
    this.ui.scenery.show(courseReady(id) ? id : 'soyokaze', this.mirror);
    now.replaceChildren(h('span.map', { html: mapSvg(courseDef(id, this.mirror)) }), h('div', {}, h('small', {}, ...extra), h('b', {}, label)));
  }

  /** カップとコースを1つの画面でえらぶ。グランプリはカップだけ。onCourse=true なら、前に走ったコースから始める */
  cupSelect(onCourse = false, going = false) {                       // going=true は、VSレースの途中で次のコースを選ぶとき
    this.app.menu();
    if (!going) this.gp = null;
    const online = this.mode === 'online', whole = this.mode === 'gp' || (online && this.online.set.gp), shots = h(`div.shots${this.mirror ? '.flip' : ''}`), now = h('div.now');
    let cards = [], at = 0, picked = false, fresh = false, finger = false, tapped = null;
    // タッチでは、1回目で選ぶだけにする。同じ所をもう一度押すか「けってい」で決まる。コースはマウスとキーなら1回で決まる。カップは、マウスでも1回目は選ぶだけ(乗せただけでは変えない)
    const touch = (e) => { finger = e.pointerType !== 'mouse'; };
    const sure = (key) => { const ok = !finger || tapped === key; finger = false; tapped = key; return ok; };
    const show = (i) => {
      const cup = cupOf(this.cup), [id, label] = cup.courses[at = i], best = this.mode === 'time' && save.best(this.classId, timeId(id)), before = this.mode === 'time' && !best && timeId(id) !== recordId(id) && save.best(this.classId, recordId(id));
      cards.forEach((el, n) => el.classList.toggle('on', n === i));
      this._view(now, id, label, whole ? [h('em', {}, `${i + 1} / ${cup.courses.length}`), cup.name]
        : [h('em', {}, cup.name), this.mode === 'time' ? `ベスト ${best ? formatTime(best.total) : '--:--.---'}${before ? `(前のコースでは ${formatTime(before.total)})` : ''}` : '3周']);
    };
    const choose = (id) => {
      this.course = id;
      save.remember({ cup: this.cup });
      if (this.mode === 'online') this.online.pickCourse(id); else this.play();
    };
    const go = h('button.go', { tabIndex: -1, onclick: () => (whole ? decide() : choose(cupOf(this.cup).courses[at][0])) }, 'けってい');
    const pick = (i) => { this.ui.scenery.stop(); picked = true; go.disabled = false; show(i); };
    const decide = () => { save.remember({ cup: this.cup }); if (online) this.online.pickCup(this.cup); else this.startCup(); };
    const look = (c) => {                                            // カップに合わせたら、そのカップのコースを並べて、風景を順番に見せる
      if (shots.dataset.cup !== c.id) {
        this.cup = shots.dataset.cup = c.id;
        cards = c.courses.map(([id, label], i) => (whole ? shot('div.shot', id, label, {})
          : shot('button.shot', id, courseReady(id) ? label : 'じゅんび中', { disabled: !courseReady(id), onpointerdown: touch, onfocus: () => pick(i), onclick: () => { const ok = sure(id); pick(i); if (ok) choose(id); } })));
        cards.forEach((el) => { el.dataset.hover = 150; });
        shots.replaceChildren(...cards);
        row.current = cups[CUPS.indexOf(c)];
        cups.forEach((b) => b.classList.toggle('on', b === row.current));
        at = 0; picked = false; go.disabled = !whole;
      }
      if (picked) return;                                              // 選んだコースを見ている間は、写真を送らない
      show(at);
      this.ui.scenery.every(3800, () => show((at + 1) % cards.length));
    };
    const cups = CUPS.map((c) => h('button.cup', {
      disabled: !whole && !c.courses.some(([id]) => courseReady(id)),
      onpointerdown: (e) => { touch(e); fresh = this.cup !== c.id; }, onfocus: () => look(c),
      onclick: () => { const byHand = finger, ok = sure(c.id) && !fresh; fresh = false; look(c); if (whole) { if (ok) decide(); } else if (!byHand) cards.find((b) => !b.disabled).focus(); },
    }, h('span.icon', {}, cupArt(c.id)), h('b', {}, c.name), whole && !online && h('span.won', { html: trophySvg(save.trophy(this.classId, c.id)) })));
    cups.forEach((b) => { b.dataset.hover = 'no'; });
    const row = h('div.row', {}, cups), mine = cups[CUPS.findIndex((c) => c.id === this.cup)], first = mine.disabled ? cups.find((b) => !b.disabled) : mine;
    this.ui.open('cups', { sub: this._sub(), title: whole ? 'カップをえらぶ' : `コースをえらぶ${this.mode === 'vs' ? `  ${(this.gp?.round ?? 0) + 1} / ${CONFIG.race.vsRaces}` : ''}`, back: () => (online ? this.online.room() : going ? this._quitVs() : this.carSelect()), focus: first, scenery: true }, row, h('div.pickRow', {}, now, go), shots);
    look(CUPS[cups.indexOf(first)]);
    if (onCourse && !whole) cards[cupOf(this.cup).courses.findIndex(([id]) => id === this.course)]?.focus();
  }

  /** VSレースの途中で「もどる」を押したとき。ポイントが消えるので、たしかめる */
  _quitVs() {
    const on = () => this.cupSelect(true, true);
    this.ui.open('list online', { art: true, title: 'VSレースをやめる', back: on }, h('div.guest', { role: 'alert' }, h('p', {}, 'ここでやめると、これまでのポイントは消えます。'),
      h('button.go', { onclick: on }, 'つづける'), h('button', { onclick: () => { this.gp = null; this.carSelect(); } }, 'やめる')));
  }

  // ---------- レース ----------
  /** this.gp = 合計ポイントの途中経過。グランプリとVSレース(vs: true)で使う */
  startCup() {
    this.gp = { round: 0, points: [], order: null };
    this.play();
  }

  play() {
    const solo = this.mode === 'time';
    this.rivals ||= CONFIG.cars.map((c) => c.id).filter((id) => id !== this.car).sort(() => Math.random() - 0.5).slice(0, CONFIG.cpu.count);
    if (this.mode === 'vs') this.gp ||= { vs: true, round: 0, points: [], order: null };
    const cup = cupOf(this.cup), course = this.gp && !this.gp.vs ? cup.courses[this.gp.round][0] : this.course;
    this.course = course;
    const best = solo ? save.best(this.classId, timeId(course)) : null;
    this.app.race({
      def: courseDef(course, this.mirror), classId: this.mirror ? '150' : this.classId, cars: solo ? [this.car] : [this.car, ...this.rivals],
      options: { solo, grid: this.gp?.order || undefined }, best: solo ? best?.total ?? 0 : null, canRestart: !this.gp, title: courseName(course), photo: photoOf(recordId(course)),
      intro: () => this.ui.open('intro', { wait: 0.3 }, h('button.skip', { onclick: () => this.app.skipIntro(), ariaLabel: 'スキップ' }),
        h('div.banner', {}, h('span.map', { html: mapSvg(courseDef(course, this.mirror)) }), h('div', {}, h('small', {}, this.gp ? `${this.gp.vs ? MODES.vs.name : cup.name}  ${this.gp.round + 1} / ${this._rounds}` : MODES[this.mode].name), h('b', {}, courseName(course)), h('small', {}, `${CLASSES[this.classId].name}${courseReady(course) ? '' : ' ・ じゅんび中のため、そよかぜ岬サーキットを走ります'}`)))),
    });
  }

  get _rounds() { return this.gp.vs ? CONFIG.race.vsRaces : cupOf(this.cup).courses.length; }

  /** 続けられなくなったとき。知らせて、選びなおせる所へ戻る */
  trouble(text) {
    if (this.mode === 'online' && this.online.link) { this.online.leave(text); return; }
    this.app.menu('title');
    this.gp = null;
    this.ui.open('list online', { art: true, title: 'お知らせ', back: () => this.modeSelect() }, h('div.guest', { role: 'alert' }, h('p', {}, text), h('button.go', { onclick: () => this.modeSelect() }, 'モードをえらぶ')));
  }

  /** やめて、選ぶ画面へ戻る */
  leave() { if (this.mode === 'online') this.online.leave(); else this.cupSelect(true); }

  // ---------- レース後 ----------
  _table(rows, last) {
    return h('table', {}, rows.map((r) => {
      const tr = h(`tr${r.isPlayer ? '.me' : ''}`, {});
      tr.insertCell().append(h('b', {}, r.rank), '位');
      tr.insertCell().append(thumb(r.car));
      tr.insertCell().textContent = r.name;
      for (const text of last(r)) tr.insertCell().textContent = text;
      return tr;
    }));
  }

  finished(race) {
    if (this.mode === 'online') { this.online.finished(race); return; }
    if (this.mode === 'time') return this._timeResult(race);
    const rows = race.results(), me = rows.find((r) => r.isPlayer);
    this.ui.open('result', { wait: 0.6 }, h('div.card', {}, h('h2', {}, me.rank === 1 ? '1位でゴール!' : `${me.rank}位でゴール`), this._table(rows, (r) => [formatTime(r.time), `+${r.points}`]), h('div.buttons', {}, h('button.go', { onclick: () => this._standings(rows) }, 'つぎへ'))));
  }

  /** 総合の順位表。前のレースまで(G.points, G.order)の順番から、新しい順番へ並べ替わる。foot(新しい順番) はその下に出すもの */
  _board(rows, G, heading, foot) {
    const n = rows.length, old = [...rows].sort((a, b) => (G.points[b.index] || 0) - (G.points[a.index] || 0) || (G.order ? G.order.indexOf(a.index) - G.order.indexOf(b.index) : a.rank - b.rank));
    const total = new Map(rows.map((r) => [r, (G.points[r.index] || 0) + r.points])), now = [...rows].sort((a, b) => total.get(b) - total.get(a) || a.rank - b.rank);
    const cells = new Map();
    const list = h('div.board', { style: `--n:${n}` }, old.map((r, i) => {
      const sum = h('strong', {}, G.points[r.index] || 0), place = h('b', {}, i + 1);
      const el = h(`div${r.isPlayer ? '.me' : ''}`, { style: `--i:${i}` }, place, thumb(r.car), h('span', {}, r.name), h('em', {}, `+${r.points}`), sum);
      cells.set(r, { el, sum, place });
      return el;
    }));
    this.ui.open('standings', { wait: 0.6 }, h('div.card', {}, h('h2', {}, heading), list, foot(now)));
    setTimeout(() => now.forEach((r, i) => { const c = cells.get(r); c.el.style.setProperty('--i', i); c.sum.textContent = total.get(r); c.place.textContent = i + 1; c.el.classList.add('done'); }), 900);
    for (const r of rows) G.points[r.index] = total.get(r);
    G.order = now.map((r) => r.index);
  }

  _standings(rows) {
    const G = this.gp, all = this._rounds, done = ++G.round >= all, go = done ? '表彰式へ' : G.vs ? 'つぎのコースをえらぶ' : 'つぎのコースへ';
    this._board(rows, G, `総合順位  ${G.round} / ${all}`, (now) => h('div.buttons', {}, h('button.go', { onclick: () => (done ? this._podium(now) : G.vs ? this.cupSelect(true, true) : this.play()) }, go)));
  }

  async _podium(rows) {
    if (!this.gp) return;                                          // 続けて2回押された
    const rank = rows.findIndex((r) => r.isPlayer) + 1, cup = cupOf(this.cup), had = save.mirrorOpen, { vs, points } = this.gp;
    const better = !vs && save.addTrophy(this.classId, this.cup, rank), opened = !had && save.mirrorOpen;
    this.gp = null; this.rivals = null;
    this.ui.close();
    this.app.look('podium');
    await this.app.showroom.podium(rows.map((r) => r.car), rank, !vs);
    this.ui.open('podium', { wait: 1.2 },
      h('div.praise', {}, h('small', {}, `${vs ? MODES.vs.name : cup.name} ${CLASSES[this.classId].name}`), h(`b.rich.${['gold', 'silver', 'bronze'][rank - 1] || 'blue'}`, { 'data-t': rank === 1 ? '総合優勝!' : `総合${rank}位` }, rank === 1 ? '総合優勝!' : `総合${rank}位`),
        h('span', {}, vs ? `合計 ${points[rows[rank - 1].index]}ポイント` : rank <= 3 ? `${MEDAL[rank]}のトロフィーを手に入れた!${better ? '' : '(前の記録もそのまま)'}` : '3位以内でトロフィーがもらえます')),
      opened && h('div.unlock', {}, 'ミラーがえらべるようになりました!'),
      h('div.buttons', {}, h('button.go', { onclick: () => this.cupSelect(vs) }, vs ? 'もう一度あそぶ' : 'つぎへ'), vs && h('button', { onclick: () => this.title() }, 'タイトルへ')));
  }

  _timeResult(race) {
    const laps = race.player.laps.lapTimes, total = race.player.finishTime, lap = Math.min(...laps), id = timeId(this.course);
    const old = save.best(this.classId, id), fresh = save.addTime(this.classId, id, total, lap);
    const diff = old ? total - old.total : 0;
    this.ui.open('result', { wait: 0.6 }, h('div.card.time', {}, h('h2', {}, fresh.total ? '新記録!' : 'ゴール!'), h('strong', {}, formatTime(total)),
      h('p', {}, old ? `これまでのベスト ${formatTime(old.total)}(${diff < 0 ? '−' : '+'}${Math.abs(diff).toFixed(3)}秒)` : 'はじめての記録です'),
      h('ul', {}, laps.map((t, i) => h(`li${t === lap ? '.best' : ''}`, {}, `LAP ${i + 1}   ${formatTime(t)}${t === lap && fresh.lap ? '  最速ラップ更新!' : ''}`))),
      h('div.buttons', {}, h('button.go', { onclick: () => this.app.restart() }, 'もう一度走る'), h('button', { onclick: () => this.cupSelect(true) }, 'コースをえらぶ'), h('button', { onclick: () => this.title() }, 'タイトルへ'))));
  }
}
