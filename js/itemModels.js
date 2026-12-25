// アイテムのモデル(models/items/*.glb を縮めたもの)を読み込み、色を焼き込んだ1つの形にまとめる。
import {
  BackSide, BoxGeometry, BufferAttribute, Color, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PMREMGenerator, Scene, SphereGeometry,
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

/** onLoad は、1つ読み終わるごとに呼ばれる */
export const ITEM_FILES = FILES.length;
export async function loadItemModels(renderer, onLoad = () => {}) {
  const pmrem = new PMREMGenerator(renderer);
  itemMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0, envMap: pmrem.fromScene(studio(), 0.03).texture, envMapIntensity: 0.75 });
  pmrem.dispose();
  await Promise.all(FILES.map(async (id) => {
    try {
      const { scene } = await loadPacked(`${DIR}${id}.bin`);
      geometries[id] = bake(scene);
      if (id === 'squid') shade(geometries[id]);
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
  // トリプルの絵に使う3つ組
  for (const id of ['mushroom', 'banana', 'green', 'red']) {
    const m = (x, y, z, s) => geometries[id].clone().applyMatrix4(new Matrix4().makeScale(s, s, s).setPosition(x, y, z));
    geometries[`${id}3`] = mergeGeometries([m(-0.55, 0.35, -0.4, 0.85), m(0.55, 0.35, -0.4, 0.85), m(0, -0.15, 0.4, 0.95)]);
  }
  const two = (x, z) => geometries.mushroom.clone().applyMatrix4(new Matrix4().makeScale(0.92, 0.92, 0.92).setPosition(x, 0, z));
  geometries.mushroom2 = mergeGeometries([two(-0.5, -0.25), two(0.5, 0.25)]);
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

/** 白いイカが平たく見えないように、影の色を付ける。左上から光が当たった陰、下を向いた面、頭の下、足のすき間 */
function shade(g) {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, dark = new Color(0x5f74bd), v = new Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(c, i);
    if (v.r < 0.9) continue;                                          // 黒い目はそのまま
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i), leg = Math.min(1, Math.max(0, (0.62 - y) * 4));
    const gap = Math.abs(n.getX(i) * z - n.getZ(i) * x) / (Math.hypot(x, z) || 1);                                      // 隣の足のほうを向いた面
    const lit = 0.5 - 0.5 * (n.getX(i) * -0.5 + ny * 0.7 + n.getZ(i) * 0.5);                                              // 0=光の当たる側、1=陰
    const neck = Math.max(0, 1 - Math.abs(y - 0.93) / 0.16) * Math.min(1, Math.max(0, (0.6 - Math.hypot(x, z)) * 8));        // 頭と胴の境目
    v.lerp(dark, Math.min(0.92, 0.07 + lit ** 1.25 * 0.95 + Math.max(0, -ny) * 0.4 + neck * 0.4 + leg * gap * 0.5)).toArray(c.array, i * 3);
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
