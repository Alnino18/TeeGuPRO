const CACHE = 'salat-v34';
const ASSETS = [
  './',
  './admin/index.html',
  './admin/app.js',
  './admin/manifest.json',
  './agent/index.html',
  './agent/agent.js',
  './agent/manifest.json',
  './courier/index.html',
  './courier/courier.js',
  './courier/manifest.json',
  './client.html',
  './client.js',
  './style.css',
  './admin/app-icon.png',
  './agent/agent-icon.png',
  './courier/courier-icon.png',
  './icon192.png',
  './icon512.png'
];

const CDN_ASSETS = [
  'https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore-compat.js',
  'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth-compat.js',
  'https://telegram.org/js/telegram-web-app.js'
];

const CDN_ORIGINS = new Set([
  'https://www.gstatic.com',
  'https://telegram.org',
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com'
]);

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => {
      const allToCache = [...ASSETS, ...CDN_ASSETS];
      return Promise.all(
        allToCache.map(asset => {
          const isExternal = /^https?:\/\//i.test(asset);
          return c.add(asset).catch(() => {
            if (!isExternal) return;
            return fetch(new Request(asset, { mode: 'no-cors' }))
              .then(res => (res ? c.put(asset, res) : undefined))
              .catch(err => console.log('Cache fail for', asset, err));
          });
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

function getNavigationFallback(urlStr) {
  try {
    const reqPath = new URL(urlStr).pathname.toLowerCase();
    const scopePath = (self.registration && self.registration.scope)
      ? new URL(self.registration.scope).pathname.toLowerCase()
      : '/';
    const relPath = reqPath.startsWith(scopePath) ? reqPath.slice(scopePath.length) : reqPath.replace(/^\/+/, '');
    if (relPath.startsWith('admin')) return './admin/index.html';
    if (relPath.startsWith('agent')) return './agent/index.html';
    if (relPath.startsWith('courier')) return './courier/index.html';
    if (relPath.startsWith('client')) return './client.html';
  } catch (e) {
    const url = String(urlStr || '').toLowerCase();
    if (url.includes('/admin/')) return './admin/index.html';
    if (url.includes('/agent/')) return './agent/index.html';
    if (url.includes('/courier/')) return './courier/index.html';
    if (url.includes('client.html')) return './client.html';
  }
  return './';
}

function offlineFallbackResponse() {
  return new Response('Offline — internet ulanishi yo\'q', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = e.request.url || '';
  if (!url.startsWith('http')) return;

  // Do not intercept or cache volatile streaming or Firestore/Auth/AI/Telegram/Maps API calls
  if (url.includes('firestore.googleapis.com') ||
      url.includes('identitytoolkit.googleapis.com') ||
      url.includes('securetoken.googleapis.com') ||
      url.includes('generativelanguage.googleapis.com') ||
      url.includes('api.telegram.org') ||
      url.includes('yandex.ru') ||
      url.includes('yandex.net')) {
    return;
  }

  let reqUrl;
  try {
    reqUrl = new URL(url);
  } catch (err) {
    return;
  }
  const isSameOrigin = reqUrl.origin === self.location.origin;
  const isTrustedCdn = CDN_ORIGINS.has(reqUrl.origin);
  const normalizedKey = isSameOrigin ? `${reqUrl.origin}${reqUrl.pathname}` : e.request;

  // 1. Navigation requests (HTML pages) — Network-First with cache fallback
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then(res => {
          if (res && res.status === 200 && !res.redirected) {
            const copy = res.clone();
            caches.open(CACHE).then(cache => cache.put(normalizedKey, copy));
          }
          return res;
        })
        .catch(async () => {
          const match = await caches.match(e.request, { ignoreSearch: true });
          if (match) return match;
          const fallbackPath = getNavigationFallback(url);
          return (await caches.match(fallbackPath, { ignoreSearch: true })) ||
                 (await caches.match('./')) ||
                 offlineFallbackResponse();
        })
    );
    return;
  }

  // 2. Same-origin app code (JS/CSS/JSON/HTML): Network-First so updates apply immediately
  if (isSameOrigin && /\.(js|css|json|html)$/i.test(reqUrl.pathname)) {
    e.respondWith(
      fetch(e.request)
        .then(networkResponse => {
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
            const copy = networkResponse.clone();
            caches.open(CACHE).then(cache => cache.put(normalizedKey, copy));
          }
          return networkResponse;
        })
        .catch(async () => {
          return (await caches.match(e.request, { ignoreSearch: true })) ||
                 (await caches.match(normalizedKey)) ||
                 offlineFallbackResponse();
        })
    );
    return;
  }

  // 3. Images and CDN assets: Cache-first / Stale-While-Revalidate with runtime cache
  e.respondWith(
    caches.match(e.request, isSameOrigin ? { ignoreSearch: true } : undefined).then(cached => {
      const fetchPromise = fetch(e.request).then(networkResponse => {
        const cacheableBasicOrCors = networkResponse && networkResponse.status === 200 && (networkResponse.type === 'basic' || networkResponse.type === 'cors');
        const cacheableOpaque = networkResponse && networkResponse.type === 'opaque' && isTrustedCdn;
        if (cacheableBasicOrCors || cacheableOpaque) {
          const copy = networkResponse.clone();
          return caches.open(CACHE).then(cache => cache.put(normalizedKey, copy)).then(() => networkResponse);
        }
        return networkResponse;
      }).catch(err => {
        if (cached) return cached;
        return offlineFallbackResponse();
      });

      if (cached && typeof e.waitUntil === 'function') {
        e.waitUntil(fetchPromise.catch(() => {}));
      }
      return cached || fetchPromise;
    })
  );
});
