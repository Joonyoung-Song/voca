// 인터넷 없이도 열리도록 앱 파일을 보관하고, 연결되면 뒤에서 새 버전을 받아 둔다.
// 단어는 여기가 아니라 index.html의 localStorage에 저장된다.
const CACHE = 'vocab-app-v2';
const FILES = ['index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'words.txt'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map(f => new Request(f, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // 같은 주소(계정.github.io)를 쓰는 다른 프로젝트의 캐시는 건드리지 않는다
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith('vocab-app-') && n !== CACHE).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const page = request.mode === 'navigate';
  const key = page ? 'index.html' : request;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(key, {ignoreSearch: true});
    const old = page && saved && saved.clone();   // 화면에 내주기 전에 비교용으로 복사해 둔다
    const fresh = (async () => {
      const response = await fetch(page ? 'index.html' : request, {cache: 'no-cache'});
      if (response.ok && !response.redirected) {
        const changed = old && await old.text() !== await response.clone().text();
        await cache.put(key, response.clone());
        if (changed) {
          await new Promise(done => setTimeout(done, 1200));   // 화면이 다 열린 뒤에 알린다
          for (const c of await self.clients.matchAll({type: 'window'})) c.postMessage('updated');
        }
      }
      return response;
    })();
    if (!saved) return fresh;
    event.waitUntil(fresh.catch(() => {}));
    return saved;
  })());
});
