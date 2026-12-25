// コースの風景写真(img/courses/)を撮り直す。カップ・コース選択と読み込み画面で使う。
// 使い方: ゲームを http://localhost:8000/ で開ける状態にして、
//   npm install puppeteer-core   (このリポジトリの外のフォルダで。NODE_PATH では読めないので、そこへこのファイルを写して実行する)
//   node shoot_courses.mjs <保存先> [コースid ...]
// 環境変数: GAME_URL(ゲームの場所)、CHROME(Chrome の場所)
// ステージや車の形を変えたら、撮り直すこと。写真なので、ひとりでには新しくならない
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';

// 撮る場所。コースを16等分した何番目から撮るか。偶数は右側、奇数は左側。4で割った余りが2と3なら、向かってくる車を撮る
const SPOTS = { soyokaze: 14, kamome: 11, yuyake: 10, saboten: 1, konayuki: 3, neon: 5, fusha: 4, maguma: 1, todai: 1, iseki: 0, aurora: 6, kumo: 7, highway: 2, coaster: 6, yogan: 3, tenku: 2 };
const CARS = ['racing-car', 'retro-car', 'offroad-car', 'big-truck', 'motorbike', 'police-car', 'robot', 'scooter'];
const [out, ...only] = process.argv.slice(2), sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
await page.goto(`${process.env.GAME_URL || 'http://localhost:8000/'}?debug=menu`);
await page.waitForSelector('#loading.ask, #loading.done', { timeout: 60000 });
if (await page.$('#loading.ask')) await page.mouse.click(300, 200);
await page.waitForFunction(() => window.game?.flow && document.querySelector('#loading.done'), { timeout: 60000 });
await page.addStyleTag({ content: '#menu,#hud,#touch,#iris,#hudButtons,#loading{display:none!important}' });
for (const id of only.length ? only : Object.keys(SPOTS)) {
  await page.evaluate(async (id, cars) => {
    const { courseDef } = await import('./js/courses/index.js');
    game.flow.app.race({ def: courseDef(id), classId: '100', cars, options: {}, best: null, title: '', intro: () => {}, canRestart: true });
  }, id, CARS);
  await page.waitForFunction(() => game.where === 'intro' && document.querySelector('#loading.done'), { timeout: 60000 });
  await page.evaluate((i) => {
    const t = game.track, c = game.chase.camera, R = game.renderer, s = t.length * (i + 0.5) / 16, side = i % 2 ? 1 : -1, dir = i % 4 < 2 ? 1 : -1;
    window.draw ||= R.render.bind(R);
    const a = t.pointAt(s, side * (t.hw[0] + 7)), q = t.pointAt(s + dir * 52, side * t.hw[0] * 0.2);
    game.karts.forEach((k, n) => {
      const m = t.pointAt(s + dir * (20 + n * 6.5), ((n * 37 % 5) / 2 - 1) * t.hw[0] * 0.55);
      Object.assign(k, { x: m.x, y: m.y, z: m.z, yaw: m.yaw, speed: 20, grounded: true });
      k.savePrev(); t.locate(k.x, k.z, m.i, k.loc);
    });
    // 遠くの物まで、いちばん細かい形にする。影も、写る所だけに集めてくっきりさせる
    const w = game.stage.world, update = w.update;
    w.update = (time) => { update(time); w.setDetail(null); };
    w.root.traverse((o) => { if (o.isMesh) o.visible = true; });
    w.root.traverse((o) => {
      if (!o.isDirectionalLight || !o.castShadow) return;
      const d = o.position.clone().sub(o.target.position), m = t.pointAt(s + dir * 45, 0), v = o.shadow.camera;
      o.target.position.set(m.x, m.y, m.z); o.position.copy(o.target.position).add(d);
      for (const x of [o, o.target]) { x.updateMatrix(); x.updateMatrixWorld(true); }
      Object.assign(v, { left: -130, right: 130, top: 130, bottom: -130 }); v.updateProjectionMatrix(); R.shadowMap.needsUpdate = true;
    });
    R.render = (scene, cam) => {
      if (cam === c) {
        c.position.set(a.x, Math.max(a.y, q.y) + 9.5, a.z); c.lookAt(q.x, q.y + 4.5, q.z); c.fov = 46; c.updateProjectionMatrix(); c.updateMatrixWorld();
        scene.fog.near = Math.max(scene.fog.near, 120); scene.fog.far = Math.max(scene.fog.far, 420);
      }
      window.draw(scene, cam);
    };
  }, SPOTS[id] ?? 1);
  await sleep(900);
  // 2倍の大きさで描いてから縮めて、ふちをなめらかにする
  const shots = await page.evaluate(async () => {
    const R = game.renderer, cam = game.chase.camera, res = [];
    R.setPixelRatio(1); R.setSize(5120, 2880, false); cam.aspect = 16 / 9; R.render(game.scene, cam);
    let from = R.domElement;
    for (const [w, h, q] of [[2560, 1440, 0.82], [800, 450, 0.82]]) {
      const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h; x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, w, h);
      res.push(c.toDataURL('image/webp', q).split(',')[1]); from = c;
    }
    dispatchEvent(new Event('resize'));
    return res;
  });
  shots.forEach((d, i) => writeFileSync(`${out}/${id}${i ? '.s' : ''}.webp`, Buffer.from(d, 'base64')));
  console.log(id, shots.map((d) => Math.round(d.length * 0.75 / 1024) + 'KB').join(' '));
  await page.evaluate(() => game.flow.app.skipIntro());
  await sleep(150);
}
await browser.close();
