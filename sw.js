/* R4 Pay — service worker da casca (v3).
   Guarda só os arquivos da casca (página, ícones, manifesto) para ela abrir
   rápido. Os DADOS do app (pedidos, anexos, login) NUNCA passam por aqui:
   vêm sempre direto do Google, ao vivo.
   v3: mostra os ALERTAS (notificação push) que o servidor manda pelo
   Firebase, põe o número no ícone e abre o app ao tocar no alerta.
   Para forçar todo mundo a pegar uma casca nova, troque o número abaixo. */
var VERSAO = 'r4pay-casca-v3';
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

/* ===== v3: ALERTAS =====
   O alerta SEMPRE aparece (o iPhone exige isso a cada envio). O texto vem
   do servidor e é genérico, ex.: "🔔 Novo pedido na fila". */
self.addEventListener('push', function (e) {
  var p = {};
  try { p = e.data ? e.data.json() : {}; } catch (x) { try { p = { data: { corpo: e.data.text() } }; } catch (y) {} }
  var n = p.notification || {}, d = p.data || {};
  var titulo = n.title || d.titulo || 'R4 Pay';
  var corpo = n.body || d.corpo || 'Você tem uma novidade no R4 Pay';
  var tag = d.tag || n.tag || 'r4pay';
  var link = d.link || (p.fcmOptions && p.fcmOptions.link) || './';
  var mostrar = self.registration.showNotification(titulo, {
    body: corpo, icon: 'icon-192.png', tag: tag, renotify: true, data: { link: link }
  });
  var numero = (self.navigator && self.navigator.setAppBadge) ? self.navigator.setAppBadge().catch(function () {}) : Promise.resolve();
  e.waitUntil(Promise.all([mostrar, numero]));
});

/* Tocou no alerta: abre (ou traz para a frente) o R4 Pay */
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var alvo = new URL((e.notification.data && e.notification.data.link) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (lista) {
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].url.indexOf(self.registration.scope) === 0 && 'focus' in lista[i]) return lista[i].focus();
    }
    return self.clients.openWindow ? self.clients.openWindow(alvo) : null;
  }));
});
