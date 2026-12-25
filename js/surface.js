// 地面、路面、水面の質感と、道ばたの草。
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, NoColorSpace, Quaternion, RepeatWrapping, Vector3 } from 'three';

/** くり返し使う模様。R=細かい粒 G=大きなむら B=草の筋 */
function pattern() {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
  let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const grid = (n) => { const t = Array.from({ length: n * n }, rnd); return (x, y) => { const u = (x / N) * n, v = (y / N) * n, i = u | 0, j = v | 0, e = (k) => k * k * (3 - 2 * k), a = e(u - i), b = e(v - j), q = (p, r) => t[(p % n) + (r % n) * n]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
  const a = grid(6), b = grid(14), e = grid(34), f = grid(110), blade = new Float32Array(N * N).fill(0.42);
  for (let k = 0; k < 9000; k++) { let x = rnd() * N, y = rnd() * N; const v = 0.2 + rnd() * 0.75, t = (rnd() - 0.5) * 0.9, l = 5 + rnd() * 9; for (let i = 0; i < l; i++) { blade[(((y - i) | 0) + N) % N * N + (((x + t * i) | 0) + N) % N] = v * (0.75 + 0.25 * i / l); } }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    d[i] = 255 * (rnd() * 0.62 + f(x, y) * 0.38); d[i + 1] = 255 * (a(x, y) * 0.52 + b(x, y) * 0.3 + e(x, y) * 0.18); d[i + 2] = 255 * blade[y * N + x]; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = NoColorSpace; t.anisotropy = 8;
  return t;
}

export class Surfaces {
  constructor() { this.map = pattern(); this.time = { value: 0 }; }

  _patch(mat, key, body, head = '') {
    mat.onBeforeCompile = (s) => {
      s.uniforms.detail = { value: this.map }; s.uniforms.time = this.time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D detail; uniform float time; varying vec3 wp;${head}`).replace('#include <color_fragment>', `#include <color_fragment>\n${body}`);
    };
    mat.customProgramCacheKey = () => key;
    return mat;
  }

  /** 土や草。kind: grass=草の筋 sand=さざ波 snow=ほぼ無地 rock=荒い粒 */
  ground(kind) {
    const near = { grass: 'k*=.66+.42*texture2D(detail,wp.xz*.16).b+.42*texture2D(detail,wp.zx*.071).b;', sand: 'k*=.95+.1*sin(wp.x*1.1+wp.z*2.6+7.*m)*smoothstep(.35,.7,m); k*=.9+.2*texture2D(detail,wp.xz*.21).r;', snow: 'k*=.965+.07*texture2D(detail,wp.xz*.13).r;', rock: 'k*=.72+.56*texture2D(detail,wp.xz*.1).r;' }[kind];
    const wide = { grass: 0.62, sand: 0.34, snow: 0.14, rock: 0.7 }[kind];
    return this._patch(new MeshLambertMaterial({ vertexColors: true }), `ground-${kind}`,
      `float m=texture2D(detail,wp.xz*.011).g, m2=texture2D(detail,wp.zx*.037).g, k=1.+(m+m2-1.)*${wide.toFixed(2)}; ${near} diffuseColor.rgb*=k;`);
  }

  /** 路面。細かい砂利と、うっすらした汚れ */
  road() {
    return this._patch(new MeshLambertMaterial({ vertexColors: true }), 'road',
      'float m=texture2D(detail,wp.xz*.021).g, k=(.87+.26*texture2D(detail,wp.xz*.27).r)*(1.+(m-.5)*.34); diffuseColor.rgb*=k;');
  }

  /** 水面。ゆれる光の網目。溶岩や雲の海にも使う */
  water(theme) {
    const glow = theme.water.glow;
    return this._patch(new (glow ? MeshBasicMaterial : MeshLambertMaterial)({ color: theme.water.color }), `water-${!!glow}`,
      `float a=texture2D(detail,wp.xz*.0105+time*vec2(.0045,.002)).g, b=texture2D(detail,wp.zx*.0135-time*vec2(.003,.004)).g;
       float c=texture2D(detail,wp.xz*.031+time*vec2(-.006,.005)).g, e=texture2D(detail,wp.zx*.037+time*vec2(.005,.004)).g;
       float far=smoothstep(420.,40.,length(wp-cameraPosition)), net=(1.-smoothstep(.0,.05,abs(a-b)))*.6+(1.-smoothstep(.0,.045,abs(c-e)))*.55*far;
       diffuseColor.rgb*=.84+.32*a; diffuseColor.rgb+=(vec3(${glow ? '1.,.62,.2' : '1.'})-diffuseColor.rgb*.3)*net*${glow ? '.42' : '.24'};`);
  }

  /** 草むら。spots は { x, y, z, color, size } の一覧。場所ごとに分けて、遠くは描かない */
  grass(spots, area) {
    const pos = [], nor = [], tip = [], blades = 9;
    for (let i = 0; i < blades; i++) {
      const a = i * 2.4, r = 0.05 + (i % 4) * 0.07, h = 0.3 + ((i * 7) % 5) * 0.075, w = 0.035, lean = 0.1 + (i % 3) * 0.07, c = Math.cos(a), s = Math.sin(a), x = c * r, z = s * r;
      const L = [x - s * w, 0, z + c * w], R = [x + s * w, 0, z - c * w], l = [x + c * lean * 0.35 - s * w * 0.75, h * 0.55, z + s * lean * 0.35 + c * w * 0.75], q = [x + c * lean * 0.35 + s * w * 0.75, h * 0.55, z + s * lean * 0.35 - c * w * 0.75], T = [x + c * lean, h, z + s * lean];
      for (const [v, t] of [[L, 0], [R, 0], [q, 0.55], [L, 0], [q, 0.55], [l, 0.55], [l, 0.55], [q, 0.55], [T, 1]]) { pos.push(...v); nor.push(0, 1, 0); tip.push(t); }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); geo.setAttribute('tip', new BufferAttribute(new Float32Array(tip), 1));
    const mat = new MeshLambertMaterial({ side: DoubleSide });
    mat.onBeforeCompile = (s) => {
      s.uniforms.time = this.time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tip; uniform float time; varying float vTip;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvTip=tip; vec3 o=instanceMatrix[3].xyz; transformed.xz+=tip*tip*.1*vec2(sin(time*1.9+o.x*.35+o.z*.2),cos(time*1.5+o.z*.3));
          transformed*=1.-smoothstep(62.,88.,length(o-cameraPosition));`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTip;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.7+.42*vTip;')
        .replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
    };
    mat.customProgramCacheKey = () => 'tuft';
    const groups = new Map(), m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), c = new Color();
    for (const s of spots) { const k = `${Math.floor(s.x / area)},${Math.floor(s.z / area)}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); }
    return [...groups.values()].map((list) => {
      const mesh = new InstancedMesh(geo, mat, list.length);
      list.forEach((s, i) => { mesh.setMatrixAt(i, m.compose(new Vector3(s.x, s.y, s.z), q.setFromAxisAngle(up, s.x * 9.7), new Vector3(s.size, s.size, s.size))); mesh.setColorAt(i, c.copy(s.color)); });
      mesh.computeBoundingSphere(); mesh.receiveShadow = true;
      return mesh;
    });
  }
}
