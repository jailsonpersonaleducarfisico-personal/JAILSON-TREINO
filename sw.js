const CACHE = "jailson-treino-v1";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-192-v7.png", "icon-512-v7.png", "icon-maskable-512-v7.png", "apple-touch-icon-v7.png", "logo-preta.jpg", "logo-branca.jpg", "og-image-v7.jpg", "favicon-v7.ico", "favicon-32-v7.png",
"exercicios/flexao.jpg","exercicios/agachamento.jpg","exercicios/afundo.jpg","exercicios/prancha-lateral.jpg","exercicios/abdominal.jpg","exercicios/mergulho-cadeira.jpg","exercicios/panturrilha.jpg","exercicios/ponte.jpg","exercicios/superman.jpg","exercicios/perdigueiro.jpg"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.pathname.endsWith("version.json")) return;
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request).then(m => m || caches.match("index.html"))));
});
