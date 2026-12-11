// 휴대폰 푸시 알림만 맡는다 (파일 저장·오프라인 기능은 없다)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// 앱 아이콘의 숫자. 앱이 열려 있을 때 실제 개수를 적어 두고(src/badge.ts), 닫혀 있을 때는 여기서 하나씩 더한다
async function addBadge() {
  const cache = await caches.open('badge');
  const old = await cache.match('/__badge');
  const n = (old ? Number(await old.text()) || 0 : 0) + 1;
  await cache.put('/__badge', new Response(String(n)));
  await self.navigator.setAppBadge?.(n);
}

self.addEventListener('push', (e) => {
  let d = {};
  try {
    d = e.data.json();
  } catch {
    // 내용이 없어도 알림은 보여야 한다
  }
  e.waitUntil(
    Promise.all([
      self.registration.showNotification(d.title || '읽은 책장', { body: d.body || '새 소식이 있어요.', icon: 'icon-192.png' }),
      addBadge().catch(() => {}),
      // 열려 있는 앱은 바로 다시 읽게
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => list.forEach((c) => c.postMessage('push'))),
    ]),
  );
});

// 알림을 누르면 열려 있는 앱으로, 없으면 새로 연다
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => (list[0] ? list[0].focus() : self.clients.openWindow('./'))),
  );
});
