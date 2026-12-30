// 起動と毎フレームの処理。画面の流れは flow.js、レース場は stage.js。
import { PCFShadowMap, Vector3, WebGLRenderer } from 'three';
import { CONFIG } from './config.js';
import { audio } from './audio.js';
import { COURSES, courseDef } from './courses/index.js';
import { Input } from './input.js';
import { ChaseCamera, IntroCamera } from './camera.js';
import { formatTime } from './race.js';
import { Hud } from './hud.js';
import { ITEM_FILES, loadItemModels, remakeShine } from './itemModels.js';
import { loading } from './loading.js';
import { FINE, preloadCar } from './models.js';
import { makeIcons } from './itemsView.js';
import { BUILD, Stage } from './stage.js';
import { LOD } from './trackMesh.js';
import { Showroom } from './showroom.js';
import { Ui, h, volumeButtons } from './ui.js';
import { Flow } from './flow.js';
import { runModelViewer, runThumbs } from './debug.js';
import { allowInstall } from './install.js';
import { autoFullscreen } from './fullscreen.js';
import { keepScale } from './zoom.js';
import { startTuning } from './tune.js';
import { THEMES } from './themes.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const G = CONFIG.graphics, STEP = CONFIG.physics.step;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot() {
  keepScale();
  const debug = params.get('debug');
  const renderer = new WebGLRenderer({ canvas: $('view'), antialias: G.antialias, powerPreference: 'high-performance', alpha: debug === 'thumbs' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  if (debug === 'models' || debug === 'thumbs') {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    document.body.classList.add('viewer');
    return (debug === 'models' ? runModelViewer : runThumbs)(renderer, () => $('loading').classList.add('done'));
  }

  // URLで車などを指定すると、メニューを飛ばしてすぐ走る: ?car=motorbike&cc=150&course=soyokaze&cpu=3
  const free = ['car', 'cc', 'course', 'cpu', 'mirror'].some((k) => params.has(k)) || (debug !== null && debug !== 'menu');
  const pick = (table, key, fallback) => (Object.hasOwn(table, key ?? '') ? key : fallback);
  const some = (list, n) => list.map((c) => c.id).sort(() => Math.random() - 0.5).slice(0, n);
  let firstCars;                                               // 最初に走る車。メニューから始めるときは、まだ要らない
  if (free) {
    const car = pick(Object.fromEntries(CONFIG.cars.map((c) => [c.id, c])), params.get('car'), CONFIG.race.defaultCar);
    const count = Math.max(0, Math.min(CONFIG.cars.length - 1, Number(params.get('cpu') ?? CONFIG.cpu.count) || 0));
    firstCars = [car, ...some(CONFIG.cars.filter((c) => c.id !== car), count)];
  } else firstCars = [];

  // アイテムと車を同時に取りに行く
  const WARM = 2;                                              // 描画の準備の段数
  let ready = firstCars.length;                                // 起動時に数え終わっている車の数
  loading.start(ITEM_FILES + ready + (free ? BUILD + WARM : 0));
  const fonts = Promise.all(['Game Title', 'Game Text'].map((f) => document.fonts.load(`900 20px "${f}"`, 'GOゴ1'))).catch(() => {});
  await Promise.all([Promise.race([fonts, wait(4000)]), loadItemModels(renderer, () => loading.tick()), ...firstCars.map((id) => preloadCar(id, FINE).then(() => loading.tick()))]);
  autoFullscreen();
  const input = new Input(), chase = new ChaseCamera(), hud = new Hud(makeIcons(renderer)), ui = new Ui(), showroom = new Showroom();
  const camera = chase.camera, introCamera = new IntroCamera(camera);

  // where: いま画面に映しているもの。menu=絵だけのメニュー、show=展示室と表彰台、intro=コース紹介、race=レース
  let where = '', stage = null, race = null, setup = null, paused = false, overTimer = 0, busy = false, acc = 0, time = 0, loadId = 0;
  let net = null;                                               // オンライン対戦の同期。1人で遊ぶときは null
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
    const id = ++loadId;                                       // 前の読み込みが残っていても、後から割り込ませない
    if (stage?.same(def, classId, cars, fine)) return true;
    const next = await Stage.load(def, classId, cars, (n) => loading.tick(ready-- > 0 ? 0 : n), fine);
    if (id !== loadId) { next.dispose(); return false; }        // 待っている間に別の画面へ進んだ
    const old = stage;
    stage = next;
    old?.dispose();
    Object.assign(game, { stage, track: stage.track, scene: stage.scene, karts: stage.karts, kart: stage.karts[0], views: stage.views, view: stage.views[0] });
    stage.start({ demo: true });
    stage.views.forEach((v) => v.update(0, 1, 0));
    stage.warm(renderer, camera);
    await loading.tick(WARM);
    return true;
  }
  /** 読み込み画面で隠す。出そろってから重い処理を始める */
  async function cover(cars, title, car, photo) {
    busy = true;
    loading.start(cars + BUILD + WARM, { title, car, photo });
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
    /** メニュー画面。後ろは絵と写真だけで、3Dは描かない。曲は、マシンを選ぶ前が title、選ぶ所からが menu */
    menu(song = 'menu') {
      net = null;
      audio.music(song);
      if (where === 'menu') return;
      enter('menu');
    },
    /** レースを始める。setup = { def, classId, cars, options, best, intro, canRestart } */
    async race(s) {
      try { await go(s); } catch (e) {                         // 読み込み中で止まったままにしない
        console.error(e);
        if (setup === s) trouble('読み込みに失敗しました。もう一度お試しください');
      }
    },
    look(kind) { enter('show'); audio.music(kind === 'podium' ? 'podium' : 'menu'); },
    skipIntro() {
      if (where !== 'intro') return;
      introCamera.end();
      audio.music(null);
      ui.close();
      enter('race');
      hud.setTrack(stage.track, setup.best);
      chase.reset(stage.views[0]);
      if (net?.over) flow.online.late();                       // 読み込んでいる間に、レースが終わっていた
    },
    restart,
  };
  /** 続けられないことが起きたとき。知らせて、選ぶ画面へ戻る */
  function trouble(text) {
    loadId++; paused = false;
    $('pause').hidden = true;
    uncover();
    if (free) { location.search = ''; return; }
    flow.trouble(text);
  }
  async function go(s) {
    setup = s;
    const mine = (net = s.net || null);
    const left = () => {                                     // 待っている間に部屋を出た
      if (mine === net && !mine?.closed) return false;
      if (!net || mine === net) uncover();
      return true;
    };
    ui.close();
    enter('intro');
    audio.music(null);
    await cover(s.cars.length, s.title, s.cars[0], s.photo);
    if (left()) return;
    audio.prepare(THEMES[s.def.theme].song);
    if (!await build(s.def, s.classId, s.cars, FINE) || left()) return;
    begin(s.options);
    hud.setTrack(stage.track, s.best);
    document.body.classList.toggle('solo', !!s.options.solo);
    if (mine) {                                              // 全員の準備ができるのを待つ
      $('loadTip').textContent = 'みんなの準備ができるのを待っています…';
      mine.loaded();
      await mine.ready;
      if (left()) return;
    }
    introCamera.start(stage);
    audio.music('intro');
    s.intro();
    uncover();
  }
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
    paused = v && !net;                                         // 対戦中は、開いても止まらない
    if (!net) audio.pause(v);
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
  document.addEventListener('visibilitychange', () => { 
    if (document.hidden && canPause() && !net) setPaused(true);
    ticker?.terminate();
    ticker = document.hidden && net ? new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)'], { type: 'text/javascript' }))) : null;
    if (ticker) ticker.onmessage = tick; else hud.iris(false);
  });
  // 対戦中は、画面を隠していても進める。隠れたページのタイマーは遅くなるので、別の場所(Worker)で時を刻む
  let ticker = null;
  const tick = () => {
    if (!document.hidden || !net || busy || !race) return;
    if (where === 'intro' && net.clock() >= 0) app.skipIntro();
    if (where !== 'race') return;
    advance(input.poll());
    for (const k of stage.karts) k.events.length = 0;
    race.items.events.length = 0;
  };
  /** 対戦のレースを、全員でそろえた時計の所まで進める */
  function advance(state) {
    const to = net.clock();
    for (let n = 0; race.time + STEP <= to && n < 240; n++) stepOnce(state);
    acc = Math.min(STEP, Math.max(0, to - race.time));
    net.flush();
  }

  // ---------- 画面サイズと自動画質 ----------
  let ratio = Math.min(devicePixelRatio || 1, G.maxPixelRatio);
  const resize = () => {
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  // スマホでは、別のアプリを使っている間に、描いたものが端末に消されることがある。戻ってきたら、映り込みと影を作り直す
  $('view').addEventListener('webglcontextrestored', () => setTimeout(() => {
    remakeShine(renderer, [stage?.scene, showroom.scene]);
    renderer.shadowMap.needsUpdate = true;
  }));
  resize();
  let frames = 0, span = 0, before = null, hold = 0, slow = 0, fine = 0, tries = 2;    // before = 解像度を下げる前の状態、slow = 遅い状態が続いた回数
  const watchFps = (dt) => {
    if (dt > 0.7) return;                      // タブ切り替えなどは無視
    frames++; span += dt;
    if (span < 2) return;
    const fps = frames / span;
    game.fps = fps;
    if (hold > 0) hold--;
    // 解像度を下げても速くならないなら、原因は別にある。ぼやけるだけ損なので戻し、しばらく触らない
    else if (before && fps < before.fps * 1.05) { ratio = before.ratio; before = null; hold = 20; slow = 0; resize(); }
    // ぼやけさせる前に、まず飾りの細かさを下げる
    else if (fps < G.lowerFps && LOD.level > 0) { if (++slow > 1 || fps < 38) { LOD.level--; slow = 0; } }
    else if (fps < G.lowerFps && ratio > G.minPixelRatio) { before = { fps, ratio }; ratio = Math.max(G.minPixelRatio, ratio * (fps < 38 ? 0.72 : 0.85)); resize(); }
    else {
      before = null; slow = 0;
      // 一時的に重かっただけなら、飾りの細かさを戻す。戻してまた重くなる端末では、くり返さない
      fine = fps > G.targetFps ? fine + 1 : 0;
      if (fine > 8 && LOD.level < 2 && tries > 0) { LOD.level++; tries--; fine = 0; }
    }
    frames = span = 0;
  };

  // ---------- 毎フレーム ----------
  const MESSAGES = {
    3: ['3', 'count fire'], 2: ['2', 'count gold'], 1: ['1', 'count leaf'], go: ['GO!', 'gold'], rocket: ['ロケットスタート!', 'fire small'], stall: ['エンスト!', 'silver small'],
    lap: () => [`LAP ${race.player.laps.lap}`], final: ['FINAL LAP!', 'fire'], finish: ['GOAL!', 'gold'],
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

  const tagSpot = new Vector3();
  let last = performance.now(), broken = 0;
  /** 1コマの失敗でゲームを止めない。続くときは、選ぶ画面へ戻る */
  function safeFrame(now) {
    try { frame(now); broken = 0; } catch (e) {
      if (broken++ < 3) console.error(e);
      if (broken === 60) trouble('うまく動かなくなったため、レースを中止しました');
    }
  }
  function frame(now) {
    const real = (now - last) / 1000;
    last = now;
    const dt = Math.min(real, 0.1), aspect = innerWidth / innerHeight;
    if (busy) { input.poll(); input.endFrame(); return; }
    watchFps(real);
    input.starting = where === 'race' && race.phase === 'count';
    input.hanging = where === 'race' && race.phase === 'race' && game.kart.hanging;
    document.body.classList.toggle('starting', input.starting || input.hanging);
    const state = input.poll();
    if (input.pressed('pause') && canPause()) setPaused($('pause').hidden);
    else ui.handle(input.menu, () => setPaused(false));
    input.endFrame();
    if (busy) return;

    if (where === 'show') {
      showroom.update(dt, innerWidth, innerHeight);
      renderer.render(showroom.scene, showroom.camera);
      return;
    }
    if (where === 'menu' || !stage || !race) return;
    if (!paused) {
      time += dt;
      if (where === 'race' && net) advance(state);
      else if (where !== 'intro') { acc += dt; while (acc >= STEP) { stepOnce(state); acc -= STEP; } }
      const kart = game.kart, racing = where === 'race';
      if (racing) { effects(); audio.frame(race); }
      stage.update(dt, acc / STEP, time, STEP, camera, renderer.domElement.height, aspect, racing ? (kart.boost > 0 ? 1 : Math.min(0.45, kart.slipping * 0.45)) : 0);
      race.items.events.length = 0;
      if (stage.party.popped) audio.sfx('firework');
      if (stage.splashed && racing) audio.sfx('splash');
      if (racing) { chase.rear = !!state.rear; chase.holding = race.items.shots.some((s) => s.held && s.owner === race.player); chase.update(dt, stage.views[0], time); input.grip(race.items.grip(race.player)); hud.update(race); if (overTimer > 0 && (overTimer -= dt) <= 0) finished(); }
      else if (net) { introCamera.update(dt); if (net.clock() >= 0) app.skipIntro(); }
      else if (introCamera.update(dt)) app.skipIntro();
    }
    renderer.render(stage.scene, camera);
    if (net) flow.online.names(camera, stage.views, tagSpot);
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
  } else {
    const room = params.get('room');                             // さそうリンクから来た
    if (/^\d{6}$/.test(room || '')) { flow.mode = 'online'; flow.online.invited(room); }
    else {
      audio.prepare();
      audio.music('title');                                      // 音を出せるようになったら、押すのを待つ画面でも流れる
      if (!await audio.ready()) {                                // 一度操作されるまで音を出せないので、ここで押してもらう
        loading.ask('画面をタップするか、キーを押してスタート');
        await firstPress();
      }
      input.poll(); input.endFrame();                            // その1回で、タイトルまで進んでしまわないように
      flow.title();
    }
    loading.finish();
  }
  renderer.setAnimationLoop(safeFrame);
  allowInstall();
  if (free) audio.prepare(THEMES[stage.def.theme].song);
}

/** 画面、キー、ゲームパッドのどれかが押されるまで待つ */
function firstPress() {
  return new Promise((done) => {
    const pad = setInterval(() => { if ([...(navigator.getGamepads?.() || [])].some((g) => g?.buttons.some((b) => b.pressed))) end(); }, 50);
    const end = () => { clearInterval(pad); for (const e of ['pointerup', 'keydown']) removeEventListener(e, end); setTimeout(done, 30); };
    for (const e of ['pointerup', 'keydown']) addEventListener(e, end);
  });
}

boot().catch((e) => {
  console.error(e);
  $('loading').classList.remove('done');
  $('loading').textContent = '起動できませんでした。ブラウザを新しくして、もう一度お試しください。';
});
