// アイテムとコインの見た目。同じ種類はまとめて描く。形は itemModels.js が読み込む。
import {
  AmbientLight, BoxGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Euler, IcosahedronGeometry, RingGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry,
  Quaternion, Scene, ShaderMaterial, Vector3, WebGLRenderTarget,
} from 'three';
import { KIND } from './effects.js';
import { CONFIG } from './config.js';
import { itemGeometry, itemMaterial } from './itemModels.js';
import { orbitOffset } from './items.js';

export const ITEM_NAMES = {
  mushroom: 'キノコ', mushroom3: 'トリプルキノコ', banana: 'バナナ', banana3: 'トリプルバナナ', green: 'ミドリこうら', green3: 'トリプルミドリこうら',
  red: 'アカこうら', red3: 'トリプルアカこうら', blue: 'アオこうら', bomb: 'バクダン', star: 'スター', thunder: 'サンダー', ink: 'イカスミ', bullet: 'ロケット',
};

const HALF = Math.PI / 2;

/** 角の丸い箱 */
function roundBox(size, r) {
  const g = new BoxGeometry(size, size, size, 5, 5, 5), p = g.attributes.position, n = g.attributes.normal, h = size / 2 - r, v = new Vector3(), c = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(...v.toArray().map((x) => Math.max(-h, Math.min(h, x))));
    v.sub(c).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
  }
  return g;
}

/** 虹色にゆらめく半透明の箱。ふちは白く光る */
const boxMaterial = () => new ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { time: { value: 0 } },
  vertexShader: `varying vec3 vP, vN, vV; varying float vS;
    void main(){ vP = position; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(instanceMatrix) * normal); vV = normalize(cameraPosition - w.xyz);
      vS = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.13; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float time; varying vec3 vP, vN, vV; varying float vS;
    vec3 hue(float h){ return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
    void main(){ vec3 a = abs(vP) / 0.62; float hi = max(a.x, max(a.y, a.z)), lo = min(a.x, min(a.y, a.z)), mid = a.x + a.y + a.z - hi - lo;
      float edge = smoothstep(0.80, 0.93, mid), f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
      vec3 c = mix(hue(vP.x * 0.38 + vP.y * 0.5 + vP.z * 0.24 + time * 0.22 + vS), vec3(1.0), 0.16);
      float shine = smoothstep(0.93, 1.0, sin((vP.x + vP.y - vP.z) * 2.2 + time * 2.6 + vS));
      c = mix(c, vec3(1.0), max(edge * 0.75, max(f * 0.35, shine * 0.5)));
      gl_FragColor = vec4(c, clamp(0.5 + edge * 0.45 + f * 0.25 + shine * 0.2, 0.0, 1.0)); }`,
});

/** 画面のアイテム欄に使う絵を、3Dの形から作る */
export function makeIcons(renderer, size = 192) {
  const scene = new Scene(), cam = new PerspectiveCamera(30, 1, 0.1, 20), sun = new DirectionalLight(0xffffff, 2.4);
  sun.position.set(2, 4, 3);
  scene.add(sun, new AmbientLight(0xffffff, 0.7));
  const target = new WebGLRenderTarget(size, size, { samples: 4 }), data = new Uint8Array(size * size * 4), out = {};
  const srgb = Uint8Array.from({ length: 256 }, (_, i) => { const v = i / 255; return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); });
  const alpha = renderer.getClearAlpha();
  renderer.setClearAlpha(0);
  renderer.setRenderTarget(target);
  const box = new Vector3(), mid = new Vector3();
  for (const id of [...Object.keys(ITEM_NAMES), 'coin', 'mushroom2', 'banana2', 'green2', 'red2']) {
    const m = new Mesh(itemGeometry(id).clone(), itemMaterial);
    // 絵として分かりやすい向きにする
    if (id === 'bullet') m.geometry.rotateY(-0.9).rotateZ(0.5);
    if (id === 'banana') m.geometry.rotateY(0.5);
    if (id === 'coin') m.geometry.rotateY(-0.5);
    m.geometry.computeBoundingBox();
    m.geometry.boundingBox.getSize(box); m.geometry.boundingBox.getCenter(mid);
    const d = Math.max(box.x, box.y, box.z) * (/^banana[23]/.test(id) ? 2.15 : /[23]$/.test(id) ? 1.95 : 2.2);          // 重ねた絵は、寄って大きく見せる
    cam.position.set(mid.x + d * 0.35, mid.y + d * 0.35, mid.z + d); cam.lookAt(mid);
    scene.add(m);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(target, 0, 0, size, size, data);
    const c = document.createElement('canvas'), g = c.getContext('2d'), img = g.createImageData(size, size);
    c.width = c.height = size;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const a = ((size - 1 - y) * size + x) * 4, b = (y * size + x) * 4;
      for (let j = 0; j < 3; j++) img.data[b + j] = srgb[data[a + j]];
      img.data[b + 3] = data[a + 3];
    }
    g.putImageData(img, 0, 0);
    out[id] = c.toDataURL();
    scene.remove(m); m.geometry.dispose();
  }
  renderer.setRenderTarget(null);
  renderer.setClearAlpha(alpha);
  target.dispose();
  return out;
}

const M = new Matrix4(), Q = new Quaternion(), E = new Euler(), V = new Vector3(), S = new Vector3();
const FLYING = ['banana', 'green', 'red', 'blue', 'bomb', 'mushroom', 'star'];
const rnd = () => Math.random() - 0.5;

/** 割れたかけら。回りながら飛び散り、小さくなって消える */
export class Shards {
  constructor(scene, max = 240) {
    const m = itemMaterial.clone();
    m.vertexColors = false; m.side = DoubleSide;
    // 薄い三角のかけら。コインのときは丸い形で使う
    this.kinds = { glass: new CylinderGeometry(0.5, 0.5, 0.09, 3), coin: new CylinderGeometry(0.42, 0.42, 0.14, 12), paper: new PlaneGeometry(0.7, 1) };
    this.mesh = {};
    for (const id in this.kinds) {
      const o = this.mesh[id] = new InstancedMesh(this.kinds[id], id === 'paper' ? new MeshBasicMaterial({ side: DoubleSide }) : m, max);
      o.setColorAt(0, new Color(1, 1, 1));
      o.count = 0; o.frustumCulled = false; scene.add(o);
    }
    this.max = max; this.list = []; this.color = new Color();
  }

  burst(x, y, z, n, { colors, speed = 7, up = 6, size = 0.5, life = 0.7, vx = 0, vz = 0, kind = 'glass', spread = 0.3 }) {
    for (let i = 0; i < n && this.list.length < this.max; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.8, v = speed * (0.35 + Math.random() * 0.8), c = Math.cos(a), s = Math.sin(a);
      this.list.push({ x: x + c * spread, y: y + rnd() * spread * 2, z: z + s * spread, vx: vx + c * v, vy: up * (0.25 + Math.random() * 0.85), vz: vz + s * v, ground: y - 1.2,
        rx: Math.random() * 6, ry: Math.random() * 6, wx: rnd() * 22, wy: rnd() * 22, size: size * (0.5 + Math.random() * 0.7), life, max: life, kind, color: colors[i % colors.length] });
    }
  }

  /** ひらひら落ちる紙ふぶき1枚 */
  paper(x, y, z, vx, vy, vz, color) {
    if (this.list.length < this.max) this.list.push({ x, y, z, vx, vy, vz, ground: -Infinity, rx: Math.random() * 6, ry: Math.random() * 6, wx: rnd() * 16, wy: rnd() * 10, size: 0.2 + Math.random() * 0.12, life: 3, max: 3, kind: 'paper', color });
  }

  update(dt) {
    for (const id in this.mesh) this.mesh[id].count = 0;
    this.list = this.list.filter((p) => (p.life -= dt) > 0);
    for (const p of this.list) {
      if (p.kind === 'paper') { p.vy += (-2 - p.vy) * 1.9 * dt; p.x += Math.sin(p.life * 5 + p.wx) * dt * 0.8; } else p.vy -= 20 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.wx * dt; p.ry += p.wy * dt;
      if (p.y < p.ground && p.vy < 0) { p.y = p.ground; p.vy *= -0.4; p.vx *= 0.7; p.vz *= 0.7; }
      const o = this.mesh[p.kind], k = p.size * Math.min(1, (p.life / p.max) * 2);
      o.setMatrixAt(o.count, M.compose(V.set(p.x, p.y, p.z), Q.setFromEuler(E.set(p.rx, p.ry, 0, 'YXZ')), S.setScalar(k)));
      o.setColorAt(o.count++, this.color.setHex(p.color));
    }
    for (const id in this.mesh) { const o = this.mesh[id]; o.visible = o.count > 0; if (o.visible) o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; }
  }
}

/** 大爆発。ふくらむ火の玉と、地面を走る衝撃波。同時に4つまで */
class Blasts {
  constructor(scene) {
    const ball = new IcosahedronGeometry(1, 5), ring = new RingGeometry(0.55, 1, 48).rotateX(-HALF);
    const noise = `float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float fire(vec3 p){ return n3(p) * 0.55 + n3(p * 2.1) * 0.3 + n3(p * 4.3) * 0.15; }`;
    this.list = Array.from({ length: 4 }, () => {
      const u = { t: { value: 0 }, seed: { value: 0 }, hot: { value: new Color() }, mid: { value: new Color() }, cool: { value: new Color() } };
      const fire = new Mesh(ball, new ShaderMaterial({
        uniforms: u, transparent: true, depthWrite: false,
        vertexShader: `uniform float t, seed; varying vec3 vP; varying float vF; ${noise}
          void main(){ vP = position; float b = fire(position * 2.2 + vec3(seed, -t * 1.6, 0.0)); vec3 p = position * (0.84 + b * 0.36);
            vec4 w = modelMatrix * vec4(p, 1.0); vF = abs(dot(normalize(mat3(modelMatrix) * position), normalize(cameraPosition - w.xyz))); gl_Position = projectionMatrix * viewMatrix * w; }`,
        // 中心の白から外側の色へ冷めていき、最後は穴があくように消える
        fragmentShader: `uniform float t, seed; uniform vec3 hot, mid, cool; varying vec3 vP; varying float vF; ${noise}
          void main(){ float n = fire(vP * 2.8 + vec3(seed, -t * 2.6, seed)); float heat = n + vF * 0.42 - t * 0.85 + 0.12;
            vec3 c = mix(cool, mid, smoothstep(0.1, 0.42, heat)); c = mix(c, hot, smoothstep(0.42, 0.72, heat)); c = mix(c, vec3(1.0), smoothstep(0.75, 1.0, heat));
            float gone = smoothstep(0.45, 1.0, t); float a = smoothstep(gone * 0.9 - 0.08, gone * 0.9 + 0.08, n) * smoothstep(0.0, 0.22, vF) * (1.0 - smoothstep(0.85, 1.0, t));
            gl_FragColor = vec4(c, a * 0.96); }`,
      }));
      const wave = new Mesh(ring, new ShaderMaterial({
        uniforms: u, transparent: true, depthWrite: false, side: DoubleSide,
        vertexShader: 'varying float r; void main(){ r = length(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform float t; uniform vec3 hot; varying float r; void main(){ float k = smoothstep(0.55, 0.93, r) * smoothstep(1.0, 0.95, r); gl_FragColor = vec4(mix(hot, vec3(1.0), 0.5), k * 0.85 * (1.0 - smoothstep(0.1, 0.6, t))); }',
      }));
      fire.renderOrder = 4; wave.renderOrder = 3;
      fire.visible = wave.visible = false;
      scene.add(fire, wave);
      return { fire, wave, u, t: 9, radius: 1 };
    });
    this.next = 0;
  }

  start(x, y, z, radius, colors) {
    const b = this.list[this.next++ % this.list.length];
    b.t = 0; b.radius = radius; b.u.seed.value = Math.random() * 20;
    ['hot', 'mid', 'cool'].forEach((k, i) => b.u[k].value.setHex(colors[i]).convertLinearToSRGB());      // 画面にそのまま出す色
    b.fire.position.set(x, y, z); b.wave.position.set(x, y + 0.15, z);
  }

  update(dt) {
    for (const b of this.list) {
      b.t += dt;
      const t = b.t / 1.05, on = t < 1;
      b.fire.visible = b.wave.visible = on;
      if (!on) continue;
      b.u.t.value = t;
      const r = b.radius * (0.12 + 0.88 * (1 - (1 - Math.min(1, t * 2.3)) ** 3)) + t * 0.5;
      b.fire.scale.set(r, r * 0.95, r);
      b.wave.scale.setScalar(b.radius * (0.3 + 2.3 * (1 - (1 - Math.min(1, t * 1.6)) ** 2)));
    }
  }
}

export class ItemsView {
  /** fx = { particles, sparks } */
  constructor(scene, fx) {
    this.fx = fx;
    const make = (geo, max, m = itemMaterial) => { const o = new InstancedMesh(geo, m, max); o.count = 0; o.frustumCulled = false; scene.add(o); return o; };
    this.shadows = make(new CircleGeometry(1, 14).rotateX(-HALF), 260,
      new MeshBasicMaterial({ color: 0x10202c, transparent: true, opacity: 0.28, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.marks = make(itemGeometry('question'), 90, new MeshBasicMaterial({ transparent: true }));      // 箱の色に埋もれないよう、後から重ねる
    this.marks.renderOrder = 3;
    this.boxes = make(roundBox(1.24, 0.13), 90, boxMaterial());
    this.boxes.renderOrder = 2;
    this.coins = make(itemGeometry('coin'), 170);
    this.shots = Object.fromEntries(FLYING.map((id) => [id, make(itemGeometry(id), 40)]));
    this.squids = make(itemGeometry('squid'), 8);
    this.bolts = make(itemGeometry('thunder'), 8, new MeshBasicMaterial({ color: 0xfff27a }));
    this.blasts = new Blasts(scene);
    this.strikes = [];
    this.trail = 0;
  }

  _put(mesh, x, y, z, rx, ry, rz, s, tall = 1) {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    mesh.setMatrixAt(mesh.count++, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(s, s * tall, s)));
  }

  /** views はレースの entries と同じ並び。alpha は物理計算の1刻みの間のどこか */
  update(dt, alpha, time, race, views, step, camera) {
    const items = race.items, all = [this.shadows, this.boxes, this.marks, this.squids, this.bolts, this.coins, ...Object.values(this.shots)];
    for (const m of all) m.count = 0;
    const cam = camera.position, far = (o) => (o.x - cam.x) ** 2 + (o.z - cam.z) ** 2 > 170 * 170;       // 遠すぎる物は描かない
    this.boxes.material.uniforms.time.value = time;
    const big = CONFIG.items.boxSize / 1.24;
    const grow = (w) => (w > 0 ? 0 : 1);
    items.boxes.forEach((b, i) => {
      b.show = Math.min(1, (b.show ?? 1) * grow(b.wait) + (b.wait > 0 ? 0 : dt * 5));
      if (b.wait > 0 || far(b)) return;
      this._put(this.boxes, b.x, b.y + Math.sin(time * 2.4 + i) * 0.1, b.z, 0.3, time * 1.1 + i, 0.2, b.show * big);
      this._put(this.marks, b.x, b.y + Math.sin(time * 2.4 + i) * 0.1, b.z, 0, Math.atan2(cam.x - b.x, cam.z - b.z), 0, 1.05 * b.show * big);
      this._put(this.shadows, b.x, b.y - CONFIG.items.boxSize * 0.62 - 0.1, b.z, 0, 0, 0, 0.62 * b.show * big);
    });
    items.coins.forEach((c, i) => {
      if (c.wait > 0 || far(c)) return;
      this._put(this.coins, c.x, c.y, c.z, 0, time * 3 + i * 0.35, 0, 1);
      this._put(this.shadows, c.x, c.y - 0.7, c.z, 0, 0, 0, 0.36);
    });
    this.trail += dt;
    const puff = this.trail > 1 / 40;
    if (puff) this.trail = 0;
    for (const s of items.shots) {
      let { x, y, z, yaw } = s, rx = 0, rz = 0, size = 1, tall = 1;
      if (s.held) {                                   // 構えている物は、画面に出ている車の位置に合わせる
        const v = views[s.owner.index], k = s.owner.kart, out = (k.reach + k.radius + 0.75);
        x = v.pos.x - Math.sin(v.yaw) * out; y = v.pos.y; z = v.pos.z - Math.cos(v.yaw) * out; yaw = v.yaw; size = 0.65;
        if (s.phase !== undefined) {                  // トリプルは周りを回る
          const [dx, dz] = orbitOffset(k, v.yaw, (items.time + (alpha - 1) * step) * CONFIG.items.orbitSpeed + s.phase);
          x = v.pos.x + dx; z = v.pos.z + dz; size = 0.72; if (s.type !== 'banana') yaw = time * 9;
        }
      } else if (!s.still) { const back = (1 - alpha) * step; x -= s.vx * back; y -= s.vy * back; z -= s.vz * back; }
      const v = Math.hypot(s.vx, s.vz);
      if (s.type === 'banana') size *= 0.85 * (1 + Math.sin(time * 9 + s.age) * 0.03);
      if ((s.type === 'green' || s.type === 'red') && !s.held && !s.still) yaw = s.age * 13;
      if (s.type === 'blue') { yaw = time * (s.phase === 'drop' || s.phase === 'lift' ? 22 : 11); size = 1.3; if (s.phase === 'lift' || s.phase === 'drop') tall = 1 + Math.max(-0.28, Math.min(0.4, Math.abs(s.vy) * (s.phase === 'lift' && s.vy < 0 ? -0.06 : 0.022))); if (s.phase === 'hover') y += Math.sin(time * 9) * 0.07; if (s.phase === 'drop') rx = 0.35; }
      if (s.type === 'bomb' && !s.held && !s.still) size *= 1 + Math.max(0, Math.sin(s.age * s.age * 9)) * 0.16;
      if (s.loose && s.still) {                         // 消える前に、ぷるぷる震えてふくらむ
        const u = Math.min(1, Math.max(0, 1 - (CONFIG.items.looseLife - s.age) / 0.9));
        size *= 1 + u * u * 0.45 + Math.sin(time * 38) * 0.1 * u; rz = Math.sin(time * 45) * 0.16 * u;
      }
      if (s.type === 'coin') this._put(this.coins, x, y + 0.7, z, 0, time * (s.still ? 3 : 11) + (s.id || 0), rz, size);
      else this._put(this.shots[s.type], x, y, z, rx, yaw, rz, size, tall);
      const ground = s.held || s.loc.y === undefined ? y : s.loc.y;
      if (y - ground < 7) this._put(this.shadows, x, ground + 0.04, z, 0, 0, 0, 0.5 * size);
      if (!puff || s.held || s.still) continue;
      const P = this.fx.particles;
      if (s.type === 'red') P.spawn(x, y + 0.6, z, 0, 0, 0, { color: 0xff8f6b, size: 0.28, life: 0.3, alpha: 0.6, kind: KIND.SMOKE });
      if (s.type === 'blue') P.spawn(x, y + 0.5, z, rnd() * 2, -1, rnd() * 2, { color: 0x73b4ff, size: 0.6, life: 0.35, kind: KIND.STAR });
      if (s.type === 'blue') for (let i = 0; i < 2; i++) this.fx.sparks.spawn(x, y + 0.1, z, rnd() * 9, 2 + Math.random() * 3, rnd() * 9, { color: 0x9fd0ff, life: 0.3 });
      if (s.type === 'blue' && (s.phase === 'drop' || (s.phase === 'lift' && s.vy > 3))) for (let i = 0; i < 4; i++) P.spawn(x + rnd() * 0.7, y + 0.5 - s.vy * step * i * 0.4, z + rnd() * 0.7, s.vx * 0.9, 0, s.vz * 0.9, { color: 0x8fdcff, size: 0.75, life: 0.32, kind: KIND.GLOW });      // 跳び上がりと急降下の光の尾
      if (s.type === 'bomb') this.fx.sparks.spawn(x, y + 1.3, z, rnd() * 4 + s.vx * 0.5, 3, rnd() * 4 + s.vz * 0.5, { color: 0xffe07a, life: 0.25 });
      if (s.type === 'green' && v > 5) P.spawn(x, ground + 0.2, z, 0, 0.5, 0, { color: 0xf4f6fa, size: 0.3, life: 0.25, alpha: 0.5, grow: 1.5, kind: KIND.SMOKE });
    }
    this._squids(items, views, time);
    this.strikes = this.strikes.filter((b) => (b.t += dt) < 0.6);
    for (const b of this.strikes) if (b.t < 0.32 || Math.sin(b.t * 70) > -0.2) this._put(this.bolts, b.v.pos.x, b.v.pos.y + 0.3, b.v.pos.z, 0, Math.atan2(cam.x - b.v.pos.x, cam.z - b.v.pos.z), 0, 2.4 * (1 - b.t), 2.2);
    for (const m of all) { m.visible = m.count > 0; if (m.visible) m.instanceMatrix.needsUpdate = true; }
    this._events(items, views);
    this.blasts.update(dt);
  }

  /** イカ。上から目の前に降りてきて、ためてからスミを吐き、飛び去る */
  _squids(items, views, time) {
    const T = CONFIG.items.squidTime, ease = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
    for (const q of items.squids) {
      if (!q.entry.isPlayer || items.race.demo) continue;                // ほかの車に来たイカは見せない
      const v = views[q.entry.index], fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), away = Math.max(0, q.t - T - 0.25);
      const out = v.halfL + 2.8 + away * 6, y = 0.35 + (1 - ease(q.t / 0.45)) * 6 + away * away * 26 + Math.sin(time * 7) * 0.08;
      const puff = q.t < T ? 1 + 0.22 * ease((q.t - T + 0.4) / 0.4) : 1 - 0.25 * Math.max(0, 1 - (q.t - T) * 5);   // ふくらんで、しぼむ
      this._put(this.squids, v.pos.x + fx * out, v.pos.y + y, v.pos.z + fz * out, 0, v.yaw + Math.PI + Math.sin(time * 5) * 0.12, Math.sin(time * 6) * 0.08, 1.8 * puff, 2 - puff);
    }
  }

  _spray(e, n, speed, o) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random();
      const v = speed * (0.6 + Math.random() * 0.6), c = Array.isArray(o.color) ? o.color[i % o.color.length] : o.color;
      this.fx.particles.spawn(e.x, e.y, e.z, Math.cos(a) * v, 1 + Math.random() * speed * 0.7, Math.sin(a) * v, { size: 0.4, life: 0.45, gravity: 9, ...o, color: c });
    }
  }

  _events(items, views) {
    const P = this.fx.particles;
    for (const e of items.events) {
      if ((e.type === 'throw' || e.type === 'drop') && e.index >= 0) views[e.index]?.throwPose(e.back);
      if (e.type === 'score' && e.index >= 0) views[e.index]?.cheer();
      if (e.type === 'box') {                         // 箱が虹色のガラスのように割れる
        this.fx.shards.burst(e.x, e.y, e.z, 20, { colors: [0xff5a8a, 0xffc93a, 0x6cf07a, 0x43c8ff, 0xa06bff, 0xffffff], speed: 8, up: 9, size: 0.6, spread: 0.8 });
        P.spawn(e.x, e.y, e.z, 0, 0, 0, { color: 0xffffff, size: 3.4, life: 0.13, alpha: 0.7, kind: KIND.GLOW });
        this._spray(e, 6, 5, { color: [0xffffff, 0xfff27a], size: 0.7, life: 0.45, kind: KIND.STAR });
      }
      if (e.type === 'coin') this._spray(e, 5, 3, { color: 0xffe14a, size: 0.42, life: 0.35, kind: KIND.STAR });
      if (e.type === 'bounce') this._spray(e, 5, 4, { color: 0xffffff, size: 0.25, life: 0.25 });
      if (e.type === 'break') this.fx.shards.burst(e.x, e.y + 0.4, e.z, 11, { colors: { banana: [0xffd21c, 0xfff0a8], red: [0xee1f1f, 0xfff6e2, 0xffcf7d], blue: [0x1a5cff, 0xfff6e2], bomb: [0x1b2036, 0xff8a1f] }[e.id] || [0x12b83e, 0xfff6e2, 0xffcf7d], speed: 6, up: 8, size: 0.5 });
      if (e.type === 'pop') {                         // ポンと白い煙になって消える
        const at = { x: e.x, y: e.y + 0.6, z: e.z };
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          P.spawn(at.x + Math.cos(a) * 0.3, at.y + rnd() * 0.5, at.z + Math.sin(a) * 0.3, Math.cos(a) * 3.6, 0.8 + Math.random() * 1.6, Math.sin(a) * 3.6, { color: 0xffffff, size: 0.75, life: 0.5, grow: 1.8, drag: 4, alpha: 0.9, kind: KIND.SMOKE });
        }
        this._spray(at, 7, 4.5, { color: [0xfff27a, 0xffffff], size: 0.5, life: 0.4, kind: KIND.STAR });
        P.spawn(at.x, at.y, at.z, 0, 0, 0, { color: 0xffffff, size: 0.9, life: 0.28, grow: 9, alpha: 0.8, kind: KIND.RING });
      }
      if (e.type === 'use' && e.id === 'thunder') this._ring(e, 0xffee6a, 60);
      if (e.type === 'use' && e.id === 'ink') this._spray(e, 16, 5, { color: [0x15131c, 0x3b1d66], size: 0.6, gravity: 6, life: 0.8 });
      if (e.type === 'orbit') this._ring(e, 0xffffff, 12);
      if (e.type === 'bolt') {
        const v = views[e.index];
        this.strikes.push({ v, t: 0 });
        this._ring(v.pos, 0xfff27a, 16);
      }
      if (e.type === 'squirt' && !items.race.demo && views[e.index].kart === items.race.player.kart) {
        const v = views[e.index], fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), out = v.halfL + 2;
        for (let i = 0; i < 22; i++) P.spawn(v.pos.x + fx * out, v.pos.y + 1.7, v.pos.z + fz * out, v.kart.vx - fx * (5 + Math.random() * 7) + rnd() * 5, 1 + rnd() * 4, v.kart.vz - fz * (5 + Math.random() * 7) + rnd() * 5, { color: i % 4 ? 0x15131c : 0x3a2f5c, size: 0.35 + Math.random() * 0.5, life: 0.5, gravity: 5 });
      }
      if (e.type === 'use' && e.id === 'star') this._ring(e, 0xffee6a, 14);
      if (e.type === 'explode') {
        const blue = e.id === 'blue', R = e.radius * 0.95, y = e.y - 0.5;
        this.blasts.start(e.x, y, e.z, R, blue ? [0xaef0ff, 0x2f8bff, 0x1a2fb8] : [0xffe65a, 0xff7a12, 0xb81e08]);
        P.spawn(e.x, e.y + 1.5, e.z, 0, 0, 0, { color: blue ? 0xc8ecff : 0xfff0b8, size: R * 5, life: 0.2, kind: KIND.GLOW });      // せん光
        for (let i = 0; i < 26; i++) {                                         // 地面をはう土煙と、立ちのぼる煙
          const a = (i / 26) * Math.PI * 2, low = i % 3, v = low ? 13 + Math.random() * 7 : 3, d = low ? R * 0.35 : R * 0.3;
          P.spawn(e.x + Math.cos(a) * d, e.y + (low ? 0.2 : 2), e.z + Math.sin(a) * d, Math.cos(a) * v, low ? 1 : 6 + Math.random() * 4, Math.sin(a) * v,
            { color: low ? 0xe6e1d8 : 0x6b6672, size: low ? 1.5 : 2.2, life: low ? 0.9 : 1.4, grow: 3.4, drag: 2.6, alpha: 0.6, kind: KIND.SMOKE });
        }
        for (let i = 0; i < 46; i++) this.fx.sparks.spawn(e.x, e.y + 0.8, e.z, rnd() * 46, 6 + Math.random() * 20, rnd() * 46, { color: i % 3 ? (blue ? 0x8fd8ff : 0xffb43a) : 0xffffff, life: 0.5 + Math.random() * 0.4, width: 0.06, ground: y + 0.05 });
        this.fx.shards.burst(e.x, e.y + 1, e.z, 16, { colors: blue ? [0x1a5cff, 0xfff6e2, 0xffc61a] : [0x1b2036, 0x3a4256, 0xff7a1a], speed: 14, up: 15, size: 0.7, life: 1.1 });
      }
    }
  }

  _ring(e, color, grow) { this.fx.particles.spawn(e.x, e.y + 0.6, e.z, 0, 0, 0, { color, size: 1, life: 0.4, grow, alpha: 0.85, kind: KIND.RING }); }
}
