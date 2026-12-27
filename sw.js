// アプリとして入れたときの裏方。一度読んだファイルを端末に残し、電波がないときはそれで動かす。
// つながっているときは必ず新しいファイルを使う。古い物を先に出すと、更新の途中で新旧が混ざって壊れるため。
const STORE = 'polygonkart-1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('polygonkart-') && k !== STORE) await caches.delete(k);
  await self.clients.claim();
})()));

const mark = (r) => r.headers.get('etag') || r.headers.get('last-modified');

self.addEventListener('fetch', (e) => {
  const q = e.request, url = new URL(q.url);
  if (q.method !== 'GET' || url.origin !== location.origin || q.headers.has('range')) return;
  const key = url.origin + url.pathname;                                   // ?room= などが付いていても、同じファイル
  e.respondWith((async () => {
    let res;
    try { res = await fetch(q); } catch (err) {
      const old = await (await caches.open(STORE)).match(key);
      if (old) return old;
      throw err;
    }
    if (res.status === 200 && res.type === 'basic') {
      const copy = res.clone();
      e.waitUntil((async () => {
        const store = await caches.open(STORE), old = await store.match(key), now = mark(copy);
        if (old && now && mark(old) === now) { await copy.body?.cancel(); return; }      // 変わっていなければ、書き直さない
        await store.put(key, copy);
      })().catch(() => {}));                                               // 端末の空きがなくても、遊ぶのには困らない
    }
    return res;
  })());
});
