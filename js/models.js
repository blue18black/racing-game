// 車モデルの読み込みと動き。形は tools/pack_cars.mjs が、一緒に動く部品ごとにまとめてある。
import { AnimationMixer, Box3, BoxGeometry, BufferGeometry, Group, Matrix4, Mesh, MeshLambertMaterial, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { CONFIG } from './config.js';
import { itemMaterial } from './itemModels.js';
import { loadPacked } from './loadModel.js';

const cache = new Map();
const DEG = Math.PI / 180;
const KEEP = 4;                                    // 自分用のくわしいモデルを、いくつまで覚えておくか

const find = (id) => CONFIG.cars.find((c) => c.id === id) || CONFIG.cars[0];

/** くわしいモデルを使うか。指で操作する端末では使わない */
export const FINE = !matchMedia('(pointer: coarse)').matches;

/** ファイルだけ先に取りに行く。fine は自分の車とマシン選択用のくわしい形 */
export function preloadCar(id, fine = false) {
  const cfg = find(id), key = cfg.id + (fine ? '' : '.s');
  if (!cache.has(key)) {
    cache.set(key, loadPacked(`${CONFIG.modelDir}pack/cars/${key}.bin`)
      .then((g) => ({ scene: g.scene, clips: g.animations, failed: false }))
      .catch((e) => {
        console.warn(`車モデル ${key} を読み込めないため、${fine ? '軽いほう' : '仮モデル'}を使います`, e);
        cache.delete(key);
        return fine ? preloadCar(id) : { scene: makeFallback(), clips: [], failed: true };
      }));
    const big = [...cache.keys()].filter((k) => !k.endsWith('.s'));
    if (big.length > KEEP) cache.delete(big[0]);
  }
  return cache.get(key);
}

/** 車を読み込む。失敗しても仮モデルを返すので、必ず成功する */
export function loadCar(id, fine = false) {
  const cfg = find(id);
  return preloadCar(id, fine).then(({ scene, clips, failed }) => prepare(scene.clone(true), clips, cfg, failed));
}

/** 色も質感も頂点に入っている素材。金属や塗装には空が映り込む */
class CarMaterial extends MeshStandardMaterial {
  constructor() { super({ vertexColors: true, envMapIntensity: 0.45 }); this.envMap = itemMaterial?.envMap || null; }
  onBeforeCompile(s) {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 surface; varying vec4 vSurface;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurface = surface;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vSurface;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurface.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurface.x;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vSurface.z;');
  }
  customProgramCacheKey() { return 'car'; }
}

function dress(scene) {
  const paint = new CarMaterial(), lods = [], morphs = [], sirens = [];
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const kind = o.material.name;
    if (kind === 'glass') o.material = new MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: Math.max(0.3, o.material.userData.opacity || 0), depthWrite: false, roughness: 0.05, envMap: paint.envMap });
    else if (kind.startsWith('siren_')) { o.material = new MeshLambertMaterial({ color: 0x661111, emissive: 0xff1a1a }); sirens.push({ mat: o.material, first: kind === 'siren_A' }); }
    else o.material = paint;
    const { split } = o.geometry.userData;
    if (split) {                                   // 近い時と遠い時で、描く範囲を切り替える。頂点は共有する
      const from = o.geometry, g = new BufferGeometry();
      g.setIndex(from.index); Object.assign(g.attributes, from.attributes); Object.assign(g.morphAttributes, from.morphAttributes); g.morphTargetsRelative = from.morphTargetsRelative;
      g.setDrawRange(0, split);
      o.geometry = g;
      lods.push({ g, split, rest: g.index.count - split });
    }
    const d = o.morphTargetDictionary, name = d && Object.keys(d).find((k) => k.endsWith('_sin'));
    if (name) morphs.push({ w: o.morphTargetInfluences, sin: d[name], cos: d[name.replace('_sin', '_cos')], kind: name.slice(0, -4) });
  });
  return { lods, morphs, sirens };
}

/** 遠い車は、粗い形で描く */
export function setFar(car, far) {
  if (car.far === far) return;
  car.far = far;
  for (const { g, split, rest } of car.lods) if (far) g.setDrawRange(split, rest); else g.setDrawRange(0, split);
}

function prepare(scene, clips, cfg, failed) {
  const { lods, morphs, sirens } = failed ? { lods: [], morphs: [], sirens: [] } : dress(scene);
  const turn = new Group();                        // 向きの補正
  turn.rotation.y = (failed ? 0 : cfg.yawDeg) * DEG;
  turn.add(scene);
  const model = new Group();                       // 大きさと位置の補正
  model.add(turn);
  model.updateMatrixWorld(true);

  const box = new Box3().setFromObject(model, true);
  const size = box.getSize(new Vector3()), center = box.getCenter(new Vector3());
  const k = CONFIG.modelScale * cfg.scale;
  model.scale.setScalar(k);
  model.position.set(-center.x * k, -box.min.y * k + cfg.y + (cfg.hover || 0), -center.z * k);
  const root = new Group();
  root.add(model);
  root.updateMatrixWorld(true);

  const wheels = [], steers = [];
  const q = new Quaternion(), v = new Vector3(), up = new Vector3(0, 1, 0);
  let leanBody = null;
  scene.traverse((o) => {
    if (cfg.forwardLean && o.name === 'body') leanBody = { node: o, base: o.quaternion.clone() };
    const isWheel = o.name.startsWith('wheel_'), isSteer = o.name.startsWith('steer_F') || o.name === 'steer_R';
    if (!isWheel && !isSteer) return;
    const inv = o.getWorldQuaternion(q).clone().invert();
    const base = o.quaternion.clone();
    if (isSteer) {
      // 2輪の前輪は傾いた軸で回る。軸がほぼ上を向いていればそれを使う
      const own = up.clone().applyQuaternion(o.getWorldQuaternion(q)).dot(up) > 0.6;
      steers.push({ node: o, base, axis: own ? up.clone() : up.clone().applyQuaternion(inv), sign: o.name === 'steer_R' ? -1 : 1 });
    } else {
      // 車軸(左右)の向きを、そのノード自身の座標に直しておく
      const b = new Box3().setFromObject(o, true).getSize(new Vector3());
      o.getWorldPosition(v);
      wheels.push({ node: o, base, scale: o.scale.clone(), frame: o.parent.matrixWorld.clone(), axis: new Vector3(1, 0, 0).applyQuaternion(inv), radius: o.userData.radius ? o.userData.radius * k : Math.max(0.05, b.y / 2), x: v.x, y: v.y, z: v.z, width: b.x });
    }
  });
  size.multiplyScalar(k);

  // 火花の出る場所 = 一番後ろの車輪の接地点。1輪なら左右に少し分ける
  const back = Math.min(...wheels.map((w) => w.z));
  const rear = wheels.filter((w) => w.z < back + 0.15);
  const contacts = rear.length > 1 ? rear.map((w) => contact(w.x, w.z, Math.min(0.26, w.width), w.radius))
    : rear.length ? [-1, 1].map((s) => contact(rear[0].x + s * Math.min(0.12, rear[0].width / 2), rear[0].z, 0.09, rear[0].radius))
      : [-1, 1].map((s) => contact(s * size.x * 0.33, -size.z * 0.4, 0.12));
  // 炎の噴き出し口。細い乗り物は1本、車は2本
  const y = Math.min(0.6, Math.max(0.28, size.y * 0.2)) + (cfg.hover || 0) * 0.5, z = -size.z / 2 + 0.08;
  const nozzles = (cfg.nozzles || (size.x < 1.1 ? [[0, y, z]] : [[-size.x * 0.24, y, z], [size.x * 0.24, y, z]])).map((n) => new Vector3(...n));

  let mixer = null;
  if ((cfg.pedal || cfg.flow) && clips.length) {
    mixer = new AnimationMixer(scene);
    mixer.clipAction(clips[0]).play();
  }
  return { root, cfg, failed, wheels, steers, sirens, morphs, lods, far: false, leanBody, mixer, duration: clips[0]?.duration || 1, turn: 0, contacts, nozzles, size };
}

/** w=タイヤ跡の幅、r=タイヤの半径 */
function contact(x, z, w, r = 0) { return Object.assign(new Vector3(x, 0, z), { w, r }); }

const spin = new Quaternion(), LATERAL = new Vector3(1, 0, 0);
/** タイヤ、前輪、サイレンなどを動かす。steer はプラスが右、ratio は最高速に対する速さ(0〜1) */
/** rev は、止まったまま後輪だけが空転する角度 */
export function animateCar(car, distance, steer, time = 0, ratio = 0, rev = 0) {
  for (const w of car.wheels) {
    w.angle = ((w.angle || 0) + distance / w.radius + (w.rear ? rev : 0)) % (Math.PI * 2);
    w.node.quaternion.copy(w.base).multiply(spin.setFromAxisAngle(w.axis, w.angle));
  }
  for (const s of car.steers) s.node.quaternion.copy(s.base).multiply(spin.setFromAxisAngle(s.axis, -steer * CONFIG.maxSteerAngle * s.sign));
  for (const s of car.sirens) s.mat.emissiveIntensity = ((time * 4) % 2 < 1) === s.first ? 2.6 : 0.25;
  for (const m of car.morphs) {
    if (m.kind === 'steer') { const a = -steer * CONFIG.maxSteerAngle; m.w[m.sin] = Math.sin(a); m.w[m.cos] = 1 - Math.cos(a); }     // 手がハンドルから離れないように、腕を合わせる
    else { const a = time * (m.kind === 'puff' ? 5 : 4); m.w[m.sin] = Math.sin(a); m.w[m.cos] = Math.cos(a); }                       // じゅうたんの波、雲のもくもく
  }
  if (car.leanBody) car.leanBody.node.quaternion.copy(car.leanBody.base).multiply(spin.setFromAxisAngle(LATERAL, ratio * car.cfg.forwardLean));
  if (car.mixer && car.cfg.flow) car.mixer.setTime(time % car.duration);
  else if (car.mixer) {
    const r = car.wheels[0]?.radius || 0.3;
    car.turn = (((car.turn + ((distance / r + rev) / (Math.PI * 2)) * car.cfg.pedal) % 1) + 1) % 1;
    car.mixer.setTime(car.turn * car.duration);
  }
}

const F = new Matrix4(), D = new Matrix4(), L = new Matrix4(), thin = new Vector3();
/**
 * ペタンコの間の車輪。車輪を1枚の板につぶし、板のままパタパタ回す。animateCar の後に呼ぶ。
 * f はつぶれ具合(0〜1)、tall は車体を縦に縮めた倍率、turn は余分に回す角度
 */
export function flattenWheels(car, f, tall, turn) {
  car.wheels.forEach((w, i) => {
    w.node.matrixAutoUpdate = f <= 0.01;
    if (f <= 0.01) return;
    const a = w.axis, side = Math.abs(a.y) < 0.5 ? 'y' : 'z';                 // 車軸と直角の向きにつぶす
    thin.copy(w.scale); thin[side] *= 1 - 0.93 * f;
    w.node.quaternion.copy(w.base).multiply(spin.setFromAxisAngle(a, w.angle + turn + i * 0.8));
    L.compose(w.node.position, w.node.quaternion, thin);
    // 車体と一緒に縦に縮まないよう、車軸の位置で元の高さに戻し、地面から少し浮かせる
    const c = 1 + (1 / tall - 1) * f, lift = (w.radius * 0.45) / tall - w.y;
    D.makeScale(1, c, 1); D.elements[13] = w.y * (1 - c) + lift * f;
    w.node.matrix.copy(F.copy(w.frame).invert()).multiply(D).multiply(w.frame).multiply(L);
    w.node.matrixWorldNeedsUpdate = true;
  });
}

function makeFallback() {
  const g = new Group();
  const box = (w, h, l, x, y, z, c) => {
    const m = new Mesh(new BoxGeometry(w, h, l), new MeshLambertMaterial({ color: c }));
    m.position.set(x, y, z);
    g.add(m);
  };
  box(1.3, 0.5, 2.7, 0, 0.45, 0, 0xff5a5f);
  box(0.9, 0.5, 1.0, 0, 0.95, -0.3, 0xffffff);
  box(0.8, 0.15, 0.3, 0, 0.6, 1.25, 0xffc53d);
  return g;
}
