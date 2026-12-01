self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  if (!event.request.mode || event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sổ Chi</title><body style="font:1rem system-ui;background:#f7f8f4;color:#164a37;padding:2rem"><h1>Bạn đang ngoại tuyến</h1><p>Kết nối mạng để mở Sổ Chi và đồng bộ khoản chi.</p><a href="/">Thử lại</a></body></html>',
    { headers: { 'content-type': 'text/html; charset=utf-8' } }
  )));
});
