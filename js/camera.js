// 後ろから少し遅れて追いかけるカメラ
import { PerspectiveCamera, Vector3 } from 'three';
import { CONFIG } from './config.js';

const C = CONFIG.camera;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export class ChaseCamera {
  constructor() {
    this.camera = new PerspectiveCamera(C.fov, 1, 0.2, C.far);
    this.look = new Vector3();
    this.shake = 0;
    this.loc = {};
  }

  reset(view) {
    this.yaw = view.kart.yaw;
    this.y = view.kart.y;
    this.fov = C.fov;
    this.pull = 0;
    this.orbit = 0;                    // ゴール後に前へ回り込む角度
    this.orbiting = false;
    this.loc.i = view.kart.loc.i;
    // 車の大きさに合わせて引く
    const s = view.car.size;
    this.back = Math.max(-1.3, s.z / 2 - 1.35);
    this.up = Math.max(-0.4, (s.y - 1.3) * 0.6) + Math.max(0, s.y - 2.3) * 2.4;    // トラックやロボは、屋根ごしに前が見える高さまで上げる
  }

  update(dt, view, time) {
    const k = view.kart, p = view.pos;
    const falling = k.rescue?.phase === 'close' || (k.loc.void && !k.grounded);
    if (!k.rescue || k.rescue.phase !== 'close') {
      const diff = Math.atan2(Math.sin(view.yaw - this.yaw), Math.cos(view.yaw - this.yaw));
      this.yaw += diff * (1 - Math.exp(-C.yawFollow * dt));
    }
    // 落下中は高さを追わず、上から見送る
    if (!falling) this.y = damp(this.y, p.y, C.heightFollow, dt);

    const boosting = k.boost > 0;
    this.pull = damp(this.pull, boosting ? C.boostPullBack : 0, 6, dt);
    const ratio = Math.min(1, Math.max(0, k.speed / k.maxSpeed));
    this.fov = damp(this.fov, C.fov + ratio * C.fovSpeed + (boosting ? C.fovBoost : 0), C.fovResponse, dt);

    if (this.orbiting) this.orbit = damp(this.orbit, 2.5, 1.1, dt);
    const angle = this.yaw + this.orbit, dist = C.distance + this.back + this.pull, fx = Math.sin(angle), fz = Math.cos(angle);
    const ahead = C.lookAhead * Math.max(0, Math.cos(this.orbit));
    const cam = this.camera;
    cam.position.set(p.x - fx * dist, this.y + C.height + this.up, p.z - fz * dist);
    // 坂で地面にもぐらないようにする
    const g = k.track.locate(cam.position.x, cam.position.z, k.loc.i, this.loc);
    if (!g.void) cam.position.y = Math.max(cam.position.y, g.y + 1.3);

    this.shake = Math.max(0, this.shake - dt * 2.5);
    if (this.shake > 0) {
      cam.position.y += Math.sin(time * 71) * this.shake * 0.22;
      cam.position.x += Math.sin(time * 59) * this.shake * 0.18;
    }
    this.look.set(p.x + fx * ahead, (falling ? p.y : this.y) + C.lookHeight + this.up * 0.7, p.z + fz * ahead);
    cam.lookAt(this.look);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }
}

/** タイトルの後ろで流す、レース中継のようなカメラ */
export class DemoCamera {
  constructor(camera) { this.camera = camera; this.look = new Vector3(); this.left = 0; this.shot = 0; }

  _next(stage) {
    const { track, race, views } = stage, e = race.order[Math.floor(Math.random() * Math.min(4, race.order.length))];
    this.view = views[e.index];
    this.kind = ['side', 'orbit', 'front', 'side', 'chase'][this.shot++ % 5];
    this.left = this.kind === 'side' ? 7 : 5;
    this.age = 0; this.sign = this.shot % 2 ? 1 : -1;
    const p = track.pointAt(e.kart.loc.s + 45, 0), q = track.pointAt(e.kart.loc.s + 45, this.sign * (p.hw + 1.5));
    this.fixed = [q.x, q.y + 2.2, q.z];
    this.look.copy(this.view.pos);
  }

  update(dt, stage) {
    if ((this.left -= dt) <= 0 || !stage.views.includes(this.view)) this._next(stage);
    this.age += dt;
    const p = this.view.pos, c = this.camera, L = this.view.halfL;
    let fov = 50, x, y, z;
    if (this.kind === 'side') {
      [x, y, z] = this.fixed;
      const d = Math.hypot(p.x - x, p.z - z);
      fov = Math.max(24, Math.min(58, 1150 / d));
      if (d > 60 && this.age > 3) this.left = 0;
    } else {
      const turn = this.kind === 'orbit' ? this.age * 0.35 * this.sign + 2 : this.kind === 'front' ? 2.7 * this.sign : 0.25 * this.sign;
      const a = this.view.yaw + turn, d = 5 + L;
      x = p.x - Math.sin(a) * d; z = p.z - Math.cos(a) * d; y = p.y + (this.kind === 'front' ? 1.4 : 2.4);
      const g = stage.track.locate(x, z, this.view.kart.loc.i, (this.loc ||= {}));
      if (!g.void) y = Math.max(y, g.y + 0.9);
    }
    c.position.set(x, y, z);
    this.look.x += (p.x - this.look.x) * (1 - Math.exp(-14 * dt)); this.look.y += (p.y + 0.8 - this.look.y) * (1 - Math.exp(-8 * dt)); this.look.z += (p.z - this.look.z) * (1 - Math.exp(-14 * dt));
    c.lookAt(this.kind === 'side' ? this.look : LOOK.set(p.x, p.y + 0.8, p.z));
    if (Math.abs(c.fov - fov) > 0.05) { c.fov = fov; c.updateProjectionMatrix(); }
  }
}
const LOOK = new Vector3();

/** コース紹介。上空から全体を見せ、道の上を飛び、スタート位置の車を映す */
export class IntroCamera {
  constructor(camera) { this.camera = camera; }

  start(stage) {
    const t = stage.track, f = stage.scene.fog;
    this.stage = stage; this.time = 0;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < t.count; i++) { x0 = Math.min(x0, t.px[i]); x1 = Math.max(x1, t.px[i]); z0 = Math.min(z0, t.pz[i]); z1 = Math.max(z1, t.pz[i]); }
    this.mid = [(x0 + x1) / 2, (z0 + z1) / 2]; this.span = Math.max(x1 - x0, z1 - z0);
    this.fog = [f.near, f.far];
    this.from = t.length * 0.42;
    this.back = Math.max(...stage.karts.map((k) => t.length - k.loc.s)) + 5;
  }

  /** 終わったら true */
  update(dt) {
    const t = (this.time += dt), c = this.camera, track = this.stage.track, f = this.stage.scene.fog;
    const fov = 55;
    if (t < 3) {
      const a = 0.6 + t * 0.16, d = this.span * 0.78;
      f.near = 500; f.far = 1500;                      // 上空から見る間は、かすませない
      c.position.set(this.mid[0] + Math.sin(a) * d, this.span * 0.52, this.mid[1] + Math.cos(a) * d);
      c.lookAt(this.mid[0], 0, this.mid[1]);
    } else {
      [f.near, f.far] = this.fog;
      if (t < 5.4) {
        const s = this.from + (t - 3) * 52, p = track.pointAt(s, 0), q = track.pointAt(s + 34, 0);
        c.position.set(p.x, p.y + 10, p.z); c.lookAt(q.x, q.y + 1, q.z);
      } else {
        const u = Math.min(1, (t - 5.4) / 2.4), e = u * u * (3 - 2 * u), p = track.pointAt(6 - (this.back + 6) * e, track.hw[0] * 0.92), q = track.pointAt(-this.back * (0.35 + 0.5 * e), 0);
        c.position.set(p.x, p.y + 1.7 + e, p.z); c.lookAt(q.x, q.y + 0.7, q.z);
      }
    }
    if (Math.abs(c.fov - fov) > 0.05) { c.fov = fov; c.updateProjectionMatrix(); }
    return t > 7.8;
  }

  end() { const f = this.stage.scene.fog; [f.near, f.far] = this.fog; }
}
