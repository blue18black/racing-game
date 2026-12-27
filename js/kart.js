// 車の動き。物理エンジンは使わず、数値はすべて config.js にある。
// 座標: yaw=0 で +Z 向き。steer はプラスが右。
import { CONFIG } from './config.js';
import { POST } from './track.js';

const P = CONFIG.physics, D = CONFIG.drift, B = CONFIG.boost, R = CONFIG.rescue, I = CONFIG.items;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Kart {
  constructor(track, car, classId) {
    this.track = track;
    this.car = car;
    this.classId = classId;
    this.speedMul = 1;         // CPUの速さの補正
    this.weight = 1 + (car.stats.weight - 3) * CONFIG.collision.weightStep;
    this.applyStats();
    this.loc = {};
    this.setSize(1.6, 3);
    this.resetItems();
    this.events = [];          // 効果用に「何が起きたか」を伝える
    this.placeAt(-8, 0);
  }

  /** 当たり判定。見た目の幅、長さ、高さと同じ大きさの箱 */
  setSize(width, length, height = 1.6) {
    this.full = [width / 2, length / 2, height];
    this._scale(1);
  }
  _scale(k) {
    this.size = k;
    [this.halfW, this.halfL, this.tall] = this.full.map((v) => v * k);
    this.radius = this.halfW; this.reach = Math.max(0, this.halfL - this.halfW);       // 車のまわりを回る物の輪や、車間を測るとき用
    this.loc.wide = this.halfW + 0.4;                  // ジャンプ台の端に、車体の一部でもかかれば乗れるように
  }

  /** アイテムの効果とコインを、レース開始の状態に戻す */
  resetItems() {
    this.coins = this.spilled = 0;                                         // spilled = 攻撃を受けて、これから道に落ちる枚数
    this.star = this.mini = this.ink = this.guard = this.bullet = this.rush = 0;       // 無敵、小さい、スミ、攻撃直後の保護、ロケット、キノコの加速の残り時間
    this._scale(1);
  }

  /** 攻撃を受ける。無敵や保護中なら false */
  hit(kind, time, force = false) {
    if (this.mighty || (this.guard > 0 && !force) || this.rescue) return false;
    this.spilled += this.loseCoins(true);
    this.spinOut(time ?? { blast: I.blastTime, flat: I.flatTime }[kind] ?? I.spinTime, kind);
    this.guard = this.spin + I.guardTime;
    if (kind === 'blast') { this.vy = I.blastJump; this.grounded = false; this.airTime = 0; this.rampAir = this.trickReady = false; }
    this.emit('hit', { kind });
    return true;
  }
  /** アイテムの効果を受け取る。対戦では、ホストが決めて各自の車に届く */
  give(what, v) {
    if (what === 'mushroom') { this.addBoost(I.mushroomTime, 'orange'); this.rush = I.mushroomTime; this.ink = Math.min(this.ink, 0.3); }       // スミは風で飛ぶ
    else if (what === 'star') { this.star = I.starTime; this.mini = 0; this.ink = 0; }
    else if (what === 'bullet') this.startBullet();
    else if (what === 'bulletEnd') this.bullet = Math.min(this.bullet, 0.8);
    else if (what === 'ink') this.ink = this.rush > 0 && this.boost > 0 ? 0.6 : I.inkTime;                // キノコの加速中に受けたスミは、すぐ飛ぶ
    else if (what === 'coin') this.coins = Math.min(I.maxCoins, this.coins + 1);
    else if (what === 'mini') { this.guard = this.spin; this.emit('zap'); this.mini = v; }                          // すぐに踏まれるように、保護は短くする
  }
  /** 踏まれてペタンコになっている */
  get flat() { return this.spin > 0 && this.spinKind === 'flat'; }
  get mighty() { return this.star > 0 || this.bullet > 0; }
  /** 決まった枚数を失う。onRoad は、道に落ちて拾えるとき */
  loseCoins(onRoad = false) {
    const lost = Math.min(I.coinLoss, this.coins);
    this.coins -= lost;
    if (lost) this.emit('coins', { lost, onRoad });
    return lost;
  }

  /** config.js の値と車の性能から、この車の数値を決める */
  applyStats() {
    const st = this.car.stats, e = CONFIG.statEffect;
    this.topSpeed = CONFIG.classes[this.classId].speed * (1 + (st.speed - 3) * e.speed);
    this.accelMul = 1 + (st.accel - 3) * e.accel;
    this.turnMul = 1 + (st.handling - 3) * e.handling;
    this.offroadMul = clamp(P.offroadSpeed + (st.offroad - 3) * e.offroad, 0.3, 0.9);
  }

  placeAt(s, d) {
    const p = this.track.pointAt(s, d);
    Object.assign(this, {
      x: p.x, y: p.y, z: p.z, yaw: p.yaw, vx: 0, vy: 0, vz: 0,
      speed: 0, steer: 0, grounded: true, airTime: 0,
      drift: 0, driftCharge: 0, driftLevel: 0, hopSteerTime: 0,
      boost: 0, trick: 0, trickReady: false, rampAir: false, trickBuffer: 0,
      rescue: null, landTime: 9, hopWait: 0, rev: '', offroad: false, roughTime: 0, spin: 0, slipping: 0, landGrace: 0,
    });
    this.track.locate(this.x, this.z, p.i, this.loc);
    this.safe = { s, d };
    this.savePrev();
  }

  savePrev() { this.prev = { x: this.x, y: this.y, z: this.z, yaw: this.yaw }; }
  emit(type, data) { this.events.push({ type, ...data }); }
  addBoost(time, kind = 'dash') { this.boost = Math.max(this.boost, time); this.emit('boost', { time, kind }); }
  /** くるくる回って動けなくなる */
  spinOut(time, kind = 'spin') {
    this.spin = time; this.spinKind = kind;
    this.boost = 0;
    this.endDrift(false);
    this.emit('spin', { time, kind });
  }
  get maxSpeed() { return this.topSpeed; }
  /** コインやアイテムを含めた、今の最高速の倍率 */
  get power() { return this.speedMul * (1 + this.coins * I.coinSpeed) * (this.star > 0 ? I.starSpeed : 1) * (this.mini > 0 ? I.miniSpeed : 1); }

  step(dt, input) {
    this.savePrev();
    for (const t of ['star', 'ink', 'guard', 'rush']) if (this[t] > 0) this[t] -= dt;
    if (this.mini > 0) { this.mini -= dt; this._scale(this.mini > 0 ? I.miniScale : 1); } else if (this.size < 1) this._scale(1);
    this.pressAge = input.accel && !this.accelWas ? 0 : (this.pressAge ?? 9) + dt;      // アクセルを押し始めてからの時間
    this.accelWas = !!input.accel;
    if (this.rescue) { this._rescueStep(dt); return; }
    if (this.landGrace > 0) { this.landGrace -= dt; if (this.pressAge === 0) this._rescueDash(); }
    if (this.bullet > 0) { this._bulletStep(dt); return; }

    if (this.spin > 0) {
      this.spin = Math.max(0, this.spin - dt);
      const slow = Math.exp(-I.spinDrag * dt);          // 急に止まらず、回りながら滑って止まる
      this.vx *= slow; this.vz *= slow;
      input = { accel: false, brake: false, steer: 0, jump: false, jumpPressed: false };
    }
    const jumpPressed = input.jumpPressed;
    this.steer += (input.steer - this.steer) * (1 - Math.exp(-P.steerResponse * dt));
    this.boost = Math.max(0, this.boost - dt);
    this.trick = Math.max(0, this.trick - dt);
    this.trickBuffer = Math.max(0, this.trickBuffer - dt);

    this.landTime += dt;
    if (jumpPressed) this._jump();
    if (this.hopWait > 0) this._landingDrift(dt, input);
    this._driftStep(dt, input);
    this._turn(dt, input);
    this._drive(dt, input);

    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.track.locate(this.x, this.z, this.loc.i, this.loc);
    this._walls();
    if (this.track.posts.length) this._posts();
    this._vertical(dt);

    const l = this.loc;
    this.offroad = this.grounded && !l.onRoad;
    if (this.grounded && this.track.dashPanelAt(l.s, l.d)) {
      if (this.boost < B.dashPanelTime * 0.7) this.addBoost(B.dashPanelTime);
    }
    // 復帰地点は、道の上を正しい向きで走っているときだけ更新
    if (this.grounded && l.onRoad && l.ramp === 0 && Math.sin(this.yaw) * l.tx + Math.cos(this.yaw) * l.tz > 0) {
      this.safe.s = l.s; this.safe.d = clamp(l.d, -l.hw * 0.5, l.hw * 0.5);
    }
    if (this.y < l.y - R.fallDepth) this.startRescue();
  }

  // ---------- ロケット(自動で道なりに突き進む) ----------
  startBullet() {
    this.bullet = I.bulletTime;
    this.mini = this.ink = this.spin = this.trick = 0;
    this._scale(1);
    this.trickReady = this.rampAir = false;
    this.endDrift(false);
    this.addBoost(0.3, 'orange');
  }

  _bulletStep(dt) {
    const l = this.loc, t = this.track;
    this.bullet -= dt;
    this.boost = 0.3;                                   // 炎と集中線を出し続ける
    this.speed += (this.topSpeed * I.bulletSpeed - this.speed) * (1 - Math.exp(-4 * dt));
    const p = t.pointAt(l.s + 14, clamp(l.d * 0.7, -4, 4)), want = Math.atan2(p.x - this.x, p.z - this.z) - this.yaw;
    const turn = Math.atan2(Math.sin(want), Math.cos(want));
    this.yaw += turn * (1 - Math.exp(-8 * dt));
    this.steer += (clamp(-turn * 2, -1, 1) - this.steer) * (1 - Math.exp(-6 * dt));
    this.vx = Math.sin(this.yaw) * this.speed; this.vz = Math.cos(this.yaw) * this.speed;
    this.x += this.vx * dt; this.z += this.vz * dt;
    t.locate(this.x, this.z, l.i, l);
    this._walls();
    // 坂やすき間でも、道の高さをなめらかにたどる
    if (!l.void) this.y = Math.max(l.y, this.y + (l.y - this.y) * (1 - Math.exp(-9 * dt)));
    this.vy = 0; this.airTime = 0; this.grounded = true; this.offroad = false; this.onRamp = false;
    if (l.onRoad && !l.void && l.ramp === 0) { this.safe.s = l.s; this.safe.d = clamp(l.d, -l.hw * 0.5, l.hw * 0.5); }
    if (this.bullet > 0) return;
    if (l.void || l.ramp > 0) { this.bullet = 0.05; return; }     // 落ちる場所では終わらない
    this.bullet = 0;
    if (this.y > l.y + 0.2) this.grounded = false;
    this.guard = Math.max(this.guard, 1);
    this.emit('bulletEnd');
  }

  // ---------- ジャンプ ----------
  _jump() {
    if (this.grounded) {
      if (this.loc.ramp > 0) { this.trickBuffer = B.trickBefore; return; }   // ジャンプ台の上ではアクションの予約
      // 着地と同時に押したら、すぐには跳ねず、ハンドルが入るのを少し待つ
      if (!this.drift && this.landTime < D.landWindow && this.speed > D.minSpeed) { this.hopWait = D.landSteerWait; return; }
      this._hop();
    } else if (this.rampAir && !this.trickReady && this.airTime < B.trickAfter) this._startTrick();
  }

  _hop() {
    this.vy = D.hopSpeed;
    this.grounded = false;
    this.airTime = 0;
    this.emit('hop');
  }

  /** 着地と同時に押された後。ハンドルが入れば跳ねずにドリフト、入らなければ小ジャンプ */
  _landingDrift(dt, input) {
    if (!this.grounded || this.drift || this.loc.ramp > 0) { this.hopWait = 0; return; }
    if (input.jump && Math.abs(input.steer) > D.startSteer) { this.hopWait = 0; this.hopSteerTime = D.startWindow; return; }
    this.hopWait -= dt;
    if (this.hopWait <= 0 || !input.jump) { this.hopWait = 0; this._hop(); }
  }

  /** ジャンプアクション。いきおいがないときは、タイミングが合っていても出ない */
  _startTrick() {
    if (this.speed < this.maxSpeed * B.trickSpeed) return;
    this.trickReady = true;
    this.trick = 0.55;
    this.emit('trick');
  }

  // ---------- ドリフト ----------
  _driftStep(dt, input) {
    const fwd = this.speed;
    this.roughTime = this.offroad ? this.roughTime + dt : 0;
    if (!this.drift) {
      if (!input.jump) { this.hopSteerTime = 0; return; }
      if (this.grounded && !this.offroad) {
        // 空中から押し続けて着地した瞬間か、直後にハンドルを入れたら開始
        if (this.hopSteerTime > 0 && Math.abs(input.steer) > D.startSteer && fwd > D.minSpeed) {
          this.drift = Math.sign(input.steer);
          this.driftCharge = 0;
          this.driftLevel = 0;
          this.emit('driftStart');
        }
        this.hopSteerTime = Math.max(0, this.hopSteerTime - dt);
      } else if (!this.grounded) this.hopSteerTime = D.startWindow;
      return;
    }
    if (this.roughTime > D.roughTime) { this.endDrift(false); return; }     // 道の外に出たら途切れて、ためた火花も消える
    if (!input.jump) { this.endDrift(true); return; }
    if (fwd < D.minSpeed * 0.8) { this.endDrift(false); return; }
    if (this.grounded && !this.offroad) {
      const inner = clamp((this.steer * this.drift + 1) / 2, 0, 1);
      this.driftCharge += dt * (D.chargeOuter + (D.chargeInner - D.chargeOuter) * inner);
      const level = this.driftCharge >= D.level2 ? 2 : this.driftCharge >= D.level1 ? 1 : 0;
      if (level > this.driftLevel) { this.driftLevel = level; this.emit('charge', { level }); }
    }
  }

  endDrift(reward) {
    if (reward && this.driftLevel) this.addBoost(this.driftLevel === 2 ? D.boost2 : D.boost1, this.driftLevel === 2 ? 'orange' : 'blue');
    this.drift = 0; this.driftCharge = 0; this.driftLevel = 0; this.hopSteerTime = 0;
  }

  // ---------- ハンドル ----------
  _turn(dt, input) {
    const v = this.speed;
    let rate;
    if (this.drift) {
      const inner = clamp((this.steer * this.drift + 1) / 2, 0, 1);
      rate = this.drift * (D.turnMin + (D.turnMax - D.turnMin) * inner) * this.turnMul;
    } else {
      const f = clamp(v / P.turnFullSpeed, -1, 1);
      const heavy = 1 - P.turnHighSpeedLoss * clamp(Math.abs(v) / this.topSpeed, 0, 1);
      rate = this.steer * P.turnRate * f * heavy * this.turnMul;
      // アクセルとブレーキを両方押して止まると、その場で回れる
      const pivot = input.accel && input.brake && this.grounded ? 1 - clamp(Math.abs(v) / P.pivotSpeed, 0, 1) : 0;
      rate += this.steer * P.pivotRate * pivot;
      this.rev = pivot > 0.5 && Math.abs(this.steer) > 0.2 ? 'late' : '';        // 後輪の空転と煙
    }
    if (!this.grounded) rate *= P.airTurn;
    this.yaw -= rate * dt;
  }

  // ---------- 加速と横滑り ----------
  _drive(dt, input) {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const rx = -fz, rz = fx;
    let fwd = this.vx * fx + this.vz * fz;
    let lat = this.vx * rx + this.vz * rz;
    const total = Math.hypot(fwd, lat);

    const grip = !this.grounded ? P.airGrip : this.drift ? D.grip : P.grip;
    lat *= Math.exp(-grip * dt);
    if (this.grounded && fwd > 0) {
      const kept = Math.sqrt(Math.max(0, total * total - lat * lat));
      if (kept > fwd) fwd += (kept - fwd) * (this.drift ? 1 : P.cornerKeep);
    }

    if (this.grounded) {
      const boosting = this.boost > 0;
      let max = this.topSpeed * this.power;
      if (this.drift) max *= D.speedKeep;
      if (this.offroad && !boosting && !(this.star > 0)) max *= this.offroadMul;
      if (boosting) {
        max = this.topSpeed * this.power * B.speedMul;
        fwd = Math.min(Math.max(fwd, max), fwd + B.accel * dt);
      } else if (input.brake && input.accel) {                                  // 両方押しは、止まるだけで下がらない
        fwd = fwd > 0 ? Math.max(0, fwd - P.brake * dt) : Math.min(0, fwd + P.brake * dt);
      } else if (input.brake) {
        fwd = fwd > 0.5 ? Math.max(0, fwd - P.brake * dt) : Math.max(-P.reverseSpeed, fwd - P.reverseAccel * dt);
      } else if (input.accel) {
        if (fwd < max) fwd = Math.min(max, fwd + Math.max(P.accelMin, (max - fwd) * P.accelRate) * this.accelMul * dt);
      } else fwd *= Math.exp(-P.coastDrag * dt);
      if (fwd > max) fwd = max + (fwd - max) * Math.exp(-(this.offroad ? P.offroadDrag : P.overspeedDrag) * dt);
    }
    this.speed = fwd;
    this.vx = fx * fwd + rx * lat;
    this.vz = fz * fwd + rz * lat;
  }

  // ---------- 壁 ----------
  _walls() {
    const l = this.loc;
    l.outside = false;
    if (l.edge !== 0) return;
    const side = Math.sign(l.d);
    // 斜めを向いているほど、車の角が外へ出る
    const lean = Math.abs(Math.sin(this.yaw) * l.rx + Math.cos(this.yaw) * l.rz), extent = this.halfL * lean + this.halfW * Math.sqrt(Math.max(0, 1 - lean * lean));
    const limit = Math.max(l.hw * 0.5, l.limit - extent);
    const over = Math.abs(l.d) - limit;
    if (over <= 0) return;
    // 落下区間から壁の外側に回り込んだ場合は、そのまま落とす
    l.outside = over > 2.5 + this.reach;
    if (l.outside) return;
    this.x -= l.rx * side * over;
    this.z -= l.rz * side * over;
    l.d = side * limit;
    const vn = (this.vx * l.rx + this.vz * l.rz) * side;
    if (vn <= 0) return;
    const v = Math.hypot(this.vx, this.vz);
    this.vx -= l.rx * side * vn * (1 + P.wallBounce);
    this.vz -= l.rz * side * vn * (1 + P.wallBounce);
    const keep = 1 - P.wallFriction * (vn / Math.max(1, v));
    this.vx *= keep; this.vz *= keep;
    // 斜めに当たったら向きを壁沿いに流す(正面衝突では流さない)
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const along = fx * l.tx + fz * l.tz, out = (fx * l.rx + fz * l.rz) * side;
    if (this.speed > 0 && out > 0 && Math.abs(along) > 0.4) {
      const wall = Math.atan2(l.tx * Math.sign(along), l.tz * Math.sign(along));
      const diff = Math.atan2(Math.sin(wall - this.yaw), Math.cos(wall - this.yaw));
      this.yaw += diff * (vn > 2 ? P.wallAlign : 0.1);
    }
    this.speed = this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw);
    if (vn > 5) {
      if (this.drift) this.endDrift(false);
      this.emit('wall', { power: vn, side });
    }
  }

  /** 橋の縁の柱にぶつかる。車体の箱と、丸い柱 */
  _posts() {
    const p = this.track.postNear(this.x, this.y, this.z, Math.hypot(this.halfL, this.halfW) + POST.radius);
    if (!p) return;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), dx = p.x - this.x, dz = p.z - this.z;
    const along = dx * fx + dz * fz, across = dx * fz - dz * fx;                      // 車から見た柱の位置(前、横)
    const a = along - clamp(along, -this.halfL, this.halfL), c = across - clamp(across, -this.halfW, this.halfW), gap = Math.hypot(a, c);
    let na, nc, over;                                                                // 柱へ向かう向きと、めり込んだ深さ
    if (gap > 1e-4) { if (gap >= POST.radius) return; na = a / gap; nc = c / gap; over = POST.radius - gap; } else { na = 0; nc = Math.sign(across) || 1; over = this.halfW - Math.abs(across) + POST.radius; }
    const nx = fx * na + fz * nc, nz = fz * na - fx * nc;
    this.x -= nx * over; this.z -= nz * over;
    this.track.locate(this.x, this.z, this.loc.i, this.loc);
    const vn = this.vx * nx + this.vz * nz;
    if (vn <= 0) return;
    const keep = 1 - P.wallFriction * (vn / Math.max(1, Math.hypot(this.vx, this.vz)));
    this.vx = (this.vx - nx * vn * (1 + P.wallBounce)) * keep; this.vz = (this.vz - nz * vn * (1 + P.wallBounce)) * keep;
    if (this.speed > 0 && Math.abs(nc) > 0.25) this.yaw -= Math.sign(nc) * Math.min(0.3, vn * 0.02);              // 角がかすったら、柱をよける向きへ流す
    this.speed = this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw);
    if (vn > 5) {
      if (this.drift) this.endDrift(false);
      this.emit('wall', { power: vn, side: Math.sign(nc) || 1 });
    }
  }

  // ---------- 高さ ----------
  _vertical(dt) {
    const l = this.loc;
    const ground = l.void || l.outside ? -Infinity : l.y;
    if (this.grounded) {
      if (ground >= this.y - P.snapDown) {
        this.vy = clamp((ground - this.y) / dt, -14, 14);
        this.y = ground;
        this.onRamp = l.ramp > 0;
        this.airTime = 0;
        return;
      }
      // 地面が急に下がった = 飛び出した
      this.grounded = false;
      this.airTime = 0;
      this.rampAir = !!this.onRamp;
      if (this.rampAir) {
        this.vy = Math.max(this.vy, 4.5);
        this.emit('ramp');
        if (this.trickBuffer > 0) this._startTrick();
      } else this.vy = Math.min(this.vy, 0);
    }
    this.vy -= P.gravity * dt;
    this.y += this.vy * dt;
    this.airTime += dt;
    // 路面より大きく下にいるときは、もう乗れない
    if (this.y <= ground && this.y > ground - 1.6 && this.vy <= 0) {
      const power = -this.vy;
      this.y = ground;
      this.grounded = true;
      this.onRamp = l.ramp > 0;
      this.vy = 0;
      this.landTime = 0;
      this.emit('land', { power });
      if (this.trickReady) this.addBoost(B.trickTime, 'trick');
      this.trickReady = false; this.rampAir = false;
    }
  }

  // ---------- 救助 ----------
  startRescue() {
    this.loseCoins();
    this.star = this.mini = this.bullet = 0;
    this.endDrift(false);
    this.boost = 0;
    this.rescue = { phase: 'close', t: 0 };
    this.emit('rescueStart');
  }

  _rescueStep(dt) {
    const r = this.rescue;
    r.t += dt;
    if (r.phase === 'close') {
      this.y -= 30 * dt;                                         // 水面に届くまで落ち続ける
      if (r.t >= R.closeTime) {
        const { s, d } = this.safe;
        this.placeAt(s - R.backDistance, d * 0.5);
        this.rescue = { phase: 'drop', t: 0, ground: this.y };
        this.y += R.dropHeight;
        this.grounded = false;
        this.savePrev();
        this.emit('rescuePlaced');
      }
      return;
    }
    const k = Math.min(1, r.t / R.dropTime);
    this.y = r.ground + R.dropHeight * (1 - k) * (1 - k);
    if (k >= 1) {
      this.y = r.ground;
      this.grounded = true;
      this.rescue = null;
      this.emit('rescueEnd');
      this.landGrace = R.dashAfter;
      if (this.pressAge <= R.dashBefore) this._rescueDash();
    }
  }

  /** 着地に合わせてアクセルを押すと、加速して復帰する。押しっぱなしでは出ない */
  _rescueDash() { this.landGrace = 0; this.addBoost(R.dashTime, 'rocket'); }

  /** 吊り下げられてから着地の直後まで。スマホは右ボタンがアクセルになる */
  get hanging() { return this.rescue?.phase === 'drop' || this.landGrace > 0; }
}
