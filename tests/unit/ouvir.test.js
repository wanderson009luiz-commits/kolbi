import { it, describe, expect, vi, beforeEach, afterEach } from 'vitest';
import { criarOuvido, MAXIMO_MS, ASSENTAR_MS, PERMISSAO_MS, SILENCIO_MS } from '../../src/voz/ouvir.js';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

const resultado = (...grupos) => ({
  results: grupos.map(({ final = false, textos }) => Object.assign(textos.map((transcript) => ({ transcript })), { isFinal: final })),
});

const fabrica = () => {
  const instancias = [];
  class Falso {
    constructor() { this.abort = vi.fn(); this.start = vi.fn(); instancias.push(this); }
  }
  return { Falso, instancias, ultima: () => instancias[instancias.length - 1] };
};
const preparar = () => {
  const f = fabrica();
  return { ...f, ouvido: criarOuvido({ Construtor: f.Falso }) };
};
const final = (...textos) => resultado({ final: true, textos });
const parcial = (...textos) => resultado({ final: false, textos });

it('configura o reconhecedor', () => {
  const { ouvido, ultima } = preparar();
  ouvido.ouvir({});
  const r = ultima();
  expect(r.lang).toBe('pt-BR');
  expect(r.continuous).toBe(false);
  expect(r.interimResults).toBe(true);
  expect(r.maxAlternatives).toBe(5);
  expect(r.start).toHaveBeenCalledTimes(1);
});

it('aoComecar no onstart e aoParcial a cada resultado', () => {
  const { ouvido, ultima } = preparar();
  const aoComecar = vi.fn(); const aoParcial = vi.fn();
  ouvido.ouvir({ aoComecar, aoParcial });
  ultima().onstart();
  expect(aoComecar).toHaveBeenCalledTimes(1);
  ultima().onresult(parcial('oi'));
  ultima().onresult(parcial('oi kolbi'));
  expect(aoParcial.mock.calls).toEqual([['oi'], ['oi kolbi']]);
});

it('resultado e onend: alternativas sem vazias nem repetidas, na ordem', async () => {
  const { ouvido, ultima } = preparar();
  const p = ouvido.ouvir({});
  ultima().onstart();
  ultima().onresult(final('c 200', ' ', 'c duzentos', 'c 200', 'ce 200'));
  expect(ouvido.ouvindo()).toBe(true);
  ultima().onend();
  expect(await p).toEqual({ ok: true, alternativas: ['c 200', 'c duzentos', 'ce 200'] });
  expect(ouvido.ouvindo()).toBe(false);
});

it('parcial marcado como final (Android): vale o último texto, uma resposta só', async () => {
  const { ouvido, ultima } = preparar();
  const p = ouvido.ouvir({});
  ultima().onstart();
  ultima().onresult(final('C'));
  await vi.advanceTimersByTimeAsync(400);
  ultima().onresult(final('C 200 2022'));
  ultima().onend();
  expect(await p).toEqual({ ok: true, alternativas: ['C 200 2022'] });
  await vi.advanceTimersByTimeAsync(ASSENTAR_MS * 2);
  expect(ultima().abort).not.toHaveBeenCalled();
});

it('resultado final e onend que não chega: responde em ASSENTAR_MS e chama abort', async () => {
  const { ouvido, ultima } = preparar();
  const p = ouvido.ouvir({});
  ultima().onstart();
  ultima().onresult(final('oi'));
  await vi.advanceTimersByTimeAsync(ASSENTAR_MS - 1);
  expect(ouvido.ouvindo()).toBe(true);
  await vi.advanceTimersByTimeAsync(1);
  expect(await p).toEqual({ ok: true, alternativas: ['oi'] });
  expect(ultima().abort).toHaveBeenCalledTimes(1);
});

it('só parciais e onend: vale o último parcial', async () => {
  const { ouvido, ultima } = preparar();
  const p = ouvido.ouvir({});
  ultima().onstart();
  ultima().onresult(parcial('oi'));
  ultima().onresult(parcial('oi kolbi'));
  ultima().onend();
  expect(await p).toEqual({ ok: true, alternativas: ['oi kolbi'] });
});

it('nada até MAXIMO_MS depois do onstart: abort e vazio; o pedido de permissão não conta', async () => {
  const { ouvido, ultima } = preparar();
  const p = ouvido.ouvir({});
  await vi.advanceTimersByTimeAsync(30000); // usuário ainda decidindo a permissão
  expect(ouvido.ouvindo()).toBe(true);
  ultima().onstart();
  await vi.advanceTimersByTimeAsync(MAXIMO_MS - 1);
  expect(ouvido.ouvindo()).toBe(true);
  await vi.advanceTimersByTimeAsync(1);
  expect(await p).toEqual({ ok: false, motivo: 'vazio' });
  expect(ultima().abort).toHaveBeenCalledTimes(1);
});

it('sem onstart, desiste em PERMISSAO_MS com erro', async () => {
  const { ouvido, ultima } = preparar();
  const p = ouvido.ouvir({});
  await vi.advanceTimersByTimeAsync(PERMISSAO_MS);
  expect(await p).toEqual({ ok: false, motivo: 'erro' });
  expect(ultima().abort).toHaveBeenCalled();
});

it.each([
  ['network', 'sem-internet'],
  ['not-allowed', 'bloqueado'],
  ['service-not-allowed', 'bloqueado'],
  ['audio-capture', 'sem-microfone'],
  ['no-speech', 'vazio'],
  ['aborted', 'vazio'],
  ['language-not-supported', 'erro'],
])('erro %s vira %s', async (erro, motivo) => {
  const { ouvido, ultima } = preparar();
  const p = ouvido.ouvir({});
  ultima().onstart();
  ultima().onerror({ error: erro });
  ultima().onend?.();
  expect(await p).toEqual({ ok: false, motivo });
});

it('erro depois de um resultado: vale o resultado', async () => {
  const { ouvido, ultima } = preparar();
  const p = ouvido.ouvir({});
  ultima().onstart();
  ultima().onresult(final('oi'));
  ultima().onerror({ error: 'network' });
  expect(await p).toEqual({ ok: true, alternativas: ['oi'] });
});

it('cancelar responde cancelado na hora, mesmo sem resposta do navegador', async () => {
  const { ouvido, ultima } = preparar();
  const p = ouvido.ouvir({});
  ultima().onstart();
  ultima().onresult(parcial('oi'));
  ouvido.cancelar();
  expect(await p).toEqual({ ok: false, motivo: 'cancelado' });
  expect(ultima().abort).toHaveBeenCalledTimes(1);
  expect(ouvido.ouvindo()).toBe(false);
  ultima().onend?.(); // atraso do navegador não muda nada
});

it('cancelar sem escuta não faz nada', () => {
  const { ouvido } = preparar();
  expect(() => ouvido.cancelar()).not.toThrow();
  expect(ouvido.ouvindo()).toBe(false);
});

it('start que lança vira erro', async () => {
  class Quebrado { constructor() { this.abort = vi.fn(); } start() { throw new Error('já começou'); } }
  const ouvido = criarOuvido({ Construtor: Quebrado });
  expect(await ouvido.ouvir({})).toEqual({ ok: false, motivo: 'erro' });
  expect(ouvido.ouvindo()).toBe(false);
});

it('sem construtor: sem-suporte', async () => {
  expect(await criarOuvido({ Construtor: null }).ouvir({})).toEqual({ ok: false, motivo: 'sem-suporte' });
  expect(await criarOuvido({ relogio: globalThis }).ouvir({})).toEqual({ ok: false, motivo: 'sem-suporte' });
});

it('usa SpeechRecognition ou webkitSpeechRecognition do ambiente quando não há Construtor', () => {
  const { Falso, instancias } = fabrica();
  vi.stubGlobal('webkitSpeechRecognition', Falso);
  try { criarOuvido({}).ouvir({}); } finally { vi.unstubAllGlobals(); }
  expect(instancias).toHaveLength(1);
});

it('outra escuta aberta é cancelada pela nova', async () => {
  const { ouvido, instancias } = preparar();
  const a = ouvido.ouvir({});
  const b = ouvido.ouvir({});
  expect(await a).toEqual({ ok: false, motivo: 'cancelado' });
  expect(instancias).toHaveLength(2);
  instancias[1].onstart();
  instancias[1].onresult(final('oi'));
  instancias[1].onend();
  expect(await b).toEqual({ ok: true, alternativas: ['oi'] });
});

it('só parcial e o onend nunca chega: responde com o último texto em SILENCIO_MS e chama abort', async () => {
  expect(SILENCIO_MS).toBe(4000);
  const { ouvido, ultima } = preparar();
  const p = ouvido.ouvir({});
  ultima().onstart();
  ultima().onresult(parcial('c 200'));
  await vi.advanceTimersByTimeAsync(SILENCIO_MS - 1);
  expect(ouvido.ouvindo()).toBe(true);
  await vi.advanceTimersByTimeAsync(1);
  expect(await p).toEqual({ ok: true, alternativas: ['c 200'] });
  expect(ultima().abort).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it('final e depois parcial, sem onend: o parcial rearma o prazo e vale o último texto', async () => {
  const { ouvido, ultima } = preparar();
  const p = ouvido.ouvir({});
  ultima().onstart();
  ultima().onresult(final('c'));
  await vi.advanceTimersByTimeAsync(500);
  ultima().onresult(parcial('C 200 2022'));
  await vi.advanceTimersByTimeAsync(SILENCIO_MS);
  expect(await p).toEqual({ ok: true, alternativas: ['C 200 2022'] });
  expect(ultima().abort).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it('frase longa com parciais a cada 1 s por 20 s não é cortada', async () => {
  const { ouvido, ultima } = preparar();
  const p = ouvido.ouvir({});
  ultima().onstart();
  for (let i = 1; i <= 20; i++) {
    ultima().onresult(parcial(`palavra ${i}`));
    await vi.advanceTimersByTimeAsync(1000);
  }
  expect(ouvido.ouvindo()).toBe(true);
  expect(ultima().abort).not.toHaveBeenCalled();
  ultima().onend();
  expect(await p).toEqual({ ok: true, alternativas: ['palavra 20'] });
});

describe('nenhum timer sobra depois de responder', () => {
  it('onend', async () => {
    const { ouvido, ultima } = preparar();
    const p = ouvido.ouvir({}); ultima().onstart(); ultima().onresult(final('oi')); ultima().onend();
    await p; expect(vi.getTimerCount()).toBe(0);
  });
  it('onerror', async () => {
    const { ouvido, ultima } = preparar();
    const p = ouvido.ouvir({}); ultima().onstart(); ultima().onerror({ error: 'network' });
    await p; expect(vi.getTimerCount()).toBe(0);
  });
  it('tempo limite', async () => {
    const { ouvido, ultima } = preparar();
    const p = ouvido.ouvir({}); ultima().onstart();
    await vi.advanceTimersByTimeAsync(MAXIMO_MS); await p; expect(vi.getTimerCount()).toBe(0);
  });
  it('cancelar', async () => {
    const { ouvido, ultima } = preparar();
    const p = ouvido.ouvir({}); ultima().onstart(); ultima().onresult(parcial('oi')); ouvido.cancelar();
    await p; expect(vi.getTimerCount()).toBe(0);
  });
  it('start que lança', async () => {
    class Quebrado { constructor() { this.abort = vi.fn(); } start() { throw new Error('x'); } }
    await criarOuvido({ Construtor: Quebrado }).ouvir({});
    expect(vi.getTimerCount()).toBe(0);
  });
  it('segunda escuta que cancela a primeira e termina', async () => {
    const { ouvido, instancias } = preparar();
    const a = ouvido.ouvir({}); const b = ouvido.ouvir({});
    await a;
    instancias[1].onstart(); instancias[1].onresult(final('oi')); instancias[1].onend();
    await b; expect(vi.getTimerCount()).toBe(0);
  });
});
