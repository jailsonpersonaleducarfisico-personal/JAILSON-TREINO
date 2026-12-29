const CACHE = "jailson-treino-v13";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-192-v7.png", "icon-512-v7.png", "icon-maskable-512-v7.png", "apple-touch-icon-v7.png", "logo-preta.jpg", "logo-branca.jpg", "og-image-v7.jpg", "favicon-v7.ico", "favicon-32-v7.png", "exercicios/abdominal-real.jpg", "exercicios/abdominal.jpg", "exercicios/afundo-real.jpg", "exercicios/afundo.jpg", "exercicios/agachamento-barra.jpg", "exercicios/agachamento-casa.jpg", "exercicios/agachamento.jpg", "exercicios/barra-fixa.jpg", "exercicios/bike.jpg", "exercicios/crucifixo-crossover.jpg", "exercicios/desenvolvimento.jpg", "exercicios/elevacao-lateral.jpg", "exercicios/esteira.jpg", "exercicios/flexao-real.jpg", "exercicios/flexao.jpg", "exercicios/leg-press.jpg", "exercicios/mergulho-cadeira.jpg", "exercicios/mesa-flexora.jpg", "exercicios/panturrilha-real.jpg", "exercicios/panturrilha.jpg", "exercicios/perdigueiro.jpg", "exercicios/ponte-real.jpg", "exercicios/ponte.jpg", "exercicios/prancha-lateral.jpg", "exercicios/prancha-real.jpg", "exercicios/puxada-alta.jpg", "exercicios/remada-halter.jpg", "exercicios/remo-ergometro.jpg", "exercicios/rosca-halteres.jpg", "exercicios/stiff-terra.jpg", "exercicios/superman.jpg", "exercicios/supino-barra.jpg", "exercicios/supino-halteres.jpg", "exercicios/mergulho-cadeira-real.jpg", "exercicios/prancha-lateral-real.jpg", "exercicios/elevacao-pernas-real.jpg", "exercicios/marcha-lugar.jpg", "exercicios/flexao-pike.jpg", "exercicios/rosca-elastico.jpg", "exercicios/superman-real.jpg", "exercicios/cadeira-extensora.jpg", "exercicios/cadeira-abdutora.jpg", "exercicios/cadeira-adutora.jpg", "exercicios/remada-alta.jpg", "exercicios/encolhimento.jpg", "exercicios/triceps-polia.jpg", "exercicios/triceps-frances.jpg", "exercicios/triceps-coice.jpg", "exercicios/corda-naval.jpg", "exercicios/pular-corda.jpg", "exercicios/rosca-barra.jpg", "exercicios/gif-flexao.gif", "exercicios/gif-agachamento.gif", "exercicios/gif-afundo.gif", "exercicios/gif-abdominal.gif", "exercicios/gif-panturrilha.gif", "exercicios/gif-superman.gif"];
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
