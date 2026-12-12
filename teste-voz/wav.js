// Ajudantes de áudio: reamostragem, WAV PCM 16 bits mono e base64.
// Sem API só de Node: roda no navegador e no Node 20.

/** Corte do filtro em fração da taxa de saída: 7,5 kHz para saída de 16 kHz, logo abaixo da metade (8 kHz). */
const CORTE = 7500 / 16000;
/** Meio comprimento do filtro em segundos: cerca de 2,7 ms no total, passagem de ~2 kHz entre o que fica e o que sai. */
const MEIO_FILTRO_S = 0.00135;

/**
 * Passa-baixa FIR de sinc janelado (Blackman). Os coeficientes somam 1: sinal constante sai igual.
 * @param {number} corte frequência de corte em ciclos por amostra (0 a 0,5)
 * @param {number} meio coeficientes de cada lado do centro
 * @returns {Float64Array}
 */
function filtroPassaBaixa(corte, meio) {
  const coef = new Float64Array(2 * meio + 1);
  let soma = 0;
  for (let k = -meio; k <= meio; k++) {
    const x = 2 * Math.PI * corte * k;
    const sinc = k === 0 ? 1 : Math.sin(x) / x;
    const janela = 0.42 + 0.5 * Math.cos((Math.PI * k) / meio) + 0.08 * Math.cos((2 * Math.PI * k) / meio);
    coef[k + meio] = sinc * janela;
    soma += coef[k + meio];
  }
  for (let i = 0; i < coef.length; i++) coef[i] /= soma;
  return coef;
}

/**
 * Reamostra. Ao reduzir a taxa, passa antes um filtro passa-baixa (corte em 7,5 kHz para saída de 16 kHz):
 * sem ele, o chiado de ar e a parafusadeira acima de 8 kHz dobram para dentro da faixa da voz.
 * Depois, interpolação linear. Nas pontas o filtro repete a primeira e a última amostra.
 * @param {Float32Array} amostras
 * @param {number} taxaOrigem
 * @param {number} taxaDestino
 * @returns {Float32Array}
 */
export function reamostrar(amostras, taxaOrigem, taxaDestino) {
  const n = amostras.length;
  const saida = new Float32Array(Math.round((n * taxaDestino) / taxaOrigem));
  if (n === 0) return saida;
  const passo = taxaOrigem / taxaDestino;
  let valor = (i) => amostras[i];
  if (taxaDestino < taxaOrigem) {
    const meio = Math.ceil(taxaOrigem * MEIO_FILTRO_S);
    const coef = filtroPassaBaixa((CORTE * taxaDestino) / taxaOrigem, meio);
    valor = (i) => {
      let soma = 0;
      for (let k = 0; k < coef.length; k++) soma += coef[k] * amostras[Math.min(Math.max(i + k - meio, 0), n - 1)];
      return soma;
    };
  }
  for (let i = 0; i < saida.length; i++) {
    const pos = i * passo;
    const i0 = Math.min(Math.floor(pos), n - 1);
    const i1 = Math.min(i0 + 1, n - 1);
    const frac = pos - i0;
    saida[i] = frac === 0 ? valor(i0) : valor(i0) * (1 - frac) + valor(i1) * frac;
  }
  return saida;
}

function escreverTexto(view, offset, texto) {
  for (let i = 0; i < texto.length; i++) view.setUint8(offset + i, texto.charCodeAt(i));
}

/**
 * Codifica WAV PCM 16 bits mono, cabeçalho de 44 bytes.
 * @param {Float32Array} amostras
 * @param {number} taxa
 * @returns {ArrayBuffer}
 */
export function codificarWav(amostras, taxa) {
  const bytesDados = amostras.length * 2;
  const buffer = new ArrayBuffer(44 + bytesDados);
  const view = new DataView(buffer);
  escreverTexto(view, 0, 'RIFF');
  view.setUint32(4, 36 + bytesDados, true);
  escreverTexto(view, 8, 'WAVE');
  escreverTexto(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, taxa, true);
  view.setUint32(28, taxa * 2, true); // bytes por segundo
  view.setUint16(32, 2, true); // bytes por quadro
  view.setUint16(34, 16, true);
  escreverTexto(view, 36, 'data');
  view.setUint32(40, bytesDados, true);
  for (let i = 0; i < amostras.length; i++) {
    const v = Math.max(-1, Math.min(1, amostras[i]));
    view.setInt16(44 + i * 2, Math.round(v * 32767), true);
  }
  return buffer;
}

/**
 * Decodifica WAV PCM 16 bits mono gerado por codificarWav.
 * @param {ArrayBuffer} buffer
 * @returns {{taxa:number, amostras:Float32Array}}
 */
export function decodificarWav(buffer) {
  const view = new DataView(buffer);
  const taxa = view.getUint32(24, true);
  const n = Math.floor((buffer.byteLength - 44) / 2);
  const amostras = new Float32Array(n);
  for (let i = 0; i < n; i++) amostras[i] = view.getInt16(44 + i * 2, true) / 32768;
  return { taxa, amostras };
}

const BLOCO = 0x8000; // 32 KB: espalhar um array grande em fromCharCode estoura a pilha

/**
 * @param {ArrayBuffer} buffer
 * @returns {string}
 */
export function paraBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binario = '';
  for (let i = 0; i < bytes.length; i += BLOCO) {
    binario += String.fromCharCode(...bytes.subarray(i, i + BLOCO));
  }
  return btoa(binario);
}

/**
 * @param {string} texto
 * @returns {ArrayBuffer}
 */
export function deBase64(texto) {
  const binario = atob(texto);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes.buffer;
}
