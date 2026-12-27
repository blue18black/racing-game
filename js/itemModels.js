// アイテムのモデル(models/items/*.glb を縮めたもの)を読み込み、色を焼き込んだ1つの形にまとめる。
import {
  BackSide, BoxGeometry, BufferAttribute, Color, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PMREMGenerator, Scene, SphereGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadPacked } from './loadModel.js';

const DIR = 'models/pack/items/';
const FILES = ['mushroom', 'banana', 'green', 'blue', 'bomb', 'star', 'thunder', 'squid', 'bullet', 'coin', 'question'];
// アカこうらは、ミドリこうらの色を替えて作る [元の色, 新しい色]
const RED = [[0x17a62f, 0xe8261c], [0x07421a, 0x5e0a0c]].map((p) => p.map((c) => new Color(c)));
const geometries = {};

/** ツヤのある素材。loadItemModels の後に使える */
export let itemMaterial = null;
export const itemGeometry = (id) => geometries[id];

function shine(renderer) {
  const pmrem = new PMREMGenerator(renderer), map = pmrem.fromScene(studio(), 0.03).texture;
  pmrem.dispose();
  return map;
}
/** 映り込みの絵が消えたときに作り直す */
export function remakeShine(renderer, scenes) {
  const old = itemMaterial.envMap, now = shine(renderer);
  itemMaterial.envMap = now;
  for (const s of scenes) s?.traverse((o) => { for (const m of [o.material].flat()) if (m?.envMap === old) m.envMap = now; });
}

/** onLoad は、1つ読み終わるごとに呼ばれる */
export const ITEM_FILES = FILES.length;
export async function loadItemModels(renderer, onLoad = () => {}) {
  itemMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0, envMap: shine(renderer), envMapIntensity: 0.75 });
  await Promise.all(FILES.map(async (id) => {
    try {
      const { scene } = await loadPacked(`${DIR}${id}.bin`);
      geometries[id] = bake(scene);
      if (id === 'squid') { shade(geometries[id]); sharpen(geometries[id]); geometries[id].scale(1, 1, 0.35); }      // 平たいイカ。横に切ると楕円になる
      if (id === 'green') geometries.red = bake(scene, RED);
    }
    catch (e) {
      console.warn(`アイテムのモデル ${id}.glb を読み込めないため、仮の形を使います`, e);
      const g = new SphereGeometry(0.5, 12, 8);
      g.deleteAttribute('uv');
      g.setAttribute('color', new BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.8), 3));
      geometries[id] = id === 'coin' || id === 'question' ? g : g.translate(0, 0.5, 0);
    }
    onLoad();
  }));
  geometries.red ||= geometries.green;
  // トリプルの絵。使うと 3、2、1 と減る。こうらは奥の左、右、手前の左。キノコとバナナは奥に2つ、手前の真ん中に1つ。2つのときは奥の右と手前の左、バナナだけは奥の左と手前の右
  const SHELL = [[-0.26, 0.56, -0.5], [0.46, 0.12, -0.1], [-0.32, -0.36, 0.4]], TRIO = [[-0.44, 0.3, -0.4], [0.44, 0.3, -0.4], [0, -0.24, 0.4]], PAIR = [[0.3, 0.28, -0.4], [-0.3, -0.24, 0.4]], PEELS = [[-0.27, 0.22, -0.4], [0.27, -0.2, 0.4]];
  for (const id of ['mushroom', 'banana', 'green', 'red']) for (const [n, spots] of [[3, /mushroom|banana/.test(id) ? TRIO : SHELL], [2, id === 'banana' ? PEELS : PAIR]]) {
    geometries[id + n] = mergeGeometries(spots.map((p) => geometries[id].clone().applyMatrix4(new Matrix4().makeScale(0.86, 0.86, 0.86).setPosition(...p))));
  }
  geometries.ink = geometries.squid;
}

/** recolor は [元の色, 新しい色] の一覧 */
function bake(scene, recolor = []) {
  const list = [], c = new Color();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld), n = g.attributes.position.count, a = new Float32Array(n * 3);
    c.copy(o.material.color);
    const to = recolor.find(([a]) => Math.abs(a.r - c.r) + Math.abs(a.g - c.g) + Math.abs(a.b - c.b) < 0.02);
    if (to) c.copy(to[1]);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.setAttribute('color', new BufferAttribute(a, 3));
    list.push(g);
  });
  return mergeGeometries(list);
}

/** 白いイカが少しふっくら見えるように、うすく影の色を付ける。左上から光が当たった陰、下を向いた面、頭の下、足のすき間 */
function shade(g) {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, dark = new Color(0x8a9cd8), v = new Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(c, i);
    if (v.r < 0.9) continue;                                          // 黒い目はそのまま
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i), leg = Math.min(1, Math.max(0, (0.62 - y) * 4));
    const gap = Math.abs(n.getX(i) * z - n.getZ(i) * x) / (Math.hypot(x, z) || 1);                                      // 隣の足のほうを向いた面
    const lit = 0.5 - 0.5 * (n.getX(i) * -0.5 + ny * 0.7 + n.getZ(i) * 0.5);                                              // 0=光の当たる側、1=陰
    const neck = Math.max(0, 1 - Math.abs(y - 0.93) / 0.16) * Math.min(1, Math.max(0, (0.6 - Math.hypot(x, z)) * 8));        // 頭と胴の境目
    v.lerp(dark, Math.min(0.35, lit ** 1.5 * 0.2 + Math.max(0, -ny) * 0.1 + neck * 0.1 + leg * gap * 0.25)).toArray(c.array, i * 3);
  }
}

// 足を細くした後のイカの横幅。高さ0.9から0.12ずつ下がった所の値で、このままだと横がでこぼこに見える
const SQUID_WIDTH = [0.475, 0.52, 0.542, 0.533, 0.578, 0.591, 0.585, 0.583, 0.61, 0.616];
/** 首から足先まで、なだらかに広がる線にそろえるための倍率 */
function smoothSide(y) {
  const u = Math.max(0, (0.9 - y) / 0.12), i = Math.min(8, Math.floor(u)), f = Math.min(1, u - i), at = (k) => SQUID_WIDTH[Math.min(9, Math.max(0, k))];
  const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
  const now = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));                      // 点をなめらかにつなぐ
  return (0.475 + 0.145 * Math.min(1, u / 9) ** 1.3) / now;
}

/** イカの足を先へ行くほど細くし、横の線をなだらかにする。足は8本で45度ごとに並び、下へ行くほど外へ開いている */
function sharpen(g) {
  const p = g.attributes.position, n = g.attributes.normal, STEP = Math.PI / 4, E = 0.002;
  const P = new Vector3(), N = new Vector3(), A = new Vector3(), B = new Vector3(), Q = new Vector3();
  for (let i = 0; i < p.count; i++) {
    P.fromBufferAttribute(p, i);
    if (P.y > 0.9) continue;
    const a = (Math.floor(Math.atan2(P.x, P.z) / STEP) + 0.5) * STEP, sx = Math.sin(a), sz = Math.cos(a);
    const move = (v) => {
      const t = Math.min(1, Math.max(0, (0.44 - v.y) / 0.5)), k = 1 - 0.68 * t * t * (3 - 2 * t), r = 0.42 + 0.2 * t;      // k = 太さ、r = 足の中心までの距離
      const y = v.y - 0.12 * t * t, w = smoothSide(y);
      return v.set((sx * r + (v.x - sx * r) * k) * w, y, (sz * r + (v.z - sz * r) * k) * w);
    };
    // 面の向きも、形に合わせて求め直す
    N.fromBufferAttribute(n, i).normalize();
    A.set(Math.abs(N.y) < 0.9 ? 0 : 1, Math.abs(N.y) < 0.9 ? 1 : 0, 0).cross(N).normalize(); B.crossVectors(N, A);
    move(A.multiplyScalar(E).add(P)); move(B.multiplyScalar(E).add(P)); move(Q.copy(P));
    N.crossVectors(A.sub(Q), B.sub(Q)).normalize();
    p.setXYZ(i, Q.x, Q.y, Q.z); n.setXYZ(i, N.x, N.y, N.z);
  }
}

/** 映り込み用の小さなスタジオ。空と地面、上の照明 */
function studio() {
  const s = new Scene(), sky = new SphereGeometry(10, 24, 16), p = sky.attributes.position, col = new Float32Array(p.count * 3);
  const top = new Color(0x9fd4ff), mid = new Color(0xf2f8ff), low = new Color(0x7d8794), c = new Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; c.copy(mid).lerp(y > 0 ? top : low, Math.min(1, Math.abs(y) * 1.8)); c.toArray(col, i * 3); }
  sky.setAttribute('color', new BufferAttribute(col, 3));
  s.add(new Mesh(sky, new MeshBasicMaterial({ vertexColors: true, side: BackSide })));
  const lamp = new MeshBasicMaterial({ color: new Color(9, 9, 8.5) });
  for (const [x, y, z, w, d] of [[3, 7, 3, 3, 2], [-5, 5, -2, 1.5, 3]]) { const m = new Mesh(new BoxGeometry(w, 0.1, d), lamp); m.position.set(x, y, z); m.lookAt(0, 0, 0); m.rotateX(Math.PI / 2); s.add(m); }
  return s;
}
