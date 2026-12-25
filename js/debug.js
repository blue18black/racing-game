// ?debug=models : 全車を並べて、向き・大きさ・接地を確認する画面
import {
  AmbientLight, ArrowHelper, Box3, Box3Helper, Color, DirectionalLight, GridHelper, Group, PerspectiveCamera, Scene, Vector3,
} from 'three';
import { CONFIG } from './config.js';
import { loadItemModels } from './itemModels.js';
import { FINE, loadCar, animateCar } from './models.js';

export async function runModelViewer(renderer, onReady) {
  const scene = new Scene();
  scene.background = new Color(0xbfe6ff);
  const sun = new DirectionalLight(0xffffff, 2.6);
  sun.position.set(3, 6, 5);
  scene.add(new AmbientLight(0xffffff, 1.5), sun);
  scene.add(new GridHelper(60, 60, 0x3b82c4, 0x93c6e8));

  await loadItemModels(renderer);                                  // 映り込みの空を用意する
  const cars = await Promise.all(CONFIG.cars.map((c) => loadCar(c.id)));
  const labels = document.createElement('div');
  labels.id = 'modelLabels';
  document.body.append(labels);
  const items = cars.map((car, i) => {
    const g = new Group();
    g.position.set(((i % 5) - 2) * 5, 0, (Math.floor(i / 5) - 3) * 8);
    g.add(car.root);
    g.add(new ArrowHelper(new Vector3(0, 0, 1), new Vector3(0, 0.05, 0), car.size.z / 2 + 0.9, 0xff3b3b, 0.45, 0.3));
    scene.add(g);
    // 枠 = 当たり判定の大きさと接地面
    const L = car.size.z / 2, W = car.size.x / 2;
    const box = new Box3Helper(new Box3(new Vector3(-W, 0, -L), new Vector3(W, 0.02, L)), 0xff9d00);
    g.add(box);
    const el = document.createElement('div');
    const s = car.size;
    el.innerHTML = `<b></b><br>${car.failed ? '⚠ 読み込み失敗(仮モデル)<br>' : ''}長${s.z.toFixed(2)} 幅${s.x.toFixed(2)} 高${s.y.toFixed(2)}m<br>車輪${car.wheels.length} 操舵${car.steers.length} / yawDeg ${car.cfg.yawDeg}`;
    el.querySelector('b').textContent = `${car.cfg.name} (${car.cfg.id})`;
    labels.append(el);
    return { car, g, el };
  });
  const help = document.createElement('p');
  help.textContent = '赤い矢印が車の正面。オレンジの枠が当たり判定(車体と同じ大きさ)。ドラッグで回転、ホイールで拡大。ずれは config.js の yawDeg / scale / y で直します。';
  labels.append(help);

  const camera = new PerspectiveCamera(40, 1, 0.1, 200);
  let yaw = 0.5, pitch = 0.55, dist = 34;
  const cv = renderer.domElement;
  cv.style.touchAction = 'none';
  cv.addEventListener('pointermove', (e) => { if (e.buttons) { yaw -= e.movementX * 0.008; pitch = Math.max(0.03, Math.min(1.5, pitch + e.movementY * 0.006)); } });
  addEventListener('wheel', (e) => { dist = Math.max(5, Math.min(70, dist * (1 + Math.sign(e.deltaY) * 0.08))); });
  window.modelView = (y, p, d) => { yaw = y; pitch = p; dist = d; };

  const v = new Vector3();
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const d = dist * Math.max(1, 1.5 / camera.aspect);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d + 0.5, Math.cos(yaw) * Math.cos(pitch) * d);
    camera.lookAt(0, 0.5, 0);
    for (const it of items) {
      animateCar(it.car, 2 * dt, Math.sin(now / 700), now / 1000, 0.5 + 0.5 * Math.sin(now / 900), 0, { dt, heading: 0 });
      v.copy(it.g.position).setY(-0.25).project(camera);
      it.el.style.transform = `translate(-50%,0) translate(${((v.x + 1) / 2) * w}px,${((1 - v.y) / 2) * h + 14}px)`;
    }
    renderer.render(scene, camera);
  });
  onReady();
}

/** ?debug=thumbs : マシン選択に並べる小さな絵を作る。右クリックで models/thumbs/ に「車のid.webp」の名前で保存する */
export async function runThumbs(renderer, onReady) {
  const W = 192, H = 144, scene = new Scene(), camera = new PerspectiveCamera(26, W / H, 0.1, 100), sun = new DirectionalLight(0xffffff, 2.4);
  sun.position.set(3, 6, 5);
  scene.add(new AmbientLight(0xffffff, 2), sun);
  await loadItemModels(renderer);
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.setClearColor(0, 0);
  const out = {}, box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;overflow:auto;background:#fff';
  for (const cfg of CONFIG.cars) {
    const car = await loadCar(cfg.id, FINE), g = new Group(), s = car.size;
    g.add(car.root); g.rotation.y = 0.75;
    scene.add(g);
    if (car.rig) for (let i = 0; i < 40; i++) animateCar(car, 0.08, 0, i / 60, 0.6, 0, { dt: 1 / 60, heading: 0.75 });       // 走っている姿で撮る
    const d = Math.max(Math.hypot(s.x, s.z) * 0.95, s.y * 1.35) * (car.rig ? 2.1 : 1.95), y = (s.y + car.hover) / 2;
    camera.position.set(0, y + d * 0.3, d); camera.lookAt(0, y, 0);
    renderer.render(scene, camera);
    const img = new Image();
    img.src = out[cfg.id] = renderer.domElement.toDataURL('image/webp', 0.88);
    img.title = `${cfg.id}.webp`;
    box.append(img);
    scene.remove(g);
  }
  document.body.append(box);
  window.thumbs = out;
  onReady();
}
