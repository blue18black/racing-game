// 分かれ道の目印。島の先のクッションと矢印、左右の道の入口の門。
import {
  BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace, SphereGeometry, TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CUSHION_BACK, GATE_AFTER, GATE_OUT } from './track.js';
import { FINE } from './models.js';
import { atDetail, part } from './shapes.js';

const TAU = Math.PI * 2, BLUE = 0x2b7bff, ORANGE = 0xff7a1f, YELLOW = 0xffc53d, DARK = 0x2a3350;

/** 看板の絵。その道に何があるか */
const ICONS = {
  dash(x) { for (const k of [-1, 0, 1]) { x.beginPath(); x.moveTo(-52, k * 34 + 34); x.lineTo(0, k * 34 - 10); x.lineTo(52, k * 34 + 34); x.lineTo(52, k * 34 + 14); x.lineTo(0, k * 34 - 30); x.lineTo(-52, k * 34 + 14); x.fill(); } },
  item(x) { x.lineWidth = 10; x.beginPath(); x.roundRect(-46, -46, 92, 92, 16); x.stroke(); x.font = '900 84px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 0, 6); },
  coin(x) { for (const [a, b] of [[-26, 18], [28, 18], [0, -24]]) { x.fillStyle = '#ffd23a'; x.strokeStyle = '#fff'; x.lineWidth = 8; x.beginPath(); x.arc(a, b, 26, 0, TAU); x.fill(); x.stroke(); } },
  jump(x) { x.beginPath(); x.moveTo(-60, 46); x.lineTo(34, 46); x.lineTo(34, 2); x.fill(); x.lineWidth = 13; x.beginPath(); x.moveTo(-44, 4); x.quadraticCurveTo(0, -56, 44, -36); x.stroke(); x.beginPath(); x.moveTo(62, -28); x.lineTo(30, -58); x.lineTo(26, -14); x.fill(); },
  danger(x) { x.beginPath(); x.moveTo(0, -58); x.lineTo(62, 50); x.lineTo(-62, 50); x.fill(); x.fillStyle = '#d3271c'; x.fillRect(-7, -22, 14, 38); x.beginPath(); x.arc(0, 33, 8, 0, TAU); x.fill(); },
  wide(x) { x.lineWidth = 14; x.beginPath(); x.moveTo(-34, 0); x.lineTo(34, 0); x.stroke(); for (const k of [-1, 1]) { x.beginPath(); x.moveTo(k * 64, 0); x.lineTo(k * 28, -32); x.lineTo(k * 28, 32); x.fill(); } },
};

function face(color, draw, w = 256, h = 160) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (color !== null) { x.fillStyle = `#${color.toString(16).padStart(6, '0')}`; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 10; x.strokeRect(9, 9, w - 18, h - 18); }
  x.translate(w / 2, h / 2); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round';
  draw(x);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return new MeshBasicMaterial({ map: t, alphaTest: color === null ? 0.5 : 0 });
}
const arrow = (dir) => (x) => { x.scale(dir, 1); x.beginPath(); x.moveTo(64, 0); x.lineTo(6, -54); x.lineTo(6, -22); x.lineTo(-62, -22); x.lineTo(-62, 22); x.lineTo(6, 22); x.lineTo(6, 54); x.fill(); };

/** 車の正面(進む向き)を+Zにした座標で作る。右は-X */
export function makeForks(track) {
  const root = new Group(), mat = new MeshLambertMaterial({ vertexColors: true }), cache = {};
  const build = (f) => new Mesh(atDetail(FINE ? 3 : 2, () => mergeGeometries(f().flat(Infinity))), mat);
  const cyl = (r, R, h, c, at, rot = [0, 0, 0]) => part(new CylinderGeometry(r, R, h, 20), c, at, rot), box = (w, h, l, c, at, rot = [0, 0, 0]) => part(new BoxGeometry(w, h, l), c, at, rot);
  const stand = (m, s, d) => { const p = track.pointAt(s, d); m.position.set(p.x, p.base, p.z); m.rotation.y = p.yaw; root.add(m); m.castShadow = true; return m; };
  const plate = (parent, m, w, h, x, y, z, turn = 0) => { const q = new Mesh(new PlaneGeometry(w, h), m); q.position.set(x, y, z); q.rotation.y = Math.PI + turn; parent.add(q); return q; };
  for (const f of track.forks) {
    const sn = f.nose * track.ds, st = f.top * track.ds, mid = (i) => (track.il[i] + track.ir[i]) / 2;
    // 島の先。黄色と黒のクッションと、左右をさす大きな矢印
    for (const [i, front] of [[f.nose, -1], [f.end, 1]]) stand(build(() => [0, 1, 2].map((k) => [cyl(1.0, 1.05, 0.42, k & 1 ? 0x262b3d : YELLOW, [0, 0.25 + k * 0.42, 0])]).concat([part(new TorusGeometry(1.0, 0.1, 8, 24), 0xffffff, [0, 1.48, 0], [Math.PI / 2, 0, 0])])), i * track.ds + front * CUSHION_BACK, mid(i));
    const post = stand(build(() => [cyl(0.16, 0.2, 4.4, DARK, [0, 2.2, 0.5]), [-1, 1].map((k) => [box(3.1, 2.1, 0.22, DARK, [k * 1.6, 4.2, 0.35 + 0.42], [0, k * -0.35, 0])]), part(new SphereGeometry(0.3, 14, 10), YELLOW, [0, 5.5, 0.4])]), sn + 3, mid(f.nose));
    for (const k of [-1, 1]) plate(post, (cache[`a${k}`] ||= face(k < 0 ? BLUE : ORANGE, arrow(k), 256, 160)), 2.9, 1.9, -k * 1.6, 4.2, 0.35 + 0.42 - 0.13, k * 0.35);
    // それぞれの道の入口の門
    for (const [k, side, color] of [[-1, f.L, BLUE], [1, f.R, ORANGE]]) {
      const at = st + GATE_AFTER, q = track.laneAt(at, k), w = q.b + GATE_OUT, H = 7.6;
      const gate = stand(build(() => [
        [-1, 1].map((e) => [Array.from({ length: 6 }, (_, n) => cyl(0.38, 0.38, H / 6, n & 1 ? 0xffffff : color, [e * w, (n + 0.5) * (H / 6), 0])), cyl(0.55, 0.75, 0.5, DARK, [e * w, 0.25, 0]), part(new SphereGeometry(0.55, 16, 12), YELLOW, [e * w, H + 0.5, 0])]),
        box(w * 2 + 0.6, 0.7, 0.7, color, [0, H, 0]), box(5.2, 3.3, 0.5, DARK, [0, H + 0.7, 0]),
        Array.from({ length: Math.floor(w) }, (_, n) => part(new SphereGeometry(0.16, 10, 8), n & 1 ? 0xffffff : YELLOW, [-w + 1 + n * 2, H - 0.42, 0]))]), at, q.c);
      plate(gate, face(color, ICONS[side.sign] || ICONS.wide), 4.9, 3, 0, H + 0.7, -0.27);
    }
  }
  return root;
}
