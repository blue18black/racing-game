// Track(計算)とテーマ(色)から、コース全体の見た目を自動生成する。
import {
  BufferGeometry, BufferAttribute, Color, Mesh, MeshLambertMaterial, MeshBasicMaterial, InstancedMesh,
  Group, Matrix4, Quaternion, Vector3, SphereGeometry, PlaneGeometry, CircleGeometry, CanvasTexture, BoxGeometry, CylinderGeometry, ConeGeometry, TorusGeometry,
  Points, ShaderMaterial, AdditiveBlending, SRGBColorSpace, RepeatWrapping, BackSide, DoubleSide, Fog, HemisphereLight, DirectionalLight,
} from 'three';
import { EDGE_DROP, CURB_WIDTH, ISLAND_EDGE, NOSE } from './track.js';
import { PROPS } from './props.js';
import { FINE } from './models.js';
import { SIZE } from './gimmicks.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { atDetail, noise3, part } from './shapes.js';
import { Surfaces } from './surface.js';
import { makeForks } from './forkView.js';

/** 飾りの細かさ。2=いちばん細かい。重いPCでは main.js が下げる */
export const LOD = { level: 2 };
const AREA = FINE ? 85 : 140;                      // 飾りをまとめて描く区画の大きさ
const mod = (a, n) => ((a % n) + n) % n;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 四角形を1枚ずつ、別々の色で積み上げる */
class QuadBuilder {
  constructor() { this.pos = []; this.col = []; this.idx = []; this.c = new Color(); }
  quad(a, b, c, d, color) {
    const n = this.pos.length / 3;
    this.pos.push(...a, ...b, ...c, ...d);
    this.c.set(color);
    for (let i = 0; i < 4; i++) this.col.push(this.c.r, this.c.g, this.c.b);
    this.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

export function buildTrackScene(scene, track, theme) {
  const root = new Group();
  const rand = seededRandom(track.def.seed || 1);
  scene.fog = new Fog(theme.fog.color, theme.fog.near, theme.fog.far);

  const L = theme.light;
  const sun = new DirectionalLight(L.sun, L.sunPower);
  castShadows(sun, track, L.dir);
  root.add(new HemisphereLight(L.sky, L.ground, L.ambient), sun, sun.target);
  const grass = [], surfaces = new Surfaces(), kind = theme.ground || 'grass';

  root.add(makeSky(theme), makeRoad(track, theme, surfaces, kind));
  if (!FINE) root.add(makeFence(track, theme));
  if (theme.sunDisc) root.add(makeSunDisc(theme));
  const terrain = makeTerrain(track, theme, rand, surfaces.ground(kind));
  root.add(terrain.mesh, makeWater(track, theme, surfaces));
  if (kind === 'grass' || theme.tufts) grass.push(...surfaces.grass(tuftSpots(track, theme, terrain), FINE ? 45 : 70));
  if (grass.length) root.add(...grass);
  root.add(makeStart(track, theme), makeSigns(track));
  if (theme.stars) root.add(makeStars(theme, rand));
  const aurora = theme.aurora && makeAurora();
  if (aurora) root.add(aurora);
  const weather = theme.weather && makeWeather(theme.weather, rand);
  if (weather) root.add(weather);
  if (track.def.bridges) root.add(makePillars(track, theme, terrain));
  if (track.forks.length) root.add(makeForks(track));
  const panels = makePanels(track);
  root.add(panels.group);
  const lods = [];
  if (FINE) root.add(makeRichFence(track, theme, lods));
  const spinners = placeProps(root, track, theme, terrain, rand, lods);

  root.traverse((o) => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); } });
  scene.add(root);
  for (const s of spinners) scene.add(s.mesh);
  /** 近くは細かい形、遠くは軽い形にする。at がなければ全部細かくする */
  const setDetail = (at, force) => {
    for (const l of lods) {
      if (l.spots) { sortByDistance(l, at, force); continue; }
      const c = l.mesh.boundingSphere, d = at ? Math.hypot(c.center.x - at.x, c.center.z - at.z) - c.radius : 0, now = l.mesh.geometry, k = !at || LOD.level ? 1 : 0.35;
      l.mesh.geometry = l.top && (!at || LOD.level > 1) && d < l.close + (now === l.top ? 6 : 0) ? l.top : d < l.reach * k + (now === l.near ? 8 : 0) ? l.near : l.far;
    }
  };
  const dispose = () => { surfaces.map.dispose(); for (const l of lods) { if (l.top) l.top.dispose(); l.near.dispose(); l.far.dispose(); } };
  return { root, terrainHeight: terrain.heightAt, setDetail, dispose, update: (time, camera) => {
    surfaces.time.value = time % 3000;
    if (camera) { const p = camera.position; setDetail(p); for (const m of grass) { const s = m.boundingSphere; m.visible = Math.hypot(s.center.x - p.x, s.center.z - p.z) - s.radius < (FINE && LOD.level ? 88 : 55); } }
    panels.update(time);
    if (aurora) aurora.material.uniforms.time.value = time;
    if (weather) weather.material.uniforms.time.value = time;
    for (const s of spinners) { s.mesh.rotation[s.axis] = s.from + time * s.speed; s.mesh.updateMatrix(); }
  } };
}

/** コース全体の影を、始める前に1回だけ描いておく */
/** 同じ飾りの集まりを、1つずつの距離で、細かい形の組と軽い形の組に分ける。meshes = [軽い, 細かい, 一番細かい(PCだけ)] */
function sortByDistance(l, at, force) {
  const { meshes, spots, matrices, colors, rank } = l, c = l.sphere, full = LOD.level > 1, k = LOD.level ? 1 : 0.35;
  const from = at ? Math.hypot(c.center.x - at.x, c.center.z - at.z) - c.radius : 0;
  if (at && !force && l.allFar && from > l.reach) return;
  let changed = !!force;
  spots.forEach((s, i) => {
    const d = at ? Math.hypot(s.x - at.x, s.z - at.z) - s.r : 0, was = rank[i];
    const now = meshes[2] && (!at || full) && d < l.close + (was === 2 ? 4 : 0) ? 2 : d < l.reach * (at ? k : 1) + (was === 1 ? 4 : 0) ? 1 : 0;
    if (now !== was) { rank[i] = now; changed = true; }
  });
  l.allFar = !rank.some((r) => r);
  if (!changed) return;
  meshes.forEach((m, r) => {
    if (!m) return;
    let n = 0;
    for (let i = 0; i < rank.length; i++) if (rank[i] === r) {
      m.instanceMatrix.array.set(matrices.subarray(i * 16, i * 16 + 16), n * 16);
      if (colors) m.instanceColor.array.set(colors.subarray(i * 3, i * 3 + 3), n * 3);
      n++;
    }
    m.count = n; m.visible = n > 0;
    m.instanceMatrix.needsUpdate = true; if (colors) m.instanceColor.needsUpdate = true;
  });
}

function castShadows(sun, track, dir) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < track.count; i++) { x0 = Math.min(x0, track.px[i]); x1 = Math.max(x1, track.px[i]); z0 = Math.min(z0, track.pz[i]); z1 = Math.max(z1, track.pz[i]); }
  const r = Math.hypot(x1 - x0, z1 - z0) / 2 + 45, c = sun.shadow.camera, d = new Vector3(...dir).normalize().multiplyScalar(r + 120);
  sun.target.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  sun.position.copy(sun.target.position).add(d);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(FINE ? 4096 : 2048);
  Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 2 + 240 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.25; sun.shadow.radius = 1.6;
}

/** 道ばたに草を生やす場所 */
function tuftSpots(track, theme, terrain) {
  const rand = seededRandom(77), out = [], per = (theme.tufts ?? 1) * (FINE ? 22 : 2.5), low = new Color(theme.terrain.low), mid = new Color(theme.terrain.mid);
  for (let s = 0; s < track.length; s += 1 / per) {
    const side = rand() < 0.5 ? -1 : 1, p = track.pointAt(s), sh = (side < 0 ? track.shL : track.shR)[p.i];
    if (track.bridge[p.i] || (side < 0 ? track.edgeL : track.edgeR)[p.i] === EDGE_DROP) continue;
    if (noise3(p.x * 0.09, 0, p.z * 0.09) + rand() * 0.35 < 0.5) continue;                     // むらを作る
    const out1 = rand() ** 1.7 * 19 + 0.3, q = track.pointAt(s, side * (p.hw + sh + out1));
    if (track.locate && !freeOfRoad(track, q.x, q.z)) continue;
    const y = terrain.heightAt(q.x, q.z);
    if (y < theme.water.level + 1.6) continue;
    out.push({ x: q.x, y: y - 0.04, z: q.z, size: 0.9 + rand() * 1.1, color: (theme.tuftColor ? new Color(theme.tuftColor) : low.clone().lerp(mid, 0.92)).multiplyScalar(0.82 + rand() * 0.34) });
  }
  return out;
}
function freeOfRoad(track, x, z) {
  for (let i = 0; i < track.count; i += 2) { const dx = x - track.px[i], dz = z - track.pz[i], sh = dx * track.rx[i] + dz * track.rz[i] > 0 ? track.shR[i] : track.shL[i], r = track.hw[i] + sh + 0.15; if (dx * dx + dz * dz < r * r) return false; }
  return true;
}

// ---------- 空と海 ----------
function makeSky(theme) {
  const g = new SphereGeometry(800, 48, 40);
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  const top = new Color(theme.sky.top), mid = new Color(theme.sky.middle), hor = new Color(theme.sky.horizon), o = new Color();
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i) / 800;
    if (h < 0.22) o.copy(hor).lerp(mid, smoothstep(0, 0.22, h)); else o.copy(mid).lerp(top, smoothstep(0.22, 0.8, h));
    c.set([o.r, o.g, o.b], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(c, 3));
  const m = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -10;
  m.frustumCulled = false;
  // カメラを中心に置き続ける
  m.onBeforeRender = (_, __, cam) => { m.matrixWorld.copyPosition(cam.matrixWorld); m.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, m.matrixWorld); };
  return m;
}

/** 空に浮かぶ太陽と、まわりの光 */
function makeSunDisc(theme) {
  const { color, size } = theme.sunDisc, css = `#${new Color(color).getHexString()}`;
  const tex = canvasTexture(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, css); g.addColorStop(0.36, css); g.addColorStop(0.39, `${css}77`); g.addColorStop(1, `${css}00`);
    c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  });
  const m = new Mesh(new PlaneGeometry(size * 5, size * 5), new MeshBasicMaterial({ map: tex, transparent: true, fog: false, depthWrite: false }));
  const d = new Vector3(...theme.light.dir).setY(0).normalize().multiplyScalar(740).setY(95);
  m.renderOrder = -9; m.frustumCulled = false;
  m.lookAt(d.clone().negate());
  m.onBeforeRender = (_, __, cam) => { m.matrixWorld.setPosition(new Vector3().setFromMatrixPosition(cam.matrixWorld).add(d)); m.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, m.matrixWorld); };
  return m;
}

/** 空の星。カメラと一緒に動くので、近づくことはない */
function makeStars(theme, rand) {
  const p = new Float32Array(theme.stars * 3);
  for (let i = 0; i < theme.stars; i++) { const a = rand() * Math.PI * 2, h = 0.12 + rand() * 0.85, r = Math.sqrt(1 - h * h); p.set([Math.cos(a) * r * 700, h * 700, Math.sin(a) * r * 700], i * 3); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3));
  const m = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: 'varying float v; void main(){ v=fract(position.x*.37+position.z*.71); gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_PointSize=2.+v*3.; }',
    fragmentShader: 'varying float v; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(mix(vec3(1.),vec3(.75,.85,1.),v),(1.-smoothstep(.2,.5,d))*(.45+v*.55)); }' }));
  m.renderOrder = -9; m.frustumCulled = false;
  return m;
}

/** 夜空にゆらめく光のカーテン */
function makeAurora() {
  const pos = [], uv = [], idx = [], N = 70;
  [[-0.6, 2.3, 0.15, 0.42], [1.5, 1.9, 0.12, 0.5], [3.2, 2.4, 0.17, 0.4]].forEach(([from, span, low, tall], k) => {
    for (let i = 0; i <= N; i++) {
      const a = from + (span * i) / N, r = 640 + Math.sin(i * 0.19 + k) * 50;
      for (const e of [0, 1]) { pos.push(Math.sin(a) * r, 640 * (low + Math.sin(i * 0.13 + k * 2) * 0.05 + e * tall), Math.cos(a) * r); uv.push(i / N + k, e); }
      if (i < N) { const n = pos.length / 3 - 2; idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx);
  const m = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { time: { value: 0 } },
    vertexShader: `uniform float time; varying vec2 v; void main(){ v=uv; vec3 p=position*(1.+.05*sin(uv.x*17.+time*.35)); p.y+=sin(uv.x*11.+time*.5)*22.;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.); }`,
    fragmentShader: `uniform float time; varying vec2 v; void main(){ float x=fract(v.x), k=floor(v.x);
      float ray=.55+.25*sin(v.x*90.+time*.6)+.2*sin(v.x*37.-time*.9);
      float a=smoothstep(0.,.1,v.y)*pow(1.-v.y,1.5)*smoothstep(0.,.18,x)*smoothstep(1.,.82,x)*ray*1.5;
      vec3 c=mix(vec3(.1,1.,.55),mix(vec3(.55,.3,1.),vec3(1.,.3,.75),k*.5),smoothstep(.12,.8,v.y)); gl_FragColor=vec4(c*a,a); }` }));
  m.renderOrder = -8; m.frustumCulled = false;
  return m;
}

/** 雪、花びら、火の粉。カメラのまわりの箱の中をくり返し流れる */
const WEATHER = {
  snow: { count: 700, color: 0xffffff, fall: [1.2, -5, 0.6], size: 0.17, sway: 0.7, alpha: 0.9 },
  petal: { count: 160, color: 0xffb3cf, fall: [3.4, -1.3, 1.2], size: 0.2, sway: 1.6, alpha: 0.95 },
  sand: { count: 950, color: 0xffe3ae, fall: [-17, -0.8, 6], size: 0.17, sway: 0.8, alpha: 0.8 },
  ember: { count: 320, color: 0xffa23a, fall: [0.8, 2.6, 0.5], size: 0.13, sway: 1.1, alpha: 1 },
};
function makeWeather(kind, rand) {
  const W = WEATHER[kind], p = new Float32Array(W.count * 3);
  for (let i = 0; i < p.length; i++) p[i] = rand() * 60;
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3));
  const m = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, fall: { value: new Vector3(...W.fall) }, color: { value: new Color(W.color) }, size: { value: W.size }, sway: { value: W.sway }, alpha: { value: W.alpha }, height: { value: 720 } },
    vertexShader: `uniform float time,size,sway,height; uniform vec3 fall; varying float fade;
      void main(){ vec3 p=position+fall*time+vec3(sin(time*1.3+position.y),0.,cos(time*1.1+position.x))*sway;
        p=mod(p-cameraPosition,60.)-30.+cameraPosition; vec4 v=viewMatrix*vec4(p,1.);
        fade=smoothstep(30.,20.,length(v.xyz))*smoothstep(1.5,4.,-v.z);
        gl_Position=projectionMatrix*v; gl_PointSize=clamp(size*height/max(.5,-v.z),1.,14.); }`,
    fragmentShader: 'uniform vec3 color; uniform float alpha; varying float fade; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(color,(1.-smoothstep(.3,.5,d))*fade*alpha); \n#include <colorspace_fragment>\n }' }));
  m.onBeforeRender = (r) => { m.material.uniforms.height.value = r.domElement.height; };
  m.frustumCulled = false; m.renderOrder = 5;
  return m;
}

/** 橋の柱。下の道をふさがない所にだけ立てる */
function makePillars(track, theme, terrain) {
  const b = new QuadBuilder(), every = Math.round(18 / track.ds);
  for (let i = 0; i < track.count; i += every) {
    if (!track.bridge[i]) continue;
    for (const side of [-1, 1]) {
      const d = track.fork[i] < 0 ? side * track.hw[i] * 0.72 : track.laneAt(i * track.ds, side).c, x = track.px[i] + track.rx[i] * d, z = track.pz[i] + track.rz[i] * d;
      let free = true;
      for (let j = 0; j < track.count && free; j++) if (!track.bridge[j] && Math.hypot(x - track.px[j], z - track.pz[j]) < track.hw[j] + Math.max(track.shL[j], track.shR[j]) + 1.5) free = false;
      for (let j = 0; j < track.count && free; j++) if (track.bridge[j] && track.py[j] < track.py[i] - 4 && Math.hypot(x - track.px[j], z - track.pz[j]) < track.hw[j] + 5) free = false;     // 下をくぐる橋の上にも立てない
      const low = terrain.heightAt(x, z) - 1, top = track.py[i] + track.upAt(i, d) - 0.9;
      if (!free || top - low < 2) continue;
      const w = 0.8, c = [[-w, -w], [w, -w], [w, w], [-w, w]];
      c.forEach((p, k) => { const q = c[(k + 1) % 4]; b.quad([x + p[0], low, z + p[1]], [x + p[0], top, z + p[1]], [x + q[0], top, z + q[1]], [x + q[0], low, z + q[1]], theme.cliff); });
    }
  }
  return cast(b.build(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
}
function cast(geo, mat) { const m = new Mesh(geo, mat); m.castShadow = true; return m; }

function makeWater(track, theme, surfaces) {
  const m = new Mesh(new CircleGeometry(1100, 64), surfaces.water(theme));
  m.receiveShadow = !theme.water.glow;
  m.rotation.x = -Math.PI / 2;
  m.position.set(track.px[0], theme.water.level, track.pz[0]);
  return m;
}

// ---------- 路面 ----------
const CURB = [[0, 0], [0.12, 0.05], [0.35, 0.08], [0.65, 0.08], [0.88, 0.05], [1, 0]];             // 縁石の断面 [横の位置, 高さ]
function makeRoad(track, theme, surfaces, kind) {
  const b = new QuadBuilder(), soil = new QuadBuilder();
  const { count } = track;
  const at = (i, d, dy = 0) => [track.px[i] + track.rx[i] * d, track.py[i] + track.upAt(i, d) + dy, track.pz[i] + track.rz[i] * d];
  const strip = (i, j, a0, a1, b0, b1, color, to = b) => to.quad(at(i, a0), at(i, a1), at(j, b1), at(j, b0), color);
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    const h0 = track.hw[i], h1 = track.hw[j];
    const off = theme.offroad[(i >> 2) & 1], road = theme.road[(i >> 2) & 1], curb = theme.curb[i & 1];
    const LW = 0.3, CW = CURB_WIDTH;
    for (const side of [-1, 1]) {
      const sh = side < 0 ? track.shL : track.shR;
      const drop = (side < 0 ? track.edgeL : track.edgeR)[i] === EDGE_DROP;
      const pair = (o0, o1, i0, i1, color, to = b) => (side < 0
        ? strip(i, j, -o0, -i0, -o1, -i1, color, to) : strip(i, j, i0, o0, i1, o1, color, to));
      pair(h0 + sh[i], h1 + sh[j], h0 + CW, h1 + CW, off, soil);
      if (FINE) for (let k = 0; k < CURB.length - 1; k++) {            // 少し盛り上がった縁石
        const [u0, y0] = CURB[k], [u1, y1] = CURB[k + 1], a = at(i, side * (h0 + CW * u0), y0), q = at(i, side * (h0 + CW * u1), y1), c = at(j, side * (h1 + CW * u1), y1), d = at(j, side * (h1 + CW * u0), y0);
        if (side > 0) b.quad(a, q, c, d, curb); else b.quad(q, a, d, c, curb);
      } else pair(h0 + CW, h1 + CW, h0, h1, curb);
      pair(h0, h1, h0 - LW, h1 - LW, theme.line);
      // 側面(崖)
      const bridge = track.bridge[i], depth = (bridge ? 1.5 : drop ? 14 : 5) + (track.fork[i] >= 0 && !bridge ? Math.max(0, (side < 0 ? track.upL : track.upR)[i]) : 0);
      const e0 = side * (h0 + sh[i]), e1 = side * (h1 + sh[j]);
      const A = at(i, e0), A2 = at(i, e0, -depth), B = at(j, e1), B2 = at(j, e1, -depth);
      if (side > 0) b.quad(A, A2, B2, B, theme.cliff); else b.quad(B, B2, A2, A, theme.cliff);
    }
    if (track.fork[i] >= 0 && track.fork[j] >= 0) { forkedRoad(b, soil, track, theme, i, j, at, strip, road, curb, off); continue; }
    if (track.bridge[i]) {                                    // 橋の裏側
      const l0 = -h0 - track.shL[i], l1 = -h1 - track.shL[j], r0 = h0 + track.shR[i], r1 = h1 + track.shR[j];
      b.quad(at(i, r0, -1.5), at(i, l0, -1.5), at(j, l1, -1.5), at(j, r1, -1.5), theme.cliff);
    }
    // 中央の破線
    const dash = i % 6 < 2 ? 0.14 : 0;
    if (dash) {
      strip(i, j, -h0 + LW, -dash, -h1 + LW, -dash, road);
      strip(i, j, -dash, dash, -dash, dash, theme.line);
      strip(i, j, dash, h0 - LW, dash, h1 - LW, road);
    } else strip(i, j, -h0 + LW, h0 - LW, -h1 + LW, h1 - LW, road);
  }
  const g = new Group(), road = new Mesh(b.build(), surfaces.road()), verge = new Mesh(soil.build(), surfaces.ground(kind));
  for (const m of [road, verge]) m.receiveShadow = m.castShadow = true;
  g.add(road, verge);
  return g;
}

/** 分かれ道の路面と、間の島。外側の縁石と崖は makeRoad が作る */
function forkedRoad(b, soil, track, theme, i, j, at, strip, road, curb, off) {
  const LW = 0.3, n = track.fork[i], h = [track.hw[i], track.hw[j]], gap = [track.ir[i] - track.il[i], track.ir[j] - track.il[j]], open = track.forks[n].hole && Math.min(...gap) > 3.8;      // open: 穴になっている所。細い先はふさぐ
  for (const side of [-1, 1]) {
    const inner = side < 0 ? [track.il[i], track.il[j]] : [track.ir[i], track.ir[j]], outer = h.map((v) => side * v);
    const q = (a, c, color, to = b) => { const p = side < 0 ? [a, c] : [c, a]; strip(i, j, p[0][0], p[1][0], p[0][1], p[1][1], color, to); };        // a が外側、c が島の側
    const go = (from, k) => from.map((v) => v + side * k), mid = [0, 1].map((e) => (inner[e] + outer[e]) / 2), dash = i % 6 < 2 && gap[0] > 1 ? 0.14 : 0;
    q(go(outer, -LW), go(mid, dash), road); q(go(mid, -dash), go(inner, LW), road);
    if (dash) q(go(mid, dash), go(mid, -dash), theme.line);
    q(go(inner, LW), inner, theme.line);
    const cw = gap.map((g) => Math.min(CURB_WIDTH, g / 2)), ins = gap.map((g) => Math.min(ISLAND_EDGE, g / 2)), c1 = inner.map((v, e) => v - side * cw[e]), s1 = inner.map((v, e) => v - side * ins[e]);
    q(inner, c1, curb); q(c1, s1, off, soil);
    if (open) {                                                    // 穴のふちの側面と、裏側
      const A = at(i, s1[0]), A2 = at(i, s1[0], -1.5), B = at(j, s1[1]), B2 = at(j, s1[1], -1.5);
      if (side < 0) b.quad(A, A2, B2, B, theme.cliff); else b.quad(B, B2, A2, A, theme.cliff);
    }
    if (track.bridge[i]) {
      const sh = side < 0 ? track.shL : track.shR, o0 = side * (h[0] + sh[i]), o1 = side * (h[1] + sh[j]), end = open ? s1 : [0, 1].map((e) => (track.il[e ? j : i] + track.ir[e ? j : i]) / 2), P = side > 0 ? [o0, end[0], end[1], o1] : [end[0], o0, o1, end[1]];
      b.quad(at(i, P[0], -1.5), at(i, P[1], -1.5), at(j, P[2], -1.5), at(j, P[3], -1.5), theme.cliff);
    }
  }
  if (open) return;
  const N = 8, row = (k, e) => {                                    // 島の土。真ん中がなだらかに高い
    const g = gap[e ? 1 : 0], ins = Math.min(ISLAND_EDGE, g / 2), t = k / N;
    return at(e ? j : i, (e ? track.il[j] : track.il[i]) + ins + (g - ins * 2) * t, Math.min(1.5, Math.max(0, g - 3) * 0.16) * Math.sin(Math.PI * t));
  };
  for (let k = 0; k < N; k++) soil.quad(row(k, 0), row(k + 1, 0), row(k + 1, 1), row(k, 1), off);
}

// ---------- 柵 ----------
/** 柵を立てる線の一覧。道の両側と、分かれ道の島の両側。{ side: 柵の外の向き, d(i): 横位置, edge } */
function fenceLines(track) {
  const lines = [-1, 1].map((side) => { const sh = side < 0 ? track.shL : track.shR; return { side, d: (i) => side * (track.hw[i] + sh[i]), edge: fenceEdge(track, side) }; });
  if (track.forks.length) for (const side of [1, -1]) lines.push({ side, d: (i) => (side > 0 ? track.il[i] + ISLAND_EDGE : track.ir[i] - ISLAND_EDGE), edge: Array.from(track.fork, (f, i) => (f >= 0 && track.ir[i] - track.il[i] >= NOSE ? 0 : EDGE_DROP)) });
  return lines;
}
/** 端の種類。踏切の所は、列車が通れるように柵をあける */
function fenceEdge(track, side) {
  const edge = Array.from(side < 0 ? track.edgeL : track.edgeR);
  for (const g of track.gimmicks.list) {
    const gaps = g.form === 'cross' ? [[g.s, 2.6]] : g.form === 'traffic' && side === g.dir ? [[g.s + 15, 10], [g.s + SIZE[g.type].run - 15, 10]] : [];      // [道にそった位置, 前後の長さ]
    for (const [s, far] of gaps) for (let i = 0; i < track.count; i++) if (Math.abs(mod((i * track.length) / track.count - s + track.length / 2, track.length) - track.length / 2) < far) edge[i] = EDGE_DROP;
  }
  return edge;
}
function makeFence(track, theme) {
  const b = new QuadBuilder();
  const { count } = track;
  for (const { side, d: line, edge } of fenceLines(track)) {
    const at = (i, dd, y) => {
      const d = line(i) + side * dd;
      return [track.px[i] + track.rx[i] * d, track.py[i] + track.upAt(i, line(i)) + y, track.pz[i] + track.rz[i] * d];
    };
    for (let i = 0; i < count; i++) {
      if (edge[i] === EDGE_DROP) continue;
      const j = (i + 1) % count;
      if (edge[j] !== EDGE_DROP || track.fork[i] < 0) for (const y of [0.35, 0.85]) {
        b.quad(at(i, 0, y), at(j, 0, y), at(j, 0, y + 0.28), at(i, 0, y + 0.28), theme.fence.rail);
        b.quad(at(i, 0, y + 0.28), at(j, 0, y + 0.28), at(j, 0.1, y + 0.28), at(i, 0.1, y + 0.28), theme.fence.rail);
      }
      if (i % 2 === 0) {
        const w = 0.11, tx = track.tx[i] * w, tz = track.tz[i] * w;
        const p = (dd, s, y) => { const q = at(i, dd, y); return [q[0] + tx * s, q[1], q[2] + tz * s]; };
        const [n, f, h] = [-0.1, 0.16, 1.35];
        b.quad(p(n, -1, 0), p(n, 1, 0), p(n, 1, h), p(n, -1, h), theme.fence.post);
        b.quad(p(n, 1, 0), p(f, 1, 0), p(f, 1, h), p(n, 1, h), theme.fence.post);
        b.quad(p(f, -1, 0), p(n, -1, 0), p(n, -1, h), p(f, -1, h), theme.fence.post);
        b.quad(p(n, -1, h), p(n, 1, h), p(f, 1, h), p(f, -1, h), theme.fence.post);
      }
    }
  }
  return cast(b.build(), new (theme.fence.glow ? MeshBasicMaterial : MeshLambertMaterial)({ vertexColors: true, side: DoubleSide }));
}

/** 丸みのある手すりと、頭の付いた支柱 */
function makeRichFence(track, theme, lods) {
  const group = new Group(), { count } = track, K = 10, pos = [], idx = [], cells = new Map(), glow = theme.fence.glow;
  const mat = (o) => new (glow ? MeshBasicMaterial : MeshLambertMaterial)(o);
  for (const { side, d: line, edge } of fenceLines(track)) {
    const high = (i) => track.py[i] + track.upAt(i, line(i)), out = (i, dd) => { const d = line(i) + side * dd; return [track.px[i] + track.rx[i] * d, track.pz[i] + track.rz[i] * d]; };
    for (const y of [0.5, 1]) for (let i = 0, last = -1; i <= count; i++) {
      const n = i % count;
      if (edge[n] === EDGE_DROP && edge[(n + count - 1) % count] === EDGE_DROP) { last = -1; continue; }
      const start = pos.length / 3;
      for (let k = 0; k < K; k++) {
        const a = (k / K) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), [x, z] = out(n, 0.05 + Math.sign(c) * Math.abs(c) ** 0.6 * 0.07);
        pos.push(x, high(n) + y + Math.sign(s) * Math.abs(s) ** 0.6 * 0.135, z);
      }
      if (last >= 0) for (let k = 0; k < K; k++) { const l = (k + 1) % K, A = last + k, B = last + l, C = start + l, D = start + k; if (side > 0) idx.push(A, B, C, A, C, D); else idx.push(A, C, B, A, D, C); }
      last = edge[n] === EDGE_DROP ? -1 : start;
    }
    for (let i = 0; i < count; i += 2) {
      if (edge[i] === EDGE_DROP) continue;
      const [x, z] = out(i, 0.05), key = `${Math.floor(x / AREA)},${Math.floor(z / AREA)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(new Matrix4().makeRotationY(Math.atan2(track.tx[i], track.tz[i])).setPosition(x, high(i), z));
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
  group.add(cast(g, mat({ color: theme.fence.rail })));
  const { post, rail } = theme.fence, dark = new Color(post).multiplyScalar(0.85), cyl = (a, b, h) => new CylinderGeometry(a, b, h, 8);
  const make = () => mergeGeometries([
    part(cyl(0.13, 0.15, 1.5), post, [0, 0.55, 0]), part(cyl(0.2, 0.24, 0.16), dark, [0, 0.08, 0]), part(cyl(0.19, 0.19, 0.08), dark, [0, 1.3, 0]), part(new SphereGeometry(0.19, 8, 6), post, [0, 1.4, 0], [0, 0, 0], [1, 0.8, 1]),
    ...[0.5, 1].flatMap((y) => [part(new BoxGeometry(0.34, 0.36, 0.2), dark, [0, y, 0]), ...[-1, 1].map((s) => part(new SphereGeometry(0.045, 6, 4), rail, [s * 0.18, y, 0]))])]);
  const top = FINE && atDetail(3, make), near = atDetail(2, make), far = atDetail(1, make), paint = mat({ vertexColors: true });
  for (const list of cells.values()) {
    const m = new InstancedMesh(far, paint, list.length);
    list.forEach((o, i) => m.setMatrixAt(i, o));
    m.computeBoundingSphere(); m.castShadow = true;
    group.add(m); lods.push({ mesh: m, top, near, far, close: 8, reach: 60 });
  }
  return group;
}

// ---------- 地形 ----------
function makeTerrain(track, theme, rand, material) {
  const CELL = 7, MARGIN = 150;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < track.count; i++) {
    x0 = Math.min(x0, track.px[i]); x1 = Math.max(x1, track.px[i]);
    z0 = Math.min(z0, track.pz[i]); z1 = Math.max(z1, track.pz[i]);
  }
  x0 -= MARGIN; z0 -= MARGIN; x1 += MARGIN; z1 += MARGIN;
  const nx = Math.ceil((x1 - x0) / CELL) + 1, nz = Math.ceil((z1 - z0) / CELL) + 1;

  // なめらかな凹凸
  const table = Array.from({ length: 1024 }, () => rand());
  const cell = (x, z) => table[mod(x * 31 + z * 57, 1024)];
  const noise = (x, z) => {
    const xi = Math.floor(x), zi = Math.floor(z);
    const u = smoothstep(0, 1, x - xi), v = smoothstep(0, 1, z - zi);
    return (cell(xi, zi) * (1 - u) + cell(xi + 1, zi) * u) * (1 - v) + (cell(xi, zi + 1) * (1 - u) + cell(xi + 1, zi + 1) * u) * v;
  };

  const T = theme.terrain, sea = theme.water.level;
  const H = new Float32Array(nx * nz), away = new Float32Array(nx * nz);     // away = 道からの遠さ
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const x = x0 + ix * CELL, z = z0 + iz * CELL;
      let best = Infinity, near = 0, cap = Infinity, sink = false;
      for (let i = 0; i < track.count; i += 2) {
        if (track.bridge[i]) continue;
        const dx = x - track.px[i], dz = z - track.pz[i], d = Math.hypot(dx, dz);
        const right = dx * track.rx[i] + dz * track.rz[i] > 0;
        const e = d - track.hw[i] - (right ? track.shR[i] : track.shL[i]);
        if (e < best) { best = e; near = i; }
        if (e < CELL * 1.5) {
          cap = Math.min(cap, track.py[i] - 1.1);               // 路面より上に出さない
          if ((right ? track.edgeR : track.edgeL)[i] === EDGE_DROP) sink = true;
        }
      }
      const hill = T.base + (noise(x / 48, z / 48) * 0.75 + noise(x / 19 + 40, z / 19) * 0.25) * T.hill;
      let h = track.py[near] - 1.1;
      h += (hill - h) * smoothstep(CELL, 55, best);
      h += (sea - 5 - h) * smoothstep(75, MARGIN - 12, best);     // 外周は海へ
      // 落下区間の外側は海まで落とす
      const dx = x - track.px[near], dz = z - track.pz[near];
      const dropSide = (dx * track.rx[near] + dz * track.rz[near] > 0 ? track.edgeR : track.edgeL)[near] === EDGE_DROP;
      if (dropSide) h += (sea - 4 - h) * (1 - smoothstep(45, 80, best));
      h = Math.min(h, cap);
      if (sink) h = Math.min(h, sea - 4);
      H[iz * nx + ix] = h; away[iz * nx + ix] = clamp01((best - 14) / 30);
    }
  }

  /** なめらかな高さ。まわりの4点からはみ出さないので、路面より上には出ない */
  const curve = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const heightAt = (x, z) => {
    const fx = Math.min(nx - 1.001, Math.max(0, (x - x0) / CELL)), fz = Math.min(nz - 1.001, Math.max(0, (z - z0) / CELL));
    const ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz, at = (i, j) => H[Math.min(nz - 1, Math.max(0, iz + j)) * nx + Math.min(nx - 1, Math.max(0, ix + i))];
    const row = (j) => curve(at(-1, j), at(0, j), at(1, j), at(2, j), u);
    const h = curve(row(-1), row(0), row(1), row(2), v), n = iz * nx + ix, k = Math.min(away[n], away[n + 1], away[n + nx], away[n + nx + 1]);
    const a = at(0, 0), b = at(1, 0), c = at(0, 1), d = at(1, 1), low = Math.min(a, b, c, d), high = Math.max(a, b, c, d);
    return Math.min(high, Math.max(low, h)) + (k ? k * (noise(x / 6.3, z / 6.3) - 0.5) * T.hill * 0.07 : 0);
  };

  const SUB = FINE ? 6 : 2, step = CELL / SUB, mx = (nx - 1) * SUB + 1, mz = (nz - 1) * SUB + 1;
  const pos = new Float32Array(mx * mz * 3), colr = new Float32Array(mx * mz * 3), idx = [];
  const low = new Color(T.low), midc = new Color(T.mid), high = new Color(T.high), rock = new Color(theme.cliff), c = new Color();
  for (let iz = 0; iz < mz; iz++) for (let ix = 0; ix < mx; ix++) { const x = x0 + ix * step, z = z0 + iz * step; pos.set([x, heightAt(x, z), z], (iz * mx + ix) * 3); }
  const Y = (n) => pos[n * 3 + 1];
  for (let iz = 0; iz < mz - 1; iz++) for (let ix = 0; ix < mx - 1; ix++) {
    const n = iz * mx + ix;
    if (Math.max(Y(n), Y(n + 1), Y(n + mx), Y(n + mx + 1)) > sea - 1) idx.push(n, n + mx, n + 1, n + 1, n + mx, n + mx + 1);       // 海の底は作らない
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const nrm = g.attributes.normal;
  for (let n = 0; n < mx * mz; n++) {
    const h = Y(n);
    c.copy(low).lerp(midc, smoothstep(sea + 1, sea + 3.2, h)).lerp(high, smoothstep(5, 15, h) * 0.9).lerp(rock, smoothstep(0.8, 0.62, nrm.getY(n)) * 0.85);       // 急な斜面は岩肌
    colr.set([c.r, c.g, c.b], n * 3);
  }
  g.setAttribute('color', new BufferAttribute(colr, 3));
  const mesh = new Mesh(g, material);
  mesh.receiveShadow = true;
  return { mesh, heightAt };
}

// ---------- スタート地点 ----------
function makeStart(track, theme) {
  const group = new Group();
  const p = track.pointAt(0);
  const b = new QuadBuilder();
  const W = 16, rows = 3, size = (p.hw * 2 - 0.6) / W;
  for (let r = 0; r < rows; r++) for (let c = 0; c < W; c++) {
    const d0 = -p.hw + 0.3 + c * size, z0 = (r - rows / 2) * size;
    // 車の正面を+Zにした座標で作る(右は-X)
    b.quad([-d0, 0.02, z0], [-d0 - size, 0.02, z0], [-d0 - size, 0.02, z0 + size], [-d0, 0.02, z0 + size], (r + c) & 1 ? 0xffffff : 0x22252e);
  }
  const line = new Mesh(b.build(), new MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const w = p.hw + 2.2, [postA, postB, board] = theme.gate || [0xff5a5f, 0xffffff, 0x2f6bff], boardCss = `#${new Color(board).getHexString()}`;
  const g = new QuadBuilder();
  const box = (cx, cy, cz, sx, sy, sz, color) => {
    const v = (x, y, z) => [cx + x * sx / 2, cy + y * sy / 2, cz + z * sz / 2];
    g.quad(v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1), color);
    g.quad(v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1), color);
    g.quad(v(1, -1, 1), v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), color);
    g.quad(v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), color);
    g.quad(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1), color);
    g.quad(v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1), color);
  };
  for (const s of [-1, 1]) {
    for (let k = 0; k < 7; k++) box(s * w, 0.5 + k, 0, 0.9, 1, 0.9, k & 1 ? postB : postA);
    box(s * w, 7.3, 0, 1.4, 0.6, 1.4, 0xffc53d);
  }
  box(0, 8.6, 0, w * 2 + 2, 2.4, 0.7, board);
  const gate = cast(FINE ? richGate(w, postA, postB, board) : g.build(), new MeshLambertMaterial({ vertexColors: true }));
  if (FINE) group.add(gateBulbs(w));
  const banner = canvasTexture(1024, 128, (c) => {
    c.fillStyle = boardCss; c.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 4; i++) for (const x of [0, 1024 - 128]) for (let r = 0; r < 4; r++) {
      c.fillStyle = (i + r) & 1 ? '#fff' : '#1d2433'; c.fillRect(x + i * 32, r * 32, 32, 32);
    }
    c.fillStyle = '#ffd93b'; c.font = '900 92px "Game Title","Arial Rounded MT Bold","Hiragino Maru Gothic ProN",Arial,sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('POLYGON KART', 512, 70, 700);
  });
  const face = new PlaneGeometry(w * 2 + 1.8, 2.2);
  const mat = new MeshBasicMaterial({ map: banner });
  const front = new Mesh(face, mat), back = new Mesh(face, mat);
  front.position.set(0, 8.6, -0.37); front.rotation.y = Math.PI;
  back.position.set(0, 8.6, 0.37);
  group.add(line, gate, front, back);
  group.position.set(p.x, p.y, p.z);
  group.rotation.y = p.yaw;
  return group;
}

/** 骨組み、帯、旗のあるスタートゲート */
function richGate(w, a, b, board) {
  const gold = 0xffc53d, steel = 0x8e9ab4, dark = 0x39435c, cyl = (p, q, h) => new CylinderGeometry(p, q, h, 8), p = [];
  const rod = (x0, y0, x1, y1, z, r, c) => p.push(part(cyl(r, r, Math.hypot(x1 - x0, y1 - y0)), c, [(x0 + x1) / 2, (y0 + y1) / 2, z], [0, 0, -Math.atan2(x1 - x0, y1 - y0)]));
  return atDetail(FINE ? 3 : 2, () => {
    for (const s of [-1, 1]) {
      p.push(part(new BoxGeometry(2.3, 0.7, 2.3), dark, [s * w, 0.2, 0]), part(new BoxGeometry(1.8, 0.4, 1.8), gold, [s * w, 0.72, 0]));
      for (const x of [-0.95, 0.95]) for (const z of [-0.95, 0.95]) p.push(part(new SphereGeometry(0.1, 8, 6), steel, [s * w + x, 0.56, z]));
      for (let k = 0; k < 7; k++) p.push(part(cyl(0.52, 0.52, 0.94), k & 1 ? b : a, [s * w, 1.3 + k * 0.94, 0]), part(new TorusGeometry(0.53, 0.055, 6, 20), steel, [s * w, 1.77 + k * 0.94, 0], [Math.PI / 2, 0, 0]));
      p.push(part(cyl(0.95, 0.6, 0.5), gold, [s * w, 7.55, 0]), part(new BoxGeometry(1.9, 0.3, 1.5), dark, [s * w, 7.3 + 0.62, 0]));
      p.push(part(new SphereGeometry(0.62, 10, 8), gold, [s * (w + 0.5), 10.75, 0]), part(new ConeGeometry(0.2, 0.9, 8), gold, [s * (w + 0.5), 11.6, 0]), part(cyl(0.5, 0.7, 0.5), dark, [s * (w + 0.5), 10.1, 0]));
      for (const z of [-0.42, 0.42]) rod(s * w, 5.2, s * (w - 2.6), 7.6, z, 0.11, steel);
    }
    p.push(part(new BoxGeometry(w * 2 + 2, 2.4, 0.7), board, [0, 8.6, 0]));
    for (const y of [7.35, 9.85]) for (const z of [-0.36, 0.36]) p.push(part(cyl(0.13, 0.13, w * 2 + 2.2), gold, [0, y, z], [0, 0, Math.PI / 2]));
    const top = 11, n = Math.round(w * 0.9);                       // 看板の上の骨組みと旗
    rod(-w, top, w, top, 0, 0.1, steel);
    for (let i = 0; i < n * 2; i++) { const x = -w + (i * w) / n, y = i & 1; rod(x, y ? top : 9.9, x + w / n, y ? 9.9 : top, 0, 0.06, steel); }
    for (let i = 0; i <= 8; i++) {
      const x = -w * 0.88 + (i * w * 1.76) / 8, c = [a, 0xffffff, gold, b][i % 4];
      p.push(part(cyl(0.04, 0.04, 1.5), dark, [x, top + 0.7, 0]), part(new ConeGeometry(0.36, 1, 3), c, [x + 0.46, top + 1.1, 0], [0, 0, -Math.PI / 2], [1, 1, 0.12]), part(new SphereGeometry(0.08, 8, 6), gold, [x, top + 1.48, 0]));
    }
    return mergeGeometries(p);
  });
}
/** ゲートの電球 */
function gateBulbs(w) {
  const n = Math.round(w * 1.7), m = new Matrix4(), g = new InstancedMesh(new SphereGeometry(0.12, 10, 8), new MeshBasicMaterial(), (n + 1) * 4), c = new Color();
  let k = 0;
  for (let i = 0; i <= n; i++) for (const y of [7.35, 9.85]) for (const z of [-0.5, 0.5]) { g.setMatrixAt(k, m.makeTranslation(-w - 0.8 + (i * (w * 2 + 1.6)) / n, y, z)); g.setColorAt(k++, c.set(i & 1 ? 0xfff6c8 : 0xffe07a)); }
  return g;
}

// ---------- 急カーブの矢印看板(自動) ----------
function makeSigns(track) {
  const spots = [];
  const every = Math.round(12 / track.ds);
  for (let i = 0; i < track.count; i += every) {
    const k = track.curve[i];
    if (Math.abs(k) < 1 / 48) continue;
    const side = k > 0 ? -1 : 1;
    const drop = (side < 0 ? track.edgeL : track.edgeR)[i] === EDGE_DROP;
    const d = side * (track.hw[i] + (side < 0 ? track.shL : track.shR)[i] + (drop ? -0.4 : 0.7));
    spots.push({ i, d, right: k > 0 });
  }
  const tex = canvasTexture(128, 128, (c) => {
    c.fillStyle = '#ffd93b'; c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#ff4b4b';
    c.beginPath(); c.moveTo(28, 16); c.lineTo(66, 16); c.lineTo(108, 64); c.lineTo(66, 112); c.lineTo(28, 112); c.lineTo(68, 64); c.fill();
  });
  const group = new Group(), paint = FINE && new MeshLambertMaterial({ vertexColors: true });
  let frame = null;
  const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0);
  for (const right of [true, false]) {
    const list = spots.filter((s) => s.right === right);
    if (!list.length) continue;
    const g = new PlaneGeometry(2.6, 2);
    if (!right) for (let i = 0; i < 4; i++) g.attributes.uv.setX(i, 1 - g.attributes.uv.getX(i));
    const mesh = new InstancedMesh(g, new MeshBasicMaterial({ map: tex, side: DoubleSide }), list.length);
    list.forEach((s, n) => {
      const yaw = Math.atan2(track.tx[s.i], track.tz[s.i]) + Math.PI + (right ? -0.45 : 0.45);
      m.compose(new Vector3(track.px[s.i] + track.rx[s.i] * s.d, track.py[s.i] + track.upAt(s.i, s.d) + 2.1, track.pz[s.i] + track.rz[s.i] * s.d), q.setFromAxisAngle(up, yaw), new Vector3(1, 1, 1));
      mesh.setMatrixAt(n, m);
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
    if (FINE) {                                                    // 枠と脚
      const body = new InstancedMesh(frame ||= signFrame(), paint, list.length);
      body.instanceMatrix.copy(mesh.instanceMatrix); body.computeBoundingSphere(); body.castShadow = true;
      group.add(body);
    }
  }
  return group;
}

const signFrame = () => atDetail(FINE ? 3 : 2, () => {
  const c = 0x3b4560, s = 0xdfe6f2, p = [part(new BoxGeometry(2.7, 2.1, 0.2), c, [0, 0, -0.13])];
  for (const y of [-1.06, 1.06]) p.push(part(new CylinderGeometry(0.09, 0.09, 2.8, 8), s, [0, y, 0], [0, 0, Math.PI / 2]));
  for (const x of [-1.36, 1.36]) { p.push(part(new CylinderGeometry(0.09, 0.09, 2.12, 8), s, [x, 0, 0])); for (const y of [-1.06, 1.06]) p.push(part(new SphereGeometry(0.13, 8, 6), 0xff4b4b, [x, y, 0])); }
  for (const x of [-0.8, 0.8]) p.push(part(new CylinderGeometry(0.1, 0.12, 3.4, 8), c, [x, -1.5, -0.32]), part(new CylinderGeometry(0.22, 0.26, 0.2, 8), s, [x, -2, -0.32]), part(new BoxGeometry(0.34, 0.24, 0.24), s, [x, 0.4, -0.26]), part(new BoxGeometry(0.34, 0.24, 0.24), s, [x, -0.6, -0.26]));
  return mergeGeometries(p);
});

// ---------- ダッシュ板とジャンプ台 ----------
function makePanels(track) {
  const group = new Group();
  const chevron = (bg, fg) => {
    const t = canvasTexture(128, 128, (c) => {
      c.fillStyle = bg; c.fillRect(0, 0, 128, 128);
      c.fillStyle = fg;
      c.beginPath(); c.moveTo(8, 84); c.lineTo(64, 28); c.lineTo(120, 84); c.lineTo(120, 118); c.lineTo(64, 62); c.lineTo(8, 118); c.fill();
    });
    t.wrapT = t.wrapS = RepeatWrapping;
    return t;
  };
  const surface = (s, len, d, width, lift, height, reps) => {
    const n = Math.ceil(len), pos = [], uv = [], idx = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      for (const e of [-1, 1]) {
        const p = track.pointAt(s + len * t, d + (e * width) / 2);
        pos.push(p.x, p.base + lift + height * t, p.z);
        uv.push(e < 0 ? 0 : 1, t * reps);
      }
      if (k < n) { const a = k * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const dashTex = chevron('#ff7a1a', '#fff04a');
  const dashMat = new MeshBasicMaterial({ map: dashTex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (const p of track.dashPanels) group.add(new Mesh(surface(p.s, p.length, p.d, p.width, 0.03, 0, 2), dashMat));

  // ジャンプ台は、オレンジと白に塗った木の板
  const woodMat = new MeshBasicMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: canvasTexture(256, 256, (c) => {
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i & 1 ? '#fff3dd' : '#ff8b3d'; c.fillRect(0, (i * 256) / 6, 256, 256 / 6);
      c.fillStyle = 'rgba(110,60,20,.45)'; c.fillRect(0, (i * 256) / 6, 256, 3);
      for (const x of [14, 128, 242]) { c.beginPath(); c.arc(x, ((i + 0.5) * 256) / 6, 4, 0, 7); c.fill(); }
    }
  }) });
  const sideMat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  for (const r of track.ramps) {
    group.add(new Mesh(surface(r.s, r.length, r.d, r.width, 0.02, r.height, 1), woodMat));
    const b = new QuadBuilder();
    const P = (t, e, top) => {
      const p = track.pointAt(r.s + r.length * t, r.d + (e * r.width) / 2);
      return [p.x, p.base + (top ? r.height * t : 0), p.z];
    };
    for (const e of [-1, 1]) b.quad(P(0, e, 0), P(1, e, 0), P(1, e, 1), P(0, e, 0), 0xa9683a);
    b.quad(P(1, -1, 0), P(1, 1, 0), P(1, 1, 1), P(1, -1, 1), 0xa9683a);
    group.add(new Mesh(b.build(), sideMat));
  }
  return { group, update: (time) => { dashTex.offset.y = -(time * 1.8) % 1; } };
}

// ---------- 飾りの配置 ----------
function placeProps(root, track, theme, terrain, rand, lods) {
  const spots = {};
  const add = (type, x, y, z, scale, rot) => (spots[type] ||= []).push({ x, y, z, scale, rot });
  const between = ([a, b]) => a + (b - a) * rand();
  const n = track.def.points.length;

  const busy = track.gimmicks.list.map((g) => { const p = track.pointAt(g.s); return [p, Math.sin(p.yaw), Math.cos(p.yaw), g.fence + 15, g.type === 'mill' ? 16 : 7]; });
  for (const g of track.gimmicks.list) if (g.form === 'traffic') for (let a = -14; a <= SIZE[g.type].run + 14; a += 14) { if (a > 48 && a < SIZE[g.type].run - 48) continue; const p = track.pointAt(g.s + a); busy.push([p, Math.sin(p.yaw), Math.cos(p.yaw), g.fence + 12, 8]); }      // 動く仕掛けのまわりには置かない
  const clear = (x, z, radius) => {
    if (busy.some(([p, tx, tz, far, long]) => { const dx = x - p.x, dz = z - p.z; return Math.abs(dx * tx + dz * tz) < long + radius && Math.abs(dz * tx - dx * tz) < far + radius; })) return false;
    for (let i = 0; i < track.count; i += 2) {
      const dx = x - track.px[i], dz = z - track.pz[i];
      const sh = dx * track.rx[i] + dz * track.rz[i] > 0 ? track.shR[i] : track.shL[i];
      const r = track.hw[i] + sh + radius + 0.4;
      if (dx * dx + dz * dz < r * r) return false;
    }
    return true;
  };

  for (const d of track.def.decor || []) {
    const s0 = track.sAt(d.from);
    let len = track.sAt(d.to) - s0;
    if (d.to - d.from >= n) len = track.length; else if (len <= 0) len += track.length;
    for (const side of [-1, 1]) {
      if ((d.side === 'L' && side > 0) || (d.side === 'R' && side < 0)) continue;
      const fixed = d.dist[0] === d.dist[1];
      for (let s = 0; s < len; s += d.every * (fixed ? 1 : 0.6 + rand() * 0.8)) {
        const p = track.pointAt(s0 + s);
        const sh = side < 0 ? track.shL[p.i] : track.shR[p.i];
        const q = track.pointAt(s0 + s, side * (p.hw + sh + between(d.dist)));
        const scale = between(d.scale);
        if (d.onRoad) { add(d.type, q.x, q.base, q.z, scale, p.yaw + Math.PI); continue; }       // 橋の縁に立てる飾り
        if (!clear(q.x, q.z, PROPS[d.type].radius * scale * (fixed ? 0 : 1))) continue;
        const y = terrain.heightAt(q.x, q.z);
        if (y < theme.water.level + 1.2) continue;       // 海の中には置かない
        add(d.type, q.x, y - 0.1, q.z, scale, fixed ? p.yaw + Math.PI : rand() * Math.PI * 2);
      }
    }
  }
  for (const f of track.forks) for (const d of f.decor || []) {              // 分かれ道の島の飾り
    for (let s = (d.from ?? 0.5) * d.every; s < f.len; s += d.every) {
      const q = track.pointAt(f.s + s), scale = between(d.scale || [1, 1]), mid = (track.il[q.i] + track.ir[q.i]) / 2, room = (track.ir[q.i] - track.il[q.i]) / 2 - ISLAND_EDGE - 0.3 - PROPS[d.type].radius * scale;
      if (room < 0) continue;
      const p = track.pointAt(f.s + s, mid + (rand() * 2 - 1) * Math.min(room, 3));
      add(d.type, p.x, p.y + 0.4 - (d.sink || 0), p.z, scale, d.straight ? p.yaw + Math.PI : rand() * Math.PI * 2);
    }
  }
  for (const p of track.def.props || []) {
    if (p.y === undefined && !clear(p.x, p.z, PROPS[p.type].radius * (p.scale || 1))) console.warn(`[コース ${track.def.id}] ${p.type} (${p.x}, ${p.z}) が道に近すぎます`);
    add(p.type, p.x, p.y ?? terrain.heightAt(p.x, p.z) - 0.3, p.z, p.scale || 1, p.rot || 0);
  }
  let midX = 0, midZ = 0;
  for (let i = 0; i < track.count; i++) { midX += track.px[i] / track.count; midZ += track.pz[i] / track.count; }
  for (let i = 0; i < (theme.clouds || 0); i++) {
    const a = (i / theme.clouds) * Math.PI * 2 + rand() * 0.3, r = 260 + rand() * 260;
    add('cloud', midX + Math.cos(a) * r, 75 + rand() * 80, midZ + Math.sin(a) * r, 1.2 + rand() * 2, rand() * Math.PI * 2);
  }

  for (let i = 0; i < (theme.lowClouds || 0); i++) {               // 雲の海
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 480, x = midX + Math.cos(a) * r, z = midZ + Math.sin(a) * r, k = 1.5 + rand() * 2.4;
    let y = theme.water.level - 1 + rand() * 5;
    for (let j = 0; j < track.count; j += 2) if (Math.hypot(x - track.px[j], z - track.pz[j]) < track.hw[j] + 8 + k * 14) y = Math.min(y, track.py[j] - 2.5 - k * 4.6);     // 道の近くでは、路面より下におさめる
    add('cloud', x, y, z, k, rand() * Math.PI * 2);
  }

  const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), c = new Color();
  const spinners = [];
  for (const [type, list] of Object.entries(spots)) {
    const def = PROPS[type];
    const mat = type === 'cloud'
      ? new MeshLambertMaterial({ vertexColors: true, fog: false, color: theme.cloud?.color ?? 0xffffff, emissive: theme.cloud?.glow ?? 0xc4dcf0, emissiveIntensity: 0.58 })
      : new MeshLambertMaterial({ vertexColors: true });
    const far = atDetail(1, def.make), near = atDetail(2, def.make), top = FINE && atDetail(3, def.make), sky = type === 'cloud';
    const farGlow = def.glow && atDetail(1, def.glow, true), nearGlow = def.glow && atDetail(2, def.glow, true), topGlow = FINE && def.glow && atDetail(3, def.glow, true), lights = farGlow, lightMat = lights && new MeshBasicMaterial({ vertexColors: true });
    if (def.spin) {                                           // 回り続ける部分(観覧車の輪など)は、1つずつ別に動かす
      const { at, axis, speed } = def.spin, spinGeo = atDetail(FINE ? 3 : 2, def.spin.make);
      for (const s of list) {
        const mesh = new Mesh(spinGeo, mat);
        const o = new Vector3(...at).multiplyScalar(s.scale).applyAxisAngle(up, s.rot);
        mesh.position.set(s.x + o.x, s.y + o.y, s.z + o.z); mesh.scale.setScalar(s.scale); mesh.rotation.set(0, s.rot, 0, 'YXZ');
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        spinners.push({ mesh, axis, speed, from: axis === 'y' ? s.rot : 0 });
      }
    }
    // 遠くの群れを描かずに済むよう、場所ごとに小分けにする
    const groups = new Map();
    for (const s of list) {
      const key = type === 'cloud' ? 'all' : `${Math.floor(s.x / AREA)},${Math.floor(s.z / AREA)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(s);
    }
    for (const items of groups.values()) {
      const mesh = new InstancedMesh(sky && FINE ? top : far, mat, items.length);
      items.forEach((s, i) => {
        m.compose(new Vector3(s.x, s.y, s.z), q.setFromAxisAngle(up, s.rot), new Vector3(s.scale, s.scale, s.scale));
        mesh.setMatrixAt(i, m);
        if (def.colors) c.set(def.colors[(rand() * def.colors.length) | 0]);
        else c.setScalar(1 - def.tint + rand() * def.tint * 2);
        mesh.setColorAt(i, c);
      });
      near.boundingSphere || near.computeBoundingSphere();
      const big = near.boundingSphere.radius > 14, reach = big ? 220 : FINE ? 100 : 12, close = big ? 90 : 25;                    // 大きな物は、遠くからでも細かく
      mesh.computeBoundingSphere();
      mesh.userData.type = type;
      root.add(mesh);
      // 近い物だけを細かく描けるよう、同じ場所に、細かい形の組も用意しておく
      const split = (base, shapes) => {
        const meshes = shapes.map((g, i) => {
          if (!i || !g) return i ? null : base;
          const m = new InstancedMesh(g, base.material, items.length);
          if (base.instanceColor) m.setColorAt(0, c);
          m.boundingSphere = base.boundingSphere; m.castShadow = base.castShadow; m.receiveShadow = base.receiveShadow; m.userData.type = type; m.count = 0; m.visible = false;
          root.add(m);
          return m;
        });
        const size = near.boundingSphere.radius;
        lods.push({ mesh: base, top: shapes[2], near: shapes[1], far: shapes[0], close, reach: FINE || big ? reach : 40, meshes, sphere: base.boundingSphere, rank: new Uint8Array(items.length), allFar: true,
          spots: items.map((s) => ({ x: s.x, z: s.z, r: size * s.scale })), matrices: base.instanceMatrix.array.slice(), colors: base.instanceColor?.array.slice() });
      };
      if (!sky) { mesh.castShadow = mesh.receiveShadow = true; split(mesh, [far, near, top]); }
      if (lights) { const g = new InstancedMesh(lights, lightMat, items.length); g.instanceMatrix.copy(mesh.instanceMatrix); g.computeBoundingSphere(); root.add(g); split(g, [farGlow, nearGlow, topGlow]); }
    }
  }
  return spinners;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
