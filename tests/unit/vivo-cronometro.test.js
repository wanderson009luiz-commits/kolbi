import { it, expect, vi, beforeEach } from 'vitest';
import { criarCronometro, DE_NOVO_MS, porExtenso, relogio, relogioFalado, somDeAlarme } from '../../src/vivo/cronometro.js';
import { guardaFalsa } from './vivo-ajuda.js';

const MIN = 60 * 1000;
let t; let guarda; let p; let c;
const novo = () => criarCronometro({ ...p, guarda, agora: () => t });
const passar = (ms) => { for (let i = 0; i < ms; i += 500) { t += 500; c.atualizar(); } };
const naTela = () => p.mostrar.mock.calls.at(-1)?.[0];
beforeEach(() => {
  t = 1_790_000_000_000;
  guarda = guardaFalsa();
  p = { tocar: vi.fn(), aoAcabar: vi.fn(), mostrar: vi.fn() };
  c = novo();
});

it('o tempo na tela e na voz', () => {
  expect([0, 9, 272, 3725, -3].map(relogio)).toEqual(['0:00', '0:09', '4:32', '1:02:05', '0:00']);
  expect([0, 1, 60, 272, 3600, 3725].map(porExtenso)).toEqual(['0 segundos', '1 segundo', '1 minuto', '4 minutos e 32 segundos', '1 hora', '1 hora, 2 minutos e 5 segundos']);
});

it.each([3, 5, 10, 20])('%i minutos: conta, acaba na hora certa, apita e avisa uma vez só', (min) => {
  expect(c.comecar({ segundos: min * 60, nome: 'óleo escorrendo' })).toEqual({ nome: 'óleo escorrendo', acabou: false, falta: min * 60 });
  passar(1000);
  expect(naTela()).toEqual([{ nome: 'óleo escorrendo', tempo: relogio(min * 60 - 1), acabou: false }]);
  passar(min * MIN - 1500);
  expect(p.tocar).not.toHaveBeenCalled();
  passar(500);
  expect(p.tocar).toHaveBeenCalledTimes(1);
  expect(p.aoAcabar).toHaveBeenCalledExactlyOnceWith({ nome: 'óleo escorrendo', segundos: min * 60, atraso: 0 });
  expect(naTela()).toEqual([{ nome: 'óleo escorrendo', tempo: 'ACABOU', acabou: true }]);
});

it('ninguém ouviu: apita três vezes e depois sai da tela', () => {
  c.comecar({ segundos: 10, nome: 'cura' });
  passar(10000 + 2 * DE_NOVO_MS);
  expect(p.tocar).toHaveBeenCalledTimes(3);
  passar(2 * MIN);
  expect(p.tocar).toHaveBeenCalledTimes(3);
  expect(p.aoAcabar).toHaveBeenCalledTimes(1);
  expect(naTela()).toEqual([]);
});

it('ele ouviu: cala só o que já acabou', () => {
  c.comecar({ segundos: 10, nome: 'cura' });
  c.comecar({ segundos: 600, nome: 'óleo' });
  expect(c.calar()).toBe(false);
  passar(11000);
  expect(c.calar()).toBe(true);
  passar(DE_NOVO_MS);
  expect(p.tocar).toHaveBeenCalledTimes(1);
  expect(c.todos().map((x) => x.nome)).toEqual(['óleo']);
});

it('sem tempo, conta para cima; parar diz quanto deu', () => {
  c.comecar();
  passar(95000);
  expect(naTela()[0].tempo).toBe('1:35');
  expect(c.parar()).toEqual({ nome: 'Cronômetro', acabou: false, passou: 95 });
  expect(c.parar()).toBeNull();
  expect(p.tocar).not.toHaveBeenCalled();
});

it('até quatro de uma vez; nome repetido recomeça', () => {
  for (const nome of ['a', 'b', '', '']) c.comecar({ segundos: 60, nome });
  expect(c.todos().map((x) => x.nome)).toEqual(['a', 'b', 'Cronômetro', 'Cronômetro 2']);
  expect(c.comecar({ segundos: 60, nome: 'e' })).toBeNull();
  passar(30000);
  expect(c.comecar({ segundos: 60, nome: 'A' }).falta).toBe(60);
  expect(c.todos()).toHaveLength(4);
  expect(c.parar('b').nome).toBe('b');
});

it('a página recarregou: continua contando; se acabou há pouco, avisa; há muito, esquece', () => {
  c.comecar({ segundos: 300, nome: 'óleo' });
  t += 2 * MIN;
  c = novo();
  expect(c.todos()[0].falta).toBe(180);
  t += 5 * MIN;
  c = novo(); c.atualizar();
  expect(p.aoAcabar).toHaveBeenCalledWith({ nome: 'óleo', segundos: 300, atraso: 2 * MIN });
  c.calar();
  c.comecar({ segundos: 300, nome: 'óleo' });
  t += 60 * MIN;
  p.tocar.mockClear();
  c = novo(); c.atualizar();
  expect(p.tocar).not.toHaveBeenCalled();
  expect(c.todos()).toEqual([]);
});

it('recarregou depois de avisar: não avisa de novo', () => {
  c.comecar({ segundos: 5, nome: 'x' });
  passar(6000);
  c = novo(); c.atualizar();
  expect(p.aoAcabar).toHaveBeenCalledTimes(1);
});

it('tempo torto e guardado estragado não derrubam', () => {
  expect(c.comecar({ segundos: -5 }).passou).toBe(0);
  expect(c.comecar({ segundos: 'abc', nome: 'z' }).passou).toBe(0);
  expect(c.comecar({ segundos: 1e9, nome: 'y' }).falta).toBe(12 * 3600);
  for (const v of ['{', '7', '[null,{"nome":1}]']) { guarda.setItem('kolbi.cronometros', v); expect(novo().todos(), v).toEqual([]); }
});

it('o alarme tem som de verdade e não estoura', () => {
  const som = somDeAlarme(16000);
  expect(som).toHaveLength(24000);
  const pico = Math.max(...som.map(Math.abs));
  expect(pico).toBeGreaterThan(15000);
  expect(pico).toBeLessThan(30000);
});

it.each([[0, 0, 'É meia-noite.'], [12, 5, 'É meio-dia e 5.'], [1, 0, 'É 1 hora.'], [14, 30, 'São 14 horas e 30.']])('%i:%i falado', (h, m, dito) => { expect(relogioFalado(new Date(2026, 0, 1, h, m))).toBe(dito); });
