// スマホで、ブラウザの上の帯を隠して全画面にする。押したときにしか始められない決まりなので、画面を押したときに頼む。
// iPhone の Safari は、この方法に対応していないことがある。そのときは何も起きない(ホーム画面に追加すれば全画面になる)。

// LINE や Instagram などのアプリの中で開いた画面。全画面にすると表示が乱れることがあるので、使わない
const inApp = /\bLine\/|FBAN|FBAV|Instagram|Twitter|; wv\)/i.test(navigator.userAgent);

export function autoFullscreen() {
  const page = document.documentElement;
  if (inApp || !page.requestFullscreen || !matchMedia('(pointer: coarse)').matches) return;
  addEventListener('click', (e) => {
    if (document.fullscreenElement || matchMedia('(display-mode: fullscreen)').matches) return;
    if (e.target.closest?.('#touch, input, label, .invite')) return;          // 走っている間、文字を入れる間、リンクを送るときは、じゃまをしない
    page.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  });
}
