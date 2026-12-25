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
    this.holding = false;              // 後ろにアイテムを構えている間 true
    this.hold = 0;
    this.orbit = 0;                    // ゴール後に前へ回り込む角度
    this.orbiting = false;
    this.rear = false;                 // 後ろを見ている間 true
    this.loc.i = view.kart.loc.i;
    // 車の大きさに合わせて引く
    const s = view.car.size;
    this.back = Math.max(-1.3, s.z / 2 - 1.35);
    this.up = Math.max(-0.4, (s.y - 1.3) * 0.6) + Math.max(0, s.y - 2.3) * 2.4;    // トラックやロボは、屋根ごしに前が見える高さまで上げる
    this.room = this._room(view.kart);
  }

  /** 後ろに構えたアイテムが画面の下にはみ出さないように、あとどれだけ引けばよいか。大きい車ほど長い */
  _room(k) {
    const h = C.height + this.up, drop = h - C.lookHeight - this.up * 0.7, item = k.reach + k.radius + 1.2, half = Math.tan((C.fov + C.fovSpeed) * Math.PI / 360);
    let dist = C.distance + this.back, more = 0;
    while (more < 6 && Math.tan(Math.atan2(h, dist + more - item) - Math.atan2(drop, dist + more + C.lookAhead)) > half * 0.96) more += 0.05;
    return more;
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
    this.hold = damp(this.hold, this.holding ? this.room : 0, 4, dt);
    const ratio = Math.min(1, Math.max(0, k.speed / k.maxSpeed));
    this.fov = damp(this.fov, C.fov + ratio * C.fovSpeed + (boosting ? C.fovBoost : 0), C.fovResponse, dt);

    if (this.orbiting) this.orbit = damp(this.orbit, 2.5, 1.1, dt);
    const rear = this.rear && !this.orbiting && !k.rescue;
    const angle = this.yaw + (rear ? Math.PI : this.orbit), dist = C.distance + this.back + this.pull + (rear ? 0 : this.hold), fx = Math.sin(angle), fz = Math.cos(angle);
    const ahead = C.lookAhead * (rear ? 1 : Math.max(0, Math.cos(this.orbit)));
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
