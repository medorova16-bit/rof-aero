```javascript
/* اسندني (Asnidni) — Service Worker للعمل بدون إنترنت على استضافة HTTPS */
const CACHE_NAME = "asnidni-accessibility-v9.1";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./privacy.html",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = req.url;
  // لا تخزّن طلبات الخرائط الحية أو Overpass أو Nominatim لتبقى البيانات حديثة
  if (
    url.includes("overpass-api.de") ||
    url.includes("openstreetmap.org") ||
    url.includes("nominatim.openstreetmap.org")
  ) {
    event.respondWith(fetch(req).catch(() => caches.match(req)));
    return;
  }

  // استراتيجية Network-First لملفات HTML عشان التحديثات توصل فوراً مع دعم الأوفلاين
  if (req.mode === "navigate" || url.endsWith("/index.html") || url.endsWith("/privacy.html")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((c) => c || caches.match("./index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => cached);
    })
  );
});
