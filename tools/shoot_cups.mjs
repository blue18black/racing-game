// カップの絵(img/cups/)を作る。金の枠にはめた宝石を3Dで組み立てて撮る。
// 使い方: serve.py を動かしておき、tools で node shoot_cups.mjs <保存先>
// 出力: cube.png など4枚(512x512、背景は透明)。img/cups/ には、256x256 の webp にして置く
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';

const out = process.argv[2];
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 400)));
page.on('pageerror', (e) => console.log(e.message));
await page.goto(`${process.env.GAME_URL || 'http://localhost:8000/'}?debug=menu`);
const shots = await page.evaluate(async () => {
  const T = await import('/js/vendor/three.module.min.js');
  const V = (x, y, z) => new T.Vector3(x, y, z), SIZE = 512;
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(2); r.setSize(SIZE, SIZE, false); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;

  // 映りこみ。暗い部屋に、大きな照明の板をいくつか置く
  const room = new T.Scene(); room.background = new T.Color(0x26335c);
  const panel = (w, h, x, y, z, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  panel(7, 3, -4, 6, 4, 0xffffff, 7); panel(2, 7, 7, 1, 3, 0xfff0d8, 4); panel(2, 6, -7, 0, 1, 0xcfe4ff, 3); panel(9, 2, 0, -5, 4, 0xffd9a0, 1.6); panel(5, 3, 3, 4, -6, 0xffffff, 3);
  const env = new T.PMREMGenerator(r).fromScene(room, 0.015).texture;

  const gold = new T.MeshPhysicalMaterial({ color: 0xffb82e, metalness: 1, roughness: 0.2, envMapIntensity: 1.25, clearcoat: 0.6, clearcoatRoughness: 0.1 });
  const plate = new T.MeshPhysicalMaterial({ color: 0xffc02e, metalness: 0.75, roughness: 0.3, emissive: 0xc87800, emissiveIntensity: 0.55, clearcoat: 1, clearcoatRoughness: 0.1 });          // 平らな面は、映りこみだけだと暗くなるので、少し光らせる
  const tube = (a, b, w) => { const d = b.clone().sub(a), m = new T.Mesh(new T.CylinderGeometry(w, w, d.length(), 20), gold); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m; };
  const ball = (p, w) => { const m = new T.Mesh(new T.SphereGeometry(w, 24, 16), gold); m.position.copy(p); return m; };

  /** 宝石。面ごとに色の濃さを変え、下のほうほど明るくして、光が中を通ったように見せる */
  const gem = (faces, [dark, mid, light], glow = 0.35) => {
    const pos = [], col = [], c = new T.Color(), D = new T.Color(dark), M = new T.Color(mid), L = new T.Color(light);
    const ys = faces.flat().map((p) => p.y), y0 = Math.min(...ys), y1 = Math.max(...ys);
    faces.forEach((f, n) => {
      const centre = f.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(f.length), jit = ((n * 7919) % 11) / 11;
      f.forEach((p, i) => {
        for (const q of [p, f[(i + 1) % f.length], centre]) {
          const h = (q.y - y0) / (y1 - y0), k = Math.min(1, Math.max(0, 0.12 + 0.6 * (1 - h) + (jit - 0.5) * 0.4 + (q === centre ? 0.16 : -0.1)));
          c.copy(k < 0.5 ? D : M).lerp(k < 0.5 ? M : L, (k % 0.5) * 2); pos.push(q.x, q.y, q.z); col.push(c.r, c.g, c.b);
        }
      });
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new T.MeshPhysicalMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide, roughness: 0.06, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.05, ior: 2 });
    m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vColor.rgb * ${glow.toFixed(2)};`); };
    return new T.Mesh(g, m);
  };
  const star = (R, d) => {
    const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? R * 0.5 : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: R * 0.09, bevelThickness: R * 0.12, bevelSegments: 4 }); return new T.Mesh(g, plate);
  };

  const make = {
    /** ルビーの箱。金の枠と、面ごとの星 */
    cube(g) {
      const s = 1, P = (x, y, z) => V(x * s, y * s, z * s), faces = [];
      for (const [n, u, v] of [[V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)], [V(1, 0, 0), V(0, 0, -1), V(0, 1, 0)], [V(0, 1, 0), V(1, 0, 0), V(0, 0, -1)], [V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0)], [V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0)], [V(0, -1, 0), V(1, 0, 0), V(0, 0, 1)]]) {
        const at = (a, b, k) => n.clone().multiplyScalar(k).addScaledVector(u, a).addScaledVector(v, b), o = 0.98, i = 0.66;
        const A = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        A.forEach(([a, b], j) => { const [c, d] = A[(j + 1) % 4]; faces.push([at(a * o, b * o, 0.98), at(c * o, d * o, 0.98), at(c * i, d * i, 1.17), at(a * i, b * i, 1.17)]); });
        faces.push(A.map(([a, b]) => at(a * i, b * i, 1.17)));
        const t = star(0.47, 0.08); t.position.copy(n).multiplyScalar(1.17); t.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(u, v, n)); g.add(t);
      }
      g.add(gem(faces, [0x7a0012, 0xf0101f, 0xff6a3a]));
      const c = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) c.push(P(x, y, z));
      c.forEach((a, i) => { g.add(ball(a, 0.19)); c.slice(i + 1).forEach((b) => { if (Math.abs(a.distanceTo(b) - 2) < 0.01) g.add(tube(a, b, 0.115)); }); });
      g.rotation.set(0.5, -0.68, 0); g.scale.setScalar(0.86);
    },
    /** 琥珀のピラミッド。金の帯と、宙に浮いた金の頂 */
    pyramid(g) {
      const ring = (y, w) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, z]) => V(x * w, y, z * w));
      const at = (y) => 1.42 * (1 - (y + 1.05) / 2.6), faces = [], lv = [-1.05, -0.4, 0.2, 0.72];
      for (let n = 0; n < 3; n++) { const a = ring(lv[n], at(lv[n])), b = ring(lv[n + 1], at(lv[n + 1])); a.forEach((p, i) => { const j = (i + 1) % 4, q = [p, a[j], b[j], b[i]], m1 = p.clone().lerp(a[j], 0.5), m2 = b[i].clone().lerp(b[j], 0.5), out = m1.clone().setY(0).normalize().multiplyScalar(0.07), mid = m1.clone().lerp(m2, 0.5).add(out); for (let e = 0; e < 4; e++) faces.push([q[e], q[(e + 1) % 4], mid]); }); }
      faces.push(ring(0.72, at(0.72)));
      g.add(gem(faces, [0xa83200, 0xff8000, 0xffd420]));
      lv.forEach((y, n) => { const c = ring(y, at(y) + 0.02), w = n ? 0.075 : 0.13; c.forEach((p, i) => { g.add(ball(p, w * 1.35)); g.add(tube(p, c[(i + 1) % 4], w)); if (n < 3) g.add(tube(p, ring(lv[n + 1], at(lv[n + 1]) + 0.02)[i], 0.085)); }); });
      const cap = new T.Mesh(new T.ConeGeometry(at(0.72) * 1.36, 0.92, 4), plate); cap.geometry = cap.geometry.toNonIndexed(); cap.geometry.computeVertexNormals(); cap.rotation.y = Math.PI / 4; cap.position.y = 1.43; g.add(cap);
      g.rotation.set(0.3, -0.5, 0); g.position.y = -0.3; g.scale.setScalar(0.8);
    },
    /** サファイアの玉。惑星のような金の輪 */
    sphere(g) {
      const p = new T.IcosahedronGeometry(1.24, 2).attributes.position, faces = [];
      for (let i = 0; i < p.count; i += 3) faces.push([0, 1, 2].map((k) => new T.Vector3().fromBufferAttribute(p, i + k)));
      const ball0 = gem(faces, [0x001f8c, 0x0a78ff, 0x4fe0ff]); ball0.rotation.set(0.3, 0.4, 0.1); g.add(ball0);
      const band = new T.Group(), flat = (R, w, t) => { const m = new T.Mesh(new T.LatheGeometry([[-w, -t], [w, -t], [w + t, 0], [w, t], [-w, t], [-w - t, 0], [-w, -t]].map(([x, y]) => new T.Vector2(R + x, y)), 128), gold); band.add(m); };
      flat(1.66, 0.13, 0.05); flat(1.95, 0.045, 0.035);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, m = gem([[V(0.1, 0, 0), V(0, 0, 0.1), V(0, 0.1, 0)], [V(0, 0, 0.1), V(-0.1, 0, 0), V(0, 0.1, 0)], [V(-0.1, 0, 0), V(0, 0, -0.1), V(0, 0.1, 0)], [V(0, 0, -0.1), V(0.1, 0, 0), V(0, 0.1, 0)]], [0x0a5cff, 0x6fd8ff, 0xffffff]); m.position.set(Math.cos(a) * 1.66, 0.045, Math.sin(a) * 1.66); band.add(m); }
      band.rotation.set(0.42, 0, -0.36); g.add(band); g.scale.setScalar(0.88);
    },
    /** アメジストの宝石。金の王冠の台座 */
    diamond(g) {
      const N = 8, ring = (R, y, off = 0) => Array.from({ length: N }, (_, i) => { const a = ((i + off) / N) * Math.PI * 2; return V(Math.sin(a) * R, y, Math.cos(a) * R); }), faces = [];
      const top = ring(0.82, 0.98), up = ring(1.2, 0.68, 0.5), belt = ring(1.5, 0.3), low = ring(0.78, -0.62, 0.5), tip = V(0, -1.5, 0);
      faces.push(top); for (let i = 0; i < N; i++) { const j = (i + 1) % N, h = (i + N - 1) % N; faces.push([top[i], up[i], top[j]], [top[i], up[h], belt[i], up[i]], [up[i], belt[i], belt[j]], [belt[i], low[i], belt[j]], [belt[i], low[h], tip, low[i]]); }
      g.add(gem(faces, [0x3c0498, 0x9420ff, 0xff7cf4], 0.42));
      belt.forEach((p, i) => { const q = belt[(i + 1) % N]; g.add(tube(p, q, 0.075)); g.add(ball(p, 0.13)); const t = p.clone().lerp(tip, 0.3).multiplyScalar(1.03); g.add(tube(p, t, 0.06)); g.add(ball(t, 0.075)); });
      g.rotation.set(0.42, 0.2, -0.1); g.position.y = 0.16; g.scale.setScalar(0.98);
    },
  };

  const res = {};
  for (const id of Object.keys(make)) {
    const s = new T.Scene(), g = new T.Group(), cam = new T.PerspectiveCamera(24, 1, 0.1, 50); s.environment = env;
    cam.position.set(0, 0, 9.6); make[id](g); s.add(g);
    const key = new T.DirectionalLight(0xffffff, 2.4); key.position.set(-3, 5, 6); const rim = new T.DirectionalLight(0xbfd8ff, 2); rim.position.set(4, 2, -5); s.add(key, rim);
    r.render(s, cam);
    // 仕上げ。濃いふち、下の影、きらめき
    const c = document.createElement('canvas'), x = c.getContext('2d'), W = (c.width = c.height = SIZE * 2), k = W / 64;
    const src = r.domElement, line = document.createElement('canvas'), l = line.getContext('2d'); line.width = line.height = W;
    for (let i = 0; i < 48; i++) l.drawImage(src, Math.cos((i / 48) * 6.2832) * k * 1.15, Math.sin((i / 48) * 6.2832) * k * 1.15);
    l.globalCompositeOperation = 'source-in'; l.fillStyle = '#131b40'; l.fillRect(0, 0, W, W);
    x.drawImage(line, 0, 0); x.drawImage(src, 0, 0);
    const twinkle = (px, py, R) => { x.save(); x.translate(px * W, py * W); const q = x.createRadialGradient(0, 0, 0, 0, 0, R * k * 1.1); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(-R * k * 1.2, -R * k * 1.2, R * k * 2.4, R * k * 2.4); x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832, d = (i % 2 ? 0.13 : 1) * R * k * 1.7; x.lineTo(Math.cos(a) * d, Math.sin(a) * d); } x.fill(); x.restore(); };
    for (const t of { cube: [[0.27, 0.27, 4], [0.76, 0.7, 2.2]], pyramid: [[0.46, 0.2, 4], [0.24, 0.72, 2.2]], sphere: [[0.36, 0.3, 4], [0.84, 0.4, 2.2]], diamond: [[0.3, 0.3, 4], [0.74, 0.36, 2.2]] }[id]) twinkle(...t);
    const small = document.createElement('canvas'); small.width = small.height = SIZE; const y = small.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, SIZE, SIZE);
    res[id] = small.toDataURL('image/png').split(',')[1];
  }
  return res;
});
for (const [id, data] of Object.entries(shots)) writeFileSync(`${out}/${id}.png`, Buffer.from(data, 'base64'));
await browser.close();
