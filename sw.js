const CACHE_NAME = 'calis-static-v1';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const baseUrl = new URL('./', self.registration.scope);
    const cache = await caches.open(CACHE_NAME);
    const response = await fetch(baseUrl.href, { cache: 'reload' });
    if (response.ok) {
      await cache.put(baseUrl.href, response.clone());
      const html = await response.text();
      const assets = [...html.matchAll(/(?:href|src)=["']([^"']+\.(?:css|js)(?:\?[^"']*)?)["']/g)]
        .map(match => new URL(match[1], baseUrl))
        .filter(url => url.origin === self.location.origin && url.href.startsWith(self.registration.scope));
      await Promise.allSettled(assets.map(url => cache.add(url.href)));
    }
    await Promise.allSettled([
      cache.add(new URL('static/icon-192.png', baseUrl).href),
      cache.add(new URL('static/icon-512.png', baseUrl).href),
    ]);
    await cache.add(new URL('manifest.webmanifest', baseUrl).href).catch(() => {});
  })());
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('calis-static-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(new URL('./', self.registration.scope).href, response.clone());
        return response;
      } catch {
        return (await cache.match(request)) || (await cache.match(new URL('./', self.registration.scope).href));
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  })());
});

