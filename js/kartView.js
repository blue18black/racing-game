// 車の見た目。傾き・タイヤ・炎・影・火花など、動きに直接影響しないもの。
import {
  CircleGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, SphereGeometry, Vector3,
} from 'three';
import { CONFIG } from './config.js';
import { animateCar, flattenWheels } from './models.js';
import { itemGeometry, itemMaterial } from './itemModels.js';
import { DriftBurst, Flame, KIND, TyreSpin, makeHeadlight } from './effects.js';

// 火花の色 [主な色, 混ぜる明るい色]。0=ため始め、1=青、2=オレンジ
// 空ぶかしの回転(1秒の角度)。速すぎると1コマの間にスポーク1本分進み、止まって見える
const REV = { early: 13, late: 9, good: 13, perfect: 16 };
const SPARK = [[0xffe9b0, 0xffffff], [0x1c8cff, 0x7fe6ff], [0xff7a08, 0xffd23c]];
// 加速の種類ごとの炎 [芯に近い色, 先の色, 長さ, 太さ]
const FLAMES = {
  blue: [0x7fe4ff, 0x1f5bff, 1.5, 0.85],
  orange: [0xffc21a, 0xff4a00, 2.4, 1.15],
  dash: [0xffc21a, 0xff5a00, 2.0, 1],
  trick: [0xffb8f2, 0xc02bff, 1.7, 0.95],
  slip: [0xd8fff2, 0x18c9a0, 1.6, 0.85],
  rocket: [0xffd42e, 0xff3d00, 2.7, 1.25],
};
const UP = new Vector3(0, 1, 0);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const lerpAngle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
const rnd = () => Math.random() - 0.5;

export class KartView {
  /** fx = { particles, sparks, skids } */
  constructor(scene, kart, car, fx, theme) {
    this.kart = kart; this.car = car; this.fx = fx; this.theme = theme;
    this.group = new Group();           // 位置と地面の傾き
    this.body = new Group();            // ロール・伸び縮み
    this.body.add(car.root);
    this.group.add(this.body);
    this.pos = new Vector3(); this.yaw = kart.yaw;
    this.driftAngle = 0; this.roll = 0; this.squash = 0; this.squashV = 0; this.pitch = 0;
    this.normal = new Vector3(0, 1, 0); this.tmp = new Vector3(); this.q = new Quaternion();
    this.emitTime = 0; this.flamePower = 0; this.flameKind = 'dash';

    this.shadow = new Mesh(new CircleGeometry(1, 20).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: 0x10202c, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.halfW = car.size.x / 2; this.halfL = car.size.z / 2;
    this.size = Math.min(1.5, Math.max(0.75, car.size.x / 1.6));      // 効果の大きさ

    this.flames = car.nozzles.map((n) => {
      const f = new Flame(0.24 * this.size);
      f.mesh.position.set(n.x, n.y, n.z);
      this.body.add(f.mesh);
      return f;
    });
    this.contacts = car.contacts.map((c) => ({ local: c, world: new Vector3(), last: null, fire: null, src: new Vector3() }));
    // 火花。1輪の乗り物は左右の接地点が近いので1つにまとめる
    const single = this.contacts.length === 2 && Math.abs(car.contacts[0].x - car.contacts[1].x) < 0.3;
    // スタート前の空ぶかしで回るのは、いちばん後ろの車輪
    const zMin = Math.min(...car.wheels.map((w) => w.z));
    for (const w of car.wheels) w.rear = w.z < zMin + 0.3;
    this.tyres = car.wheels.filter((w) => w.rear && !car.rig?.legs).map((w) => new TyreSpin(this.body, w));
    this.revSpeed = 0; this.revFast = 0;
    this.single = single; this.lastDrift = 1;
    this.contacts.forEach((c, i) => { if (!single || i === 0) c.fire = new DriftBurst(scene); });
    this.burstPower = 0; this.burstLevel = 1; this.cometTime = 0;
    // 無敵の間は、車体の色を虹色に光らせる
    this.glow = new Map();
    const own = new Map();             // 車体の素材は全車で共有しているので、自分用に分ける(点滅灯は元から別)
    car.root.traverse((o) => {
      if (!o.material?.emissive || o.material.userData.keep || car.sirens.some((s) => s.mat === o.material)) return;
      if (!own.has(o.material)) own.set(o.material, o.material.clone());
      o.material = own.get(o.material);
      this.glow.set(o.material, null);
    });
    this.rocket = new Mesh(itemGeometry('bullet'), itemMaterial);         // ロケットに変身中の姿
    this.rocket.scale.setScalar(Math.max(0.95, Math.min(1.5, car.size.z / 2.4)));
    this.rocket.visible = false;
    this.body.add(this.rocket);
    const jet = new Flame(0.33);                      // ロケットのときの火は、車ではなくロケットの噴射口から出す
    jet.mesh.position.set(0, 0.55, -0.88);
    this.rocket.add(jet.mesh);
    this.jets = [jet];
    this.soot = 0;                     // スミで黒くなっている度合い
    this.shining = false; this.scale = 1; this.flat = 0; this.fxTime = 0;
    if (theme.lamps) this.group.add(this.beam = makeHeadlight(this.halfW, this.halfL));
    this.beamPower = 0;
    this.drone = makeDrone();
    this.drone.visible = false;
    scene.add(this.group, this.shadow, this.drone);
  }

  /** alpha は物理計算の1刻みの間のどこか(0〜1)。seen=false は、カメラの後ろにいて映らない車。体や車輪は動かさない */
  update(dt, alpha, time, near = true, detail = 1, seen = true) {
    if (this.seen !== seen) { this.seen = this.group.visible = seen; if (seen) delete this.group.updateMatrixWorld; else this.group.updateMatrixWorld = () => {}; }
    this.detail = detail;              // 少し離れた車は火花を減らす
    this.near = near;                  // 遠くの車は粒を出さない
    const k = this.kart, p = k.prev, l = k.loc;
    this.pos.set(p.x + (k.x - p.x) * alpha, p.y + (k.y - p.y) * alpha, p.z + (k.z - p.z) * alpha);
    this.yaw = lerpAngle(p.yaw, k.yaw, alpha);

    // 地面の傾きに合わせる
    if (k.grounded && seen) {
      const t = k.track, a = { wide: l.wide }, hint = l.i;
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), e = Math.max(0.6, this.halfL * 0.7);
      const y1 = t.locate(k.x + fx * e, k.z + fz * e, hint, a).y, y0 = t.locate(k.x - fx * e, k.z - fz * e, hint, a).y;
      const slope = Math.max(-0.5, Math.min(0.5, (y1 - y0) / (2 * e)));
      this.tmp.set(-fx * slope, 1, -fz * slope).normalize();
    } else this.tmp.copy(UP);
    this.normal.lerp(this.tmp, 1 - Math.exp(-(k.grounded ? 14 : 2.5) * dt)).normalize();

    const kDrift = k.drift * CONFIG.drift.bodyAngle;
    this.driftAngle = damp(this.driftAngle, kDrift, 9, dt);
    const rate = k.drift ? k.drift * (0.75 + 0.35 * k.steer * k.drift) : k.steer * Math.min(1, Math.abs(k.speed) / 12);
    this.roll = damp(this.roll, rate * this.car.cfg.lean, 9, dt);
    this.pitch = damp(this.pitch, k.boost > 0 ? -0.05 : 0, 8, dt);
    this.squashV += (-this.squash * 260 - this.squashV * 17) * dt;
    this.squash += this.squashV * dt;
    const sq = Math.max(-0.3, Math.min(0.25, this.squash));

    this.group.position.copy(this.pos);
    this.group.quaternion.setFromUnitVectors(UP, this.normal).multiply(this.q.setFromAxisAngle(UP, this.yaw - this.driftAngle));
    const spin = (k.trick > 0 ? 1 - k.trick / 0.55 : 0);
    // 発進した後も、少しの間は空転が残る
    this.revSpeed = damp(this.revSpeed, REV[k.rev] || 0, k.rev ? 9 : k.speed > 1 ? 2.2 : 9, dt);
    this.revFast = (this.revFast + this.revSpeed * dt * 0.22) % 5;
    for (const t of this.tyres) t.set(Math.min(1, this.revSpeed / 9), this.revFast);
    const shake = k.rev && !this.car.rig?.legs ? Math.sin(time * 95) * 0.009 : 0;
    this.body.rotation.set(this.pitch + shake, spin * Math.PI * 2, this.roll, 'YXZ');
    this._crash();
    this.flat = damp(this.flat, k.flat && k.spin > 0.12 ? 1 : 0, k.flat ? 30 : 14, dt);
    const wide = (1 - sq * 0.5) * (1 + 0.3 * this.flat);
    this.body.scale.set(wide, (1 + sq) * (1 - 0.88 * this.flat), wide);
    this.scale = damp(this.scale, k.mini > 0 ? CONFIG.items.miniScale : 1, 8, dt);
    this.group.scale.setScalar(this.scale);
    if (seen) this.group.updateMatrixWorld(); else this.group.updateWorldMatrix(true, false);

    // ドリフト中の前輪は逆ハンドル
    if (seen) animateCar(this.car, k.speed * dt, k.drift ? k.steer * 0.6 - k.drift * 0.5 : k.steer, time, Math.min(1, Math.max(0, k.speed / k.maxSpeed)), this.revSpeed > 0.5 ? this.revSpeed * dt : 0,
      { dt, air: !k.grounded, drift: k.drift, height: Math.max(0, this.pos.y - l.y), live: near });
    if (this.car.rig) this._rider(k);
    if (seen && (this.flat > 0.01 || this.flapping)) {                       // ペタンコの車輪は、薄い板になってパタパタ回る
      this.flapping = this.flat > 0.01;
      this.flap = (this.flap || 0) + dt * 15;
      flattenWheels(this.car, this.flapping ? this.flat : 0, this.body.scale.y, this.flap);
    }

    if (this.beam) {
      this.beamPower = damp(this.beamPower, k.grounded && !(k.bullet > 0) && !(k.spin > 0) && !k.rescue ? 0.5 : 0, 12, dt);
      this.beam.visible = near && this.beamPower > 0.02;
      this.beam.material.uniforms.power.value = this.beamPower;
    }
    this._splash(k);

    const h = Math.max(0, this.pos.y - l.y);
    this.shadow.visible = !this.car.cfg.swim && !l.void && h < 8 && this.pos.y > l.y - 1;       // 泳ぐ人は水面があるので、影は付けない
    const fade = Math.max(0.35, 1 - h * 0.14);
    this.shadow.position.set(this.pos.x, l.y + 0.04, this.pos.z);
    this.shadow.quaternion.copy(this.group.quaternion);
    this.shadow.scale.set((this.halfW + 0.12) * fade * this.scale, 1, (this.halfL + 0.08) * fade * this.scale);

    const r = k.rescue;
    this.drone.visible = !!r && r.phase === 'drop';
    if (this.drone.visible) {
      this.drone.position.set(this.pos.x, this.pos.y + this.car.size.y + 1.1, this.pos.z);
      this.drone.rotation.y = this.yaw;
      this.drone.children.forEach((c) => { if (c.name === 'rotor') c.rotation.y = time * 40; });
    }

    for (const c of this.contacts) this.group.localToWorld(c.world.copy(c.local));
    this._status(dt, time);
    this._events();
    this._flames(dt, time);
    this._drift(dt, time);
    if (near) { this._emit(dt); } else this._skids(false);
  }

  /** 乗り手のしぐさのうち、レースの状態で決まるもの */
  _rider(k) {
    const { motion, rider } = this.car.rig, race = this.fx.race, T = this.theme;
    motion.setGround((k.offroad ? T.offroad : T.road)[0]);           // 泳ぐ人の水を、地面の色にする
    if (this.race !== race) { this.race = race; this.entry = race?.entries.find((e) => e.kart === k); this.done = false; rider.reset(); }
    const done = !!this.entry?.laps.finished;
    if (done !== this.done) { this.done = done; if (!done) rider.reset(); else if (this.entry.rank <= 3) rider.win(); else rider.lose(); }
  }
  /** アイテムを投げた */
  throwPose(back) { if (this.near && !this.done) this.car.rig?.rider.throwItem(back ? 'back' : 'front'); }

  /** 置いた物や投げた物が、相手に当たった。くらっている間と、続けて当てたときは、やり直さない */
  cheer() {
    const k = this.kart, now = performance.now();
    if (!this.near || this.done || k.spin > 0 || k.rescue || now - (this.cheerAt || -1e9) < 700) return;
    this.cheerAt = now;
    this.car.rig?.rider.cheer();
  }

  /** 水面(溶岩、雲の海、流砂)に落ちた瞬間のしぶき */
  _splash(k) {
    const W = this.theme.water, y = this.pos.y, under = y < W.level + 0.2;
    const hit = under && !this.under && (k.loc.void || k.rescue) && k.rescue?.phase !== 'drop';
    this.under = under;
    if (!hit) return;
    k.emit('splash');
    if (!this.near) return;
    const cloud = this.theme.lowClouds, c = cloud ? 0xffffff : W.color, light = W.glow ? 0xffd25a : 0xffffff, { x, z } = this.pos, py = W.level + 0.3;
    const S = 1 + Math.max(0, k.loc.y - W.level) / 9;                 // 高い橋から落ちるほど、カメラから遠いので大きく
    for (let i = 0; i < 44; i++) {                                    // 外へ広がる冠と、真ん中の高い柱
      const a = i * 2.4, crown = i % 3, out = (crown ? 3 + Math.random() * 3.5 : Math.random() * 1.3) * S, up = (crown ? 5 + Math.random() * 5 : 10 + Math.random() * 6) * Math.sqrt(S);
      const at = [x + Math.cos(a) * 0.7 * S, py, z + Math.sin(a) * 0.7 * S], go = [Math.cos(a) * out, cloud ? up * 0.35 : up, Math.sin(a) * out];
      if (cloud) this.fx.particles.spawn(...at, ...go, { color: c, size: 1.4 * S, life: 0.9, grow: 2.5 * S, alpha: 0.6, kind: KIND.SMOKE, gravity: 3 });
      else this.fx.sparks.spawn(...at, ...go, { color: i % 4 ? light : c, width: 0.07 * S, life: 0.55 + Math.random() * 0.4, gravity: 22, length: 0.09 });
    }
    if (!cloud) for (let i = 0; i < 2; i++) this.fx.particles.spawn(x, py, z, 0, 0, 0, { color: light, size: (1.5 + i * 1.5) * S, life: 0.75, grow: 9 * S, alpha: 0.4, kind: KIND.RING });
    for (let i = 0; i < 6; i++) this.fx.particles.spawn(x + rnd() * 2 * S, py, z + rnd() * 2 * S, rnd() * 3, 2.5, rnd() * 3, { color: light, size: 1.6 * S, life: 0.7, grow: 2 * S, alpha: 0.5, kind: W.glow ? KIND.GLOW : KIND.SMOKE });
  }

  /**
   * 攻撃を受けたときの動き。勢いよく回り始めて、だんだん遅くなり、前を向いて止まる。
   * 爆発のときは、飛び上がりながら宙返りする。
   */
  _crash() {
    const k = this.kart, c = this.crash, b = this.body;
    b.position.set(0, 0, 0);
    if (!c) return;
    if (!(k.spin > 0)) { this.crash = null; this.squashV -= 1.5; return; }
    if (c.kind === 'flat') { if (k.spin < 0.12) this.squashV = 7; return; }      // 戻るときに、ぽよんと伸びる
    const t = c.total - k.spin, u = t / c.total, calm = 1 - u, h = this.car.size.y * 0.45;
    const turn = 1 - calm ** 2.3;
    if (c.kind === 'blast') {
      const air = Math.min(1, t / ((2 * CONFIG.items.blastJump) / CONFIG.physics.gravity));
      const flip = air * air * (3 - 2 * air) * Math.PI * 2;
      b.rotation.set(-flip, c.side * turn * Math.PI * 2, c.side * (Math.sin(air * Math.PI) * 0.45 + (air >= 1 ? Math.sin(t * 17) * 0.13 * calm : 0)), 'YXZ');
    } else {
      // 外へ傾いて片輪が浮き、揺れながら戻る
      b.rotation.set(Math.sin(t * 15) * 0.09 * calm, c.side * turn * c.turns * Math.PI * 2, c.side * (0.34 * calm * calm + Math.sin(t * 12) * 0.12 * calm), 'YXZ');
      b.position.y = Math.sin(Math.min(1, t / 0.38) * Math.PI) * 0.55 + Math.abs(Math.sin(b.rotation.z)) * this.halfW * 0.8;
    }
    // 車の中心を軸に回す
    this.tmp.set(0, h, 0).applyEuler(b.rotation);
    b.position.x -= this.tmp.x; b.position.y += h - this.tmp.y; b.position.z -= this.tmp.z;
  }

  /** 無敵の虹色、ロケット */
  _status(dt, time) {
    const k = this.kart, on = k.star > 0 && (k.star > 1.5 || Math.sin(time * 28) > -0.2);   // 終わりぎわは点滅
    if (on) {
      for (const [m, old] of this.glow) {
        if (!this.shining) this.glow.set(m, { color: m.emissive.clone(), power: m.emissiveIntensity });
        m.emissive.setHSL((time * 0.9) % 1, 1, 0.5); m.emissiveIntensity = 0.55;
      }
    } else if (this.shining) for (const [m, old] of this.glow) { m.emissive.copy(old.color); m.emissiveIntensity = old.power; }
    this.shining = on;
    // スミを受けた車は、消えるまで真っ黒になる
    const soot = k.ink > 0 && !on ? 1 : 0;
    if (soot !== this.soot) {
      this.soot = soot > this.soot ? Math.min(1, this.soot + dt * 12) : Math.max(0, this.soot - dt * 4);
      for (const m of this.glow.keys()) { m.color.setScalar(1 - this.soot); m.envMapIntensity = (m.userData.env ??= m.envMapIntensity) * (1 - this.soot); }
    }
    for (const s of this.car.sirens) { s.mat.color.setHex(0x661111).multiplyScalar(1 - this.soot); if (this.soot) s.mat.emissiveIntensity *= 1 - this.soot; }
    const fly = k.bullet > 0;
    if (fly !== this.rocket.visible) {
      this.rocket.visible = fly; this.car.root.visible = !fly;
      if (this.near) this._burst(14, 0xffffff, 5, 0.9, KIND.SMOKE);
    }
    if (fly) { this.rocket.rotation.z = Math.sin(time * 7) * 0.12; this.rocket.position.y = 0.25 + Math.sin(time * 11) * 0.06; }
    this.fxTime += dt;
    if (!this.near || this.fxTime < 0.05) return;
    this.fxTime = 0;
    if (k.slipping > 0.12 && k === this.fx.karts?.[0]) {             // スリップストリーム。体の横を風の筋が流れる
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      for (let i = 0; i < 1 + k.slipping * 3; i++) {
        const s = (Math.random() < 0.5 ? -1 : 1) * (this.halfW + 0.15 + Math.random() * 0.7), f = this.halfL + Math.random() * 3;
        this.fx.sparks.spawn(this.pos.x + fx * f + fz * s, this.pos.y + 0.25 + Math.random() * 1.4, this.pos.z + fz * f - fx * s, k.vx * 0.25, 0, k.vz * 0.25, { color: 0xd8fff2, width: 0.022 + 0.02 * k.slipping, life: 0.32, gravity: 0, length: 0.17 });
      }
    }
    const at = [this.pos.x + rnd() * this.halfW * 2.4, this.pos.y + Math.random() * 1.6, this.pos.z + rnd() * this.halfW * 2.4];
    if (k.star > 0) this.fx.particles.spawn(...at, k.vx * 0.6, 1, k.vz * 0.6, { color: [0xff6fa5, 0xffe14a, 0x6fe8ff, 0x9dff8a][(Math.random() * 4) | 0], size: 0.55, life: 0.45, kind: KIND.STAR });
  }

  _events() {
    for (const e of this.kart.events) {
      if (e.type === 'spin') this.crash = { kind: e.kind, total: e.time, turns: Math.max(1, Math.round(e.time * 1.9)), side: Math.random() < 0.5 ? -1 : 1 };
      if (e.type === 'boost') { this.flameKind = FLAMES[e.kind] ? e.kind : 'dash'; this.flamePower = 1.35; if (this.near) this._ignite(); }
      if (!this.near) continue;
      if (this.car.rig && !this.done) {
        const { rider } = this.car.rig;
        if (e.type === 'trick') rider.trick(); else if (e.type === 'spin') rider.hit(e.time); else if (e.type === 'boost' && !rider.busy) rider.boost();
      }
      if (e.type === 'hop') this.squashV += 3.2;
      if (e.type === 'land') { this.squashV -= Math.min(6, e.power * 0.42); if (e.power > 6) this._dust(10); }
      if (e.type === 'driftStart') this._dust(5);
      if (e.type === 'charge') this._levelUp(e.level);
      if (e.type === 'spin') this._dust(12);
      if (e.type === 'zap') this.squashV -= 9;
      if (e.type === 'hit') this._burst(12, 0xffe14a, 6, 0.7, KIND.STAR);
      if (e.type === 'coins' && !e.onRoad) this.fx.shards.burst(this.pos.x, this.pos.y + 1, this.pos.z, e.lost, { colors: [0xffc400], kind: 'coin', speed: 5, up: 11, size: 0.75, life: 1.1, vx: this.kart.vx * 0.4, vz: this.kart.vz * 0.4 });
      if (e.type === 'bump' && !e.quiet && e.power > 1.5) this._hit(e.x, e.y, e.z, 8);
      if (e.type === 'wall') this._hit(this.pos.x + this.kart.loc.rx * e.side * this.halfW, this.pos.y + 0.4, this.pos.z + this.kart.loc.rz * e.side * this.halfW, 14);
    }
  }

  _burst(n, color, speed, size, kind) {
    const k = this.kart;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random();
      this.fx.particles.spawn(k.x, k.y + 0.6, k.z, k.vx * 0.8 + Math.cos(a) * speed, 1.5 + Math.random() * speed * 0.6, k.vz * 0.8 + Math.sin(a) * speed, { color, size, life: 0.5, gravity: 7, kind });
    }
  }

  _dust(n) {
    const k = this.kart;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.fx.particles.spawn(k.x + Math.cos(a) * this.halfW, k.y + 0.2, k.z + Math.sin(a) * this.halfW, k.vx * 0.5 + Math.cos(a) * 3, 0.8, k.vz * 0.5 + Math.sin(a) * 3,
        { color: k.offroad ? this.theme.offroadDust : 0xf4f6fa, size: 0.6 * this.size, life: 0.5, grow: 2.2, alpha: 0.6, drag: 3, kind: KIND.SMOKE });
    }
  }

  _hit(x, y, z, n) {
    const k = this.kart;
    for (let i = 0; i < n; i++) this.fx.sparks.spawn(x, y, z, k.vx * 0.5 + rnd() * 12, 2 + Math.random() * 6, k.vz * 0.5 + rnd() * 12, { color: 0xffd98a, ground: this.pos.y + 0.03 });
    this.fx.particles.spawn(x, y, z, k.vx, 0, k.vz, { color: 0xfff0c0, size: 1.4, life: 0.12, kind: KIND.STAR });
  }

  /** 火花の色が変わった瞬間。火花がふくらみ、長い火花がまとまって飛ぶ */
  _levelUp(level) {
    this.burstPower = 1.9;
    this.burstLevel = level;
    this.burst = level;   // 火花は、接地点の位置が決まった後に _drift で出す
  }

  /** 針のような火花を1本。タイヤの外側と、上へ高く飛ばす */
  _comet(c, level, force = 1) {
    const k = this.kart, yaw = this.yaw - this.driftAngle, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx;
    const side = this.single ? -k.drift : -Math.sign(c.local.x);   // タイヤの外側(右が+)
    const out = side * (1 + Math.random() * 4.5) * force, back = (Math.random() * 4 - 1) * force, up = (3.5 + Math.random() * 5) * force;
    this.fx.sparks.comet(c.src.x, c.src.y + 0.1, c.src.z, k.vx * 0.97 - fx * back + rx * out, up, k.vz * 0.97 - fz * back + rz * out,
      { color: SPARK[level][Math.random() < 0.4 ? 0 : 1], width: 0.05 + Math.random() * 0.025 + level * 0.006, life: 0.25 + Math.random() * 0.2, gravity: 14, trail: 0.06 + Math.random() * 0.05 });
  }

  /** ドリフト中の、火花のかたまりと、飛び散る火花 */
  _drift(dt, time) {
    const k = this.kart, lv = k.driftLevel, D = CONFIG.drift;
    const on = this.near && k.drift !== 0 && k.grounded && !k.offroad;
    if (lv) this.burstLevel = lv;
    if (k.drift) this.lastDrift = k.drift;
    // 色がつくまでは薄く、次の段階が近いほど強く
    const early = lv ? 0 : Math.max(0, k.driftCharge / D.level1 - 0.5) * 0.5;
    this.burstPower = damp(this.burstPower, on ? (lv ? 0.92 + lv * 0.06 : early) : 0, on ? 7 : 11, dt);
    const yaw = this.yaw - this.driftAngle, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx;
    const color = SPARK[lv || (on ? 0 : this.burstLevel)];
    for (const c of this.contacts) {
      const back = c.local.r * 0.45;
      c.src.set(c.world.x - fx * back, c.world.y + 0.05, c.world.z - fz * back);
      if (c.fire) {
        // 左右のタイヤはそれぞれ外側へ、1輪の乗り物は曲がる向きの外側へ、少し後ろ寄りに噴く
        const out = this.single ? -(k.drift || this.lastDrift) : -Math.sign(c.local.x);
        c.fire.set(c.src, time, this.near ? this.burstPower : 0, 0.32 + c.local.r * 1.15 + this.size * 0.1, color[0], color[1], rx * out - fx * 0.3, rz * out - fz * 0.3);
      }
    }
    const burst = this.burst;
    this.burst = 0;
    if (!on) return;
    if (burst) for (const c of this.contacts) for (let i = 0; i < 1 + burst; i++) this._comet(c, burst, 1.25);

    this.cometTime -= dt;
    if (this.cometTime <= 0) {
      this.cometTime = (lv === 2 ? 0.19 : lv === 1 ? 0.26 : 0.6) * (0.5 + Math.random()) / this.detail;
      if (lv || early > 0) this._comet(this.contacts[(Math.random() * this.contacts.length) | 0], lv, lv ? 1 : 0.6);
    }
  }

  /** 点火の瞬間 */
  _ignite() {
    const k = this.kart, [hot, cool, , big] = FLAMES[this.flameKind];
    const fx = Math.sin(this.yaw - this.driftAngle), fz = Math.cos(this.yaw - this.driftAngle);
    for (const f of this.outlets) {
      const v = f.mesh.getWorldPosition(this.tmp);
      this.fx.particles.spawn(v.x, v.y, v.z, k.vx * 0.92, 0, k.vz * 0.92, { color: cool, size: 0.4, life: 0.2, grow: 9 * this.size, alpha: 0.8, kind: KIND.RING });
      this.fx.particles.spawn(v.x, v.y, v.z, k.vx, 0, k.vz, { color: hot, size: 2.8 * big * this.size, life: 0.16, kind: KIND.GLOW });
      for (let i = 0; i < 9; i++) this.fx.sparks.spawn(v.x, v.y, v.z, k.vx * 0.5 - fx * 6 + rnd() * 9, rnd() * 5 + 1.5, k.vz * 0.5 - fz * 6 + rnd() * 9, { color: i & 1 ? hot : cool, life: 0.3, gravity: 9, width: 0.018 });
      for (let i = 0; i < 4; i++) this.fx.particles.spawn(v.x, v.y, v.z, k.vx * 0.45 + rnd() * 3, 0.6, k.vz * 0.45 + rnd() * 3, { color: 0xe9edf4, size: 0.5 * this.size, life: 0.55, grow: 2.6, alpha: 0.4, kind: KIND.SMOKE });
    }
  }

  /** 今、火が出る所 */
  get outlets() { return this.kart.bullet > 0 ? this.jets : this.flames; }
  _flames(dt, time) {
    const k = this.kart, on = k.boost > 0;
    // 点火で大きく伸び、終わりぎわは細くなって消える
    const target = on ? Math.min(1, 0.55 + k.boost * 1.2) : 0;
    this.flamePower = damp(this.flamePower, target, on ? 7 : 12, dt);
    const fly = this.kart.bullet > 0;
    for (const f of fly ? this.flames : this.jets) f.mesh.visible = false;
    const [hot, cool, len, big] = FLAMES[this.flameKind];
    for (const f of this.outlets) {
      f.set(time, this.flamePower * big, fly ? 2 : len * this.size, hot, cool);
      if (!f.mesh.visible || !this.near) continue;
      const v = f.mesh.getWorldPosition(this.tmp), s = this.flamePower * this.size;
      this.fx.particles.flash(v.x, v.y, v.z, cool, (1.5 + Math.sin(time * 50) * 0.12) * s, 0.55);
      this.fx.particles.flash(v.x, this.pos.y + 0.12, v.z, cool, 2.6 * s, 0.22);          // 路面の照り返し
    }
  }

  /** スタート前の空ぶかし。「2」の直後に押せたときは少し濃い */
  _rev(fx, fz) {
    const kind = this.kart.rev, best = kind === 'perfect';
    for (const c of this.contacts) {
      const { x, y, z } = c.world;
      if (kind !== 'late' || Math.random() < 0.3) this.fx.particles.spawn(x - fx * 0.35, y + 0.15, z - fz * 0.35, -fx * 3.5 + rnd() * 2, 0.9 + Math.random(), -fz * 3 + rnd() * 2,
        { color: 0xf8fafc, size: (best ? 0.5 : 0.42) * this.size, life: 0.55, grow: 2.4, alpha: (best ? 0.36 : 0.28) * Math.min(1, this.size * this.size), kind: KIND.SMOKE });
    }
  }

  _skids(on) {
    for (const c of this.contacts) {
      if (!on) { c.last = null; continue; }
      const w = c.world;
      if (!c.last) { c.last = { x: w.x, y: w.y + 0.03, z: w.z }; continue; }
      if (Math.hypot(w.x - c.last.x, w.z - c.last.z) < 0.7) continue;
      const now = { x: w.x, y: w.y + 0.03, z: w.z };
      this.fx.skids.add(c.last, now, c.local.w);
      c.last = now;
    }
  }

  _emit(dt) {
    const k = this.kart, moving = k.grounded && Math.abs(k.speed) > 5;
    this._skids(moving && !k.offroad && (k.drift !== 0 || k.spin > 0));
    this.emitTime += dt;
    if (this.emitTime < 1 / 45) return;
    this.emitTime = 0;
    const yaw = this.yaw - this.driftAngle;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx;

    if (k.boost > 0) {                                              // 炎から散る火の粉
      const [hot, cool] = FLAMES[this.flameKind];
      for (const f of this.outlets) {
        const v = f.mesh.getWorldPosition(this.tmp);
        this.fx.sparks.spawn(v.x, v.y, v.z, k.vx * 0.45 + rnd() * 4, rnd() * 3 + 1, k.vz * 0.45 + rnd() * 4, { color: Math.random() < 0.5 ? hot : cool, life: 0.3, gravity: 5, width: 0.014 });
      }
    }
    if (k.rev) this._rev(fx, fz);
    if (!moving) return;
    const lv = k.driftLevel;
    for (const c of this.contacts) {
      const { x, y, z } = c.world;
      // 色がつくまではタイヤの白煙。ついた後は火花が主役なので出さない
      if ((k.drift || k.spin > 0) && !k.offroad && !lv) this.fx.particles.spawn(x, y + 0.2, z, k.vx * 0.3 + rnd(), 0.7, k.vz * 0.3 + rnd(),
        { color: 0xf4f6fa, size: 0.4 * this.size, life: 0.5, grow: 2.2, alpha: 0.28, kind: KIND.SMOKE });
      if (k.offroad) this.fx.particles.spawn(x, y + 0.1, z, k.vx * 0.3 + rnd() * 2, 1.5 + Math.random() * 1.5, k.vz * 0.3 + rnd() * 2, { color: this.theme.offroadDust, size: 0.4 * this.size, life: 0.5, gravity: 5, grow: 1.2, alpha: 0.8, kind: KIND.SMOKE });
    }
  }
}

function makeDrone() {
  const g = new Group();
  const lam = (c) => new MeshLambertMaterial({ color: c });
  const body = new Mesh(new SphereGeometry(0.7, 12, 8).scale(1, 0.6, 1), lam(0x2fc7b5));
  const eye = new Mesh(new SphereGeometry(0.26, 10, 8), lam(0xffffff)); eye.position.set(0, 0, 0.58);
  const pupil = new Mesh(new SphereGeometry(0.13, 8, 6), lam(0x1d2433)); pupil.position.set(0, 0, 0.78);
  g.add(body, eye, pupil);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const r = new Mesh(new CylinderGeometry(0.5, 0.5, 0.04, 3), lam(0xffc53d));
    r.name = 'rotor'; r.position.set(x * 0.95, 0.4, z * 0.95); g.add(r);
    const rope = new Mesh(new CylinderGeometry(0.025, 0.025, 1.7, 4), lam(0xffffff));
    rope.position.set(x * 0.4, -0.9, z * 0.4); g.add(rope);
  }
  return g;
}
