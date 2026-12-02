/* EMIS ONLINE ACADEMY service worker: phone notifications, and a small offline copy of the app shell. */
const CACHE = 'emis-shell-v2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
/* Network first, so updates always arrive; the saved copy is used only when the phone is offline. */
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(r);
      if (res && res.ok && res.type === 'basic') { const c = await caches.open(CACHE); c.put(r, res.clone()).catch(() => { }); }
      return res;
    } catch (err) {
      const hit = await caches.match(r, { ignoreSearch: true });
      if (hit) return hit;
      if (r.mode === 'navigate') { const home = await caches.match('index.html', { ignoreSearch: true }); if (home) return home; }
      return new Response('You are offline. Reconnect and try again.', { status: 503, headers: { 'Content-Type': 'text/plain' } });
    }
  })());
});
self.addEventListener('push', e => e.waitUntil((async () => {
  let items = [];
  try {
    const sub = await self.registration.pushManager.getSubscription();
    if (sub) { const r = await fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'pending', endpoint: sub.endpoint }) }); const j = await r.json(); items = (j && j.items) || []; }
  } catch (err) { }
  if (!items.length) items = [{ title: 'EMIS ONLINE ACADEMY', body: 'You have a new notification.', url: 'dashboard.html' }];
  for (const it of items.slice(0, 6)) await self.registration.showNotification(it.title || 'EMIS ONLINE ACADEMY', { body: it.body || '', icon: 'icon-192.png', badge: 'badge-96.png', tag: 'emis-' + (it.url || '') + '-' + Date.now(), data: { url: it.url || 'dashboard.html' } });
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = new URL((e.notification.data && e.notification.data.url) || 'dashboard.html', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { for (const c of cs) { if ('focus' in c) { c.navigate && c.navigate(url); return c.focus(); } } return self.clients.openWindow(url); }));
});
