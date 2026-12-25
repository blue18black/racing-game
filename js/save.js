// トロフィー、解放、音量、ベストタイム、最後に選んだものを、このブラウザに保存する。
import { CUPS } from './courses/index.js';

// ゲームを更新しても記録が消えないように、次の3つは変えないこと。変える時は、古い記録を読みかえる処理を必ず足す。
//   KEY(保存する名前)、trophies と best の中の形、コース・カップ・クラスの id
const KEY = 'polygonkart.save', SPARE = `${KEY}.bak`;                // SPARE = 控え。本体が壊れていたら、こちらから戻す
const PARTS = ['trophies', 'best', 'last', 'sound'];
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const read = (key) => { try { const d = JSON.parse(localStorage.getItem(key)); return isObject(d) ? d : null; } catch { return null; } };
const write = (key, d) => { try { localStorage.setItem(key, JSON.stringify(d)); } catch { /* 保存できなくても遊べる */ } };
const faster = (a, b) => (!(a > 0) ? b : !(b > 0) ? a : Math.min(a, b));

/** 2つの記録を合わせる。トロフィーもタイムも、良い方を残す。last と音量は a のもの。知らない項目も捨てない */
function merge(a, b) {
  const out = { ...b, ...a };
  for (const k of PARTS) out[k] = { ...(isObject(b?.[k]) && b[k]), ...(isObject(a?.[k]) && a[k]) };
  for (const c in out.trophies) {
    const x = a?.trophies?.[c], y = b?.trophies?.[c];
    out.trophies[c] = { ...y, ...x };
    for (const cup in out.trophies[c]) out.trophies[c][cup] = faster(x?.[cup], y?.[cup]) || 0;
  }
  for (const k in out.best) {
    const x = a?.best?.[k], y = b?.best?.[k], total = faster(x?.total, y?.total), lap = faster(x?.lap, y?.lap);
    if (total > 0 && lap > 0) out.best[k] = { ...y, ...x, total, lap }; else delete out.best[k];
  }
  return out;
}

const first = read(KEY), data = merge(first || read(SPARE), { version: 1 });
if (first) write(SPARE, data); else if (read(SPARE)) write(KEY, data);
/** 保存する。別のタブで出した記録を消さないように、今保存されている記録と合わせてから書く */
const store = () => { Object.assign(data, merge(data, read(KEY))); write(KEY, data); };
/** 新しい記録が出た時。控えも作り、空き容量が減ってもブラウザに消されにくいように頼む */
const keep = () => { store(); write(SPARE, data); navigator.storage?.persist?.().catch(() => {}); };

export const save = {
  get last() { return data.last; },
  remember(v) { Object.assign(data.last, v); store(); },

  /** 音量。{ bgm, sfx } それぞれ0〜10 */
  get sound() { const s = data.sound; return Object.fromEntries(['bgm', 'sfx'].filter((k) => s[k] >= 0 && s[k] <= 10).map((k) => [k, s[k]])); },
  setSound(v) { data.sound = { ...v }; store(); },

  /** 1=金、2=銀、3=銅、0=なし */
  trophy: (classId, cup) => data.trophies[classId]?.[cup] || 0,
  /** 順位を記録する。前より良ければ true */
  addTrophy(classId, cup, rank) {
    const now = save.trophy(classId, cup);
    if (rank > 3 || (now && now <= rank)) return false;
    (data.trophies[classId] ||= {})[cup] = rank;
    keep();
    return true;
  },
  get mirrorOpen() { return CUPS.every((c) => save.trophy('150', c.id) === 1); },

  best: (classId, course) => data.best[`${classId}:${course}`] || null,
  /** タイムを記録する。{ total, lap } のどちらが新記録かを返す */
  addTime(classId, course, total, lap) {
    const old = save.best(classId, course), out = { total: !old || total < old.total, lap: !old || lap < old.lap };
    data.best[`${classId}:${course}`] = { total: out.total ? total : old.total, lap: out.lap ? lap : old.lap };
    keep();
    return out;
  },
};
