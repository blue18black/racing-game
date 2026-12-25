// models-hd/ の車(1台 約30万ポリゴン)から、ゲーム用のファイルを models/pack/cars/ に作る。元のファイルは変えない。
// 使い方: node tools/pack_cars.mjs [車のid ...]   (省くと全車)
//   id.bin   … 自分の車とマシン選択用。形は元のまま
//   id.s.bin … 相手の車とスマホ用。近い時と遠い時の2段階
// 一緒に動く部品を1つにまとめ、色と質感(金属・ざらつき・発光)は頂点に入れる。戻す側は js/loadModel.js と js/models.js。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MeshoptSimplifier } from './vendor/meshopt_simplifier.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'models', 'pack', 'cars');
const { CONFIG } = await import(pathToFileURL(join(ROOT, 'js', 'config.js')));
const NEAR = 34000, FAR = 10000;                                    // 近い時と遠い時のポリゴン数
const LEVELS = 16383;
const TYPES = { 5120: ['getInt8', 1, 127], 5121: ['getUint8', 1, 255], 5122: ['getInt16', 2, 32767], 5123: ['getUint16', 2, 65535], 5125: ['getUint32', 4, 1], 5126: ['getFloat32', 4, 1] };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

// ---------- 行列(列優先の16個) ----------
const mul = (a, b) => { const r = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let w = 0; w < 4; w++) for (let k = 0; k < 4; k++) r[c * 4 + w] += a[k * 4 + w] * b[c * 4 + k]; return r; };
const local = (n) => {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [a, b, c] = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, ...t, 1];
};
const normalMatrix = (m) => {                                       // 左上3x3の余因子行列(拡大縮小や反転があっても向きが正しい)
  const [a, b, c, , d, e, f, , g, h, i] = m;
  const s = Math.sign(a * (e * i - f * h) - d * (b * i - c * h) + g * (b * f - c * e)) || 1;
  return [[e * i - f * h, f * g - d * i, d * h - e * g], [c * h - b * i, a * i - c * g, b * g - a * h], [b * f - c * e, c * d - a * f, a * e - b * d]].map((r) => r.map((v) => v * s)).concat(s);
};

const inverse = (m) => {                                             // 移動・回転・拡大縮小だけの行列の逆
  const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = m, D = a * (e * i - f * h) - d * (b * i - c * h) + g * (b * f - c * e);
  const r = [(e * i - f * h) / D, (c * h - b * i) / D, (b * f - c * e) / D, 0, (f * g - d * i) / D, (a * i - c * g) / D, (c * d - a * f) / D, 0, (d * h - e * g) / D, (b * g - a * h) / D, (a * e - b * d) / D, 0];
  return [...r, ...[0, 1, 2].map((k) => -(r[k] * x + r[4 + k] * y + r[8 + k] * z)), 1];
};
const RIG = /^(rig_|mouth$)/;                                        // 形がなくても残す部品。乗り手の骨と、火の出る口

function load(file) {
  const src = readFileSync(file), n = src.readUInt32LE(12), g = JSON.parse(src.subarray(20, 20 + n).toString('utf8')), bin = src.subarray(28 + n);
  const view = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const read = (i) => {
    const a = g.accessors[i], [get, w, max] = TYPES[a.componentType], s = SIZE[a.type], bv = g.bufferViews[a.bufferView];
    if (a.sparse || !bv) throw new Error(`${file}: この形式には対応していません`);
    const stride = bv.byteStride || w * s, start = (bv.byteOffset || 0) + (a.byteOffset || 0), out = new Float64Array(a.count * s);
    for (let v = 0; v < a.count; v++) for (let c = 0; c < s; c++) out[v * s + c] = view[get](start + v * stride + c * w, true) / (a.normalized ? max : 1);
    return { data: out, n: s, count: a.count };
  };
  return { g, read };
}

/** 車を「動く部品 × 種類」ごとの形にまとめる */
function gather({ g, read }) {
  const parent = new Map(); g.nodes.forEach((n, i) => (n.children || []).forEach((c) => parent.set(c, i)));
  const animated = new Set((g.animations || []).flatMap((a) => a.channels.map((c) => c.target.node)));
  const joint = new Set((g.skins || []).flatMap((s) => s.joints));
  const moves = (i) => animated.has(i) || joint.has(i) || /^(lid[UD]_[LR]$|wheel_|steer_F|siren_[AB]$|steer_R$|body$|driver$|spin_|stilt_|wand$)/.test(g.nodes[i].name);
  const cache = new Map(), world = (i) => { if (!cache.has(i)) cache.set(i, parent.has(i) ? mul(world(parent.get(i)), local(g.nodes[i])) : local(g.nodes[i])); return cache.get(i); };
  // 骨で動く形は、部品ごとに座標が違う。骨の元の姿勢に合わせて、車の座標にそろえる
  const place = (g.skins || []).map((s) => {
    const all = s.joints.map((j, k) => mul(world(j), [...read(s.inverseBindMatrices).data.subarray(k * 16, k * 16 + 16)]));
    if (all.some((m) => m.some((v, i) => Math.abs(v - all[0][i]) > 1e-4))) throw new Error('骨の元の姿勢がそろっていません');
    return all[0];
  });
  const sets = new Map();                                            // 骨組み(乗り手、馬、ドラゴンなど)ごと
  const bones = (g.skins || []).map((s) => { const id = s.joints.join(); if (!sets.has(id)) sets.set(id, { id, joints: s.joints, inverse: s.joints.flatMap((j) => inverse(world(j))) }); return sets.get(id); });
  const groups = new Map();
  g.nodes.forEach((node, i) => {
    if (node.mesh === undefined) return;
    let owner = i, m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    while (!moves(owner) && parent.has(owner)) { m = mul(local(g.nodes[owner]), m); owner = parent.get(owner); }
    const skin = node.skin !== undefined;
    if (skin) m = place[node.skin];
    const N = normalMatrix(m), flip = N[3] < 0, mesh = g.meshes[node.mesh], names = mesh.extras?.targetNames || [];
    for (const p of mesh.primitives) {
      if ((p.mode ?? 4) !== 4) throw new Error('三角形以外の形には対応していません');
      const mat = g.materials[p.material], pbr = mat.pbrMetallicRoughness || {}, ext = mat.extensions || {}, base = pbr.baseColorFactor || [1, 1, 1, 1];
      if (mat.name === 'liquid') continue;                            // 泳ぐ人の水は js/rider.js が作る
      const glow = (mat.emissiveFactor || [0, 0, 0]).some((v) => v > 0.01);
      const kind = mat.alphaMode === 'BLEND' ? 'glass' : /^siren_[AB]$/.test(mat.name) ? mat.name : 'body';
      const targets = (p.targets || []).map((t) => read(t.POSITION).data);
      const morph = targets.some((t) => t.some((v) => Math.abs(v) > 1e-7)) ? names : [];
      const key = `${owner}|${kind}|${skin && bones[node.skin].id}|${morph.join()}`;
      if (!groups.has(key)) groups.set(key, { owner, wing: /^wing/.test(g.nodes[owner].name), kind, names: morph, pos: [], nor: [], col: [], sur: [], mor: morph.map(() => []), index: [], opacity: base[3], skin: skin ? bones[node.skin] : null, joint: [], weight: [] });
      const o = groups.get(key), start = o.pos.length / 3, P = read(p.attributes.POSITION), Q = read(p.attributes.NORMAL).data, C = p.attributes.COLOR_0 === undefined ? null : read(p.attributes.COLOR_0);
      if (skin) for (const [name, list] of [['JOINTS_0', o.joint], ['WEIGHTS_0', o.weight]]) for (const v of read(p.attributes[name]).data) list.push(v);
      const lin = (d, v, out, w) => { for (let r = 0; r < 3; r++) out.push(m[r] * d[v * 3] + m[4 + r] * d[v * 3 + 1] + m[8 + r] * d[v * 3 + 2] + w * m[12 + r]); };
      // クリアコートは、ざらつきを小さくしてツヤで表す
      const surface = [pbr.metallicFactor ?? 1, ext.KHR_materials_clearcoat ? Math.min(0.22, pbr.roughnessFactor ?? 1) : pbr.roughnessFactor ?? 1, glow ? 0.7 : 0, 0];
      for (let v = 0; v < P.count; v++) {
        lin(P.data, v, o.pos, 1);
        targets.forEach((t, k) => { if (morph.length) lin(t, v, o.mor[k], 0); });
        const x = Q[v * 3], y = Q[v * 3 + 1], z = Q[v * 3 + 2], q = [0, 1, 2].map((r) => N[r][0] * x + N[r][1] * y + N[r][2] * z), l = Math.hypot(...q) || 1;
        o.nor.push(q[0] / l, q[1] / l, q[2] / l);
        for (let c = 0; c < 3; c++) o.col.push(Math.min(1, Math.max(base[c] * (C ? C.data[v * C.n + c] : 1), glow ? mat.emissiveFactor[c] : 0)));
        o.sur.push(...surface);
      }
      const ix = p.indices === undefined ? Array.from({ length: P.count }, (_, k) => k) : read(p.indices).data;
      for (let k = 0; k < ix.length; k += 3) o.index.push(start + ix[k], start + ix[k + (flip ? 2 : 1)], start + ix[k + (flip ? 1 : 2)]);
    }
  });
  return [...groups.values()];
}

/** 頂点を丸めて、同じものをまとめる。nq は向きの細かさ */
function quantize(o, nq) {
  const range = (list) => { let lo = Infinity, hi = -Infinity; for (const d of list) for (const v of d) { if (v < lo) lo = v; if (v > hi) hi = v; } return { o: lo, s: (hi - lo) / LEVELS || 1 }; };
  const q = range([o.pos]), mq = o.names.length ? range(o.mor) : null, seen = new Map(), rows = [], map = new Uint32Array(o.pos.length / 3);
  for (let v = 0; v < map.length; v++) {
    const r = [];
    for (let c = 0; c < 3; c++) r.push(Math.round((o.pos[v * 3 + c] - q.o) / q.s));
    for (let c = 0; c < 3; c++) r.push(Math.round(o.nor[v * 3 + c] * nq));
    for (let c = 0; c < 3; c++) r.push(Math.round(Math.sqrt(o.col[v * 3 + c]) * 255));
    for (let c = 0; c < 4; c++) r.push(Math.round(o.sur[v * 4 + c] * 255));
    if (o.skin) { for (let c = 0; c < 4; c++) r.push(o.joint[v * 4 + c]); for (let c = 0; c < 4; c++) r.push(Math.round(o.weight[v * 4 + c] * (nq > 127 ? 65535 : 255))); }
    for (const t of o.mor) for (let c = 0; c < 3; c++) r.push(Math.round((t[v * 3 + c] - mq.o) / mq.s));
    const k = r.join();
    if (!seen.has(k)) { seen.set(k, rows.length); rows.push(r); }
    map[v] = seen.get(k);
  }
  const index = [];
  for (let i = 0; i < o.index.length; i += 3) { const a = map[o.index[i]], b = map[o.index[i + 1]], c = map[o.index[i + 2]]; if (a !== b && b !== c && a !== c) index.push(a, b, c); }
  return { ...o, rows, index: new Uint32Array(index), q, mq, nq };
}

/** 全部の部品で同じだけの誤差を許し(羽は細かくて減らしにくいので、体のほうは崩れない所で止める)、合計がちょうど目標のポリゴン数になるところを探す */
function simplify(parts, target) {
  const data = parts.map((p) => {
    const pos = new Float32Array(p.rows.length * 3), at = new Float32Array(p.rows.length * 6);
    p.rows.forEach((r, v) => { for (let c = 0; c < 3; c++) { pos[v * 3 + c] = p.q.o + r[c] * p.q.s; at[v * 6 + c] = r[3 + c] / p.nq; at[v * 6 + 3 + c] = r[6 + c] / 255; } });
    return { pos, at };
  });
  const run = (e) => parts.map((p, i) => (p.index.length < 60 ? p.index : MeshoptSimplifier.simplifyWithAttributes(p.index, data[i].pos, 3, data[i].at, 6, [0.012, 0.012, 0.012, 0.05, 0.05, 0.05], null, 0, p.wing ? e : Math.min(e, 0.015), ['ErrorAbsolute', 'Prune'])[0]));
  let lo = 0.00005, hi = 0.2, best = null;
  for (let i = 0; i < 11; i++) {
    const e = Math.sqrt(lo * hi), r = run(e), n = r.reduce((s, x) => s + x.length / 3, 0);
    if (n > target) lo = e; else { hi = e; best = { r, e, n }; }
  }
  if (!best) { const r = run(hi); best = { r, e: hi, n: r.reduce((s, x) => s + x.length / 3, 0) }; }
  return best;
}

/** 使っていない頂点を捨てる。lists は使う順の一覧(近い時、遠い時) */
function compact(p, lists) {
  const map = new Map(), rows = [], index = [];
  for (const l of lists) for (const v of l) { if (!map.has(v)) { map.set(v, rows.length); rows.push(p.rows[v]); } index.push(map.get(v)); }
  return { ...p, rows, index: new Uint32Array(index), split: lists.length > 1 ? lists[0].length : 0 };
}

function write({ g, read }, parts, file) {
  const accessors = [], bufferViews = [], chunks = [];
  let bytes = 0;
  const put = (array, type, componentType, extra = {}) => {
    const b = Buffer.from(array.buffer, array.byteOffset, array.byteLength), pad = (4 - (b.length % 4)) % 4;
    bufferViews.push({ buffer: 0, byteOffset: bytes, byteLength: b.length }); chunks.push(b, Buffer.alloc(pad)); bytes += b.length + pad;
    accessors.push({ bufferView: bufferViews.length - 1, componentType, count: array.length / SIZE[type], type, ...extra });
    return accessors.length - 1;
  };
  const delta = (a, n) => { for (let i = a.length - 1; i >= n; i--) a[i] -= a[i - n]; return a; };
  const materials = [], meshes = [], nodes = g.nodes.map((n) => { const { mesh, matrix, skin, ...rest } = n; return { ...rest, ...(matrix ? { matrix } : {}), children: [...(n.children || [])] }; });
  const bones = [];
  const box = { min: [0, 0, 0], max: [65535, 65535, 65535] };
  for (const p of parts) {
    if (!p.index.length) continue;
    let c = 0;
    const take = (T, n, type, ct, d) => { const a = new T(p.rows.length * n); p.rows.forEach((r, v) => { for (let i = 0; i < n; i++) a[v * n + i] = r[c + i]; }); c += n; return put(d === true ? delta(a, n) : a, type, ct, d === true ? box : d || {}); };
    const attributes = { POSITION: take(Uint16Array, 3, 'VEC3', 5123, true), NORMAL: p.nq > 127 ? take(Int16Array, 3, 'VEC3', 5122) : take(Int8Array, 3, 'VEC3', 5120), COLOR_0: take(Uint8Array, 3, 'VEC3', 5121), _SURFACE: take(Uint8Array, 4, 'VEC4', 5121) };
    if (p.skin) { if (!bones.includes(p.skin)) bones.push(p.skin); attributes.JOINTS_0 = take(Uint8Array, 4, 'VEC4', 5121); attributes.WEIGHTS_0 = p.nq > 127 ? take(Uint16Array, 4, 'VEC4', 5123, { normalized: true }) : take(Uint8Array, 4, 'VEC4', 5121, { normalized: true }); }
    const targets = p.names.map(() => ({ POSITION: take(Uint16Array, 3, 'VEC3', 5123, true) }));
    const big = p.rows.length > 65535, indices = put(delta(new (big ? Uint32Array : Uint16Array)(p.index), 1), 'SCALAR', big ? 5125 : 5123);
    let material = materials.findIndex((m) => m.name === p.kind);
    if (material < 0) { material = materials.length; materials.push({ name: p.kind, ...(p.kind === 'glass' ? { extras: { opacity: p.opacity } } : {}) }); }
    meshes.push({ primitives: [{ attributes, indices, material, ...(targets.length ? { targets } : {}), extras: { q: p.q, nq: p.nq, ...(p.mq ? { mq: p.mq } : {}), ...(p.split ? { split: p.split } : {}) } }], ...(targets.length ? { extras: { targetNames: p.names } } : {}) });
    nodes.push({ name: `part_${meshes.length}`, mesh: meshes.length - 1, ...(p.skin ? { skin: bones.indexOf(p.skin) } : {}) });
    nodes[p.owner].children.push(nodes.length - 1);
  }
  // まとめた後に空になった部品を取り除く
  const roots = g.scenes[g.scene || 0].nodes;
  const keep = new Set(), visit = (i) => { const kids = nodes[i].children?.filter(visit) || []; if (kids.length) nodes[i].children = kids; else delete nodes[i].children; const k = kids.length || nodes[i].mesh !== undefined || RIG.test(nodes[i].name) || bones.some((b) => b.joints.includes(i)) || !!nodes[i].extras?.rider; if (k) keep.add(i); return k; };
  roots.forEach(visit);
  const order = [...keep].sort((a, b) => a - b), id = new Map(order.map((v, i) => [v, i]));
  const list = order.map((i) => ({ ...nodes[i], ...(nodes[i].children ? { children: nodes[i].children.map((c) => id.get(c)) } : {}) }));
  const animations = (g.animations || []).map((a) => ({ ...a, channels: a.channels.filter((c) => id.has(c.target.node)) })).filter((a) => a.channels.length).map((a) => ({ name: a.name, channels: a.channels.map((c) => ({ sampler: c.sampler, target: { ...c.target, node: id.get(c.target.node) } })), samplers: a.samplers.map((s) => ({ ...s, ...Object.fromEntries(['input', 'output'].map((k) => { const old = g.accessors[s[k]]; return [k, put(new Float32Array(read(s[k]).data), old.type, 5126, old.min ? { min: old.min, max: old.max } : {})]; })) })) }));
  const skins = bones.length ? bones.map((b) => ({ joints: b.joints.map((j) => id.get(j)), inverseBindMatrices: put(new Float32Array(b.inverse), 'MAT4', 5126) })) : null;
  let json = Buffer.from(JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: roots.map((r) => id.get(r)) }], nodes: list, meshes, materials, ...(skins ? { skins } : {}), ...(animations.length ? { animations } : {}), accessors, bufferViews, buffers: [{ byteLength: bytes }] }));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
  const head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + json.length + bytes, 8); head.writeUInt32LE(json.length, 12); head.write('JSON', 16);
  mid.writeUInt32LE(bytes, 0); mid.write('BIN\0', 4);
  const out = gzipSync(Buffer.concat([head, json, mid, ...chunks]), { level: 9 });
  writeFileSync(file, out);
  return `${(out.length / 1024).toFixed(0)}KB(部品${meshes.length})`;
}

await MeshoptSimplifier.ready;
mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
for (const car of CONFIG.cars) {
  if (only.length && !only.includes(car.id)) continue;
  const src = load(join(ROOT, 'models-hd', car.file)), raw = gather(src), full = raw.map((o) => quantize(o, 1023));
  const small = raw.map((o) => quantize(o, 127));
  let near = simplify(small, NEAR);
  if (near.e > 0.03) near = simplify(small, NEAR * 1.8);
  const coarse = (n) => simplify(small.map((p, i) => ({ ...p, index: near.r[i] })), n);
  let far = coarse(FAR);
  if (far.e > 0.03) far = coarse(FAR * 2.4);                        // 羽のように細かい形は、減らしすぎると欠ける
  const tris = full.reduce((s, p) => s + p.index.length / 3, 0);
  console.log(`${car.id.padEnd(17)} ${tris} ${write(src, full, join(OUT, `${car.id}.bin`))}  近 ${near.n}(ずれ${(near.e * 1000).toFixed(1)}mm) 遠 ${far.n}(${(far.e * 1000).toFixed(1)}mm) ${write(src, small.map((p, i) => compact(p, [near.r[i], far.r[i]])), join(OUT, `${car.id}.s.bin`))}`);
}
