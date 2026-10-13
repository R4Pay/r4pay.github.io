/* R4 Pay — service worker da casca.
   Guarda só os arquivos da casca (página, ícones, manifesto) para ela abrir
   rápido. Os DADOS do app (pedidos, anexos, login) NUNCA passam por aqui:
   vêm sempre direto do Google, ao vivo.
   Para forçar todo mundo a pegar uma casca nova, troque o número abaixo. */
var VERSAO = 'r4pay-casca-v2';
var ARQUIVOS = ['./', 'index.html', 'manifest.json', 'favicon.png', 'apple-touch-icon.png',
                'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSAO).then(function (c) { return c.addAll(ARQUIVOS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (nomes) {
    return Promise.all(nomes.filter(function (n) { return n !== VERSAO; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

/* Só responde pelos arquivos da própria casca. Tenta a rede primeiro (pega
   atualizações) e usa a cópia guardada se estiver sem internet. Tudo o que
   for de outro endereço (Google) segue direto, sem interferência. */
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(function (resp) {
      var copia = resp.clone();
      caches.open(VERSAO).then(function (c) { c.put(req, copia); });
      return resp;
    }).catch(function () {
      return caches.match(req).then(function (r) { return r || caches.match('index.html'); });
    })
  );
});
