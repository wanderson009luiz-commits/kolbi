// Service worker do Kolbi: guarda o app no aparelho e abre sem internet.
// O endereço é dividido com outros apps: o activate só apaga caches kolbi-* e o fetch só olha o próprio.
// Toda publicação sobe VERSAO aqui e em src/versao.js; sem isso, o A54 continua com o cache velho.
const VERSAO = '0.3.0';
const CACHE = `kolbi-${VERSAO}`;
const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './src/main.js',
  './src/versao.js',
  './src/atualizar.js',
  './src/base/carros.js',
  './src/base/consulta.js',
  './src/cabeca/carro.js',
  './src/cabeca/conversa.js',
  './src/cabeca/falas.js',
  './src/cabeca/papo.js',
  './src/cabeca/perguntas.js',
  './src/cabeca/protocolo.js',
  './src/cabeca/texto.js',
  './src/cerebro/atendente.js',
  './src/cerebro/humor.js',
  './src/olhos/desenho.js',
  './src/olhos/expressoes.js',
  './src/olhos/forma.js',
  './src/olhos/motor.js',
  './src/som/bipes.js',
  './src/vivo/altofalante.js',
  './src/vivo/aparelho.js',
  './src/vivo/camera.js',
  './src/vivo/captura.worklet.js',
  './src/vivo/detector.js',
  './src/vivo/ferramentas.js',
  './src/vivo/instrucao.js',
  './src/vivo/memoria.js',
  './src/vivo/microfone.js',
  './src/vivo/montar.js',
  './src/vivo/pcm.js',
  './src/vivo/servidor.js',
  './src/vivo/sessao.js',
  './src/vivo/vigia.js',
  './src/vivo/vivo.js',
  './src/voz/falar.js',
  './src/voz/ouvir.js',
  './src/tipos.js',
  './src/tela/acordar.js',
  './src/tela/cartao.js',
  './src/tela/legenda.js',
  './src/tela/painel.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('kolbi-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  if (evento.request.method !== 'GET') return;
  evento.respondWith(
    caches.open(CACHE).then((cache) => cache.match(evento.request, { ignoreSearch: true })).then((guardado) => guardado || fetch(evento.request)),
  );
});
