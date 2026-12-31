// Guarda Luka en el teléfono: abre siempre desde la copia guardada, rápido y también con mala señal o sin internet.
// Una versión nueva se descarga completa aparte; entra cuando la persona toca «Actualizar» o al cerrar y volver a abrir la app.
const VERSION = "2.96", CACHE = "luka-" + VERSION;
// Lo que se baja la primera vez que se usa y queda guardado entre versiones: el lector de PDF y el de capturas
const APARTE = { "pdfjs/": "luka-pdfjs-1", "lector/": "luka-lector-1" }, COMPARTIDO = "luka-compartido";
const CAMBIAN = ["index.html", "lang/en.js", "manifest.webmanifest"]; // cambian con cada versión
const FIJOS = ["jszip.min.js", "icon-192.png", "icon-512.png", "icon-maskable-192.png", "icon-maskable-512.png", "apple-touch-icon.png", "favicon.ico", "favicon-32.png", "fonts/lexend-latin.woff2", "fonts/lexend-latin-ext.woff2", "fonts/archivo-latin.woff2", "fonts/syncopate-700-mayus.woff2", "licencias/LICENSE-Lucide.txt", "pdfjs/LICENSE", "lector/LICENSE.txt", "fonts/OFL-Lexend.txt", "fonts/OFL-Archivo.txt", "fonts/LICENSE-Syncopate.txt"];

async function instalar() {
  const c = await caches.open(CACHE);
  const traer = async (archivo, pedido, modo) => {
    const r = await fetch(pedido, { cache: modo });
    if (!r.ok) throw new Error(archivo + " " + r.status);
    await c.put(archivo, r);
  };
  await Promise.all([...CAMBIAN.map(a => traer(a, a + "?v=" + VERSION, "reload")), ...FIJOS.map(a => traer(a, a, "no-cache"))]);
  // Si el servidor todavía entrega el index.html anterior, no se instala: el navegador vuelve a intentarlo la próxima vez
  const pagina = await (await c.match("index.html")).text();
  if (!pagina.includes('APP_VERSION="' + VERSION + '"')) { await caches.delete(CACHE); throw new Error("index.html es de otra versión"); }
}
self.addEventListener("install", e => e.waitUntil(instalar()));
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => ![CACHE, COMPARTIDO, ...Object.values(APARTE)].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", e => {
  if (e.data === "version") e.ports[0].postMessage(VERSION);
  if (e.data === "entrar") self.skipWaiting();
});
// «Compartir» manda las capturas o el video en un POST: quedan aparte y la app los toma al abrir (index.html, tomarCompartidos)
async function recibir(pedido) {
  try {
    const archivos = (await pedido.formData()).getAll("archivos").filter(a => a.size);
    await caches.delete(COMPARTIDO);
    const c = await caches.open(COMPARTIDO);
    for (const [i, a] of archivos.entries()) await c.put("compartido-" + i, new Response(a, { headers: { "Content-Type": a.type } }));
  } catch (error) { console.error(error); } // la app dice que no llegó nada
  return Response.redirect("./?accion=capturas", 303);
}
self.addEventListener("fetch", e => {
  const pedido = e.request, url = new URL(pedido.url);
  if (pedido.method === "POST" && url.origin === location.origin && url.searchParams.get("accion") === "capturas") { e.respondWith(recibir(pedido)); return; }
  // Los valores de las monedas, Dropbox y el script de Gmail van siempre por internet
  if (pedido.method !== "GET" || url.origin !== location.origin) return;
  const raiz = new URL(self.registration.scope).pathname, abre = pedido.mode === "navigate" && (url.pathname === raiz || url.pathname === raiz + "index.html");
  e.respondWith((async () => {
    const carpeta = Object.keys(APARTE).find(k => url.pathname.startsWith(raiz + k)), que = abre ? "index.html" : pedido;
    const guardado = await caches.match(que, { cacheName: CACHE, ignoreSearch: true }) || carpeta && await caches.match(que, { cacheName: APARTE[carpeta] });
    if (guardado) return guardado;
    const r = await fetch(pedido);
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(carpeta ? APARTE[carpeta] : CACHE).then(c => c.put(pedido, copia))); }
    return r;
  })());
});
