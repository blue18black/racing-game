// トロフィー、解放、音量、ベストタイム、最後に選んだものを、このブラウザに保存する。
import { CUPS } from './courses/index.js';

const KEY = 'polygonkart.save';
const blank = () => ({ version: 1, trophies: {}, best: {}, last: {}, sound: {} });
let data = blank();
try {
  const d = JSON.parse(localStorage.getItem(KEY));
  if (d && typeof d === 'object') for (const k of ['trophies', 'best', 'last', 'sound']) if (d[k] && typeof d[k] === 'object') data[k] = d[k];
} catch { /* 壊れていたら最初から */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* 保存できなくても遊べる */ } };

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
    store();
    return true;
  },
  get mirrorOpen() { return CUPS.every((c) => save.trophy('150', c.id) === 1); },

  best: (classId, course) => data.best[`${classId}:${course}`] || null,
  /** タイムを記録する。{ total, lap } のどちらが新記録かを返す */
  addTime(classId, course, total, lap) {
    const old = save.best(classId, course), out = { total: !old || total < old.total, lap: !old || lap < old.lap };
    data.best[`${classId}:${course}`] = { total: out.total ? total : old.total, lap: out.lap ? lap : old.lap };
    store();
    return out;
  },
};
