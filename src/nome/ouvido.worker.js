// Linha separada que ouve a palavra "Kolbi" com o sherpa-onnx (Apache 2.0) e um modelo pequeno de fonemas.
// O modelo é de chinês e inglês: PALAVRAS traz os jeitos como ele escreve o "Kolbi" falado por brasileiro.
/* global importScripts, createKws */
const juntar = (inicios, meios, fins) => inicios.flatMap((i) => meios.flatMap((m) => fins.map((f) => `${i} ${m} ${f}`)));
const PALAVRAS = [
  ...juntar(['k', 'g'], 'ào ǎo āo áo ao ǒu òu ōu óu ou ǒng òng ōng óng ong ù ǔ ū ú u'.split(' '), 'ǐ ì ī í i'.split(' ').map((v) => `b ${v}`)),
  ...juntar(['K', 'G'], 'OW0 OW1 OW2 AO0 AO1 AO2 AA1 AW1 AW0'.split(' '), ['IY0', 'IY1', 'IY2'].flatMap((v) => [`B ${v}`, `L B ${v}`])),
];
const EXIGENCIA = 0.05; // baixa: com motor ligado ele ainda ouve, e chamado à toa só abre a linha em silêncio

let kws = null;
let fluxo = null;

self.Module = {
  locateFile: (arquivo) => new URL(`./${arquivo}`, self.location.href).href,
  print() {},
  printErr() {},
  onAbort() { self.postMessage('falhou'); },
  onRuntimeInitialized() {
    try {
      kws = createKws(self.Module, {
        featConfig: { samplingRate: 16000, featureDim: 80 },
        modelConfig: {
          transducer: { encoder: './encoder.onnx', decoder: './decoder.onnx', joiner: './joiner.onnx' },
          tokens: './tokens.txt', provider: 'cpu', numThreads: 1, debug: 0,
        },
        maxActivePaths: 4, numTrailingBlanks: 1, keywordsScore: 1, keywordsThreshold: EXIGENCIA,
        keywords: PALAVRAS.map((p) => `${p} @kolbi`).join('\n'),
      });
      fluxo = kws.createStream();
      self.postMessage('pronto');
    } catch { self.postMessage('falhou'); }
  },
};

self.onmessage = ({ data }) => {
  if (!fluxo) return;
  if (data === 'zerar') { fluxo.free(); fluxo = kws.createStream(); return; }
  fluxo.acceptWaveform(16000, Float32Array.from(data, (v) => v / 32768));
  while (kws.isReady(fluxo)) {
    kws.decode(fluxo);
    if (kws.getResult(fluxo).keyword) { kws.reset(fluxo); self.postMessage('kolbi'); }
  }
};

importScripts('./sherpa-onnx-kws.js', './sherpa-onnx-wasm-kws-main.js');
