// 縮めたモデル(models/pack/)の読み込み。アイテムは tools/pack_models.mjs、車は tools/pack_cars.mjs が作る。
import { BufferAttribute } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

/** 縮めたファイルを1つ読む。url は 'models/pack/...bin' */
export async function loadPacked(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} HTTP ${res.status}`);
  const data = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return unpack(await loader.parseAsync(data, ''));
}

/** 差にした整数を、ふつうの小数に戻す */
function unpack(gltf) {
  const seen = new Set();
  gltf.scene.traverse((o) => {
    const g = o.geometry;
    if (!g || seen.has(g)) return;
    seen.add(g);
    const { q, mq, nq = 127 } = g.userData;
    const sum = (a, n) => { for (let i = n; i < a.length; i++) a[i] += a[i - n]; return a; };
    const real = (a, f) => new BufferAttribute(Float32Array.from(a.array, f), 3);
    const place = (a, r) => { sum(a.array, 3); return real(a, (v) => r.o + v * r.s); };
    sum(g.index.array, 1);
    g.setAttribute('position', place(g.attributes.position, q));
    if (g.attributes.normal) g.setAttribute('normal', real(g.attributes.normal, (v) => v / nq));
    if (g.attributes.color) g.setAttribute('color', real(g.attributes.color, (v) => (v / 255) ** 2));
    const m = g.morphAttributes;
    if (m.position) m.position = m.position.map((a) => place(a, mq));
    if (m.normal) m.normal = m.normal.map((a) => real(a, (v) => v / 63));
    if (g.attributes._surface) { g.attributes._surface.normalized = true; g.setAttribute('surface', g.attributes._surface); g.deleteAttribute('_surface'); }      // 金属、ざらつき、発光
    g.boundingBox = g.boundingSphere = null;
  });
  return gltf;
}
