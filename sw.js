// gymSis · service worker (permite usar la app sin conexión)
const CACHE = 'gymsis-1.3';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== 'gymsis-share').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  // Android: PDF de receta compartido desde otra app (WhatsApp...) hacia gymSis
  if (req.method === 'POST' && url.pathname.endsWith('/compartir')) {
    e.respondWith((async () => {
      try { const fd = await req.formData(); const f = fd.get('file');
        if (f) { const c = await caches.open('gymsis-share'); await c.put('./shared-file', new Response(f, {headers:{'Content-Type':'application/pdf'}})); }
      } catch (err) {}
      return Response.redirect('./#compartido', 303);
    })());
    return;
  }
  if (req.method !== 'GET') return;
  // Google (inicio de sesión y Drive): siempre por internet
  if (url.hostname.endsWith('googleapis.com') || url.hostname === 'accounts.google.com') return;
  // Páginas de la app: primero internet (para coger actualizaciones), si no hay, la copia guardada
  if (req.mode === 'navigate' || (url.origin === location.origin && url.pathname.endsWith('.html'))) {
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(req, c)); return r; })
      .catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
    return;
  }
  // Resto (iconos, letras, imágenes): primero la copia guardada
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r && (r.ok || r.type === 'opaque')) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(req, c)); }
    return r;
  })));
});
