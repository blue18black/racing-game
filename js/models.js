// 車モデルの読み込みと動き。形は tools/pack_cars.mjs が、一緒に動く部品ごとにまとめてある。
import { Box3, BoxGeometry, BufferGeometry, Group, Matrix4, Mesh, MeshLambertMaterial, MeshStandardMaterial, Quaternion, Sphere, Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { CONFIG } from './config.js';
import { itemMaterial } from './itemModels.js';
import { loadPacked } from './loadModel.js';
import { Motion, Rider } from './rider.js';

const cache = new Map();
const DEG = Math.PI / 180;
const KEEP = 10;                                   // くわしいモデルを、いくつまで覚えておくか(1レースは8台)

const find = (id) => CONFIG.cars.find((c) => c.id === id) || CONFIG.cars[0];

/** くわしいモデルを使うか。PCでは全部の車に使い、軽い形は指で操作する端末でだけ使う */
export const FINE = !matchMedia('(pointer: coarse)').matches;

/** ファイルだけ先に取りに行く。fine はくわしい形 */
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
  return preloadCar(id, fine).then(({ scene, clips, failed }) => prepare(clone(scene), clips, cfg, failed));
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
  const paint = new CarMaterial(), lods = [], sirens = [];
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
  });
  return { lods, sirens };
}

/** 遠い車は、粗い形で描く */
export function setFar(car, far) {
  if (car.far === far) return;
  car.far = far;
  for (const { g, split, rest } of car.lods) if (far) g.setDrawRange(split, rest); else g.setDrawRange(0, split);
}

const OUTSIDE = /^(puff_|wing_)/;                 // 当たり判定に入れない部品(煙、炎、翼)
/** 車体の大きさ。骨で動く形は、今の姿勢で測る(頂点が多いので間引く) */
function measure(scene) {
  const box = new Box3(), v = new Vector3();
  (function visit(o) {
    if (OUTSIDE.test(o.name)) return;
    if (o.isSkinnedMesh) {
      const n = o.geometry.attributes.position.count, step = Math.max(1, Math.floor(n / 9000));
      for (let i = 0; i < n; i += step) box.expandByPoint(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld));
    } else if (o.isMesh) { const kids = o.children; o.children = []; box.expandByObject(o, true); o.children = kids; }
    o.children.forEach(visit);
  })(scene);
  return box;
}

/** 乗り手の体、足、羽、煙、水などの動きは js/rider.js に任せる */
function rig(scene, clips, cfg) {
  if (cfg.swim) {                                  // 泳ぐ人の水面。形と色は Motion が作る
    const m = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshStandardMaterial({ name: 'liquid', color: 0x3aa7e0 }));
    m.name = 'liquid'; scene.add(m);
  }
  const motion = new Motion(scene, clips), rider = new Rider(scene);
  motion.wheels = []; motion.siren = [];           // 車輪とサイレンは animateCar で動かす
  for (const m of [motion.liquid, motion.poolMat, motion.dropMat]) if (m) m.userData.keep = true;       // 水の色は、車体の色の効果で変えない
  const legs = ['run', 'walk', 'sweep', 'stilt', 'swim'].includes(rider.gait) || clips.some((c) => c.name === 'gallop');       // 人や馬が走ったり泳いだりして進む
  return { motion, rider, legs, wait: 0 };
}

function prepare(scene, clips, cfg, failed) {
  const { lods, sirens } = failed ? { lods: [], sirens: [] } : dress(scene);
  const turn = new Group();                        // 向きの補正
  turn.rotation.y = (failed ? 0 : cfg.yawDeg) * DEG;
  turn.add(scene);
  const model = new Group();                       // 大きさと位置の補正
  model.add(turn);
  model.updateMatrixWorld(true);

  const box = measure(scene);
  const size = box.getSize(new Vector3()), center = box.getCenter(new Vector3());
  const k = CONFIG.modelScale * cfg.scale;
  model.scale.setScalar(k);
  // モデルの原点が地面。浮いている物は浮いたまま、水に入っている物は沈んだままにする。hover があれば、その高さに浮かせる
  const hover = cfg.hover ?? Math.max(0, box.min.y * k);
  size.y = box.max.y - Math.max(0, box.min.y);
  model.position.set(-center.x * k, cfg.y + (cfg.hover ? cfg.hover - box.min.y * k : 0), -center.z * k);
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
  scene.traverse((o) => {              // 画面の外にあるかの判定用。動いてもはみ出さない大きさにする
    if (o.isSkinnedMesh) o.boundingSphere = new Sphere(new Vector3(0, size.y / 2, 0), size.length() / 2 + 0.8).applyMatrix4(o.matrixWorld.clone().invert());
  });

  // 火花の出る場所 = 一番後ろの車輪の接地点。1輪なら左右に少し分ける
  const back = Math.min(...wheels.map((w) => w.z));
  const rear = wheels.filter((w) => w.z < back + 0.15);
  const contacts = rear.length > 1 ? rear.map((w) => contact(w.x, w.z, Math.min(0.26, w.width), w.radius))
    : rear.length ? [-1, 1].map((s) => contact(rear[0].x + s * Math.min(0.12, rear[0].width / 2), rear[0].z, 0.09, rear[0].radius))
      : [-1, 1].map((s) => contact(s * size.x * 0.33, -size.z * 0.4, 0.12));
  // 炎の噴き出し口。細い乗り物は1本、車は2本
  const y = Math.min(0.6, Math.max(0.28, size.y * 0.2)) + hover * 0.5, z = -size.z / 2 + 0.08;
  const nozzles = (cfg.nozzles || (size.x < 1.1 ? [[0, y, z]] : [[-size.x * 0.24, y, z], [size.x * 0.24, y, z]])).map((n) => new Vector3(...n));

  return { root, cfg, failed, rig: failed ? null : rig(scene, clips, cfg), wheels, steers, sirens, lods, far: false, leanBody, contacts, nozzles, size, hover };
}

/** w=タイヤ跡の幅、r=タイヤの半径 */
function contact(x, z, w, r = 0) { return Object.assign(new Vector3(x, 0, z), { w, r }); }

const spin = new Quaternion(), LATERAL = new Vector3(1, 0, 0);
/** タイヤ、前輪、サイレンなどを動かす。steer はプラスが右、ratio は最高速に対する速さ(0〜1) */
/**
 * rev は、止まったまま後輪だけが空転する角度。
 * 体の動きのために dt と、空中か、ドリフトの向き、地面からの高さ、見える距離か(live)、進む向き(景色が動かない画面だけ)も受け取る
 */
export function animateCar(car, distance, steer, time = 0, ratio = 0, rev = 0, { dt = 0, air = false, drift = 0, height = 0, live = true, heading } = {}) {
  // 足で進む乗り物は、空ぶかしの代わりに、その場で足踏みする(泳ぐ人はその場でクロール)
  const march = !!car.rig?.legs && rev > 0 && ratio < 0.15, pace = march ? Math.max(ratio, Math.min(0.85, rev / dt / 15)) : ratio;
  if (car.rig?.legs) rev = 0;
  for (const w of car.wheels) {
    w.angle = ((w.angle || 0) + distance / w.radius + (w.rear ? rev : 0)) % (Math.PI * 2);
    w.node.quaternion.copy(w.base).multiply(spin.setFromAxisAngle(w.axis, w.angle));
  }
  for (const s of car.steers) s.node.quaternion.copy(s.base).multiply(spin.setFromAxisAngle(s.axis, -steer * CONFIG.maxSteerAngle * s.sign));
  for (const s of car.sirens) s.mat.emissiveIntensity = ((time * 4) % 2 < 1) === s.first ? 2.6 : 0.25;
  if (car.leanBody) car.leanBody.node.quaternion.copy(car.leanBody.base).multiply(spin.setFromAxisAngle(LATERAL, ratio * car.cfg.forwardLean));
  if (car.rig) {
    const { motion, rider } = car.rig, r = motion.main?.r || 0;
    if (dt <= 0) return;
    motion.update(dt, { velocity: (distance + rev * r) / dt, speed: pace, height, heading, march });
    car.rig.wait += dt;
    if (live && (!car.far || car.rig.wait > 0.045)) { rider.update(car.rig.wait, { steer, speed: pace, air, drift, march }); car.rig.wait = 0; }       // 遠い車の体は、3コマに1回だけ動かす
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
