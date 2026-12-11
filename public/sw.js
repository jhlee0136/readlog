// 휴대폰 푸시 알림만 맡는다 (파일 저장·오프라인 기능은 없다)
self.addEventListener('push', (e) => {
  let d = {};
  try {
    d = e.data.json();
  } catch {
    // 내용이 없어도 알림은 보여야 한다
  }
  e.waitUntil(self.registration.showNotification(d.title || '읽은 책장', { body: d.body || '새 소식이 있어요.', icon: 'icon-192.png' }));
});

// 알림을 누르면 열려 있는 앱으로, 없으면 새로 연다
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => (list[0] ? list[0].focus() : self.clients.openWindow('./'))),
  );
});
