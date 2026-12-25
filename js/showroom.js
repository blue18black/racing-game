// 車を1台ずつ回して見せる部屋と、表彰台。
import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight, InstancedMesh, LatheGeometry, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, SRGBColorSpace, TorusGeometry, Vector2, Vector3, Euler,
} from 'three';
import { FINE, loadCar, animateCar } from './models.js';
import { itemMaterial } from './itemModels.js';

const METAL = [0, 0xffc21a, 0xd5deea, 0xe08a4a];
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export class Showroom {
  constructor() {
    this.scene = new Scene();
    this.scene.background = sky();
    this.camera = new PerspectiveCamera(32, 1, 0.1, 100);
    const sun = new DirectionalLight(0xfff4dc, 2.4);
    sun.position.set(3, 6, 5);
    this.scene.add(new HemisphereLight(0xffffff, 0x9fb6d8, 2), sun);
    this.disc = new Group();
    const put = (r, h, y, color) => { const m = new Mesh(new CylinderGeometry(r, r * 1.04, h, 48), new MeshLambertMaterial({ color })); m.position.y = y; this.disc.add(m); };
    put(1, 0.05, -0.025, 0xffffff); put(1.12, 0.05, -0.075, 0xffd93b); put(1.2, 0.07, -0.135, 0x2f6bff);
    this.turn = new Group();
    this.stand = new Group();                  // 表彰台
    this.scene.add(this.disc, this.turn, this.stand);
    this.cars = new Map();
    this.time = 0; this.mode = 'car'; this.want = null; this.size = 3;
  }

  /** 車を1台、大きく見せる */
  async show(id) {
    this.mode = 'car'; this.want = id;
    this.stand.clear(); this.disc.visible = this.turn.visible = true;
    this.pop = 0;
    if (FINE && this.fine?.id === id) return this._place(this.fine.car);
    if (!this.cars.has(id)) this.cars.set(id, loadCar(id));
    const car = await this.cars.get(id);
    if (this.want !== id || this.mode !== 'car') return;
    this._place(car);
    if (!FINE) return;
    const best = await loadCar(id, true);                          // 先に軽い形を出し、くわしい形が届いたら入れ替える
    if (this.want !== id || this.mode !== 'car') return;
    this.fine = { id, car: best };
    this._place(best);
  }

  _place(car) {
    this.car = car;
    this.turn.clear();
    this.turn.add(car.root);
    this.size = Math.max(Math.hypot(car.size.x, car.size.z), car.size.y * 1.25, 1.3);
    this.tall = car.size.y + (car.cfg.hover || 0);
    this.disc.scale.setScalar(Math.hypot(car.size.x, car.size.z) * 0.56);
  }

  /** 表彰台。ids は1位から順、mine は自分の順位(1〜3以外なら台の上にいない) */
  async podium(ids, mine) {
    this.mode = 'podium'; this.want = null; this.time = 0;
    this.disc.visible = this.turn.visible = false;
    this.stand.clear();
    const cars = await Promise.all(ids.slice(0, 3).map((id) => loadCar(id, FINE)));
    if (this.mode !== 'podium') return;
    this.heroes = cars.map((car, i) => {
      const x = [0, -2.7, 2.7][i], h = [1.5, 1.05, 0.7][i], g = new Group(), color = METAL[i + 1];
      const block = new Mesh(new BoxGeometry(2.6, h, 2.6), new MeshLambertMaterial({ color }));
      block.position.set(x, h / 2, 0);
      const face = new Mesh(new PlaneGeometry(1.1, 1.1).scale(h / 1.5, h / 1.5, 1), new MeshBasicMaterial({ map: digit(i + 1), transparent: true }));
      face.position.set(x, h / 2, 1.31);
      const s = Math.min(1.35, 2.35 / Math.max(car.size.z, car.size.x, car.size.y));
      g.add(car.root); g.scale.setScalar(s); g.position.set(x, h, 0);
      g.userData = { h, at: 0.5 + (2 - i) * 0.55 };
      this.stand.add(block, face, g);
      return { car, g };
    });
    const floor = new Mesh(new CylinderGeometry(7, 7.2, 0.3, 64), new MeshLambertMaterial({ color: 0x2f6bff }));
    floor.position.y = -0.15;
    this.stand.add(floor);
    this.cup = null;
    if (mine <= 3) {
      this.cup = trophy(METAL[mine]);
      this.stand.add(this.cup);
    }
    const n = 220;
    this.paper = new InstancedMesh(new PlaneGeometry(0.13, 0.2), new MeshBasicMaterial({ side: 2 }), n);
    this.paper.frustumCulled = false;
    this.bits = Array.from({ length: n }, (_, i) => {
      this.paper.setColorAt(i, new Color([0xff5a5f, 0xffd93b, 0x3ddc84, 0x43c8ff, 0xa06bff, 0xffffff][i % 6]));
      return { x: (Math.random() - 0.5) * 13, y: Math.random() * 9, z: (Math.random() - 0.5) * 7, v: 0.9 + Math.random(), s: Math.random() * 7 };
    });
    this.stand.add(this.paper);
  }

  update(dt, width, height) {
    this.time += dt;
    const t = this.time, c = this.camera, aspect = width / height, tall = aspect < 1;
    if (this.mode === 'car') {
      this.turn.rotation.y = this.disc.rotation.y = 0.6 + t * 0.7;
      this.pop = damp(this.pop ?? 1, 1, 9, dt);
      this.turn.scale.setScalar(0.75 + 0.25 * this.pop);
      if (this.car) animateCar(this.car, dt * 3, Math.sin(t * 1.3) * 0.5, t, 0.4);
      this.near = damp(this.near ?? this.size, this.size, 9, dt);
      this.mid = damp(this.mid ?? 0.6, (this.tall ?? 1.2) * 0.45, 9, dt);
      const d = this.near * (tall ? Math.max(2.9, 2.2 / aspect) : 3.15 * Math.max(1, 1.48 / aspect));
      c.position.set(0, this.mid + d * 0.24, d);
      c.lookAt(0, this.mid, 0);
      // 車を右側(縦画面では上側)に寄せる
      if (tall) c.setViewOffset(width, height, 0, height * 0.27, width, height); else c.setViewOffset(width, height, -width * 0.235, height * 0.17, width, height);
    } else if (this.heroes) {
      c.clearViewOffset();
      const a = Math.sin(t * 0.25) * 0.3, d = (10.5 + 5 * Math.exp(-t * 1.3)) * Math.max(1, 1.35 / aspect);
      c.position.set(Math.sin(a) * d, 2.9, Math.cos(a) * d);
      c.lookAt(0, 1.55, 0);
      for (const { car, g } of this.heroes) {                        // 3位から順に、上から降りてくる
        const u = Math.min(1, Math.max(0, (t - g.userData.at) / 0.45)), hop = u >= 1 ? Math.abs(Math.sin((t - g.userData.at) * 3.2)) * 0.16 : 0;
        g.visible = u > 0;
        g.position.y = g.userData.h + (1 - u * u) * 5 + hop;
        g.rotation.y = 0.45 + Math.sin(t * 0.8 + g.position.x) * 0.4;
        animateCar(car, dt * 2, Math.sin(t * 2) * 0.5, t, 0.3);
      }
      if (this.cup) {
        const u = Math.min(1, Math.max(0, (t - 2.1) / 0.6)), e = 1 - (1 - u) ** 3;
        this.cup.visible = u > 0;
        this.cup.position.set(-1.36, 0.05 + Math.sin(t * 2) * 0.04, 2.5);
        this.cup.scale.setScalar(0.66 * e * (1 + 0.25 * Math.sin(u * Math.PI)));
        this.cup.rotation.y = t * 1.2;
      }
      this.bits.forEach((b, i) => {
        b.y -= b.v * dt * 1.5; if (b.y < 0) b.y = 9;
        this.paper.setMatrixAt(i, M.compose(V.set(b.x + Math.sin(t * 1.5 + b.s) * 0.4, b.y, b.z), Q.setFromEuler(E.set(t * 2.6 + b.s, t * 1.9 + b.s, b.s)), S.setScalar(t > 0.9 ? 1 : 0)));
      });
      this.paper.instanceMatrix.needsUpdate = true;
    }
    c.aspect = aspect;
    c.updateProjectionMatrix();
  }
}
const M = new Matrix4(), V = new Vector3(), S = new Vector3(), Q = new Quaternion(), E = new Euler();

function sky() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 0, 512);
  k.addColorStop(0, '#2f8ff0'); k.addColorStop(0.55, '#8fd6ff'); k.addColorStop(1, '#eafaff');
  g.fillStyle = k; g.fillRect(0, 0, 512, 512);
  // 後ろに放射状の光
  g.translate(360, 270); g.fillStyle = 'rgba(255,255,255,.13)';
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 800, Math.sin(a) * 800); g.lineTo(Math.cos(a + 0.2) * 800, Math.sin(a + 0.2) * 800); g.fill(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

function digit(n) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.font = '900 italic 230px "Arial Rounded MT Bold","Yu Gothic UI",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = 30; g.strokeStyle = '#1b2a4a'; g.strokeText(n, 122, 140); g.fillStyle = '#fff'; g.fillText(n, 122, 140);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

function trophy(color) {
  const m = new MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.22, envMap: itemMaterial?.envMap, envMapIntensity: 1.5, side: 2 }), g = new Group();
  const p = [[0, 0.42], [0.09, 0.42], [0.08, 0.55], [0.16, 0.66], [0.38, 0.82], [0.52, 1.08], [0.58, 1.45], [0.62, 1.5], [0.56, 1.5], [0.49, 1.12], [0.34, 0.9], [0, 0.8]].map((q) => new Vector2(...q));
  g.add(new Mesh(new LatheGeometry(p, 40), m));
  for (const s of [-1, 1]) { const h = new Mesh(new TorusGeometry(0.25, 0.055, 12, 28), m); h.position.set(s * 0.62, 1.18, 0); h.scale.y = 1.15; g.add(h); }
  const base = new Mesh(new CylinderGeometry(0.3, 0.36, 0.22, 6), m); base.position.y = 0.34;
  const foot = new Mesh(new CylinderGeometry(0.42, 0.46, 0.24, 6), new MeshLambertMaterial({ color: 0x1b2a4a })); foot.position.y = 0.12;
  g.add(base, foot);
  return g;
}
