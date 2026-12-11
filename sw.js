// Guarda la app en el teléfono para que abra rápido y funcione sin internet.
const CACHE = "luka-2.79";
const ARCHIVOS = ["./", "index.html", "lang/en.js", "jszip.min.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-192.png", "icon-maskable-512.png", "apple-touch-icon.png", "favicon.ico", "favicon-32.png", "fonts/lexend-latin.woff2", "fonts/lexend-latin-ext.woff2", "fonts/archivo-latin.woff2", "fonts/syncopate-700-mayus.woff2", "licencias/LICENSE-Lucide.txt", "pdfjs/LICENSE", "fonts/OFL-Lexend.txt", "fonts/OFL-Archivo.txt", "fonts/LICENSE-Syncopate.txt"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.hostname === "mindicador.cl") return; // valores siempre frescos
  if (url.origin === location.origin) {
    // Primero internet (para recibir actualizaciones), si no hay conexión usa la copia guardada
    e.respondWith(fetch(e.request).then(r => { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const copia = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); return res; })));
  }
});
