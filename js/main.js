// 起動と毎フレームの処理。画面の流れは flow.js、レース場は stage.js。
import { WebGLRenderer } from 'three';
import { CONFIG } from './config.js';
import { audio } from './audio.js';
import { COURSES, courseDef } from './courses/index.js';
import { Input } from './input.js';
import { ChaseCamera, DemoCamera, IntroCamera } from './camera.js';
import { formatTime } from './race.js';
import { Hud } from './hud.js';
import { ITEM_FILES, loadItemModels } from './itemModels.js';
import { loading } from './loading.js';
import { FINE, preloadCar } from './models.js';
import { makeIcons } from './itemsView.js';
import { BUILD, Stage } from './stage.js';
import { Showroom } from './showroom.js';
import { Ui, h, volumeButtons } from './ui.js';
import { Flow } from './flow.js';
import { runModelViewer, runThumbs } from './debug.js';
import { startTuning } from './tune.js';
import { THEMES } from './themes.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const G = CONFIG.graphics, STEP = CONFIG.physics.step;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot() {
  const debug = params.get('debug');
  const renderer = new WebGLRenderer({ canvas: $('view'), antialias: G.antialias, powerPreference: 'high-performance', alpha: debug === 'thumbs' });
  if (debug === 'models' || debug === 'thumbs') {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    document.body.classList.add('viewer');
    return (debug === 'models' ? runModelViewer : runThumbs)(renderer, () => $('loading').classList.add('done'));
  }

  // URLで車などを指定すると、メニューを飛ばしてすぐ走る: ?car=motorbike&cc=150&course=soyokaze&cpu=3
  const free = ['car', 'cc', 'course', 'cpu', 'mirror'].some((k) => params.has(k)) || (debug !== null && debug !== 'menu');
  const pick = (table, key, fallback) => (Object.hasOwn(table, key ?? '') ? key : fallback);
  const some = (list, n) => list.map((c) => c.id).sort(() => Math.random() - 0.5).slice(0, n);
  let firstCars;                                               // 最初に走る車。起動時はデモ走行の8台
  if (free) {
    const car = pick(Object.fromEntries(CONFIG.cars.map((c) => [c.id, c])), params.get('car'), CONFIG.race.defaultCar);
    const count = Math.max(0, Math.min(CONFIG.cars.length - 1, Number(params.get('cpu') ?? CONFIG.cpu.count) || 0));
    firstCars = [car, ...some(CONFIG.cars.filter((c) => c.id !== car), count)];
  } else firstCars = some(CONFIG.cars, CONFIG.cpu.count + 1);

  // アイテムと車を同時に取りに行く
  const WARM = 2;                                              // 描画の準備の段数
  let ready = firstCars.length;                                // 起動時に数え終わっている車の数
  loading.start(ITEM_FILES + ready + BUILD + WARM, { title: 'よみこみ中…' });
  await Promise.all([loadItemModels(renderer, () => loading.tick()), ...firstCars.map((id, i) => preloadCar(id, free && FINE && i === 0).then(() => loading.tick()))]);
  const input = new Input(), chase = new ChaseCamera(), hud = new Hud(makeIcons(renderer)), ui = new Ui(), showroom = new Showroom();
  const camera = chase.camera, demoCamera = new DemoCamera(camera), introCamera = new IntroCamera(camera);

  // where: いま画面に映しているもの。demo=CPUのデモ走行、show=展示室と表彰台、intro=コース紹介、race=レース
  let where = '', stage = null, race = null, setup = null, paused = false, overTimer = 0, busy = false, booted = false, acc = 0, time = 0, loadId = 0;
  const game = { renderer, input, chase, ui, showroom, restart, get where() { return where; } };

  function enter(next) {
    where = next;
    if (next !== 'race') audio.stopRace();
    audio.pause(false);
    document.body.classList.toggle('menu', next !== 'race');
    paused = false; $('pause').hidden = true;
    overTimer = 0; acc = 0;
    hud.iris(false);
  }

  /** 必要ならレース場を作り直す。作っている間は「よみこみ中」を出す */
  async function build(def, classId, cars, fine) {
    if (stage?.same(def, classId, cars, fine)) return true;
    const id = ++loadId;
    const next = await Stage.load(def, classId, cars, (n) => loading.tick(ready-- > 0 ? 0 : n), fine);
    if (id !== loadId) { next.dispose(); return false; }        // 待っている間に別の画面へ進んだ
    stage?.dispose();
    stage = next;
    Object.assign(game, { stage, track: stage.track, scene: stage.scene, karts: stage.karts, kart: stage.karts[0], views: stage.views, view: stage.views[0] });
    stage.start({ demo: true });
    stage.views.forEach((v) => v.update(0, 1, 0));
    stage.warm(renderer, camera);
    await loading.tick(WARM);
    return true;
  }
  /** 読み込み画面で隠す。出そろってから重い処理を始める */
  async function cover(cars, title, car) {
    busy = true;
    if (!booted) { booted = true; return; }                    // 起動時は、もう出ている
    loading.start(cars + BUILD + WARM, { title, car });
    await wait(300);
  }
  const uncover = () => { busy = false; loading.finish(); };
  function begin(options) {
    race = game.race = stage.start(options);
    game.laps = race.player.laps;
    if (!options?.demo) audio.startRace(race.player.kart, THEMES[stage.def.theme].song);
    chase.reset(stage.views[0]);
  }

  // ---------- flow.js から呼ばれる ----------
  const app = {
    ui, showroom,
    async demo() {
      if (where === 'demo') return;
      enter('demo');
      audio.music('menu');
      if (!stage || stage.karts.length <= CONFIG.cpu.count) {
        const all = booted ? some(CONFIG.cars, CONFIG.cpu.count + 1) : firstCars;
        await cover(all.length, 'よみこみ中…', all[0]);
        if (!await build(courseDef(CONFIG.race.defaultCourse), CONFIG.race.defaultClass, all, false)) return;
        uncover();
        if (where !== 'demo') return;
      }
      if (!race?.demo || race !== stage.race) begin({ demo: true });
      demoCamera.left = 0;
    },
    look(kind) { enter('show'); audio.music(kind === 'podium' ? 'podium' : 'menu'); },
    /** レースを始める。setup = { def, classId, cars, options, best, intro, canRestart } */
    async race(s) {
      setup = s;
      ui.close();
      enter('intro');
      audio.music(null);
      await cover(s.cars.length, s.title, s.cars[0]);
      audio.prepare(THEMES[s.def.theme].song);
      if (!await build(s.def, s.classId, s.cars, FINE)) return;
      begin(s.options);
      hud.setTrack(stage.track, s.best);
      document.body.classList.toggle('solo', !!s.options.solo);
      introCamera.start(stage);
      audio.music('intro');
      s.intro();
      uncover();
    },
    skipIntro() {
      if (where !== 'intro') return;
      introCamera.end();
      audio.music(null);
      ui.close();
      enter('race');
      hud.setTrack(stage.track, setup.best);
      chase.reset(stage.views[0]);
    },
    restart,
  };
  const flow = new Flow(app);
  game.flow = flow;

  function restart() {
    ui.close();
    if (setup?.best !== null && setup?.best !== undefined && race?.player.laps.finished) setup.best = Math.min(setup.best || Infinity, race.player.finishTime);
    begin(setup?.options);
    enter('race');
    hud.setTrack(stage.track, setup?.best ?? null);
  }
  function setPaused(v) {
    paused = v;
    audio.pause(v);
    if (v) audio.sfx('pause');
    $('pause').hidden = !v;
    $('restart').hidden = setup?.canRestart === false;
    $('quit').textContent = 'レースをやめる';
    if (v) $('resume').focus(); else document.activeElement?.blur();
  }
  $('volumes').append(...volumeButtons());
  $('resume').onclick = () => setPaused(false);
  $('restart').onclick = restart;
  $('quit').onclick = () => {                                   // 間違えて押しても大丈夫なように、2回押してもらう
    if ($('quit').textContent === 'レースをやめる') { $('quit').textContent = 'もう一度押すとやめます'; return; }
    setPaused(false);
    if (free) location.search = ''; else flow.leave();
  };
  const canPause = () => where === 'race' && !busy && !race.player.laps.finished;
  $('pauseButton').onclick = () => { if (canPause()) setPaused(true); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && canPause()) setPaused(true); });

  // ---------- 画面サイズと自動画質 ----------
  let ratio = Math.min(devicePixelRatio || 1, G.maxPixelRatio);
  const resize = () => {
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();
  let frames = 0, span = 0, before = null, hold = 0;             // before = 解像度を下げる前の状態
  const watchFps = (dt) => {
    if (dt > 0.2) return;                      // タブ切り替えなどは無視
    frames++; span += dt;
    if (span < 2) return;
    const fps = frames / span;
    game.fps = fps;
    if (hold > 0) hold--;
    // 解像度を下げても速くならないなら、原因は別にある。ぼやけるだけ損なので戻し、しばらく触らない
    else if (before && fps < before.fps * 1.05) { ratio = before.ratio; before = null; hold = 20; resize(); }
    else if (fps < G.lowerFps && ratio > G.minPixelRatio) { before = { fps, ratio }; ratio = Math.max(G.minPixelRatio, ratio * 0.85); resize(); }
    else before = null;
    frames = span = 0;
  };

  // ---------- 毎フレーム ----------
  const MESSAGES = {
    3: ['3', 'count'], 2: ['2', 'count'], 1: ['1', 'count'], go: ['GO!', 'go'], rocket: ['ロケットスタート!', 'go small'], stall: ['エンスト!', 'final small'],
    lap: () => [`LAP ${race.player.laps.lap}`], final: ['FINAL LAP!', 'final'], finish: ['GOAL!', 'go'],
  };
  const idle = { accel: false, brake: false, steer: 0, jump: false, jumpPressed: false, item: false, itemPressed: false };
  function stepOnce(state) {
    race.step(STEP, where === 'race' ? state : idle);
    state.jumpPressed = state.itemPressed = false;
    if (where === 'race') for (const m of race.messages) {
      const v = MESSAGES[m];
      hud.message(...(typeof v === 'function' ? v() : v));
      audio.message(m, race);
      if (m === 'finish') { overTimer = CONFIG.race.resultDelay; chase.orbiting = true; stage.party.start(race.player.rank); }
    }
    race.messages.length = 0;
  }

  /** レース中の揺れ、暗転、光 */
  function effects() {
    const { kart, views } = game;
    for (const e of kart.events) {
      if (e.type === 'wall') chase.shake = Math.min(1, e.power / 14);
      if (e.type === 'hit') chase.shake = 1;
      if (e.type === 'rescueStart') hud.iris(true);
      if (e.type === 'rescuePlaced') { hud.iris(false); chase.reset(views[0]); }
    }
    for (const e of race.items.events) if (e.type === 'explode' && Math.hypot(e.x - kart.x, e.z - kart.z) < 45) chase.shake = Math.max(chase.shake, 1.5 * (1 - Math.hypot(e.x - kart.x, e.z - kart.z) / 45));
    if (race.items.events.some((e) => e.type === 'use' && e.id === 'thunder')) hud.flash(race.items.events.some((e) => e.type === 'bolt' && e.player));
  }

  let last = performance.now();
  function frame(now) {
    const real = (now - last) / 1000;
    last = now;
    const dt = Math.min(real, 0.1), aspect = innerWidth / innerHeight;
    if (busy) { input.poll(); input.endFrame(); return; }
    watchFps(real);
    input.starting = where === 'race' && race.phase === 'count';
    document.body.classList.toggle('starting', input.starting);
    const state = input.poll();
    if (input.pressed('pause') && canPause()) setPaused(!paused);
    else ui.handle(input.menu, () => setPaused(false));
    input.endFrame();
    if (busy) return;

    if (where === 'show') {
      showroom.update(dt, innerWidth, innerHeight);
      renderer.render(showroom.scene, showroom.camera);
      return;
    }
    if (!stage || !race) return;
    if (!paused) {
      time += dt;
      if (where !== 'intro') { acc += dt; while (acc >= STEP) { stepOnce(state); acc -= STEP; } }
      const kart = game.kart, racing = where === 'race';
      if (racing) { effects(); audio.frame(race); }
      stage.update(dt, acc / STEP, time, STEP, camera, renderer.domElement.height, aspect, racing ? (kart.boost > 0 ? 1 : Math.min(0.45, kart.slipping * 0.45)) : 0);
      race.items.events.length = 0;
      if (stage.party.popped) audio.sfx('firework');
      if (stage.splashed && racing) audio.sfx('splash');
      if (racing) { chase.update(dt, stage.views[0], time); hud.update(race); if (overTimer > 0 && (overTimer -= dt) <= 0) finished(); }
      else if (where === 'demo') demoCamera.update(dt, stage);
      else if (introCamera.update(dt)) app.skipIntro();
    }
    renderer.render(stage.scene, camera);
  }

  // ---------- 始まり ----------
  function finished() {
    if (!free) return flow.finished(race);
    const rows = race.results(), me = rows.find((r) => r.isPlayer), laps = race.player.laps.lapTimes;
    ui.open('result', { wait: 0.6 }, h('div.card', {}, h('h2', {}, `${me.rank}位でゴール`), flow._table(rows, (r) => [formatTime(r.time)]),
      h('ul', {}, laps.map((t, i) => h('li', {}, `LAP ${i + 1}   ${formatTime(t)}`))),
      h('div.buttons', {}, h('button.go', { onclick: restart }, 'もう一度走る'), h('button', { onclick: () => { location.search = ''; } }, 'タイトルへ'))));
  }
  if (debug !== null) window.game = game;
  if (free) {
    const classId = pick(CONFIG.classes, params.get('cc'), CONFIG.race.defaultClass);
    enter('race');
    await build(courseDef(pick(COURSES, params.get('course'), CONFIG.race.defaultCourse), params.has('mirror')), classId, firstCars, FINE);
    restart();
    if (debug === 'tune') startTuning(stage.karts, classId);
    uncover();
  } else flow.title();
  renderer.setAnimationLoop(frame);
  audio.prepare(free ? THEMES[stage.def.theme].song : null);
}

boot().catch((e) => {
  console.error(e);
  $('loading').classList.remove('done');
  $('loading').textContent = '起動できませんでした。ブラウザを新しくして、もう一度お試しください。';
});
