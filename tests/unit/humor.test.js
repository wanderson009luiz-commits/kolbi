import { it, expect } from 'vitest';
import { criarHumor, DURACOES } from '../../src/cerebro/humor.js';

const motorFalso = () => { const chamadas = []; return { chamadas, definirExpressao: (n) => chamadas.push(n) }; };

it('susto volta ao neutro depois da duração', () => {
  let t = 0; const motor = motorFalso(); const mudancas = [];
  const h = criarHumor({ motor, agora: () => t, aoMudar: (n) => mudancas.push(n) });
  h.mostrar('susto');
  t = DURACOES.susto - 1; h.atualizar(); expect(h.atual()).toBe('susto');
  t = DURACOES.susto + 1; h.atualizar(); expect(h.atual()).toBe('neutro');
  expect(motor.chamadas).toEqual(['susto', 'neutro']);
  expect(mudancas).toEqual(['susto', 'neutro']);
});
it('sono fica até a próxima', () => {
  let t = 0; const h = criarHumor({ motor: motorFalso(), agora: () => t });
  h.mostrar('sono'); t = 10 * 60 * 1000; h.atualizar();
  expect(h.atual()).toBe('sono');
});
it('duração explícita vence a padrão', () => {
  let t = 0; const h = criarHumor({ motor: motorFalso(), agora: () => t });
  h.mostrar('ouvindo', 500); t = 501; h.atualizar();
  expect(h.atual()).toBe('neutro');
});
it('começa em neutro sem chamar nada', () => {
  const motor = motorFalso(); const mudancas = [];
  const h = criarHumor({ motor, aoMudar: (n) => mudancas.push(n) });
  h.atualizar();
  expect(h.atual()).toBe('neutro');
  expect(motor.chamadas).toEqual([]);
  expect(mudancas).toEqual([]);
});
it('duração Infinity fica até a próxima, mesmo com duração padrão', () => {
  let t = 0; const h = criarHumor({ motor: motorFalso(), agora: () => t });
  h.mostrar('susto', Infinity); t = 60 * 1000; h.atualizar();
  expect(h.atual()).toBe('susto');
});
it('mostrar a mesma expressão de novo renova o prazo sem avisar de novo', () => {
  let t = 0; const motor = motorFalso(); const mudancas = [];
  const h = criarHumor({ motor, agora: () => t, aoMudar: (n) => mudancas.push(n) });
  h.mostrar('susto');
  t = 1000; h.mostrar('susto');
  t = 1000 + DURACOES.susto - 1; h.atualizar(); expect(h.atual()).toBe('susto');
  t = 1000 + DURACOES.susto + 1; h.atualizar(); expect(h.atual()).toBe('neutro');
  expect(mudancas).toEqual(['susto', 'neutro']);
});
it('outra expressão interrompe a que tinha prazo e usa o próprio prazo', () => {
  let t = 0; const motor = motorFalso();
  const h = criarHumor({ motor, agora: () => t });
  h.mostrar('susto');
  t = 500; h.mostrar('sono');
  t = DURACOES.susto + 1; h.atualizar();
  expect(h.atual()).toBe('sono');
  expect(motor.chamadas).toEqual(['susto', 'sono']);
});
it('volta ao neutro só uma vez', () => {
  let t = 0; const motor = motorFalso();
  const h = criarHumor({ motor, agora: () => t });
  h.mostrar('feliz'); t = 99999; h.atualizar(); h.atualizar();
  expect(motor.chamadas).toEqual(['feliz', 'neutro']);
});
