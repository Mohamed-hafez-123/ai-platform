// Minimal service worker: makes the site installable (standalone window, real icon).
// Network-first for the app shell so a new build always wins; cache is only a fallback.
const CACHE = 'mansati-20261210v132';
const ASSETS = ['/1-icon-192.png', '/2-icon-512.png', '/5-favicon-32.png', '/manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // never cache API calls
  if (url.pathname.startsWith('/api/')) return;
  // رقم البناء لازم ييجي من الشبكة دايمًا، وإلا الفحص نفسه بيبقى قديم
  if (url.pathname === '/build.json') return;
  if (req.mode === 'navigate' || /\.(html|js|css)$/.test(url.pathname)) {
    e.respondWith(
      // مبنكاشّش غير الردود السليمة: خطأ 500 أو صفحة خطأ مكانش المفروض تتحفظ وتفضل تخدم نفسها.
      fetch(req).then(r => { if (r && r.ok && r.type === 'basic') { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; })
        .catch(() => caches.match(req))
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(r => { if (r && r.ok && r.type === 'basic') { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; }))
  );
});
