// コースとカップの一覧。新しいコースは courses/ にデータを1つ足して、COURSES に登録するだけです。
import soyokaze from './soyokaze.js';
import kamome from './kamome.js';
import yuyake from './yuyake.js';
import saboten from './saboten.js';
import konayuki from './konayuki.js';
import neon from './neon.js';
import fusha from './fusha.js';
import maguma from './maguma.js';
import todai from './todai.js';
import iseki from './iseki.js';
import aurora from './aurora.js';
import kumo from './kumo.js';
import highway from './highway.js';
import coaster from './coaster.js';
import yogan from './yogan.js';
import tenku from './tenku.js';

export const COURSES = { soyokaze, kamome, yuyake, saboten, konayuki, neon, fusha, maguma, todai, iseki, aurora, kumo, highway, coaster, yogan, tenku };

// カップごとの4コース。COURSES にまだ無いコースは、できるまで代わりのコースを走る
export const CUPS = [
  { id: 'cube', name: 'キューブカップ', color: '#ff6b5e', courses: [['soyokaze', 'そよかぜ岬サーキット'], ['kamome', 'かもめ港'], ['yuyake', 'ゆうやけ遊園地'], ['saboten', 'サボテン砂漠']] },
  { id: 'pyramid', name: 'ピラミッドカップ', color: '#ffb01f', courses: [['konayuki', 'こなゆき峠'], ['neon', 'ネオンシティ'], ['fusha', 'ふうしゃ高原'], ['maguma', 'マグマ火山']] },
  { id: 'sphere', name: 'スフィアカップ', color: '#2fb6ff', courses: [['todai', '夜明けの灯台'], ['iseki', 'すなあらし遺跡'], ['aurora', 'オーロラ雪原'], ['kumo', 'くもの上の道']] },
  { id: 'diamond', name: 'ダイヤカップ', color: '#a86bff', courses: [['highway', 'ナイトハイウェイ'], ['coaster', 'きらめきコースター'], ['yogan', '溶岩の城'], ['tenku', '天空回廊']] },
];
const STANDIN = 'soyokaze';

export const cupOf = (id) => CUPS.find((c) => c.id === id);
export const courseReady = (id) => Object.hasOwn(COURSES, id);
export const courseName = (id) => CUPS.flatMap((c) => c.courses).find((c) => c[0] === id)?.[1] ?? COURSES[id]?.name ?? id;

const mirrored = new Map();
/** コースのデータ。mirror は左右を入れ替えたもの */
export function courseDef(id, mirror = false) {
  const def = COURSES[id] || COURSES[STANDIN];
  if (!mirror) return def;
  if (!mirrored.has(def)) mirrored.set(def, flip(def));
  return mirrored.get(def);
}

function flip(def) {
  const other = { L: 'R', R: 'L' };
  const list = (a) => a?.map((o) => {
    const n = { ...o };
    for (const k of ['side', 'lane']) if (o[k]) n[k] = other[o[k]] || o[k];
    for (const k of ['offset', 'slide', 'x', 'rot', 'dir']) if (o[k] !== undefined) n[k] = -o[k];
    return n;
  });
  const out = { ...def, points: def.points.map(([x, ...rest]) => [-x, ...rest]) };
  for (const k of ['shoulders', 'edges', 'dashPanels', 'ramps', 'itemBoxes', 'coins', 'decor', 'props', 'gimmicks']) if (def[k]) out[k] = list(def[k]);
  if (def.forks) out.forks = def.forks.map((o) => ({ ...o, L: o.R, R: o.L, cpu: 1 - (o.cpu ?? 0.5) }));
  return out;
}
