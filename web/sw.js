// 새 버전을 먼저 받고, 인터넷이 없으면 저장해 둔 화면을 엽니다.
const NAME = 'light-remote', FILES = ['./', 'crypto.js', 'mesh.js', 'brands.js', 'engine.js', 'plan.js', 'cloud.js', 'days.js', 'shoot.js', 'sim.js', 'hub.js', 'bridge.js', 'care.js', 'report.js', 'room.js', 'keys.js', 'ui.js'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin || /\/version\.json$/.test(e.request.url)) return; // 버전 번호는 저장해 둔 옛 값을 쓰면 안 됩니다
  const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(NAME).then(c => c.put(e.request, k)); } return r; });
  e.respondWith(Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || net)));
});
