// Deliberately cache no private cards, answers, sessions, or API responses.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
// Keep the offline page public. Pending edits stay in the Library's local storage.
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.mode !== 'navigate' || url.origin !== self.location.origin || !['/remember/', '/remember/library', '/remember/library.html', '/remember/inbox', '/remember/inbox.html'].includes(url.pathname)) return;
  event.respondWith(fetch(request).catch(() => new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <title>Sunshine Cards is offline</title>
    <style>
      body { max-width:34rem; margin:12vh auto; padding:0 24px; font:16px/1.6 system-ui,sans-serif; }
      h1 { font:normal 2rem Georgia,serif; }
    </style>
    <main><h1>Sunshine Cards is offline</h1>
    <p>When your connection returns, this page will reload and sync any edits saved on this device.</p>
    <p><a href="/remember/">Try again</a></p></main>
    <script>addEventListener('online', () => location.reload());</script></html>`,
    {headers:{'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store'}},
  )));
});
self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data?.json() || {}; } catch {}
  event.waitUntil(self.registration.showNotification(payload.title || 'Time for a little practice', {
    body:payload.body || 'Your cards are ready to review.', icon:'/remember/icon-192.png?v=2', badge:'/remember/icon-192.png?v=2',
    tag:'cards-reminder', data:{ url:'/remember/' },
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type:'window', includeUncontrolled:true });
    const existing = windows.find(w=>new URL(w.url).origin === self.location.origin && new URL(w.url).pathname.startsWith('/remember/'));
    if (existing) return existing.focus();
    return self.clients.openWindow('/remember/');
  })());
});
