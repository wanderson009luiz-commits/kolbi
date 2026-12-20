import { it, expect, vi } from 'vitest';
import { abrirSessao } from '../../src/vivo/sessao.js';
import { deBase64, paraBase64 } from '../../src/vivo/pcm.js';

class Soquete {
  static ultimo = null;
  constructor(url) { this.url = url; this.readyState = 1; this.enviados = []; Soquete.ultimo = this; }
  send(t) { this.enviados.push(JSON.parse(t)); }
  close(codigo) { this.fechado = codigo; }
  chega(m) { this.onmessage({ data: new TextEncoder().encode(JSON.stringify(m)).buffer }); }
}
const nova = (relogio) => {
  const fatos = [];
  const ao = Object.fromEntries(['pronto', 'som', 'voce', 'ele', 'cortado', 'fimDaVez', 'ferramentas', 'retomada', 'vaiFechar', 'fechou']
    .map((n) => [n, (...a) => fatos.push([n, ...a])]));
  const s = abrirSessao({ passe: 'auth_tokens/a b', setup: { model: 'models/x' }, ao, Soquete, relogio });
  return { s, ws: Soquete.ultimo, fatos };
};

it('som vai e volta igual em base64', () => {
  const som = new Int16Array([0, 1, -1, 32767, -32768, 1234]);
  expect([...deBase64(paraBase64(som))]).toEqual([...som]);
  expect([...deBase64(paraBase64(som.subarray(2, 4)))]).toEqual([-1, 32767]);
});

it('manda a configuração primeiro e nada antes do pronto', () => {
  const { s, ws, fatos } = nova();
  expect(ws.url).toContain('access_token=auth_tokens%2Fa%20b');
  ws.onopen();
  s.som(new Int16Array(4));
  expect(ws.enviados).toEqual([{ setup: { model: 'models/x' } }]);
  ws.chega({ setupComplete: {} });
  s.som(new Int16Array(4)); s.texto('oi'); s.pausa();
  s.responder([{ id: '1', name: 'anotar', response: { anotado: true } }, { id: '2', name: 'olhar', response: { imagem: 'abc', responda: 'diga' } }]);
  expect(fatos).toEqual([['pronto']]);
  expect(ws.enviados.slice(1)).toEqual([
    { realtimeInput: { audio: { data: expect.any(String), mimeType: 'audio/pcm;rate=16000' } } },
    { realtimeInput: { text: 'oi' } },
    { realtimeInput: { audioStreamEnd: true } },
    { toolResponse: { functionResponses: [
      { id: '1', name: 'anotar', response: { anotado: true } },
      { id: '2', name: 'olhar', response: { responda: 'diga' }, parts: [{ inlineData: { mimeType: 'image/jpeg', data: 'abc' } }] }, // a foto junto: à parte, a IA não a vê a tempo
    ] } },
  ]);
});

it('entrega som, textos, ferramenta, retomada e corte', () => {
  const { ws, fatos } = nova();
  ws.chega({ setupComplete: {} });
  ws.chega({ sessionResumptionUpdate: { resumable: true, newHandle: 'h1' } });
  ws.chega({ sessionResumptionUpdate: { resumable: false } });
  ws.chega({ serverContent: { inputTranscription: { text: 'oi' } } });
  ws.chega({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: paraBase64(new Int16Array([5, 6])) } }] }, outputTranscription: { text: 'Olá' } } });
  ws.chega({ toolCall: { functionCalls: [{ id: 'f', name: 'cara', args: {} }] } });
  ws.chega({ serverContent: { interrupted: true } });
  ws.chega({ serverContent: { turnComplete: true } });
  ws.chega({ goAway: { timeLeft: '10s' } });
  expect(fatos.map((f) => f[0])).toEqual(['pronto', 'retomada', 'voce', 'som', 'ele', 'ferramentas', 'cortado', 'fimDaVez', 'vaiFechar']);
  expect([...fatos[3][1]]).toEqual([5, 6]);
  expect(fatos[3][2]).toBe(24000);
});

it('queda avisa uma vez só, e fechar também', () => {
  const { s, ws, fatos } = nova();
  ws.chega({ setupComplete: {} });
  ws.onclose({ code: 1006 });
  ws.onclose({ code: 1006 });
  s.fechar();
  expect(fatos.filter((f) => f[0] === 'fechou')).toEqual([['fechou', 'caiu 1006']]);
  ws.chega({ serverContent: { turnComplete: true } });
  expect(fatos.at(-1)[0]).toBe('fechou');
});

it('recusa do servidor diz o motivo; demora também fecha', () => {
  const a = nova();
  a.ws.onclose({ code: 1008, reason: 'token expired' });
  expect(a.fatos).toEqual([['fechou', 'recusou 1008 token expired']]);
  vi.useFakeTimers();
  const b = nova();
  vi.advanceTimersByTime(10001);
  expect(b.fatos).toEqual([['fechou', 'demorou']]);
  vi.useRealTimers();
});

it('sabe quando o som não está saindo do aparelho', () => {
  const { s, ws } = nova();
  ws.bufferedAmount = 90000;
  expect(s.presa()).toBe(false); // ainda abrindo
  ws.chega({ setupComplete: {} });
  expect(s.presa()).toBe(true);
  ws.bufferedAmount = 2000;
  expect(s.presa()).toBe(false);
  s.empurrar();
  expect(ws.enviados.at(-1)).toEqual({ realtimeInput: { audioStreamEnd: true } });
});
