// ブラウザのメニューからダウンロード(ホーム画面に追加)できるようにする裏方。画面には何も出さない。
export function allowInstall() {
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch((e) => console.warn('ダウンロードの準備ができませんでした', e));
}
