// ?debug=tune : 走りながら感触を調整する画面。
// 値はこのブラウザに保存され、この画面を開いたときだけ使われる。決まったら config.js に書き写す。
import { CONFIG } from './config.js';

const KEY = 'polygonkart.tune';
// [項目, 説明, 最小, 最大, 刻み]
const ITEMS = [
  ['drift.turnMax', 'ドリフト: 内側に切ったときの曲がり', 0.4, 2, 0.02],
  ['drift.turnMin', 'ドリフト: 外側に切ったときの曲がり', -0.5, 0.8, 0.01],
  ['drift.grip', 'ドリフト: 踏ん張り(小さいと外へ滑る)', 1, 12, 0.1],
  ['drift.bodyAngle', 'ドリフト: 車体の見た目の角度', 0, 0.8, 0.01],
  ['drift.hopSpeed', 'ジャンプの高さ', 2, 9, 0.1],
  ['physics.turnRate', '普段のハンドルの曲がり', 0.4, 2, 0.01],
  ['physics.steerResponse', 'ハンドルの反応の速さ', 2, 20, 0.5],
  ['physics.grip', '普段の踏ん張り', 2, 20, 0.5],
  ['class.speed', '最高速', 15, 45, 0.5],
  ['physics.accelRate', '加速の良さ', 0.3, 3, 0.05],
  ['camera.yawFollow', 'カメラの追従(小さいと遅れる)', 1, 15, 0.1],
  ['camera.distance', 'カメラの距離', 3, 10, 0.1],
  ['camera.height', 'カメラの高さ', 1, 6, 0.05],
];

export function startTuning(karts, classId) {
  const slot = (path) => {
    const [group, key] = path.split('.');
    return group === 'class' ? [CONFIG.classes[classId], key, `classes.${classId}.speed`] : [CONFIG[group], key, path];
  };
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* 壊れていたら初期値で始める */ }

  const panel = document.createElement('details');
  panel.id = 'tune';
  panel.open = true;
  panel.innerHTML = '<summary>走りの調整</summary>';
  const rows = ITEMS.map(([path, label, min, max, step]) => {
    const [obj, key, name] = slot(path);
    const initial = obj[key];
    const row = document.createElement('label');
    const text = document.createElement('span'), range = document.createElement('input');
    Object.assign(range, { type: 'range', min, max, step });
    const set = (v) => {
      obj[key] = v;
      range.value = v;
      text.textContent = `${label}: ${v}${v === initial ? '' : ` (元 ${initial})`}`;
      row.classList.toggle('changed', v !== initial);
      karts.forEach((k) => k.applyStats());
    };
    range.oninput = () => { set(Number(range.value)); save(); };
    range.onchange = () => range.blur();
    row.append(text, range);
    panel.append(row);
    set(Number.isFinite(saved[name]) ? Math.min(max, Math.max(min, saved[name])) : initial);
    return { name, initial, set, get: () => obj[key] };
  });
  const changed = () => Object.fromEntries(rows.filter((r) => r.get() !== r.initial).map((r) => [r.name, r.get()]));
  function save() { try { localStorage.setItem(KEY, JSON.stringify(changed())); } catch { /* 保存できなくても続行 */ } }

  const button = (label, fn) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => { fn(b); b.blur(); };
    panel.append(b);
  };
  const out = document.createElement('textarea');
  out.readOnly = true;
  out.hidden = true;
  button('変えた値をコピー', async (b) => {
    out.value = JSON.stringify(changed(), null, 1);
    out.hidden = false;
    try { await navigator.clipboard.writeText(out.value); b.textContent = 'コピーしました'; } catch { out.select(); b.textContent = '下の文字をコピーしてください'; }
    setTimeout(() => { b.textContent = '変えた値をコピー'; }, 2000);
  });
  button('全部元に戻す', () => { rows.forEach((r) => r.set(r.initial)); save(); });
  panel.append(out);
  document.body.append(panel);
}
