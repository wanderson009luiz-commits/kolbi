// Uma conversa aberta com o Gemini ao vivo, por WebSocket, com o passe curto que o servidor deu.
import { deBase64, paraBase64 } from './pcm.js';

const ENDERECO = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=';
const PRAZO_MS = 10000;
const PRESA = 48000; // bytes esperando para sair: um segundo de som

/**
 * `ao` recebe os acontecimentos, sempre na ordem: pronto, som, voce, ele, cortado, fimDaVez, ferramentas, retomada, vaiFechar, fechou.
 * @param {{passe: string, setup: object, ao: Record<string, Function>, Soquete?: typeof WebSocket, relogio?: {setTimeout: Function, clearTimeout: Function}}} opcoes
 */
export function abrirSessao({ passe, setup, ao, Soquete = globalThis.WebSocket, relogio = globalThis }) {
  const letras = new TextDecoder();
  let pronta = false;
  let acabou = false;
  const ws = new Soquete(ENDERECO + encodeURIComponent(passe));
  ws.binaryType = 'arraybuffer'; // com Blob a leitura é assíncrona e os pedaços trocariam de ordem
  const prazo = relogio.setTimeout(() => terminar('demorou'), PRAZO_MS);

  function terminar(motivo) {
    if (acabou) return;
    acabou = true;
    relogio.clearTimeout(prazo);
    try { ws.close(1000); } catch { /* já fechada */ }
    ao.fechou(motivo);
  }
  const mandar = (m) => { if (pronta && !acabou && ws.readyState === 1) ws.send(JSON.stringify(m)); };

  ws.onopen = () => ws.send(JSON.stringify({ setup }));
  ws.onerror = () => {}; // o onclose vem logo depois, com o motivo
  ws.onclose = (e) => terminar(pronta ? `caiu ${e.code}` : `recusou ${e.code} ${e.reason ?? ''}`.trim());
  ws.onmessage = (e) => {
    if (acabou) return;
    const m = JSON.parse(typeof e.data === 'string' ? e.data : letras.decode(e.data));
    if (m.setupComplete && !pronta) { pronta = true; relogio.clearTimeout(prazo); ao.pronto(); }
    if (m.sessionResumptionUpdate?.resumable && m.sessionResumptionUpdate.newHandle) ao.retomada(m.sessionResumptionUpdate.newHandle);
    if (m.toolCall) ao.ferramentas(m.toolCall.functionCalls ?? []);
    if (m.goAway) ao.vaiFechar();
    const c = m.serverContent;
    if (!c) return;
    if (c.interrupted) ao.cortado();
    if (c.inputTranscription?.text) ao.voce(c.inputTranscription.text);
    for (const parte of c.modelTurn?.parts ?? []) {
      const taxa = Number(/rate=(\d+)/.exec(parte.inlineData?.mimeType ?? '')?.[1] ?? 24000);
      if (parte.inlineData?.mimeType?.startsWith('audio/')) ao.som(deBase64(parte.inlineData.data), taxa);
    }
    if (c.outputTranscription?.text) ao.ele(c.outputTranscription.text);
    if (c.turnComplete) ao.fimDaVez();
  };

  return {
    som: (quadro) => mandar({ realtimeInput: { audio: { data: paraBase64(quadro), mimeType: 'audio/pcm;rate=16000' } } }),
    /** O microfone vai parar de mandar: o servidor não fica esperando o resto da frase. */
    pausa: () => mandar({ realtimeInput: { audioStreamEnd: true } }),
    /** A frase acabou e o servidor não deu sinal: manda fechar a frase e responder. */
    empurrar: () => mandar({ realtimeInput: { audioStreamEnd: true } }),
    /** A internet existe, mas o som não está saindo do aparelho? */
    presa: () => pronta && !acabou && ws.bufferedAmount > PRESA,
    texto: (t) => mandar({ realtimeInput: { text: t } }),
    /** `imagem` (JPEG em base64) na resposta de uma ferramenta vai como foto, não como texto. */
    responder: (respostas) => mandar({ toolResponse: { functionResponses: respostas.map(({ response: { imagem, ...response }, ...r }) => ({
      ...r, response, ...(imagem ? { parts: [{ inlineData: { mimeType: 'image/jpeg', data: imagem } }] } : {}),
    })) } }),
    fechar: () => terminar('fechei'),
  };
}
