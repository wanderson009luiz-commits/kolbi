// Service worker do Kolbi: guarda o app no aparelho e abre sem internet.
// O endereço é dividido com outros apps: o activate só apaga caches kolbi-* e o fetch só olha o próprio.
// Toda publicação sobe VERSAO aqui e em src/versao.js; sem isso, o A54 continua com o cache velho.
const VERSAO = '0.7.3';
const CACHE = `kolbi-${VERSAO}`;
// O ouvido do nome tem 19 MB e quase nunca muda: fica guardado à parte, baixado no primeiro uso, e atravessa as versões.
// Trocou algum destes arquivos? Suba o número.
const CACHE_PESADO = 'kolbi-ouvido-1';
const PESADOS = [
  './src/nome/LICENCA-sherpa-onnx.txt',
  './src/nome/sherpa-onnx-kws.js',
  './src/nome/sherpa-onnx-wasm-kws-main.data',
  './src/nome/sherpa-onnx-wasm-kws-main.js',
  './src/nome/sherpa-onnx-wasm-kws-main.wasm',
].map((a) => new URL(a, self.location.href).href);
const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './src/main.js',
  './src/versao.js',
  './src/atualizar.js',
  './src/base/carros.js',
  './src/base/consulta.js',
  './src/base/fichas.js',
  './src/base/oficina.js',
  './src/cabeca/carro.js',
  './src/cabeca/conversa.js',
  './src/cabeca/falas.js',
  './src/cabeca/papo.js',
  './src/cabeca/perguntas.js',
  './src/cabeca/protocolo.js',
  './src/cabeca/texto.js',
  './src/cerebro/atendente.js',
  './src/cerebro/humor.js',
  './src/nome/ouvido.worker.js',
  './src/olhos/desenho.js',
  './src/olhos/expressoes.js',
  './src/olhos/forma.js',
  './src/olhos/motor.js',
  './src/som/bipes.js',
  './src/vivo/altofalante.js',
  './src/vivo/aparelho.js',
  './src/vivo/aprendiz.js',
  './src/vivo/cabeca.js',
  './src/vivo/camera.js',
  './src/vivo/captura.worklet.js',
  './src/vivo/corpo.js',
  './src/vivo/cronometro.js',
  './src/vivo/daqui.js',
  './src/vivo/detector.js',
  './src/vivo/diario.js',
  './src/vivo/evolucao.js',
  './src/vivo/ferramentas.js',
  './src/vivo/instrucao.js',
  './src/vivo/local.js',
  './src/vivo/memoria.js',
  './src/vivo/microfone.js',
  './src/vivo/montar.js',
  './src/vivo/nome.js',
  './src/vivo/nomes.js',
  './src/vivo/pcm.js',
  './src/vivo/reflexo.js',
  './src/vivo/reserva.js',
  './src/vivo/servidor.js',
  './src/vivo/sessao.js',
  './src/vivo/vigia.js',
  './src/vivo/vivo.js',
  './src/voz/extenso.js',
  './src/voz/falar.js',
  './src/voz/ouvir.js',
  './src/tipos.js',
  './src/tela/acordar.js',
  './src/tela/cartao.js',
  './src/tela/legenda.js',
  './src/tela/mostrador.js',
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
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('kolbi-') && n !== CACHE && n !== CACHE_PESADO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

async function pesado(pedido) {
  const cache = await caches.open(CACHE_PESADO);
  const guardado = await cache.match(pedido.url);
  if (guardado) return guardado;
  const resposta = await fetch(pedido);
  if (resposta.status === 200) await cache.put(pedido.url, resposta.clone());
  return resposta;
}

self.addEventListener('fetch', (evento) => {
  if (evento.request.method !== 'GET') return;
  if (PESADOS.includes(evento.request.url)) { evento.respondWith(pesado(evento.request)); return; }
  evento.respondWith(
    caches.open(CACHE).then((cache) => cache.match(evento.request, { ignoreSearch: true })).then((guardado) => guardado || fetch(evento.request)),
  );
});
