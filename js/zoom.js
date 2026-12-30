// 画面が拡大されたまま戻らなくなるのを防ぐ。iPhone は「拡大禁止」の指定(viewport の user-scalable=no)を見ないので、
// メニューを2本指で広げられてしまい、レース中は指の操作を全部ゲームが使うため、縮められなくなっていた。
const view = window.visualViewport, page = document.documentElement;
const zoomed = () => (view?.scale || 1) > 1.02;

export function keepScale() {
  const stop = (e) => { if (!zoomed() && e.cancelable) e.preventDefault(); };          // もう拡大されているときは、縮められるように止めない
  for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, stop, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) stop(e); }, { passive: false });
  document.addEventListener('wheel', (e) => { if (e.ctrlKey) stop(e); }, { passive: false });          // パソコンのタッチパッドで広げる操作も
  // 端末の設定などで、それでも拡大されたときは、見えている所の上に戻し方を出す
  const tip = document.createElement('div');
  tip.id = 'zoomTip'; tip.textContent = '2本の指でつまむと、元の大きさに戻ります'; tip.hidden = true;
  document.body.append(tip);
  const check = () => {
    const on = zoomed();
    page.classList.toggle('zoomed', on); tip.hidden = !on;
    if (on) tip.style.transform = `translate(${view.offsetLeft + view.width / 2}px,${view.offsetTop + 8 / view.scale}px) scale(${1 / view.scale}) translate(-50%,0)`;
  };
  view?.addEventListener('resize', check); view?.addEventListener('scroll', check);
  check();
}
