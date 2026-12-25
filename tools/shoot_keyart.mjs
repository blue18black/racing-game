// タイトルと読み込み画面の絵(img/key/)の元になる3層を、ゲームの3Dモデルから撮る。
// 使い方は shoot_courses.mjs と同じ。 node shoot_keyart.mjs <保存先>
// 出力: scene.png(風景)、back_w/back_b.png と front_w/front_b.png(車だけを白と黒の背景で撮ったもの)。このあと make_keyart.py で仕上げる
import puppeteer from 'puppeteer-core';

const out = process.argv[2], sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// x=左右 y=高さ z=奥行き(手前がプラス) yaw=向き(0でこちら向き) roll=傾き pitch=前上がり
const FRONT = [
  { id: 'racing-car', x: -1.75, y: 0, z: 2.35, yaw: 0.5, roll: 0.05, pitch: 0 },
  { id: 'retro-car', x: 2.0, y: 0.3, z: 2.0, yaw: -0.55, roll: -0.14, pitch: -0.1 },
];
const BACK = [
  { id: 'motorbike', x: 0.05, y: 0.25, z: 0.6, yaw: 0.2, roll: 0.26, pitch: -0.3 },
  { id: 'robot', x: -4.1, y: 0.95, z: -1.6, yaw: 0.5, roll: 0, pitch: 0 },
  { id: 'big-truck', x: 6.0, y: 0, z: -1.6, yaw: -0.65, roll: 0.05, pitch: 0 },
  { id: 'baby-car', x: 0.95, y: 0.7, z: -0.4, yaw: -0.2, roll: 0.16, pitch: -0.2 },
  { id: 'flying-cloud', x: -4.0, y: 3.5, z: -1.3, yaw: 0.45, roll: 0.2, pitch: 0 },
  { id: 'magic-carpet', x: 4.0, y: 3.6, z: -1.2, yaw: -0.6, roll: -0.25, pitch: 0.42 },
  { id: 'police-car', x: 1.5, y: 0, z: -4.6, yaw: -0.2, roll: 0, pitch: 0 },
  { id: 'offroad-car', x: -1.55, y: 0.6, z: -3.4, yaw: 0.25, roll: 0.1, pitch: -0.14 },
];
// 撮る場所。コースと、コースの長さに対する位置
const COURSE = process.env.COURSE || 'soyokaze', AT = Number(process.env.AT || 0.42);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log(e.message));
await page.setViewport({ width: 2560, height: 1440 });
await page.goto(`${process.env.GAME_URL || 'http://localhost:8000/'}?debug=menu`);
await page.waitForSelector('#loading.done', { timeout: 60000 });
await page.addStyleTag({ content: '#menu,#hud,#touch,#iris,#hudButtons,#loading,#scenery{display:none!important}' });
await page.evaluate(async (FRONT, BACK, COURSE, AT) => {
  const { courseDef } = await import('./js/courses/index.js'), { loadCar } = await import('./js/models.js');
  await game.flow.app.race({ def: courseDef(COURSE), classId: '100', cars: ['racing-car'], options: { solo: true }, best: null, title: '', intro: () => {}, canRestart: true });
  const S = game.scene, t = game.track, { Box3, Vector3, Group, Color, Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture } = await import('three');
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g2 = cv.getContext('2d'), gr = g2.createRadialGradient(64, 64, 8, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,.8)'); gr.addColorStop(0.55, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
  const shade = new MeshBasicMaterial({ map: new CanvasTexture(cv), transparent: true, depthWrite: false, fog: false });
  const build = async (list) => {
    const g = new Group();
    for (const c of list) {
      const car = await loadCar(c.id, true), h = new Group(), r = new Group();
      r.rotation.order = 'YXZ'; r.rotation.set(c.pitch, c.yaw, c.roll); r.position.set(c.x, c.y, c.z); h.add(r); g.add(h);
      if (c.y < 1) {                                       // 足元の影
        const size = new Box3().setFromObject(car.root).getSize(new Vector3()), m = new Mesh(new PlaneGeometry(size.x * 1.7, size.z * 1.45), shade); m.rotation.set(-Math.PI / 2, 0, c.yaw); m.position.set(c.x, 0.03, c.z); h.add(m);
      }
      r.add(car.root);
    }
    return g;
  };
  const front = await build(FRONT), back = await build(BACK), all = new Group(); all.add(front, back);
  const at = t.pointAt(t.length * AT, 0); all.position.set(at.x, at.y, at.z); all.rotation.y = at.yaw; S.add(all); all.updateMatrixWorld(true);
  const R = game.renderer, draw = R.render.bind(R), cam = game.chase.camera, sky = S.background;
  window.pose = { eye: [0.2, 0.62, 6.1], look: [0, 1.5, -4], fov: 62, tilt: 0.09 };
  window.layer = 'scene';
  R.render = (scene, c) => {
    if (scene !== S || c !== cam) return draw(scene, c);
    const P = window.pose, V = all.position.clone();
    cam.up.set(Math.sin(P.tilt), Math.cos(P.tilt), 0).applyQuaternion(all.quaternion);
    cam.position.copy(all.localToWorld(V.set(...P.eye))); cam.lookAt(all.localToWorld(V.clone().set(...P.look))); cam.fov = P.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const L = window.layer, cars = L !== 'scene', hidden = [];
    for (const o of S.children) if (!o.isLight && o !== all && o.visible) {
      if (cars) { o.traverse((m) => { if ((m.isMesh || m.isPoints || m.isLine) && m.visible) { m.visible = false; hidden.push(m); } }); } else if (game.karts.length && o.isGroup && o === game.views[0].group) { o.visible = false; hidden.push(o); }
    }
    all.visible = cars; front.visible = L.startsWith('front'); back.visible = L.startsWith('back');
    const fog = [S.fog.near, S.fog.far]; S.fog.near = 200; S.fog.far = 900;
    S.background = cars ? new Color(L.endsWith('_w') ? 0xffffff : 0x000000) : sky;
    draw(S, cam);
    [S.fog.near, S.fog.far] = fog; S.background = sky; for (const o of hidden) o.visible = true;
    cam.up.set(0, 1, 0);
  };
}, FRONT, BACK, COURSE, AT);
for (const layer of ['scene', 'back_w', 'back_b', 'front_w', 'front_b']) {
  await page.evaluate((l) => { window.layer = l; }, layer);
  await sleep(350);
  await page.screenshot({ path: `${out}/${layer}.png` });
}
await browser.close();
