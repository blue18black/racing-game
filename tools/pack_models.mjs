// models/items/*.glb を小さくして models/pack/items/ に書き出す(車は pack_cars.mjs)。元のファイルは変えない。
// 使い方: node tools/pack_models.mjs
// 位置は14ビット、向きと色は8ビットに丸め、同じ頂点をまとめ、前の値との差にしてから gzip で縮める。戻す側は js/loadModel.js。
import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'models');
const TYPES = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const LEVELS = 16383;

function pack(file) {
  const src = readFileSync(file), jsonLen = src.readUInt32LE(12), g = JSON.parse(src.subarray(20, 20 + jsonLen).toString('utf8'));
  const bin = src.subarray(20 + jsonLen + 8);
  const read = (i) => {
    const a = g.accessors[i], [T, max] = TYPES[a.componentType], n = SIZE[a.type], bv = g.bufferViews[a.bufferView], w = T.BYTES_PER_ELEMENT;
    if (a.sparse || bv === undefined) throw new Error(`${file}: この形式の accessor には対応していません`);
    const stride = bv.byteStride || w * n, start = (bv.byteOffset || 0) + (a.byteOffset || 0), out = new Float64Array(a.count * n);
    const view = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
    const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    for (let v = 0; v < a.count; v++) for (let c = 0; c < n; c++) out[v * n + c] = view[get](start + v * stride + c * w, true) / (a.normalized ? max : 1);
    return { data: out, n, count: a.count };
  };

  const accessors = [], bufferViews = [], chunks = [];
  let bytes = 0;
  const write = (array, type, componentType, extra = {}) => {
    const b = Buffer.from(array.buffer, array.byteOffset, array.byteLength), pad = (4 - (b.length % 4)) % 4;
    bufferViews.push({ buffer: 0, byteOffset: bytes, byteLength: b.length });
    chunks.push(b, Buffer.alloc(pad)); bytes += b.length + pad;
    accessors.push({ bufferView: bufferViews.length - 1, componentType, count: array.length / SIZE[type], type, ...extra });
    return accessors.length - 1;
  };
  const range = (list) => {
    let lo = Infinity, hi = -Infinity;
    for (const d of list) for (const v of d) { if (v < lo) lo = v; if (v > hi) hi = v; }
    return { o: lo, s: (hi - lo) / LEVELS || 1 };
  };
  const delta = (a, n) => { for (let i = a.length - 1; i >= n; i--) a[i] -= a[i - n]; return a; };      // 16ビットの中で回る引き算

  const done = new Map();
  for (const m of g.meshes) for (const p of m.primitives) {
    if ((p.mode ?? 4) !== 4) throw new Error(`${file}: 三角形以外の形には対応していません`);
    const key = JSON.stringify([p.attributes, p.indices, p.targets]);
    if (!done.has(key)) {
      const pos = read(p.attributes.POSITION), nor = p.attributes.NORMAL === undefined ? null : read(p.attributes.NORMAL), col = p.attributes.COLOR_0 === undefined ? null : read(p.attributes.COLOR_0);
      if (col?.n === 4 && col.data.some((v, i) => i % 4 === 3 && v < 0.999)) throw new Error(`${file}: 半透明の頂点色には対応していません`);
      for (const k of Object.keys(p.attributes)) if (!['POSITION', 'NORMAL', 'COLOR_0', 'TEXCOORD_0'].includes(k)) throw new Error(`${file}: ${k} には対応していません`);
      const morph = (p.targets || []).map((t) => ({ pos: read(t.POSITION), nor: t.NORMAL === undefined ? null : read(t.NORMAL) }));
      const q = range([pos.data]), mq = morph.length ? range(morph.map((t) => t.pos.data)) : null;
      const rows = [], seen = new Map(), order = [];
      const at = (v) => {
        const r = [];
        for (let c = 0; c < 3; c++) r.push(Math.round((pos.data[v * 3 + c] - q.o) / q.s));
        if (nor) { const x = nor.data[v * 3], y = nor.data[v * 3 + 1], z = nor.data[v * 3 + 2], l = Math.hypot(x, y, z) || 1; r.push(Math.round((x / l) * 127), Math.round((y / l) * 127), Math.round((z / l) * 127)); }
        if (col) for (let c = 0; c < 3; c++) r.push(Math.round(Math.sqrt(Math.min(1, Math.max(0, col.data[v * col.n + c]))) * 255));
        for (const t of morph) {
          for (let c = 0; c < 3; c++) r.push(Math.round((t.pos.data[v * 3 + c] - mq.o) / mq.s));
          if (t.nor) for (let c = 0; c < 3; c++) r.push(Math.round(Math.max(-2, Math.min(2, t.nor.data[v * 3 + c])) * 63));
        }
        const k = r.join();
        if (!seen.has(k)) { seen.set(k, rows.length); rows.push(r); }
        return seen.get(k);
      };
      const index = p.indices === undefined ? Array.from({ length: pos.count }, (_, i) => i) : read(p.indices).data;
      for (let i = 0; i < index.length; i += 3) { const t = [at(index[i]), at(index[i + 1]), at(index[i + 2])]; if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) order.push(...t); }
      let c = 0;
      const take = (T, n, type, ct, d) => { const a = new T(rows.length * n); rows.forEach((r, v) => { for (let i = 0; i < n; i++) a[v * n + i] = r[c + i]; }); c += n; return write(d ? delta(a, n) : a, type, ct, d ? { min: [0, 0, 0], max: [65535, 65535, 65535] } : {}); };
      const attributes = { POSITION: take(Uint16Array, 3, 'VEC3', 5123, true) };
      if (nor) attributes.NORMAL = take(Int8Array, 3, 'VEC3', 5120);
      if (col) attributes.COLOR_0 = take(Uint8Array, 3, 'VEC3', 5121);
      const targets = morph.map((t) => { const o = { POSITION: take(Uint16Array, 3, 'VEC3', 5123, true) }; if (t.nor) o.NORMAL = take(Int8Array, 3, 'VEC3', 5120); return o; });
      const big = rows.length > 65535, indices = write(delta(new (big ? Uint32Array : Uint16Array)(order), 1), 'SCALAR', big ? 5125 : 5123);
      done.set(key, { attributes, indices, ...(targets.length ? { targets } : {}), extras: { q, ...(mq ? { mq } : {}) } });
    }
    const r = done.get(key);
    delete p.targets;
    Object.assign(p, r);
  }
  for (const a of g.animations || []) for (const s of a.samplers) for (const k of ['input', 'output']) {
    const old = g.accessors[s[k]], d = read(s[k]);
    s[k] = write(new Float32Array(d.data), old.type, 5126, old.min ? { min: old.min, max: old.max } : {});
  }
  if (g.images?.length || g.skins?.length) throw new Error(`${file}: 画像や骨つきのモデルには対応していません`);
  Object.assign(g, { accessors, bufferViews, buffers: [{ byteLength: bytes }] });
  let json = Buffer.from(JSON.stringify(g)); json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
  const head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + json.length + bytes, 8); head.writeUInt32LE(json.length, 12); head.write('JSON', 16);
  mid.writeUInt32LE(bytes, 0); mid.write('BIN\0', 4);
  return gzipSync(Buffer.concat([head, json, mid, ...chunks]), { level: 9 });
}

let before = 0, after = 0;
for (const dir of ['items']) {
  mkdirSync(join(ROOT, 'pack', dir), { recursive: true });
  for (const f of readdirSync(join(ROOT, dir)).filter((n) => n.endsWith('.glb'))) {
    const from = join(ROOT, dir, f), out = pack(from), size = statSync(from).size;
    writeFileSync(join(ROOT, 'pack', dir, f.replace(/\.glb$/, '.bin')), out);
    before += size; after += out.length;
    console.log(`${join(dir, f).padEnd(36)} ${(size / 1024).toFixed(0).padStart(5)}KB → ${(out.length / 1024).toFixed(0).padStart(4)}KB`);
  }
}
console.log(`合計 ${(before / 1048576).toFixed(1)}MB → ${(after / 1048576).toFixed(1)}MB`);
