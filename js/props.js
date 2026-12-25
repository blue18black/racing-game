// 飾りの形。すべてコードで作る低ポリゴンで、同じ種類はまとめて1回で描画する。
import {
  BoxGeometry, ConeGeometry, CylinderGeometry, SphereGeometry, IcosahedronGeometry, DodecahedronGeometry,
  BufferAttribute, Color, Matrix4, Euler, Quaternion, Vector3,
} from 'three';
import { CircleGeometry, PlaneGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const col = new Color();

/** 形に色と位置をつける */
export function part(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(new Matrix4().compose(
    new Vector3(...pos), new Quaternion().setFromEuler(new Euler(...rot)), new Vector3(...scale)));
  g.computeVertexNormals();
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  col.set(color);
  for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new BufferAttribute(c, 3));
  return g;
}

const merge = (...parts) => mergeGeometries(parts);
const cyl = (a, b, h, n = 7) => new CylinderGeometry(a, b, h, n);

// radius は「道にはみ出さないか」の判定に使う半径。tint は色のばらつき
export const PROPS = {
  tree: {
    radius: 2.2, shadow: 2.4, tint: 0.12,
    make: () => merge(
      part(cyl(0.28, 0.42, 2.2, 6), 0x9a6233, [0, 1.1, 0]),
      part(new IcosahedronGeometry(1.9, 1), 0x3fb950, [0, 3.5, 0], [0, 0, 0], [1, 0.95, 1]),
      part(new IcosahedronGeometry(1.25, 1), 0x5fd35f, [0.75, 4.6, 0.35]),
      part(new IcosahedronGeometry(1.05, 1), 0x4cc458, [-0.95, 4.1, -0.5])),
  },
  pine: {
    radius: 1.8, shadow: 2, tint: 0.12,
    make: () => merge(
      part(cyl(0.25, 0.35, 1.4, 6), 0x8a5a30, [0, 0.7, 0]),
      part(new ConeGeometry(1.8, 2.4, 8), 0x2f9e58, [0, 2.2, 0]),
      part(new ConeGeometry(1.4, 2.1, 8), 0x3bb066, [0, 3.5, 0], [0, 0.4, 0]),
      part(new ConeGeometry(0.95, 1.8, 8), 0x4cc476, [0, 4.8, 0], [0, 0.8, 0])),
  },
  bush: {
    radius: 0.9, shadow: 1.2, tint: 0.15,
    make: () => merge(
      part(new IcosahedronGeometry(0.8, 1), 0x46c25a, [0, 0.45, 0]),
      part(new IcosahedronGeometry(0.55, 1), 0x63d86a, [0.65, 0.35, 0.2]),
      part(new IcosahedronGeometry(0.5, 1), 0x39ad50, [-0.6, 0.3, -0.15])),
  },
  flower: {
    radius: 0.3, tint: 0, colors: [0xff6fa5, 0xffd23f, 0xffffff, 0xb57bff, 0xff8a3d],
    make: () => merge(
      part(cyl(0.04, 0.04, 0.6, 4), 0x9be07a, [0, 0.3, 0]),
      part(new SphereGeometry(0.26, 6, 4), 0xffffff, [0, 0.66, 0], [0, 0, 0], [1, 0.5, 1]),
      part(cyl(0.035, 0.035, 0.45, 4), 0x9be07a, [0.42, 0.22, 0.2]),
      part(new SphereGeometry(0.2, 6, 4), 0xffffff, [0.42, 0.5, 0.2], [0, 0, 0], [1, 0.5, 1])),
  },
  rock: {
    radius: 1.3, shadow: 1.5, tint: 0.1,
    make: () => merge(
      part(new DodecahedronGeometry(1.1), 0xb3b9c4, [0, 0.5, 0], [0.3, 0.5, 0], [1.1, 0.8, 1]),
      part(new DodecahedronGeometry(0.6), 0xc9ced6, [1, 0.25, 0.4], [0.8, 0, 0.4])),
  },
  flag: {
    radius: 0.3, tint: 0, colors: [0xff5a5f, 0xffc53d, 0x3da9ff, 0x5ad469],
    make: () => merge(
      part(cyl(0.06, 0.06, 4.4, 5), 0xffffff, [0, 2.2, 0]),
      part(new BoxGeometry(1.0, 2.2, 0.06), 0xffffff, [0.56, 3.2, 0]),
      part(new SphereGeometry(0.14, 6, 5), 0xffffff, [0, 4.45, 0])),
  },
  windmill: {
    radius: 5, shadow: 4, tint: 0,
    make: () => {
      return merge(
        part(cyl(1.5, 2.3, 8, 8), 0xfff3dc, [0, 4, 0]),
        part(cyl(2.0, 2.4, 0.7, 8), 0xd98b4a, [0, 0.35, 0]),
        part(new ConeGeometry(2.0, 2.0, 8), 0xff5f4a, [0, 9, 0]),
        part(new BoxGeometry(1, 1.8, 0.4), 0x8b5a34, [0, 1.3, 2.05]),
        part(cyl(0.35, 0.35, 1.2, 8), 0x8b5a34, [0, 8.2, 1.9], [Math.PI / 2, 0, 0]));
    },
    spin: {
      at: [0, 8.2, 2.35], axis: 'z', speed: 0.7,
      make: () => merge(...[0, 1, 2, 3].map((i) => (i * Math.PI) / 2).map((a) => part(new BoxGeometry(0.9, 4.6, 0.12), 0xffffff, [Math.sin(a) * 2.9, Math.cos(a) * 2.9, 0], [0, 0, -a]))),
    },
  },
  house: {
    radius: 4.5, shadow: 4, tint: 0,
    make: () => merge(
      part(new BoxGeometry(5, 3, 4), 0xfff1d6, [0, 1.5, 0]),
      part(new ConeGeometry(4.2, 2.6, 4), 0xff7a59, [0, 4.3, 0], [0, Math.PI / 4, 0], [1, 1, 0.85]),
      part(new BoxGeometry(0.7, 1.8, 0.7), 0xc9724f, [1.4, 4.6, 0.6]),
      part(new BoxGeometry(1.1, 1.9, 0.15), 0x8b5a34, [0, 0.95, 2.03]),
      part(new BoxGeometry(0.9, 0.9, 0.15), 0x6fd0ff, [-1.5, 1.8, 2.03]),
      part(new BoxGeometry(0.9, 0.9, 0.15), 0x6fd0ff, [1.5, 1.8, 2.03])),
  },
  balloon: {
    radius: 0, tint: 0,
    make: () => {
      const p = [];
      const colors = [0xff5a5f, 0xffffff, 0xffc53d, 0xffffff];
      for (let i = 0; i < 12; i++) {
        p.push(part(new SphereGeometry(5, 1, 9, (i * Math.PI) / 6, Math.PI / 6), colors[i % 4], [0, 8, 0], [0, 0, 0], [1, 1.12, 1]));
      }
      p.push(part(cyl(1.5, 0.9, 2.2, 10), 0xff5a5f, [0, 2.6, 0]));
      p.push(part(new BoxGeometry(1.5, 1.2, 1.5), 0xb9783f, [0, 0, 0]));
      p.push(part(cyl(0.04, 0.04, 1.4, 4), 0x7a5230, [0.65, 1.1, 0.65]), part(cyl(0.04, 0.04, 1.4, 4), 0x7a5230, [-0.65, 1.1, -0.65]));
      return merge(...p);
    },
  },
  cloud: {
    radius: 0, tint: 0,
    make: () => merge(
      part(new IcosahedronGeometry(6, 1), 0xffffff, [0, 0, 0], [0, 0, 0], [1.3, 0.75, 1]),
      part(new IcosahedronGeometry(4.4, 1), 0xffffff, [7.5, -0.8, 1], [0, 0, 0], [1.2, 0.7, 1]),
      part(new IcosahedronGeometry(4.8, 1), 0xf4fbff, [-7, -1, -1], [0, 0, 0], [1.2, 0.65, 1])),
  },

  // ---------- 港町 ----------
  palm: {
    radius: 0.9, shadow: 1.9, tint: 0.08,
    make: () => {
      const p = [], n = 5;
      for (let i = 0; i < n; i++) p.push(part(cyl(0.2 - i * 0.015, 0.25 - i * 0.015, 1.25, 7), i & 1 ? 0xb98652 : 0xa87545, [0.05 * i * i, 0.6 + i * 1.12, 0], [0, 0, -0.09 * i]));
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2, c = i & 1 ? 0x3fae5a : 0x57c76a, x = 0.95, y = 6.05;
        p.push(part(new BoxGeometry(1.5, 0.07, 0.62), c, [x + Math.cos(a) * 0.72, y + 0.12, -Math.sin(a) * 0.72], [0, a, 0.12]));
        p.push(part(new ConeGeometry(0.34, 1.7, 4), c, [x + Math.cos(a) * 1.95, y - 0.24, -Math.sin(a) * 1.95], [0, a, -Math.PI / 2 - 0.62], [0.24, 1, 1]));
      }
      for (const [x, z] of [[0.75, 0.2], [1.15, 0.15], [0.95, -0.25]]) p.push(part(new SphereGeometry(0.2, 7, 5), 0x7a4f2c, [x, 5.8, z]));
      return merge(...p);
    },
  },
  container: {
    radius: 3.6, shadow: 0, tint: 0, colors: [0xff6b5e, 0x3f8cf0, 0xffc53d, 0x43c08a, 0xff9a4a, 0xf4f6fa],
    make: () => {
      const p = [part(new BoxGeometry(6.4, 2.7, 2.6), 0xffffff, [0, 1.35, 0])];
      for (let i = 0; i < 9; i++) p.push(part(new BoxGeometry(0.22, 2.3, 2.76), 0xdadfe8, [-2.8 + i * 0.7, 1.35, 0]));
      for (const x of [-3.2, 3.2]) p.push(part(new BoxGeometry(0.2, 2.8, 2.8), 0xc3cad6, [x, 1.38, 0]));
      return merge(...p);
    },
  },
  crate: {
    radius: 1.3, shadow: 1.5, tint: 0.1,
    make: () => merge(
      part(new BoxGeometry(1.5, 1.5, 1.5), 0xc98d4e, [0, 0.75, 0]), part(new BoxGeometry(1.62, 0.2, 1.62), 0xa86f38, [0, 0.2, 0]), part(new BoxGeometry(1.62, 0.2, 1.62), 0xa86f38, [0, 1.35, 0]),
      part(new BoxGeometry(1, 1, 1), 0xd9a062, [1.3, 0.5, 0.5], [0, 0.5, 0]), part(cyl(0.45, 0.45, 1.2, 10), 0x4f8fd0, [-1.25, 0.6, 0.35]), part(cyl(0.48, 0.48, 0.14, 10), 0xe8edf4, [-1.25, 0.75, 0.35])),
  },
  crane: {
    radius: 7, shadow: 0, tint: 0,
    make: () => {
      const p = [], red = 0xff6440, white = 0xf6f8fc;
      for (const x of [-4.5, 4.5]) for (const z of [-3.2, 3.2]) p.push(part(new BoxGeometry(1, 17, 1), red, [x, 8.5, z]), part(new BoxGeometry(1.7, 0.9, 1.7), 0x4a5468, [x, 0.45, z]));
      for (const z of [-3.2, 3.2]) p.push(part(new BoxGeometry(10, 0.9, 0.9), white, [0, 6, z]), part(new BoxGeometry(10, 1, 1), red, [0, 17, z]), part(new BoxGeometry(0.5, 11.5, 0.5), white, [0, 11.5, z], [0, 0, 0.68]));
      for (const x of [-4.5, 4.5]) p.push(part(new BoxGeometry(0.9, 0.9, 7), white, [x, 11, 0]));
      p.push(part(new BoxGeometry(34, 1.3, 1.3), red, [7, 18.6, 1.6]), part(new BoxGeometry(34, 1.3, 1.3), red, [7, 18.6, -1.6]));
      for (let i = 0; i < 9; i++) p.push(part(new BoxGeometry(0.5, 0.5, 3.4), white, [-8 + i * 3.8, 18.6, 0]));
      p.push(part(new BoxGeometry(0.8, 8, 0.8), red, [0, 22.5, 0]), part(new BoxGeometry(17, 0.3, 0.3), white, [8, 22.6, 0], [0, 0, -0.44]), part(new BoxGeometry(9.4, 0.3, 0.3), white, [-4.6, 22.6, 0], [0, 0, 0.85]));
      p.push(part(new BoxGeometry(3, 2.4, 3), 0xffd93b, [2, 16.4, 0]), part(new BoxGeometry(0.12, 7, 0.12), 0x39435a, [17, 14.6, 0.8]), part(new BoxGeometry(0.12, 7, 0.12), 0x39435a, [17, 14.6, -0.8]), part(new BoxGeometry(6.4, 2.6, 2.6), 0x3f8cf0, [17, 10, 0]));
      return merge(...p);
    },
  },
  warehouse: {
    radius: 8, shadow: 0, tint: 0, colors: [0xffffff, 0xffe3c4, 0xcfe6ff],
    make: () => {
      const p = [part(new BoxGeometry(12, 6, 9), 0xe08066, [0, 3, 0]), part(new CylinderGeometry(4.75, 4.75, 12.6, 14, 1, false, 0, Math.PI), 0x5f7d9c, [0, 5.8, 0], [0, 0, Math.PI / 2], [0.55, 1, 1])];
      for (const x of [-3.4, 3.4]) { p.push(part(new BoxGeometry(4, 4, 0.2), 0xf4f0e4, [x, 2, 4.52])); for (let i = 0; i < 5; i++) p.push(part(new BoxGeometry(3.8, 0.12, 0.1), 0xb9b4a6, [x, 0.6 + i * 0.75, 4.66])); }
      for (const x of [-4.5, -1.5, 1.5, 4.5]) p.push(part(new BoxGeometry(1.4, 0.8, 0.14), 0x8fd8ff, [x, 5.1, 4.54]));
      return merge(...p);
    },
  },
  lighthouse: {
    radius: 5, shadow: 5, tint: 0,
    make: () => {
      const p = [part(cyl(4.6, 5.4, 2.4, 10), 0xaeb6c0, [0, 0.6, 0])];
      for (let i = 0; i < 6; i++) p.push(part(cyl(2.7 - i * 0.22, 2.92 - i * 0.22, 3, 14), i & 1 ? 0xff5a4f : 0xffffff, [0, 3.2 + i * 3, 0]));
      p.push(part(cyl(2.3, 2.3, 0.5, 14), 0x4a5468, [0, 20, 0]), part(new ConeGeometry(1.8, 1.9, 14), 0xff5a4f, [0, 23.8, 0]), part(new BoxGeometry(1, 2, 0.4), 0x8b5a34, [0, 2.8, 2.8]));
      for (let i = 0; i < 6; i++) p.push(part(new BoxGeometry(0.14, 2.5, 0.14), 0x4a5468, [Math.cos(i * 1.047) * 1.35, 21.6, Math.sin(i * 1.047) * 1.35]));
      return merge(...p);
    },
    glow: () => part(cyl(0.95, 0.95, 2, 10), 0xfff3a8, [0, 21.5, 0]),
  },
  ship: {
    radius: 0, tint: 0,
    make: () => {
      const p = [], hull = new BoxGeometry(30, 5, 9), a = hull.attributes.position;
      for (let i = 0; i < a.count; i++) { if (a.getX(i) > 0) a.setZ(i, a.getZ(i) * 0.18), a.setX(i, a.getX(i) + (a.getY(i) > 0 ? 5 : 1)); if (a.getY(i) < 0) a.setZ(i, a.getZ(i) * 0.75); }
      const mid = new BoxGeometry(24, 5, 9), b = mid.attributes.position;
      for (let i = 0; i < b.count; i++) if (b.getY(i) < 0) b.setZ(i, b.getZ(i) * 0.75);
      p.push(part(mid, 0x2c4a78, [-4, 1.6, 0]), part(hull, 0x2c4a78, [0, 1.6, 0]), part(new BoxGeometry(25, 0.7, 9.4), 0xf4f6fa, [-4, 4.3, 0]));
      p.push(part(new BoxGeometry(6, 6, 7), 0xffffff, [-12, 7.4, 0]), part(new BoxGeometry(6.2, 1, 7.2), 0x3a4c66, [-12, 9, 0]), part(cyl(1, 1.2, 4, 10), 0xff6440, [-13, 12, 0]), part(cyl(1.05, 1.05, 0.8, 10), 0xffffff, [-13, 13, 0]));
      const c = [0xff6b5e, 0xffc53d, 0x43c08a, 0x3f8cf0, 0xff9a4a];
      for (let x = 0; x < 3; x++) for (let z = 0; z < 2; z++) for (let y = 0; y < 2 - (x + z) % 2; y++) p.push(part(new BoxGeometry(5.6, 2.6, 2.7), c[(x * 2 + z + y * 3) % 5], [-5.6 + x * 5.9, 6 + y * 2.65, z * 3 - 1.5]));
      return merge(...p);
    },
  },
  boat: {
    radius: 0, tint: 0, colors: [0xff6b5e, 0x3fb8d8, 0xffc53d, 0xffffff],
    make: () => {
      const hull = new BoxGeometry(6, 1.6, 2.4, 2, 1, 1), a = hull.attributes.position;
      for (let i = 0; i < a.count; i++) { if (a.getX(i) > 1) a.setZ(i, a.getZ(i) * 0.12); if (a.getY(i) < 0) { a.setZ(i, a.getZ(i) * 0.6); a.setX(i, a.getX(i) * 0.85); } }
      const sail = (w, h, x, s) => { const g = new ConeGeometry(w, h, 3); return part(g, s, [x, 0.8 + h / 2, 0], [0, Math.PI / 2, 0], [0.05, 1, 1]); };
      return merge(part(hull, 0xffffff, [0, 0.4, 0]), part(new BoxGeometry(3.4, 0.14, 1.7), 0xd9a062, [-0.8, 1.18, 0]), part(cyl(0.08, 0.1, 6.4, 6), 0x8b5a34, [0, 4, 0]), sail(1.9, 5.4, -1.1, 0xffffff), sail(1.1, 3.8, 1.2, 0xffe9c0));
    },
  },
  lamp: {
    radius: 0.5, shadow: 0.6, tint: 0,
    make: () => merge(part(cyl(0.09, 0.14, 5, 7), 0x3f4d68, [0, 2.5, 0]), part(cyl(0.28, 0.36, 0.5, 8), 0x3f4d68, [0, 0.25, 0]), part(new BoxGeometry(2.2, 0.12, 0.12), 0x3f4d68, [0, 4.8, 0]), part(new ConeGeometry(0.42, 0.35, 8), 0x3f4d68, [-1.05, 4.72, 0]), part(new ConeGeometry(0.42, 0.35, 8), 0x3f4d68, [1.05, 4.72, 0])),
    glow: () => merge(part(new SphereGeometry(0.28, 9, 6), 0xfff0a8, [-1.05, 4.45, 0]), part(new SphereGeometry(0.28, 9, 6), 0xfff0a8, [1.05, 4.45, 0])),
  },

  // ---------- 遊園地 ----------
  ferris: {
    radius: 13, shadow: 8, tint: 0,
    make: () => {
      const p = [part(new BoxGeometry(14, 1, 9), 0xfff3dd, [0, 0.5, 0]), part(new BoxGeometry(14.6, 0.5, 9.6), 0xff5f8f, [0, 0.25, 0])];
      for (const z of [-2.6, 2.6]) for (const s of [-1, 1]) p.push(part(new BoxGeometry(0.9, 21.5, 0.8), 0x5a6fd8, [s * 3.6, 10.8, z], [0, 0, s * 0.33]));
      p.push(part(cyl(0.8, 0.8, 6.6, 12), 0xffc53d, [0, 21, 0], [Math.PI / 2, 0, 0]));
      return merge(...p);
    },
    spin: {
      at: [0, 21, 0], axis: 'z', speed: 0.16,
      make: () => {
        const p = [], R = 16, c = [0xff5f6f, 0xffc53d, 0x4fd08a, 0x3fb8ef, 0xb47bff, 0xff944d], n = 12;
        for (const z of [-1.5, 1.5]) {
          p.push(part(new TorusGeometry(R, 0.28, 6, 36), 0xfff3dd, [0, 0, z]), part(new TorusGeometry(R * 0.55, 0.18, 5, 24), 0xff9ab8, [0, 0, z]));
          for (let i = 0; i < n / 2; i++) p.push(part(new BoxGeometry(R * 2, 0.24, 0.2), 0xfff3dd, [0, 0, z], [0, 0, (i / n) * Math.PI * 2]));
        }
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, x = Math.cos(a) * R, y = Math.sin(a) * R; p.push(part(new SphereGeometry(1.45, 10, 7), c[i % 6], [x, y, 0]), part(cyl(1.5, 1.5, 0.45, 12), 0xffffff, [x, y, 0], [Math.PI / 2, 0, 0])); }
        return merge(...p);
      },
    },
  },
  carousel: {
    radius: 7, shadow: 7, tint: 0,
    make: () => {
      const p = [part(cyl(6.6, 7, 0.9, 16), 0xff5f8f, [0, 0.45, 0]), part(cyl(1.3, 1.3, 6, 10), 0xffd93b, [0, 3.6, 0]), part(new SphereGeometry(0.7, 10, 7), 0xffd93b, [0, 10.4, 0])];
      for (let i = 0; i < 12; i++) p.push(part(new ConeGeometry(7.2, 3.6, 1, 1, false, (i * Math.PI) / 6, Math.PI / 6), i & 1 ? 0xfff3dd : 0xff5f8f, [0, 8.4, 0]), part(new SphereGeometry(0.75, 7, 5), i & 1 ? 0xff5f8f : 0xfff3dd, [Math.cos(i * 0.5236 + 0.26) * 6.8, 6.6, Math.sin(i * 0.5236 + 0.26) * 6.8]));
      return merge(...p);
    },
    spin: {
      at: [0, 0.9, 0], axis: 'y', speed: 0.7,
      make: () => {
        const p = [], c = [0xffffff, 0xff9ab8, 0x8fd8ff, 0xffe08a];
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2, x = Math.cos(a) * 4.7, z = -Math.sin(a) * 4.7, y = i & 1 ? 1.6 : 2.3, at = (dx, dy) => [x + Math.sin(a) * dx, y + dy, z + Math.cos(a) * dx], r = [0, a - Math.PI / 2, 0];
          p.push(part(cyl(0.09, 0.09, 5.6, 6), 0xffd93b, [x, 2.8, z]), part(new BoxGeometry(1.8, 0.75, 0.62), c[i % 4], at(0, 0), r), part(new BoxGeometry(0.42, 1.1, 0.42), c[i % 4], at(-0.85, 0.65), r), part(new BoxGeometry(0.75, 0.42, 0.38), c[i % 4], at(-1.1, 1.2), r), part(new BoxGeometry(0.6, 0.2, 0.72), 0xff5f8f, at(0.1, 0.46), r));
          for (const d of [-0.65, 0.65]) p.push(part(new BoxGeometry(0.17, 0.85, 0.42), c[i % 4], at(d, -0.7), r));
        }
        return merge(...p);
      },
    },
  },
  tent: {
    radius: 4.6, shadow: 4.6, tint: 0, colors: [0xffffff, 0xffd0e0, 0xd0f0ff, 0xfff0b8],
    make: () => {
      const p = [];
      for (let i = 0; i < 12; i++) { const c = i & 1 ? 0xffffff : 0xff4f6f, g = [1, 1, false, (i * Math.PI) / 6, Math.PI / 6]; p.push(part(new ConeGeometry(4.6, 3.4, ...g), c, [0, 5.2, 0]), part(new CylinderGeometry(4.2, 4.2, 3.6, 1, 1, true, (i * Math.PI) / 6, Math.PI / 6), c, [0, 1.8, 0])); }
      p.push(part(cyl(0.07, 0.07, 1.8, 5), 0xfff3dd, [0, 7.6, 0]), part(new BoxGeometry(1.1, 0.65, 0.06), 0xffc53d, [0.58, 8.15, 0]), part(new BoxGeometry(1.7, 2.5, 0.2), 0x5a3a56, [0, 1.25, 4.1]));
      return merge(...p);
    },
  },
  coaster: {
    radius: 0, tint: 0,
    make: () => {
      const p = [], n = 60, at = (i) => { const a = (i / n) * Math.PI * 2; return new Vector3(Math.cos(a) * 34, 13 + Math.sin(a * 3) * 7 + Math.sin(a * 2 + 1) * 3.5, Math.sin(a) * 20); };
      for (let i = 0; i < n; i++) {
        const a = at(i), b = at(i + 1), d = b.clone().sub(a), m = a.clone().add(b).multiplyScalar(0.5), yaw = Math.atan2(-d.z, d.x), up = Math.asin(d.y / d.length()), l = d.length() * 1.06, ox = Math.sin(yaw), oz = Math.cos(yaw);
        const bar = (g, c, k, y) => { const q = new BoxGeometry(...g); q.rotateZ(up); p.push(part(q, c, [m.x + ox * k, m.y + y, m.z + oz * k], [0, yaw, 0])); };
        bar([l, 0.28, 0.28], 0xff5f6f, 0.75, 0); bar([l, 0.28, 0.28], 0xff5f6f, -0.75, 0); bar([0.35, 0.2, 1.7], 0xfff3dd, 0, -0.2);
        if (i % 3 === 0) p.push(part(new BoxGeometry(0.42, a.y + 3, 0.42), 0xfff3dd, [a.x, (a.y - 3.4) / 2, a.z]));
      }
      for (let i = 0; i < 4; i++) { const a = at(21 + i * 1.6), b = at(21.5 + i * 1.6); p.push(part(new BoxGeometry(2.7, 1.3, 1.8), [0xffc53d, 0x3fb8ef, 0x4fd08a, 0xb47bff][i], [a.x, a.y + 0.8, a.z], [0, Math.atan2(-(b.z - a.z), b.x - a.x), 0])); }
      return merge(...p);
    },
  },
  balloons: {
    radius: 0.6, shadow: 0.8, tint: 0,
    make: () => {
      const p = [part(new BoxGeometry(0.6, 0.4, 0.6), 0xffffff, [0, 0.2, 0])], c = [0xff5f6f, 0xffc53d, 0x4fd08a, 0x3fb8ef, 0xb47bff, 0xff944d];
      for (let i = 0; i < 6; i++) { const a = i * 1.047, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62, y = 3.6 + (i % 3) * 0.55; p.push(part(new SphereGeometry(0.5, 9, 7), c[i], [x, y, z], [0, 0, 0], [1, 1.2, 1]), part(cyl(0.018, 0.018, y - 0.6, 3), 0xffffff, [x * 0.5, y / 2, z * 0.5], [z * 0.2, 0, -x * 0.2])); }
      return merge(...p);
    },
  },
  bulbs: {
    radius: 0.4, shadow: 0.5, tint: 0,
    make: () => merge(part(cyl(0.1, 0.13, 4.6, 6), 0x5a4fb8, [0, 2.3, 0]), part(new TorusGeometry(0.75, 0.07, 5, 16), 0x5a4fb8, [0, 5.2, 0])),
    glow: () => merge(...[0xffe27a, 0xff9ab8, 0x9ff0ff, 0xffe27a, 0xff9ab8, 0x9ff0ff].map((c, i) => part(new SphereGeometry(0.2, 7, 5), c, [Math.cos(i * 1.047) * 0.75, 5.2 + Math.sin(i * 1.047) * 0.75, 0])), part(new SphereGeometry(0.3, 8, 6), 0xfff6c8, [0, 5.2, 0])),
  },

  // ---------- 砂漠 ----------
  cactus: {
    radius: 1.2, shadow: 1.4, tint: 0.12,
    make: () => {
      const g = 0x3f9f5a, k = 0x54b86c, ball = (r, x, y, c) => part(new SphereGeometry(r, 8, 6), c, [x, y, 0]);
      return merge(part(cyl(0.48, 0.55, 4, 9), g, [0, 2, 0]), ball(0.48, 0, 4, g),
        part(cyl(0.28, 0.28, 1.1, 8), k, [0.85, 1.9, 0], [0, 0, Math.PI / 2]), ball(0.28, 1.4, 1.9, k), part(cyl(0.28, 0.28, 1.4, 8), k, [1.4, 2.6, 0]), ball(0.28, 1.4, 3.3, k),
        part(cyl(0.26, 0.26, 1, 8), k, [-0.8, 2.5, 0], [0, 0, Math.PI / 2]), ball(0.26, -1.3, 2.5, k), part(cyl(0.26, 0.26, 1, 8), k, [-1.3, 3, 0]), ball(0.26, -1.3, 3.5, k), part(new SphereGeometry(0.24, 7, 5), 0xff7aa8, [0.1, 4.5, 0.1]));
    },
  },
  ballcactus: {
    radius: 0.8, shadow: 1, tint: 0.1,
    make: () => merge(part(new IcosahedronGeometry(0.7, 1), 0x4fae66, [0, 0.55, 0]), part(new IcosahedronGeometry(0.42, 1), 0x68c47c, [0.8, 0.3, 0.2]), part(new SphereGeometry(0.17, 7, 5), 0xffd04a, [0, 1.25, 0]), part(new SphereGeometry(0.12, 7, 5), 0xff7aa8, [0.8, 0.72, 0.2])),
  },
  redrock: {
    radius: 1.5, shadow: 1.8, tint: 0.1,
    make: () => merge(part(new DodecahedronGeometry(1.2), 0xd27a4a, [0, 0.6, 0], [0.4, 0.3, 0], [1.2, 0.9, 1]), part(new DodecahedronGeometry(0.7), 0xe39460, [1.2, 0.3, 0.5], [0.9, 0, 0.3])),
  },
  mesa: {
    radius: 12, shadow: 0, tint: 0.06,
    make: () => {
      const p = [], c = [0xb9603a, 0xd47c4c, 0xc26a40, 0xe39460, 0xcd7446], h = [4, 3, 4.5, 2.5, 3.5];
      let y = -2, r = 13;
      h.forEach((v, i) => { p.push(part(cyl(r - 1, r, v, 9), c[i], [Math.sin(i * 2) * 0.5, y + v / 2, 0], [0, i * 0.23, 0], [1.25, 1, 1])); y += v; r -= i & 1 ? 1.5 : 0.7; });
      return merge(...p, part(cyl(4, 5, 7, 8), 0xd47c4c, [15, 1.5, 4]), part(cyl(3.4, 4, 2, 8), 0xe39460, [15, 6, 4]));
    },
  },
  pyramid: {
    radius: 21, shadow: 0, tint: 0,
    make: () => {
      const p = [], n = 9;
      for (let i = 0; i < n; i++) p.push(part(new BoxGeometry(29 - i * 3, 2.05, 29 - i * 3), i & 1 ? 0xf0cb82 : 0xe5b96c, [0, 0.4 + i * 2, 0]));
      p.push(part(new ConeGeometry(2.4, 3, 4), 0xffd93b, [0, 19, 0], [0, Math.PI / 4, 0]), part(new BoxGeometry(5, 6, 3), 0xd6a558, [0, 2.4, 14]), part(new BoxGeometry(2.6, 4, 0.3), 0x5a3a24, [0, 2, 15.5]));
      return merge(...p);
    },
  },
  ruin: {
    radius: 5, shadow: 0, tint: 0.05,
    make: () => {
      const p = [], s = 0xe8cf9c, d = 0xd0b27a, col3 = (x, z, h) => p.push(part(cyl(0.75, 0.85, h, 9), s, [x, h / 2, z]), part(new BoxGeometry(2.1, 0.5, 2.1), d, [x, 0.25, z]), part(new BoxGeometry(2, 0.5, 2), d, [x, h + 0.2, z]));
      col3(-3.6, 0, 6.5); col3(0, 0, 6.5); col3(3.6, 0, 3.6);
      p.push(part(new BoxGeometry(6, 1, 2.2), s, [-1.8, 7.4, 0]), part(cyl(0.75, 0.75, 3, 9), s, [4.4, 0.7, 2.8], [Math.PI / 2, 0, 0.7]), part(new BoxGeometry(10.5, 0.4, 5), d, [0, 0, 0]));
      return merge(...p);
    },
  },

  // ---------- 雪山 ----------
  snowpine: {
    radius: 1.8, shadow: 2, tint: 0.05,
    make: () => {
      const p = [part(cyl(0.25, 0.35, 1.4, 6), 0x8a5a30, [0, 0.7, 0])];
      [[1.8, 2.4, 2.2], [1.4, 2.1, 3.5], [0.95, 1.8, 4.8]].forEach(([r, h, y], i) => p.push(part(new ConeGeometry(r, h, 8), 0x3a8f78, [0, y, 0], [0, i * 0.4, 0]), part(new ConeGeometry(r * 0.74, h * 0.72, 8), 0xf7fbff, [0, y + h * 0.17, 0], [0, i * 0.4, 0])));
      return merge(...p);
    },
  },
  snowman: {
    radius: 1.1, shadow: 1.3, tint: 0,
    make: () => {
      const b = (r, x, y, z, c) => part(new SphereGeometry(r, 10, 7), c, [x, y, z]), w = 0xfbfdff, k = 0x2a3248;
      return merge(b(1, 0, 0.8, 0, w), b(0.7, 0, 2, 0, w), b(0.48, 0, 2.95, 0, w), b(0.07, -0.17, 3.05, 0.43, k), b(0.07, 0.17, 3.05, 0.43, k), b(0.09, 0, 2.15, 0.68, k), b(0.09, 0, 1.8, 0.68, k),
        part(new ConeGeometry(0.09, 0.55, 6), 0xff8a2e, [0, 2.92, 0.68], [Math.PI / 2, 0, 0]), part(cyl(0.5, 0.5, 0.2, 10), 0xd83a4a, [0, 2.55, 0]), part(cyl(0.6, 0.6, 0.08, 10), k, [0, 3.35, 0]), part(cyl(0.36, 0.4, 0.55, 10), k, [0, 3.65, 0]),
        part(cyl(0.05, 0.06, 1.2, 4), 0x7a4f2c, [1, 2.3, 0], [0, 0, -0.9]), part(cyl(0.05, 0.06, 1.2, 4), 0x7a4f2c, [-1, 2.3, 0], [0, 0, 0.9]));
    },
  },
  cabin: {
    radius: 4.6, shadow: 4, tint: 0,
    make: () => {
      const p = [];
      for (let i = 0; i < 6; i++) p.push(part(new BoxGeometry(5.4, 0.5, 4.4), i & 1 ? 0xa86c3e : 0x945c32, [0, 0.35 + i * 0.5, 0]));
      for (const s of [-1, 1]) p.push(part(new BoxGeometry(6.2, 0.35, 3.5), 0x8a4a34, [0, 4.1, s * 1.25], [s * 0.72, 0, 0]), part(new BoxGeometry(6.4, 0.4, 3.4), 0xf7fbff, [0, 4.42, s * 1.25], [s * 0.72, 0, 0]), part(new BoxGeometry(5.2, 1.2, 1.7), 0x945c32, [0, 3.5, s * 0.6]));
      p.push(part(new BoxGeometry(0.8, 2.2, 0.8), 0x8f98a8, [1.7, 5, -0.8]), part(new BoxGeometry(0.95, 0.25, 0.95), 0xffffff, [1.7, 6.15, -0.8]), part(new BoxGeometry(1.1, 1.9, 0.15), 0x5f3a20, [0, 1.05, 2.24]));
      return merge(...p);
    },
    glow: () => merge(part(new BoxGeometry(0.95, 0.85, 0.16), 0xffd97a, [-1.6, 1.8, 2.24]), part(new BoxGeometry(0.95, 0.85, 0.16), 0xffd97a, [1.6, 1.8, 2.24])),
  },
  ice: {
    radius: 1.6, shadow: 1.6, tint: 0.05,
    make: () => { const c = (r, h, x, z, a, k) => part(cyl(r * 0.15, r, h, 5), k, [x, h * 0.42, z], [a, 0, -a]); return merge(c(0.75, 4, 0, 0, 0.05, 0x9fe0fb), c(0.55, 2.8, 0.9, 0.3, 0.3, 0xc4efff), c(0.5, 2.4, -0.8, 0.35, -0.3, 0x86cff2), c(0.4, 1.7, 0.2, 0.95, 0.35, 0xdaf6ff)); },
  },
  peak: {
    radius: 24, shadow: 0, tint: 0.03,
    make: () => merge(part(new ConeGeometry(27, 40, 7), 0x8ba3c4, [0, 16, 0]), part(new ConeGeometry(14.6, 21, 7), 0xffffff, [0, 26.6, 0]), part(new ConeGeometry(18, 26, 6), 0x7f98bb, [17, 9, 7], [0, 0.5, 0]), part(new ConeGeometry(9.4, 13, 6), 0xf6faff, [17, 16.1, 7], [0, 0.5, 0])),
  },

  // ---------- 夜の都市 ----------
  tower: {
    radius: 7, shadow: 0, tint: 0, colors: [0xffffff, 0xd6ccff, 0xbfe0ff, 0xffd0ea],
    make: () => merge(part(new BoxGeometry(9, 34, 9), 0x3f4478, [0, 16, 0]), part(new BoxGeometry(7, 5, 7), 0x4a4f8a, [0, 35, 0]), part(cyl(0.12, 0.2, 7, 5), 0x9aa0d0, [0, 40, 0])),
    glow: () => {
      const p = [], c = [0xffe08a, 0xffc46a, 0x8fe6ff, 0xffe9b8]; let n = 7;
      for (let y = 0; y < 10; y++) for (let k = 0; k < 4; k++) for (const s of [-2.8, 0, 2.8]) { n = (n * 31 + 11) % 97; if (n % 5 < 2) continue; const a = (k * Math.PI) / 2; p.push(part(new PlaneGeometry(1.7, 1.5), c[n % 4], [Math.sin(a) * 4.56 + Math.cos(a) * s, 4 + y * 3, Math.cos(a) * 4.56 - Math.sin(a) * s], [0, a, 0])); }
      for (const y of [32.8, 37.4]) p.push(part(new BoxGeometry(y < 35 ? 9.3 : 7.3, 0.35, y < 35 ? 9.3 : 7.3), 0xff4fa8, [0, y, 0]));
      p.push(part(new SphereGeometry(0.4, 7, 5), 0xff5a5a, [0, 43.6, 0]));
      return merge(...p);
    },
  },
  block: {
    radius: 7.5, shadow: 0, tint: 0, colors: [0xffffff, 0xffc4e4, 0xc4e8ff, 0xd8ccff],
    make: () => merge(part(new BoxGeometry(11, 13, 9), 0x51568f, [0, 6, 0]), part(new BoxGeometry(11.6, 0.8, 9.6), 0x6a70b0, [0, 12.8, 0]), part(new BoxGeometry(3, 2, 3), 0x6a70b0, [2.5, 14, -1]), part(new BoxGeometry(8, 0.4, 1.6), 0xff4fa8, [0, 3.4, 5.1])),
    glow: () => {
      const p = [part(new BoxGeometry(8, 2.5, 0.2), 0xfff0b8, [0, 1.6, 4.55]), part(new BoxGeometry(0.4, 7.5, 1.6), 0x3fe0ff, [5.9, 7.6, 3.4]), part(new BoxGeometry(0.5, 6.7, 1), 0xffffff, [5.9, 7.6, 3.4])];
      for (let y = 0; y < 3; y++) for (let k = 0; k < 4; k++) for (const s of [-3, 0, 3]) { if ((y * 5 + k * 3 + s + 9) % 4 === 1) continue; const a = (k * Math.PI) / 2, d = k & 1 ? 5.56 : 4.56, t = k & 1 ? s * 0.85 : s; p.push(part(new PlaneGeometry(1.8, 1.3), y & 1 ? 0xffd27a : 0x9fe9ff, [Math.sin(a) * d + Math.cos(a) * t, 5.6 + y * 2.5, Math.cos(a) * d - Math.sin(a) * t], [0, a, 0])); }
      return merge(...p);
    },
  },
  neonlamp: {
    radius: 0.4, shadow: 0.5, tint: 0,
    make: () => merge(part(cyl(0.1, 0.14, 5.6, 6), 0x6a70b0, [0, 2.8, 0]), part(new BoxGeometry(0.16, 0.16, 2), 0x6a70b0, [0, 5.6, 0.9])),
    glow: () => merge(part(new BoxGeometry(0.4, 0.14, 1.2), 0xd8f8ff, [0, 5.46, 1.5]), part(new BoxGeometry(0.3, 2.2, 0.3), 0xff4fa8, [0, 1.8, 0])),
  },
  sign: {
    radius: 1, shadow: 0, tint: 0, colors: [0xff4fa8, 0x3fe0ff, 0xffd93b, 0x7dff9a, 0xb47bff],
    make: () => merge(part(cyl(0.16, 0.16, 6, 6), 0x9aa0d0, [0, 3, 0]), part(new BoxGeometry(5.2, 3.2, 0.5), 0xffffff, [0, 7.2, 0])),
    glow: () => merge(...[[-1.4, 0xffffff], [0, 0xfff0a8], [1.4, 0xffffff]].map(([x, c], i) => part(i & 1 ? new BoxGeometry(1, 1, 0.7) : new CylinderGeometry(0.62, 0.62, 0.7, 3 + i * 5), c, [x, 7.2, 0], [i & 1 ? 0 : Math.PI / 2, 0, i & 1 ? 0.78 : 0]))),
  },

  // ---------- 高原 ----------
  tulip: {
    radius: 0.4, tint: 0, colors: [0xff5a6f, 0xffd23f, 0xff9ac4, 0xffffff, 0xff8a3d, 0xc48aff],
    make: () => { const p = []; for (const [x, z, h] of [[0, 0, 0.8], [0.45, 0.2, 0.65], [-0.4, 0.25, 0.7], [0.1, -0.45, 0.6]]) p.push(part(cyl(0.035, 0.04, h, 4), 0x9be07a, [x, h / 2, z]), part(new SphereGeometry(0.17, 6, 5), 0xffffff, [x, h + 0.12, z], [0, 0, 0], [1, 1.35, 1])); return merge(...p); },
  },
  hay: {
    radius: 1.2, shadow: 1.5, tint: 0.08,
    make: () => merge(part(cyl(1.1, 1.1, 1.7, 14), 0xe9bf55, [0, 1, 0], [0, 0, Math.PI / 2]), part(cyl(0.8, 0.8, 1.76, 14), 0xf6d57c, [0, 1, 0], [0, 0, Math.PI / 2]), part(cyl(0.4, 0.4, 1.8, 10), 0xd9a640, [0, 1, 0], [0, 0, Math.PI / 2])),
  },
  sheep: {
    radius: 0.9, shadow: 1, tint: 0.03,
    make: () => {
      const p = [part(new IcosahedronGeometry(0.75, 1), 0xfffaf0, [0, 1.05, 0], [0, 0, 0], [1, 0.9, 1.35]), part(new SphereGeometry(0.33, 8, 6), 0x5a4a48, [0, 1.35, 1.12], [0, 0, 0], [0.85, 1, 1.15]), part(new IcosahedronGeometry(0.3, 1), 0xfffaf0, [0, 1.62, 0.98])];
      for (const x of [-0.35, 0.35]) { p.push(part(new BoxGeometry(0.36, 0.12, 0.14), 0x5a4a48, [x, 1.45, 1.02])); for (const z of [-0.5, 0.5]) p.push(part(cyl(0.09, 0.09, 0.6, 5), 0x5a4a48, [x, 0.3, z])); }
      return merge(...p);
    },
  },

  // ---------- 火山 ----------
  volcano: {
    radius: 38, shadow: 0, tint: 0,
    make: () => {
      const p = [part(new CylinderGeometry(11, 42, 46, 13, 4), 0x5f3f40, [0, 18, 0]), part(cyl(12.4, 13, 3, 13), 0x4a3034, [0, 41, 0])];
      for (let i = 0; i < 7; i++) p.push(part(new ConeGeometry(5, 13, 5), 0x553638, [Math.cos(i * 0.9 + 0.3) * 33, 2, Math.sin(i * 0.9 + 0.3) * 33]));
      return merge(...p);
    },
    glow: () => {
      const p = [part(cyl(10.6, 10.6, 0.6, 13), 0xffc04a, [0, 42.7, 0])];
      for (const [a, w] of [[0.4, 3.4], [1.9, 2.6], [3.3, 3.8], [4.9, 2.8]]) for (let i = 0; i < 6; i++) { const y = 41 - i * 7.6, r = 11.9 + ((41 - y) / 46) * 31.5, t = a + Math.sin(i * 1.9 + a) * 0.06; p.push(part(new BoxGeometry(w * (0.75 + i * 0.09), 10.2, 0.9), i & 1 ? 0xff7a1f : 0xff9a2e, [Math.sin(t) * (r + 1.7), y - 3.4, Math.cos(t) * (r + 1.7)], [-0.59, t, 0, 'YXZ'])); }
      return merge(...p);
    },
  },
  spike: {
    radius: 1.6, shadow: 1.7, tint: 0.1,
    make: () => merge(part(new ConeGeometry(0.95, 4.6, 5), 0x4a3238, [0, 2, 0], [0.06, 0.3, -0.08]), part(new ConeGeometry(0.7, 2.9, 5), 0x5c3e42, [1, 1.2, 0.3], [0.1, 1, -0.28]), part(new ConeGeometry(0.6, 2.2, 5), 0x402a30, [-0.8, 0.9, 0.5], [0.15, 0, 0.3])),
  },
  lavarock: {
    radius: 1.6, shadow: 1.8, tint: 0.08,
    make: () => merge(part(new DodecahedronGeometry(1.3), 0x4a3238, [0, 0.6, 0], [0.4, 0.3, 0], [1.15, 0.85, 1]), part(new DodecahedronGeometry(0.7), 0x5c3e42, [1.3, 0.3, 0.5], [0.9, 0, 0.3])),
    glow: () => merge(part(new DodecahedronGeometry(0.62), 0xff8a2e, [0.1, 1.28, 0.2], [0.4, 0.3, 0], [1, 0.62, 1]), part(new BoxGeometry(0.16, 1.1, 0.2), 0xffb84a, [0.55, 0.75, 1.05], [0.35, 0, 0.5])),
  },
  deadtree: {
    radius: 0.8, shadow: 1.2, tint: 0.1,
    make: () => { const b = (h, x, y, a, r = 0.14) => part(cyl(r * 0.45, r, h, 5), 0x3f2a2c, [x, y, 0], [0, 0, a]); return merge(b(3.6, 0, 1.8, 0.05, 0.32), b(1.9, 0.75, 3, -0.9), b(1.6, -0.65, 2.6, 0.95), b(1.2, 1.3, 4, -0.2, 0.09), b(1.1, -1.15, 3.6, 0.15, 0.09), b(1.4, -0.1, 4.1, 0.25, 0.12)); },
  },
  brazier: {
    radius: 0.7, shadow: 0.9, tint: 0,
    make: () => merge(part(cyl(0.3, 0.55, 2.4, 6), 0x54383a, [0, 1.2, 0]), part(cyl(0.85, 0.45, 0.7, 8), 0x6a4a48, [0, 2.7, 0])),
    glow: () => merge(part(new ConeGeometry(0.62, 1.5, 6), 0xff8a2e, [0, 3.6, 0]), part(new ConeGeometry(0.36, 1.05, 6), 0xffe07a, [0.08, 3.45, 0.25])),
  },

  // ---------- 遺跡 ----------
  obelisk: {
    radius: 1.8, shadow: 0, tint: 0.05,
    make: () => {
      const p = [part(new BoxGeometry(3, 1, 3), 0xc9a262, [0, 0.4, 0]), part(cyl(0.85, 1.25, 8, 4), 0xe2bf80, [0, 4.8, 0], [0, Math.PI / 4, 0]), part(new ConeGeometry(0.88, 1.3, 4), 0xffd24a, [0, 9.4, 0], [0, Math.PI / 4, 0])];
      for (let i = 0; i < 4; i++) p.push(part(new BoxGeometry(0.7, 0.35, 0.1), 0x2f8f8a, [0, 2.4 + i * 1.5, 0.92 - i * 0.075]), part(new BoxGeometry(0.7, 0.35, 0.1), 0x2f8f8a, [0, 2.4 + i * 1.5, -0.92 + i * 0.075]));
      return merge(...p);
    },
  },
  guardian: {                                                      // 石のキツネの像
    radius: 4, shadow: 0, tint: 0.04,
    make: () => {
      const a = 0xdcb878, b = 0xc9a262, box = (s, c, at, r) => part(new BoxGeometry(...s), c, at, r), p = [box([5, 1.6, 7], b, [0, 0.7, 0]), box([2.6, 2.2, 4.4], a, [0, 2.6, -0.5]), box([2.4, 4, 2], a, [0, 3.8, 1.3], [-0.15, 0, 0]), box([2.6, 2.1, 2.2], a, [0, 6.7, 1.9]), box([1.1, 0.9, 1.4], b, [0, 6.2, 3.4])];
      for (const s of [-1, 1]) p.push(part(new ConeGeometry(0.65, 1.8, 4), a, [s * 0.85, 8.5, 1.5]), box([0.8, 0.7, 3.2], a, [s * 0.95, 1.9, 2.6]), box([0.5, 0.35, 0.12], 0x2f8f8a, [s * 0.65, 7, 3.02]));
      p.push(part(new ConeGeometry(0.9, 3.8, 5), a, [0, 3.2, -3.6], [-0.7, 0, 0]), box([2.7, 0.5, 2.3], 0x2f8f8a, [0, 5.5, 1.7]));
      return merge(...p);
    },
  },
  temple: {
    radius: 12, shadow: 0, tint: 0,
    make: () => {
      const a = 0xe2bf80, b = 0xc9a262, t = 0x2f8f8a, p = [];
      for (let i = 0; i < 3; i++) p.push(part(new BoxGeometry(22 - i * 1.6, 0.9, 16 - i * 1.6), i & 1 ? a : b, [0, 0.4 + i * 0.85, 0]));
      for (const x of [-8, -4.8, -1.6, 1.6, 4.8, 8]) for (const z of [-5, 5]) { const h = x === 8 && z === 5 ? 4 : 8; p.push(part(cyl(0.8, 0.95, h, 9), a, [x, 2.5 + h / 2, z])); if (h === 8) p.push(part(new BoxGeometry(2, 0.6, 2), t, [x, 10.7, z])); }
      p.push(part(new BoxGeometry(19, 1.2, 13), b, [0, 11.6, 0]), part(new BoxGeometry(12, 7.5, 6), b, [0, 6, 0]), part(new BoxGeometry(3, 5, 0.3), 0x4a3422, [0, 5, 3.05]), part(new BoxGeometry(14, 1.4, 9), a, [0, 12.9, 0]), part(new SphereGeometry(3.4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), t, [0, 13.5, 0]));
      return merge(...p);
    },
  },

  // ---------- オーロラ ----------
  crystal: {
    radius: 1.6, shadow: 1.5, tint: 0, colors: [0xffffff],
    make: () => part(new DodecahedronGeometry(1.1), 0xcfe2fa, [0, 0.15, 0], [0, 0, 0], [1.3, 0.45, 1.2]),
    glow: () => merge(...[[0, 0, 3.6, 0.5, 0, 0x7ff0e0], [0.75, 0.3, 2.4, 0.36, -0.32, 0xa88fff], [-0.7, 0.2, 2.1, 0.34, 0.34, 0x6fc8ff], [0.1, -0.7, 1.7, 0.3, 0.12, 0xc9b4ff]].map(([x, z, h, r, a, c]) => part(cyl(r * 0.2, r, h, 5), c, [x, h * 0.45, z], [0, 0, a]))),
  },
  igloo: {
    radius: 3.2, shadow: 3, tint: 0.03,
    make: () => { const p = [part(new SphereGeometry(2.7, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), 0xeaf4ff, [0, 0, 0]), part(cyl(1.15, 1.15, 1.8, 10), 0xd4e6fb, [0, 0.45, 2.7], [Math.PI / 2, 0, 0])]; for (const y of [0.7, 1.5]) p.push(part(new TorusGeometry(Math.sqrt(2.72 ** 2 - y * y), 0.05, 4, 22), 0xa9c8ea, [0, y, 0], [Math.PI / 2, 0, 0])); return merge(...p); },
    glow: () => part(new CircleGeometry(0.85, 10), 0xffd98a, [0, 0.5, 3.62]),
  },
  penguin: {
    radius: 0.7, shadow: 0.7, tint: 0,
    make: () => {
      const k = 0x2a3a5c, p = [part(new SphereGeometry(0.6, 10, 8), k, [0, 0.85, 0], [0, 0, 0], [1, 1.35, 0.95]), part(new SphereGeometry(0.5, 10, 8), 0xffffff, [0, 0.78, 0.16], [0, 0, 0], [0.9, 1.25, 0.95]), part(new SphereGeometry(0.42, 10, 7), k, [0, 1.75, 0]), part(new ConeGeometry(0.1, 0.32, 5), 0xffa02e, [0, 1.7, 0.5], [Math.PI / 2, 0, 0]), part(new BoxGeometry(0.7, 0.18, 0.75), 0xff6f6f, [0, 1.42, 0.02])];
      for (const s of [-1, 1]) p.push(part(new SphereGeometry(0.17, 7, 5), 0xffffff, [s * 0.17, 1.8, 0.3]), part(new SphereGeometry(0.06, 5, 4), 0x10182c, [s * 0.17, 1.81, 0.46]), part(new BoxGeometry(0.12, 0.85, 0.4), k, [s * 0.68, 0.95, 0], [0, 0, s * 0.3]), part(new BoxGeometry(0.3, 0.1, 0.45), 0xffa02e, [s * 0.24, 0.05, 0.2]));
      return merge(...p);
    },
  },

  // ---------- 雲の上 ----------
  island: {
    radius: 0, tint: 0,
    make: () => {
      const p = [part(cyl(9, 8, 1.6, 11), 0x8fd860, [0, 0, 0]), part(cyl(8, 5, 4, 9), 0xb98a5c, [0, -2.7, 0]), part(new ConeGeometry(5, 7, 8), 0x9a7048, [0, -8, 0], [Math.PI, 0, 0])];
      for (const [x, z, k] of [[-4, 2, 1], [3.6, -3, 1.3], [5, 3, 0.8]]) p.push(part(cyl(0.28 * k, 0.4 * k, 2 * k, 6), 0x9a6233, [x, 0.8 + k, z]), part(new IcosahedronGeometry(1.9 * k, 1), 0x4cc458, [x, 0.8 + 3.2 * k, z]), part(new IcosahedronGeometry(1.2 * k, 1), 0x6fdc6f, [x + 0.7 * k, 0.8 + 4.2 * k, z]));
      p.push(part(new BoxGeometry(1.6, 0.3, 4), 0x7fd8ff, [0.4, 0.75, 6]), part(new BoxGeometry(1.5, 16, 0.4), 0xa8e8ff, [0.4, -7, 8.3]));
      return merge(...p);
    },
  },
  skycastle: {
    radius: 0, tint: 0,
    make: () => {
      const w = 0xffffff, g = 0xffc94a, b = 0x4a8fe8, p = [part(cyl(19, 15, 4, 12), 0xe4eefc, [0, -1, 0]), part(new ConeGeometry(15, 15, 10), 0xc9dcf4, [0, -10, 0], [Math.PI, 0, 0]), part(cyl(6, 6.6, 16, 12), w, [0, 9, 0]), part(cyl(6.6, 6.6, 1, 12), g, [0, 16.5, 0]), part(new ConeGeometry(7, 11, 12), b, [0, 22.5, 0]), part(new SphereGeometry(0.9, 8, 6), g, [0, 28.4, 0])];
      for (let i = 0; i < 6; i++) { const a = i * 1.047, x = Math.cos(a) * 13, z = Math.sin(a) * 13; p.push(part(cyl(2.2, 2.4, 10, 9), w, [x, 6, z]), part(cyl(2.5, 2.5, 0.6, 9), g, [x, 11, z]), part(new ConeGeometry(2.9, 5.5, 9), b, [x, 14, z]), part(new BoxGeometry(12, 4.6, 1), 0xeef4fd, [Math.cos(a + 0.52) * 11.2, 3, Math.sin(a + 0.52) * 11.2], [0, -a - 0.52 + Math.PI / 2, 0])); }
      return merge(...p);
    },
  },
  arch: {                                                          // 道をまたぐ、花かざりの輪
    radius: 0, tint: 0,
    make: () => {
      const p = [], c = [0xffffff, 0xffc94a, 0xff9ac4, 0x8fd8ff];
      for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI; p.push(part(new IcosahedronGeometry(i % 5 ? 1.5 : 2, 1), i % 5 ? 0xffffff : c[1 + ((i / 5) % 3)], [Math.cos(a) * 21, Math.sin(a) * 15, 0])); }
      return merge(...p);
    },
  },

  // ---------- 高速道路 ----------
  pylon: {                                                         // つり橋の塔とケーブル(道は手前と奥へのびる)
    radius: 0, tint: 0,
    make: () => {
      const p = [], c = 0xe8f0ff, r = 0xff7a4a;
      for (const s of [-1, 1]) {
        p.push(part(new BoxGeometry(2, 52, 2.6), r, [s * 17.5, 8, 0]));
        for (const d of [-1, 1]) for (let i = 1; i <= 5; i++) { const z = i * 8.6, y = 7 + i * 4.7, l = Math.hypot(z, y); p.push(part(cyl(0.09, 0.09, l, 4), c, [s * 17.5, 1 + y / 2, (d * z) / 2], [-d * Math.atan2(z, y), 0, 0])); }
      }
      for (const y of [20, 31]) p.push(part(new BoxGeometry(35, 1.8, 2), r, [0, y, 0]));
      return merge(...p);
    },
    glow: () => merge(...[-1, 1].map((s) => part(new SphereGeometry(0.7, 8, 6), 0xff5a5a, [s * 17.5, 34.8, 0])), part(new BoxGeometry(33, 0.25, 0.25), 0xffe9b0, [0, 18.9, 0])),
  },
  streetlight: {
    radius: 0.5, shadow: 0, tint: 0,
    make: () => merge(part(cyl(0.12, 0.18, 8, 6), 0x9aa8c8, [0, 4, 0]), part(new BoxGeometry(0.16, 0.16, 3.2), 0x9aa8c8, [0, 8, 1.4])),
    glow: () => part(new BoxGeometry(0.55, 0.16, 1.4), 0xffc97a, [0, 7.86, 2.4]),
  },

  // ---------- 溶岩の城 ----------
  keep: {
    radius: 10, shadow: 0, tint: 0.05,
    make: () => {
      const a = 0x5a4c5a, b = 0x463a48, r = 0x9a2a2a, p = [part(new BoxGeometry(15, 24, 13), a, [0, 11, 0]), part(new BoxGeometry(16.4, 1.2, 14.4), b, [0, 23, 0])];
      for (let i = 0; i < 5; i++) for (const z of [-6.6, 6.6]) p.push(part(new BoxGeometry(1.7, 1.7, 1.2), b, [-7 + i * 3.5, 24.4, z]));
      for (const x of [-7.5, 7.5]) for (const z of [-6.5, 6.5]) p.push(part(cyl(2.5, 2.9, 30, 8), b, [x, 14, z]), part(new ConeGeometry(3.4, 8, 8), r, [x, 33, z]));
      p.push(part(new BoxGeometry(3, 9, 0.3), r, [0, 14.5, 6.75]));
      return merge(...p);
    },
    glow: () => merge(...[-4.4, 4.4].flatMap((x) => [8, 15].map((y) => part(new BoxGeometry(1.4, 3, 0.3), 0xffb04a, [x, y, 6.6]))), part(new BoxGeometry(4.2, 5.4, 0.3), 0xff7a2a, [0, 2.6, 6.6])),
  },
  rampart: {
    radius: 6.5, shadow: 0, tint: 0.06,
    make: () => {
      const p = [part(new BoxGeometry(12, 7.5, 2.2), 0x584a58, [0, 3, 0]), part(cyl(1.9, 2.2, 11, 7), 0x463a48, [-6, 4.6, 0]), part(new ConeGeometry(2.5, 4, 7), 0x9a2a2a, [-6, 12, 0])];
      for (let i = 0; i < 4; i++) p.push(part(new BoxGeometry(1.6, 1.3, 2.4), 0x463a48, [-3.4 + i * 2.9, 7.3, 0]));
      return merge(...p);
    },
  },
  castlegate: {                                                    // 道をまたぐ城門
    radius: 0, tint: 0,
    make: () => {
      const a = 0x5a4c5a, b = 0x463a48, p = [part(new BoxGeometry(46, 6, 7), a, [0, 16, 0])];
      for (const s of [-1, 1]) p.push(part(cyl(4.6, 5, 26, 9), b, [s * 25, 9, 0]), part(new ConeGeometry(6, 9, 9), 0x9a2a2a, [s * 25, 26.5, 0]), part(new BoxGeometry(5, 8, 0.3), 0x9a2a2a, [s * 13, 13.5, -3.7]), part(new BoxGeometry(5, 8, 0.3), 0x9a2a2a, [s * 13, 13.5, 3.7]));
      for (let i = 0; i < 9; i++) p.push(part(new BoxGeometry(2.6, 2, 7.4), b, [-18 + i * 4.5, 20, 0]));
      for (let i = 0; i < 10; i++) p.push(part(new ConeGeometry(0.42, 2.2, 5), 0xa09aa8, [-18 + i * 4, 12, 0], [Math.PI, 0, 0]));
      return merge(...p);
    },
    glow: () => merge(...[-1, 1].flatMap((s) => [-1, 1].map((d) => part(new ConeGeometry(0.8, 2, 6), 0xff9a2e, [s * 21.4, 9, d * 4])))),
  },

  // ---------- 天空回廊 ----------
  column: {                                                        // 橋の縁に立つ大理石の柱
    radius: 0, tint: 0.02,
    make: () => merge(part(new BoxGeometry(2.3, 2, 2.3), 0xe8daf0, [0, -0.6, 0]), part(cyl(0.68, 0.82, 8, 10), 0xfff6f0, [0, 4.4, 0]), part(new BoxGeometry(2, 0.6, 2), 0xd8a030, [0, 8.6, 0]), part(new BoxGeometry(2.2, 0.5, 2.2), 0xfff6f0, [0, 9.1, 0])),
    glow: () => part(new SphereGeometry(0.62, 9, 7), 0xffe9a0, [0, 9.95, 0]),
  },
  portico: {                                                       // 道をまたぐ神殿の門
    radius: 0, tint: 0,
    make: () => {
      const w = 0xfff6f0, g = 0xd8a030, p = [part(new BoxGeometry(46, 2.4, 7), w, [0, 14, 0]), part(new BoxGeometry(47, 0.7, 7.6), g, [0, 15.5, 0])];
      const roof = new ConeGeometry(24, 7, 4); roof.rotateY(Math.PI / 4); roof.scale(1.4, 1, 0.24);
      p.push(part(roof, 0xe8daf0, [0, 19.3, 0]));
      for (const x of [-21, -18, 18, 21]) for (const z of [-2.2, 2.2]) p.push(part(cyl(0.95, 1.1, 14, 10), w, [x, 6, z]));
      for (const s of [-1, 1]) p.push(part(new BoxGeometry(6.4, 2.6, 8), 0xe8daf0, [s * 19.5, -1.4, 0]));
      return merge(...p);
    },
    glow: () => part(new DodecahedronGeometry(1.7), 0xffe07a, [0, 19, 3.9]),
  },
  skyhall: {
    radius: 0, tint: 0,
    make: () => {
      const w = 0xfff6f0, g = 0xd8a030, l = 0xe0d0ec, p = [part(cyl(20, 17, 3, 14), l, [0, 0, 0]), part(new ConeGeometry(17, 20, 11), 0xb8a0d0, [0, -11.5, 0], [Math.PI, 0, 0]), part(cyl(15, 15.6, 2, 14), w, [0, 2.4, 0])];
      for (let i = 0; i < 12; i++) p.push(part(cyl(0.9, 1.05, 11, 8), w, [Math.cos(i * 0.5236) * 12.6, 8.8, Math.sin(i * 0.5236) * 12.6]));
      p.push(part(cyl(14.4, 14.4, 1.8, 14), w, [0, 15.2, 0]), part(cyl(14.8, 14.8, 0.5, 14), g, [0, 16.3, 0]), part(new SphereGeometry(12, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0x5a4ab0, [0, 16.4, 0]), part(new SphereGeometry(1.3, 9, 7), g, [0, 29, 0]), part(cyl(7, 7, 10, 12), l, [0, 8.8, 0]));
      return merge(...p);
    },
  },
};
