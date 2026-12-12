// Avaliação do export do teste de voz. Módulo puro: a transcrição entra por parâmetro.
import { pontuarFrase, resumir, decidir } from './pontuar.js';
import { decodificarWav, deBase64 } from './wav.js';

const MICS = ['a54', 'lapela'];

/**
 * @param {{resultados: {id:string, termos:string[][], modo:string, mic:string, transcricao:string|null, wavBase64:string|null}[]}} exportado
 * @param {(amostras: Float32Array, taxa: number) => Promise<string>} transcrever
 * @returns {Promise<{porMic: object, decisao: string, frases: {mic:string, modo:'navegador'|'whisper', id:string,
 *   transcricao:string|null, acertos:number, total:number, perdidos:string[]}[]}>} frases: o que foi entendido em cada uma
 */
export async function avaliar(exportado, transcrever) {
  const porMic = {};
  const frases = [];
  for (const mic of MICS) {
    const doMic = exportado.resultados.filter((r) => r.mic === mic);
    const doNavegador = doMic.filter((r) => r.modo === 'navegador');
    const gravados = doMic.filter((r) => r.modo === 'gravacao' && r.wavBase64);
    const transcritos = [];
    for (const r of gravados) {
      const { taxa, amostras } = decodificarWav(deBase64(r.wavBase64));
      transcritos.push({ id: r.id, termos: r.termos, transcricao: await transcrever(amostras, taxa) });
    }
    for (const [modo, itens] of [['navegador', doNavegador], ['whisper', transcritos]]) {
      for (const r of itens) frases.push({ mic, modo, id: r.id, transcricao: r.transcricao, ...pontuarFrase(r.transcricao, r.termos) });
    }
    porMic[mic] = {
      navegador: doNavegador.length ? resumir(doNavegador) : null,
      whisper: transcritos.length ? resumir(transcritos) : null,
    };
  }
  const taxa = (resumo) => (resumo ? resumo.taxaTermos : null);
  const decisao = decidir({
    navegadorA54: taxa(porMic.a54.navegador),
    whisperA54: taxa(porMic.a54.whisper),
    navegadorLapela: taxa(porMic.lapela.navegador),
    whisperLapela: taxa(porMic.lapela.whisper),
  });
  return { porMic, decisao, frases };
}
