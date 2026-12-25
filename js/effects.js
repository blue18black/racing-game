// 火花・煙・光・炎・タイヤ跡・集中線。種類ごとにまとめて、少ない描画回数で済ませる。
import {
  AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, CylinderGeometry, DoubleSide,
  DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor,
  PlaneGeometry, Points, ShaderMaterial, Vector3,
} from 'three';
import { CONFIG } from './config.js';

const tmp = new Color();
/** 画面にそのまま出す色(0〜1の3つ組)。毎回作らないように覚えておく */
const cache = new Map();
export function rgb(hex) {
  if (!cache.has(hex)) { tmp.set(hex).convertLinearToSRGB(); cache.set(hex, [tmp.r, tmp.g, tmp.b]); }
  return cache.get(hex);
}

// 粒の種類
export const KIND = { BALL: 0, SMOKE: 1, GLOW: 2, STAR: 3, RING: 4 };

export class Particles {
  constructor(scene, max = CONFIG.graphics.particles) {
    this.max = max;
    this.items = Array.from({ length: max }, () => ({ life: 0 }));
    this.next = 0;
    this.instant = [];                 // このフレームだけ光らせるもの
    const cap = (this.cap = max + 80);
    const g = (this.geo = new BufferGeometry());
    const attr = (name, n) => { const a = new BufferAttribute(new Float32Array(cap * n), n).setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.pos = attr('position', 3); this.col = attr('tint', 4); this.par = attr('param', 3);
    // 足し算の光と普通の煙を1回で描くため、色に透明度をかけて渡す
    this.mat = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: { scale: { value: 500 } },
      vertexShader: `attribute vec4 tint; attribute vec3 param; uniform float scale; varying vec4 vTint; varying vec2 vP;
        void main(){ vTint = tint; vP = param.yz; vec4 p = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = min(420.0, param.x * scale / max(0.1, -p.z)); gl_Position = projectionMatrix * p;
          // 光は少し手前にあるものとして重ね、地面で半分に切れないようにする
          if (param.y > 1.5) { vec4 q = projectionMatrix * vec4(p.xy, min(-0.25, p.z + param.x * 0.8 + 0.3), 1.0); gl_Position.z = q.z / q.w * gl_Position.w; } }`,
      fragmentShader: `varying vec4 vTint; varying vec2 vP;
        void main(){ vec2 q = (gl_PointCoord - 0.5) * 2.0; float r = length(q); if (r > 1.0) discard;
          vec3 c = vTint.rgb; float a = vTint.a; float add = 0.0; float k = vP.x;
          if (k < 0.5) { c = mix(c, vec3(1.0), smoothstep(0.5, 0.0, r) * 0.5); a *= smoothstep(1.0, 0.8, r); }
          else if (k < 1.5) {
            float n = sin(q.x * 5.0 + vP.y * 40.0) * sin(q.y * 6.0 + vP.y * 23.0) * 0.16;
            a *= smoothstep(1.0, 0.15, r + n); c *= 0.93 + 0.07 * smoothstep(0.6, -0.6, q.y); }
          else if (k < 2.5) { float f = 1.0 - r; a *= f * f; c = mix(c, vec3(1.0), pow(f, 5.0)); add = 0.65; }
          else if (k < 3.5) {
            vec2 m = abs(mat2(0.94, -0.34, 0.34, 0.94) * q);
            float s = exp(-m.x * 26.0) * (1.0 - m.y) + exp(-m.y * 26.0) * (1.0 - m.x) + exp(-r * 7.0);
            a *= min(1.0, s) * (1.0 - r); c = mix(c, vec3(1.0), min(1.0, s * s) * 0.9); add = 0.6; }
          else { a *= smoothstep(0.62, 0.86, r) * smoothstep(1.0, 0.9, r); c = mix(c, vec3(1.0), 0.15); add = 0.25; }
          gl_FragColor = vec4(c * a, a * (1.0 - add)); }`,
    });
    this.points = new Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
  }

  spawn(x, y, z, vx, vy, vz, { color, size = 0.3, life = 0.4, gravity = 0, grow = 0, alpha = 1, kind = KIND.BALL, drag = 0 }) {
    const p = this.items[this.next];
    this.next = (this.next + 1) % this.max;
    Object.assign(p, { x, y, z, vx, vy, vz, size, life, max: life, gravity, grow, alpha, kind, drag, seed: Math.random(), c: rgb(color) });
  }

  /** このフレームだけの光 */
  flash(x, y, z, color, size, alpha = 1, kind = KIND.GLOW) {
    if (this.instant.length < 80) this.instant.push({ x, y, z, size, alpha, kind, seed: 0, c: rgb(color) });
  }

  update(dt, camera, height) {
    this.mat.uniforms.scale.value = (height / 2) * camera.projectionMatrix.elements[5];
    let n = 0;
    const put = (p, a) => {
      this.pos.setXYZ(n, p.x, p.y, p.z);
      this.col.setXYZW(n, p.c[0], p.c[1], p.c[2], a);
      this.par.setXYZ(n, p.size, p.kind, p.seed);
      n++;
    };
    for (const p of this.items) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= p.gravity * dt;
      if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.size += p.grow * dt;
      const t = p.life / p.max;
      put(p, p.alpha * (p.kind === KIND.SMOKE ? t * Math.min(1, (1 - t) * 8) : Math.min(1, t * 1.8)));
    }
    for (const p of this.instant) put(p, p.alpha);
    this.instant.length = 0;
    this.geo.setDrawRange(0, n);
    this.points.visible = n > 0;
    if (n) this.pos.needsUpdate = this.col.needsUpdate = this.par.needsUpdate = true;
  }
}

/** 流れる筋になる火花。カメラから見た動きの向きに伸び、路面で跳ねる */
export class Sparks {
  constructor(scene, max = CONFIG.graphics.sparks) {
    this.max = max;
    this.items = Array.from({ length: max }, () => ({ life: 0 }));
    this.next = 0;
    const g = (this.geo = new InstancedBufferGeometry());
    g.setAttribute('position', new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const attr = (name, n) => { const a = new InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.head = attr('head', 4); this.tail = attr('tail', 4); this.col = attr('tint', 4);
    this.mat = new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: { aspect: { value: 1 } },
      vertexShader: `attribute vec4 head; attribute vec4 tail; attribute vec4 tint; uniform float aspect; varying vec4 vTint; varying vec2 v; varying float flat_;
        void main(){ vTint = tint; v = position.xy; flat_ = tail.w;
          vec4 a = projectionMatrix * modelViewMatrix * vec4(head.xyz, 1.0), b = projectionMatrix * modelViewMatrix * vec4(tail.xyz, 1.0);
          vec4 p = mix(a, b, position.x);
          if (a.w < 0.3 || b.w < 0.3) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec2 d = (a.xy / a.w - b.xy / b.w) * vec2(aspect, 1.0); float l = length(d); d = l > 1e-5 ? d / l : vec2(0.0, 1.0);
          vec2 nrm = vec2(-d.y / aspect, d.x);
          p.xy += nrm * position.y * min(head.w * projectionMatrix[1][1], mix(0.0045, 0.016, tail.w) * p.w) * mix(mix(1.0, 0.35, position.x), 1.0, tail.w);
          gl_Position = p; }`,
      fragmentShader: `varying vec4 vTint; varying vec2 v; varying float flat_;
        void main(){ float s = 1.0 - abs(v.y);
          if (flat_ > 0.5) {                                     // 長い尾: 白い芯と色のにじみ
            float core = smoothstep(0.62, 0.9, s), halo = s * s * 0.55, a = vTint.a * max(core, halo);
            gl_FragColor = vec4(mix(vTint.rgb, vec3(1.0), core * 0.8) * a, a * 0.55); return; } float a = vTint.a * smoothstep(0.0, 0.4, s) * pow(1.0 - v.x, 0.8) * smoothstep(0.0, 0.06, v.x + 0.03);
          vec3 c = mix(vTint.rgb, vec3(1.0), smoothstep(0.22, 0.0, v.x) * 0.6);
          gl_FragColor = vec4(c * a, a); }`,
    });
    this.mesh = new Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
    this.cam = new Vector3(); this.camV = new Vector3(); this.started = false;
  }

  spawn(x, y, z, vx, vy, vz, { color, width = 0.016, life = 0.35, gravity = 20, ground = -Infinity, length = 0.045, split = false }) {
    const p = this.items[this.next];
    this.next = (this.next + 1) % this.max;
    p.trail = 0;
    Object.assign(p, { x, y, z, vx, vy, vz, width, life, max: life, gravity, ground, length, split, hex: color, c: rgb(color) });
  }

  /** 両端の細い、針のような火花。数は少なく、1本ずつがはっきり見える */
  comet(x, y, z, vx, vy, vz, { color, width = 0.045, life = 0.4, gravity = 9, trail = 0.16 }) {
    this._add({ x, y, z, vx, vy, vz, width, life, gravity, ground: -Infinity, trail, age: 0, hex: color });
  }

  _add(o) {
    const p = this.items[this.next];
    this.next = (this.next + 1) % this.max;
    p.trail = 0; p.split = false;
    Object.assign(p, o, { max: o.life, c: rgb(o.hex) });
  }

  /** 火花の先が、ぱちっと小さく枝分かれして弾ける */
  _pop(p) {
    p.split = false; p.life = 0;
    for (let i = 0; i < 4; i++) {
      this.spawn(p.x, p.y, p.z, p.vx + (Math.random() - 0.5) * 7, p.vy * 0.3 + (Math.random() - 0.2) * 4, p.vz + (Math.random() - 0.5) * 7,
        { color: p.hex, width: p.width * 0.8, life: 0.07 + Math.random() * 0.07, gravity: 6, ground: p.ground, length: 0.03 });
    }
  }

  update(dt, camera, aspect) {
    this.mat.uniforms.aspect.value = aspect;
    if (dt > 0) {
      const v = tmpV.copy(camera.position).sub(this.cam).divideScalar(dt);
      if (this.started && v.lengthSq() < 10000) this.camV.lerp(v, 0.3); else this.camV.set(0, 0, 0);
      this.cam.copy(camera.position); this.started = true;
    }
    let n = 0;
    for (const p of this.items) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { if (p.split) this._pop(p); continue; }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.ground) {
        p.y = p.ground; p.vy = Math.abs(p.vy) * 0.5;
        if (p.split) { this._pop(p); continue; }
      }
      const t = p.life / p.max;
      if (n > this.max - 8) break;
      if (p.trail) {
        // 少し前にいた場所をさかのぼって、曲がった尾を描く
        p.age += dt;
        const N = 7, step = Math.min(p.trail, p.age) / N;
        let hx = p.x, hy = p.y, hz = p.z;
        for (let i = 1; i <= N; i++) {
          const b = i * step;
          const tx = p.x - (p.vx - this.camV.x * 0.97) * b, ty = p.y - p.vy * b - 0.5 * p.gravity * b * b, tz = p.z - (p.vz - this.camV.z * 0.97) * b;
          this.head.setXYZW(n, hx, hy, hz, p.width * Math.sin(Math.PI * (i - 0.5) / N));   // 両端を細く
          this.tail.setXYZW(n, tx, ty, tz, 1);
          this.col.setXYZW(n, p.c[0], p.c[1], p.c[2], Math.min(1, t * 2.2));
          n++;
          hx = tx; hy = ty; hz = tz;
        }
        continue;
      }
      const L = p.length;
      this.head.setXYZW(n, p.x, p.y, p.z, p.width * (0.4 + 0.6 * t));
      this.tail.setXYZW(n, p.x - (p.vx - this.camV.x * 0.85) * L, p.y - (p.vy - this.camV.y) * L, p.z - (p.vz - this.camV.z * 0.85) * L, 0);
      // 出た直後は白く熱く、冷めるにつれて元の色になる
      const hot = Math.max(0, t - 0.75) * 1.8, flick = 0.75 + Math.random() * 0.25;
      this.col.setXYZW(n, p.c[0] + (1 - p.c[0]) * hot, p.c[1] + (1 - p.c[1]) * hot, p.c[2] + (1 - p.c[2]) * hot, Math.min(1, t * 2.5) * flick);
      n++;
    }
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) for (const a of [this.head, this.tail, this.col]) {     // 使っている分だけGPUに送る
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
const tmpV = new Vector3();

// ---------- ドリフトの火花のかたまり ----------
const burstGeo = new PlaneGeometry(2, 2);

/**
 * タイヤの側面に張りつく火花のかたまり。
 * 細かい火の粉のつぶが外側と上へ噴き出し、その奥に淡い色、接地点に小さな白熱点がある。底は路面で平らに切れる
 */
export class DriftBurst {
  constructor(scene) {
    this.u = { time: { value: 0 }, power: { value: 0 }, seed: { value: Math.random() * 50 }, dir: { value: new Vector3() }, tone: { value: new Color() }, light: { value: new Color() } };
    this.mesh = new Mesh(burstGeo, new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: this.u,
      vertexShader: `uniform vec3 dir; varying vec2 v; varying vec2 axis;
        void main(){ v = position.xy;
          axis = (viewMatrix * vec4(dir, 0.0)).xy + vec2(0.0, 0.45);       // 噴き出す向き(画面上)
          vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); float s = length(modelMatrix[0].xyz);
          c.xy += (position.xy + vec2(0.0, 0.35)) * s; gl_Position = projectionMatrix * c;
          vec4 q = projectionMatrix * vec4(c.xy, min(-0.25, c.z + s * 0.4), 1.0); gl_Position.z = q.z / q.w * gl_Position.w; }`,
      fragmentShader: `varying vec2 v; varying vec2 axis; uniform float time, power, seed; uniform vec3 tone, light;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        // 外へ飛ぶ火の粉の層。count は1周のます目の数、rows は奥行きのます目の数、fill はつぶの割合
        float grains(float a, float r, float count, float rows, float speed, float fill){
          vec2 g = vec2(a * count / 6.2832, r * rows - time * speed);
          g.y += h(vec2(floor(g.x), count)) * 17.0;                          // 列ごとにずらして輪に見せない
          vec2 id = floor(g), f = fract(g) - 0.5; float k = h(id + seed);
          f.x += (h(id + 3.7) - 0.5) * 0.6;
          vec2 q = f * vec2(6.2832 * max(r, 0.12) / count, 1.0 / rows);      // 実際の長さに直す
          float size = 0.008 + 0.011 * h(id + 9.1);
          return step(1.0 - fill, k) * smoothstep(1.0, 0.45, length(q * vec2(1.0, 0.17)) / size); }
        void main(){
          vec2 p = v; p.y += 0.35; p.y *= p.y < 0.0 ? 5.0 : 0.85;            // 接地点は板の下寄り。路面側は平らに切る
          vec2 d = normalize(axis), n = vec2(-d.y, d.x);
          float pw = min(1.0, power);
          vec2 body = p - d * 0.2; float r = length(body);                   // かたまりの中心は外側へ少しずれる
          float e = max(0.0, 1.0 - r / 0.72), haze = min(1.0, e * e * 1.5) * 0.8 * pw;
          // 1点から放射して花に見えないよう、火の粉は見えない奥の点から広げる
          vec2 o = p + d * 0.3; float ro = length(o), ao = atan(dot(o, n), dot(o, d));
          float area = smoothstep(0.78, 0.2, r) * pw;
          float g = max(grains(ao, ro, 41.0, 6.0, 15.0, 0.07 + 0.15 * area), grains(ao + 0.4, ro, 67.0, 8.0, 23.0, 0.06 + 0.135 * area));
          g *= smoothstep(0.02, 0.3, area) * smoothstep(0.12, 0.34, ro) * smoothstep(-0.5, 0.0, p.y);
          float tick = floor(time * 30.0), hot = smoothstep(0.17 + 0.07 * h(vec2(tick, seed)), 0.0, length(p * vec2(0.75, 1.3))) * pw;
          vec3 c = mix(tone, light, smoothstep(0.35, 0.95, e));
          c = mix(c, mix(light, vec3(1.0), smoothstep(0.2, 0.8, e) * 0.75), g); c = mix(c, vec3(1.0), hot);
          float alpha = max(max(haze, g), hot);
          gl_FragColor = vec4(c * alpha, alpha * 0.8); }`,
    }));
    this.mesh.visible = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }
  /** power 0〜1.9(1を超えた分は大きさに出る)、size は届く長さ(m)、dx,dz は噴き出す向き */
  set(pos, time, power, size, tone, light, dx, dz) {
    this.mesh.visible = power > 0.05;
    if (!this.mesh.visible) return;
    const u = this.u;
    u.time.value = time % 100; u.power.value = power; u.dir.value.set(dx, 0, dz);
    u.tone.value.setRGB(...rgb(tone)); u.light.value.setRGB(...rgb(light));
    this.mesh.position.copy(pos); this.mesh.scale.setScalar(size * (0.7 + 0.3 * Math.max(1, power)));
  }
}

// ---------- ヘッドライト ----------
const beamGeo = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);

/** 夜のコースで、車の前の路面を照らす明かり */
export function makeHeadlight(halfW, halfL) {
  const m = new Mesh(beamGeo, new ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    uniforms: { power: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v = vec2(position.x * 2.0, position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 v; uniform float power;
      void main(){ float w = mix(0.3, 0.95, v.y);                        // 遠くほど広がる2本の光
        float a = 0.0; for (float s = -1.0; s < 1.5; s += 2.0) a += smoothstep(w * 0.75, 0.0, abs(v.x - s * w * 0.32));
        a = min(1.0, a) * smoothstep(0.0, 0.06, v.y) * pow(1.0 - v.y, 1.1) * power;
        gl_FragColor = vec4(vec3(1.0, 0.82, 0.42) * a, a * 0.25); }`,
  }));
  m.position.set(0, 0.05, halfL * 0.9); m.scale.set(halfW * 2 + 4.6, 1, 17);
  m.renderOrder = 2;
  return m;
}

// ---------- ゴールのお祝い ----------
const PARTY = [0xff5a5f, 0xffd93b, 0x3ddc84, 0x43c8ff, 0xa06bff, 0xff8ad0];

/** 3位以内でゴールしたときの紙ふぶきと花火。走り続ける車と一緒に動かし、ずっと画面の中に見せる */
export class Party {
  constructor(particles, shards) { this.particles = particles; this.shards = shards; this.dir = new Vector3(); this.stop(); }
  stop() { this.left = 0; this.popped = false; }
  start(rank) { this.left = rank === 1 ? 6 : rank <= 3 ? 3.5 : 0; this.rank = rank; this.paper = this.left > 0 ? 2 : 0; this.wait = 0.5; this.rain = 0; }

  update(dt, camera, kart) {
    this.popped = false;
    if (!(this.left > 0)) return;
    this.left -= dt;
    const c = camera.position, d = camera.getWorldDirection(this.dir), l = Math.hypot(d.x, d.z) || 1, fx = d.x / l, fz = d.z / l;
    if ((this.paper -= dt) > 0) for (this.rain += dt * 70; this.rain >= 1; this.rain--) {       // 画面の左右から噴き出す
      const s = Math.random() < 0.5 ? -1 : 1, far = 7 + Math.random() * 4, side = s * (5 + Math.random() * 3);
      this.shards.paper(c.x + fx * far - fz * side, c.y - 1.2, c.z + fz * far + fx * side, kart.vx + fz * s * (1 + Math.random() * 4), 6 + Math.random() * 5, kart.vz - fx * s * (1 + Math.random() * 4), PARTY[(Math.random() * 6) | 0]);
    }
    if ((this.wait -= dt) > 0) return;
    this.wait = this.rank === 1 ? 0.42 + Math.random() * 0.25 : 0.85;
    this.popped = true;
    const far = 48 + Math.random() * 20, side = (Math.random() - 0.5) * far * 1.1, x = c.x + fx * far - fz * side, y = c.y + 6 + Math.random() * 9, z = c.z + fz * far + fx * side;
    const color = PARTY[(Math.random() * 6) | 0], other = Math.random() < 0.5 ? 0xffffff : color, n = 46, power = 9 + Math.random() * 4;
    for (let i = 0; i < n; i++) {                                         // 球の表面にまんべんなく散らす
      const h = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - h * h), a = i * 2.39996, v = power * (i % 3 ? 1 : 0.55);
      this.particles.spawn(x, y, z, kart.vx + Math.cos(a) * r * v, h * v + 2, kart.vz + Math.sin(a) * r * v, { color: i % 3 ? color : other, size: 0.85, life: 1.15 + Math.random() * 0.35, gravity: 6, grow: -0.35 });
    }
    this.particles.spawn(x, y, z, kart.vx, 0, kart.vz, { color, size: 16, life: 0.25, kind: KIND.GLOW });
  }
}

// ---------- タイヤの空転 ----------
const tyreGeo = new CylinderGeometry(1, 1, 1, 32, 1, true).rotateZ(Math.PI / 2);

/** 空転しているタイヤのまわりに出る、回転でぶれた明るいむら */
export class TyreSpin {
  constructor(parent, wheel) {
    this.u = { fast: { value: 0 }, power: { value: 0 } };
    const m = this.mesh = new Mesh(tyreGeo, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: this.u,
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 p; uniform float fast, power;
        float h(float n){ return fract(sin(n * 91.7) * 43758.5); }
        void main(){
          float a = atan(p.z, p.y) / 6.2832, x = (p.x * 2.0 + 1.0) * 2.0;     // a は上から前まわりに 0〜1
          // 幅の方向になめらかにつながる、ぼけた明るいむらを回す。線には見せない
          float i = floor(x), f = smoothstep(0.0, 1.0, fract(x));
          float shift = mix(h(i), h(i + 1.0), f) * 0.5;
          float t = 0.5 + 0.5 * sin((a * 3.0 - fast + shift) * 6.2832);
          float k = (0.06 + 0.3 * t * t) * smoothstep(1.0, 0.55, abs(p.x * 2.0)) * power;
          gl_FragColor = vec4(vec3(k), k); }`,
    }));
    m.position.set(wheel.x, wheel.y, wheel.z);
    m.scale.set(wheel.width, wheel.radius * 1.03, wheel.radius * 1.03);
    m.renderOrder = 6;                                                       // 煙ごしでも見えるように後から描く
    m.visible = false;
    parent.add(m);
  }
  /** power 0〜1、fast はむらの進んだ量 */
  set(power, fast) {
    this.mesh.visible = power > 0.03;
    this.u.power.value = power; this.u.fast.value = fast;
  }
}

/** 路面に残るタイヤの跡。時間がたつと消える */
export class SkidMarks {
  constructor(scene, max = CONFIG.graphics.skidMarks) {
    this.max = max; this.next = 0; this.time = 0;
    const g = (this.geo = new BufferGeometry());
    this.pos = new BufferAttribute(new Float32Array(max * 12), 3).setUsage(DynamicDrawUsage);
    this.born = new BufferAttribute(new Float32Array(max * 4).fill(-99), 1).setUsage(DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('born', this.born);
    const idx = [];
    for (let i = 0; i < max; i++) { const k = i * 4; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    g.setIndex(idx);
    this.mat = new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      uniforms: { time: { value: 0 } },
      vertexShader: 'attribute float born; uniform float time; varying float a; void main(){ a = clamp(1.0 - (time - born) / 5.0, 0.0, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying float a; void main(){ if (a <= 0.0) discard; gl_FragColor = vec4(0.09, 0.09, 0.13, a * 0.32); }',
    });
    const m = new Mesh(g, this.mat);
    m.frustumCulled = false; m.renderOrder = 1;
    scene.add(m);
  }
  /** a から b へ1区間分。幅は進行方向に直角 */
  add(a, b, width) {
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
    if (l < 1e-3) return;
    const nx = (-dz / l) * width / 2, nz = (dx / l) * width / 2, k = this.next * 4;
    this.pos.setXYZ(k, a.x + nx, a.y, a.z + nz); this.pos.setXYZ(k + 1, a.x - nx, a.y, a.z - nz);
    this.pos.setXYZ(k + 2, b.x + nx, b.y, b.z + nz); this.pos.setXYZ(k + 3, b.x - nx, b.y, b.z - nz);
    for (let i = 0; i < 4; i++) this.born.setX(k + i, this.time);
    this.next = (this.next + 1) % this.max;
    this.pos.needsUpdate = this.born.needsUpdate = true;
  }
  update(dt) { this.time += dt; this.mat.uniforms.time.value = this.time; }
  clear() { this.born.array.fill(-99); this.born.needsUpdate = true; }
}

// ---------- 噴射の炎 ----------
// 長さ1の筒。z=0が噴き出し口、後ろ(-z)へ伸びる
const flameGeo = new CylinderGeometry(1, 1, 1, 14, 10, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
flameGeo.deleteAttribute('normal');

/** 炎1本。外炎と芯の2枚重ね */
export class Flame {
  constructor(radius) {
    this.radius = radius;
    this.mesh = new Mesh(flameGeo, new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: { time: { value: 0 }, power: { value: 0 }, seed: { value: Math.random() * 10 }, hot: { value: new Color() }, cool: { value: new Color() } },
      vertexShader: `uniform float time, power, seed; varying float t; varying float ang; varying float rim;
        void main(){ t = -position.z; ang = atan(position.y, position.x);
          float r = (0.62 + 0.55 * sin(min(1.0, t * 2.6) * 1.9)) * pow(max(0.0, 1.0 - t), 0.75);
          r *= 1.0 + 0.16 * sin(t * 15.0 - time * 44.0 + seed) + 0.10 * sin(ang * 3.0 + time * 31.0 + t * 9.0);
          vec3 p = vec3(position.xy * r, position.z);
          p.x += sin(time * 27.0 + t * 7.0 + seed) * 0.16 * t; p.y += cos(time * 23.0 + t * 6.0 + seed) * 0.13 * t;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vec3 n = normalize(normalMatrix * vec3(position.xy, 0.35)); rim = abs(dot(n, normalize(-mv.xyz)));
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float time, power, seed; uniform vec3 hot, cool; varying float t; varying float ang; varying float rim;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main(){ float n = noise(vec2(ang * 1.9 + seed, t * 5.0 - time * 13.0)) * 0.65 + noise(vec2(ang * 3.8, t * 11.0 - time * 21.0)) * 0.35;
          float body = smoothstep(t * 1.15 - 0.28, t * 1.15 + 0.22, n + 0.12);
          float core = smoothstep(0.55, 0.0, t) * (0.55 + 0.45 * rim);
          float diamond = pow(max(0.0, sin(t * 26.0 - 0.6)), 6.0) * smoothstep(0.62, 0.1, t) * rim;
          vec3 c = mix(cool, hot, clamp(0.95 - t * 1.9 + n * 0.45, 0.0, 1.0));
          c = mix(c, vec3(1.0), clamp(core * core * 0.75 + diamond * 0.45, 0.0, 0.92));
          float a = body * (0.35 + 0.65 * rim) * (1.0 - t * 0.55) * min(1.0, power * 1.6);
          gl_FragColor = vec4(c * a, a * 0.8); }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.inner = new Mesh(flameGeo, this.mesh.material);
    this.inner.scale.set(0.5, 0.5, 0.62);
    this.mesh.add(this.inner);
    this.mesh.visible = false;
  }
  set(time, power, length, hot, cool) {
    this.mesh.visible = power > 0.02;
    if (!this.mesh.visible) return;
    const u = this.mesh.material.uniforms, r = this.radius * (0.55 + 0.45 * power);
    u.time.value = time % 100; u.power.value = power;
    u.hot.value.setRGB(...rgb(hot)); u.cool.value.setRGB(...rgb(cool));
    this.mesh.scale.set(r, r, length * power * (0.92 + 0.08 * Math.sin(time * 61)));
  }
}

/** 加速中の集中線 */
export class SpeedLines {
  constructor(scene) {
    this.power = 0;
    this.mat = new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: { power: { value: 0 }, time: { value: 0 }, aspect: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 v; uniform float power, time, aspect;
        float h(float n){ return fract(sin(n * 91.17) * 4373.5); }
        void main(){ vec2 p = vec2(v.x * mix(1.0, aspect, 0.5), v.y - 0.05); float r = length(p);
          float a = (atan(p.y, p.x) / 6.28318 + 0.5) * 96.0; float id = floor(a); float t = floor(time * 18.0);
          float n = h(id + t * 7.0); float w = abs(fract(a) - 0.5) * 2.0;
          float line = step(0.62, n) * smoothstep(0.7, 0.1, w) * smoothstep(0.7 + n * 0.3, 1.35, r);
          gl_FragColor = vec4(1.0, 1.0, 1.0, line * power * 0.75); }`,
    });
    this.mesh = new Mesh(new PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 100;
    scene.add(this.mesh);
  }
  update(dt, target, aspect) {
    this.power += (target - this.power) * (1 - Math.exp(-(target > this.power ? 14 : 5) * dt));
    this.mesh.visible = this.power > 0.02;
    this.mat.uniforms.power.value = this.power;
    this.mat.uniforms.time.value = (this.mat.uniforms.time.value + dt) % 100;
    this.mat.uniforms.aspect.value = aspect;
  }
}
