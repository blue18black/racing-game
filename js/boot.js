// プログラム本体が届くまでの分(20%まで)。その先は js/loading.js が進める
(() => {
  const box = document.getElementById('loading'), text = document.getElementById('loadText'), files = 60;
  let n = 0;
  for (const img of document.querySelectorAll('#key img')) { const on = () => img.classList.add('on'); if (img.complete && img.naturalWidth) on(); else img.addEventListener('load', on); }          // タイトルの絵は、届いたものから出す
  new PerformanceObserver((list, self) => {
    if (box.classList.contains('real')) { self.disconnect(); return; }
    for (const e of list.getEntries()) if (/\.js(\?|$)/.test(e.name)) n++;
    const p = Math.min(0.2, (n / files) * 0.2);
    box.style.setProperty('--p', p); text.textContent = `${Math.round(p * 100)}%`;
  }).observe({ type: 'resource', buffered: true });
  // 本体が起動できなかったら、止まったままにせず知らせる
  addEventListener('error', (e) => {
    if (box.classList.contains('real') || (e.target !== window && e.target.tagName !== 'SCRIPT')) return;
    const file = location.protocol === 'file:';
    document.getElementById('loadTitle').textContent = file ? 'この開き方では遊べません' : '読み込みに失敗しました';
    document.getElementById('loadTip').textContent = file ? 'ファイルを直接開いています。serve.py を動かして、http://localhost:8000/ を開いてください' : 'Ctrl + Shift + R(スマホは再読み込み)で、もう一度読み込んでください';
  }, true);
})();
