// 読み込み画面。start で全体の段数を決め、1つ終わるごとに tick で進める。
const $ = (id) => document.getElementById(id);
const TIPS = [
  'カウントの「2」が出た直後からアクセルを押すと、ロケットスタート!',
  'ドリフトをため続けると、火花が青からオレンジに変わって加速がのびる',
  'コインは10枚まで。1枚ごとに少しずつ速くなる',
  'アイテムを構えると、後ろからの攻撃を1回防げる',
  'アイテムを構えたまま下(S)を押して離すと、後ろへ使える',
  'スマホでは、アイテムを上へなぞると前、下へなぞると後ろへ使える',
  'スマホでは「かまえる」を押すと、指を離しても構えたままになる',
  'ルーレットが回って1秒たったら、アイテムボタンで早く止められる',
  'コースから落ちても、着地の瞬間にアクセルを押すと加速して復帰!',
  'トリプルこうらが3つ回っている間は、どの向きの攻撃も防げる',
  'Mを押している間、後ろが見える。うしろの車をチェック!',
  '前の車の真後ろにつくと、スリップストリームで加速',
  'ジャンプ台から飛び出すときにジャンプ!着地で加速する',
  '小さくなっているときに踏まれると、ペタンコになる',
  '草の上は遅くなる。オフロードに強いマシンなら少しへっちゃら',
];
let total = 1, count = 0, from = 0.2, tip = Math.floor(Math.random() * TIPS.length);

function draw() {
  const p = Math.min(1, from + (1 - from) * (count / total));
  $('loading').style.setProperty('--p', p.toFixed(3));
  $('loadText').textContent = `${Math.round(p * 100)}%`;
}
/** 画面を描く間だけ待つ。重い処理の前に呼ぶと、ゲージが先に進む */
const paint = () => Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), new Promise((r) => setTimeout(r, 120))]);

export const loading = {
  start(steps, { title = '', car = null, photo = '' } = {}) {
    from = $('loading').classList.contains('real') ? 0 : 0.2;      // 起動時は、プログラム本体の分がもう終わっている
    total = steps; count = 0;
    $('loadTitle').textContent = title;
    $('loadTip').textContent = TIPS[tip++ % TIPS.length];
    if (car) $('loadCar').src = `models/thumbs/${car}.webp`;
    if (photo) $('loading').style.setProperty('--photo', `url(${new URL(photo, document.baseURI)})`);
    $('loading').classList.toggle('photo', !!photo);
    $('loading').classList.add('real');
    $('loading').classList.remove('done');
    draw();
  },
  tick(n = 1) { count += n; draw(); return paint(); },
  /** 読み終わった後に、一度押してもらう */
  ask(text) { count = total; draw(); $('loadTip').textContent = text; $('loading').classList.add('ask'); },
  finish() { count = total; draw(); $('loading').classList.remove('ask'); $('loading').classList.add('done'); },
};
