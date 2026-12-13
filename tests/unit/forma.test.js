import { it, expect } from 'vitest';
import { suavizar, misturarCor, interpolar } from '../../src/olhos/forma.js';
import { EXPRESSOES } from '../../src/olhos/expressoes.js';

it('suaviza nas pontas e no meio', () => {
  expect(suavizar(0)).toBe(0);
  expect(suavizar(1)).toBe(1);
  expect(suavizar(0.5)).toBeCloseTo(0.5);
});
it('mistura cores sem criar azul', () => {
  expect(misturarCor('#FFB300', '#7A5500', 0)).toBe('#FFB300');
  expect(misturarCor('#FFB300', '#7A5500', 1)).toBe('#7A5500');
  expect(misturarCor('#FFB300', '#7A5500', 0.5)).toBe('#BD8400');
});
it('mesma forma: interpola números', () => {
  const p = interpolar(EXPRESSOES.neutro, EXPRESSOES.ouvindo, 0.5);
  expect(p.forma).toBe('caixa');
  expect(p.esquerdo.altura).toBeCloseTo(0.61);
});
it('forma diferente: fecha e abre', () => {
  const a = interpolar(EXPRESSOES.neutro, EXPRESSOES.feliz, 0.25);
  expect(a.forma).toBe('caixa');
  expect(a.esquerdo.altura).toBeCloseTo(0.3);
  const b = interpolar(EXPRESSOES.neutro, EXPRESSOES.feliz, 0.75);
  expect(b.forma).toBe('arco');
  expect(b.esquerdo.altura).toBeCloseTo(0.15);
});
it('ícone troca na metade', () => {
  expect(interpolar(EXPRESSOES.neutro, EXPRESSOES.curioso, 0.4).icone).toBe(null);
  expect(interpolar(EXPRESSOES.neutro, EXPRESSOES.curioso, 0.6).icone).toBe('?');
});
it('nunca altera a nem b, nem devolve os mesmos objetos', () => {
  const antes = JSON.stringify(EXPRESSOES);
  for (const [a, b, t] of [['neutro', 'ouvindo', 0.5], ['neutro', 'feliz', 0.25], ['neutro', 'susto', 0.7], ['feliz', 'sono', 0.9]]) {
    const p = interpolar(EXPRESSOES[a], EXPRESSOES[b], t);
    expect(p).not.toBe(EXPRESSOES[a]);
    expect(p).not.toBe(EXPRESSOES[b]);
    expect(p.esquerdo).not.toBe(EXPRESSOES[a].esquerdo);
    expect(p.esquerdo).not.toBe(EXPRESSOES[b].esquerdo);
    expect(p.flash).not.toBe(EXPRESSOES[b].flash ?? 0);
  }
  expect(JSON.stringify(EXPRESSOES)).toBe(antes);
});
