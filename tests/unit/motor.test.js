import { it, expect } from 'vitest';
import { criarMotor, PISCAR, DERIVA, OLHADELA } from '../../src/olhos/motor.js';

const relogio = () => { let t = 0; return { agora: () => t, avancar: (ms) => { t += ms; } }; };

it('pisca antes do intervalo máximo', () => {
  const r = relogio();
  const m = criarMotor({ agora: r.agora, aleatorio: () => 0.5 });
  let piscou = false;
  for (let i = 0; i < PISCAR.maxMs / 10; i++) { r.avancar(10); if (m.quadro().piscada > 0.5) piscou = true; }
  expect(piscou).toBe(true);
});
it('não pisca dormindo', () => {
  const r = relogio();
  const m = criarMotor({ agora: r.agora, aleatorio: () => 0 });
  m.definirExpressao('sono', 0);
  for (let i = 0; i < 1000; i++) { r.avancar(10); expect(m.quadro().piscada).toBe(0); }
});
it('deriva limitada e em movimento', () => {
  const r = relogio();
  const m = criarMotor({ agora: r.agora });
  expect(m.quadro().deriva.x).toBeCloseTo(0, 5);
  r.avancar(DERIVA.periodoXMs / 4);
  const d = m.quadro().deriva;
  expect(d.x).toBeCloseTo(DERIVA.ampX, 5);
  expect(Math.abs(d.y)).toBeLessThanOrEqual(DERIVA.ampY);
});
it('transição no meio interpola', () => {
  const r = relogio();
  const m = criarMotor({ agora: r.agora });
  m.definirExpressao('ouvindo', 200);
  r.avancar(100);
  expect(m.quadro().params.esquerdo.altura).toBeCloseTo(0.61, 2);
  expect(m.expressaoAtual()).toBe('ouvindo');
});
it('clarão do susto dura 120 ms', () => {
  const r = relogio();
  const m = criarMotor({ agora: r.agora });
  m.definirExpressao('susto', 0);
  expect(m.quadro().flashAtivo).toBe(true);
  r.avancar(130);
  expect(m.quadro().flashAtivo).toBe(false);
});
it('parado não pisca nem deriva', () => {
  const r = relogio();
  const m = criarMotor({ agora: r.agora, parado: true });
  for (let i = 0; i < 800; i++) {
    r.avancar(10);
    const q = m.quadro();
    expect(q.piscada).toBe(0);
    expect(q.deriva).toEqual({ x: 0, y: 0 });
  }
});
it('nível fica entre 0 e 1', () => {
  const m = criarMotor({});
  m.definirNivel(3); expect(m.quadro().nivel).toBe(1);
  m.definirNivel(-1); expect(m.quadro().nivel).toBe(0);
});

it('olhadela acontece só em neutro e volta a 0', () => {
  const r = relogio();
  const m = criarMotor({ agora: r.agora, aleatorio: () => 1 });
  let maxX = 0;
  for (let i = 0; i < 3000; i++) { r.avancar(10); maxX = Math.max(maxX, Math.abs(m.quadro().olharX)); }
  expect(maxX).toBeGreaterThan(0.5);
  expect(maxX).toBeLessThanOrEqual(OLHADELA.alcanceX);
  m.definirExpressao('feliz', 0);
  for (let i = 0; i < 3000; i++) { r.avancar(10); expect(m.quadro().olharX).toBe(0); }
});
it('definirOlhar substitui a olhadela até (0, 0)', () => {
  const r = relogio();
  const m = criarMotor({ agora: r.agora, aleatorio: () => 1 });
  m.definirOlhar(0.3, -0.2);
  for (let i = 0; i < 3000; i++) {
    r.avancar(10);
    const q = m.quadro();
    expect(q.olharX).toBe(0.3);
    expect(q.olharY).toBe(-0.2);
  }
  m.definirOlhar(0, 0);
  expect(m.quadro().olharX).toBe(0);
});
it('mesma expressão não reinicia a transição nem o clarão', () => {
  const r = relogio();
  const m = criarMotor({ agora: r.agora });
  m.definirExpressao('susto', 0);
  r.avancar(130);
  m.definirExpressao('susto', 0);
  expect(m.quadro().flashAtivo).toBe(false);
});
it('mudança no meio da transição parte do que está na tela', () => {
  const r = relogio();
  const m = criarMotor({ agora: r.agora });
  m.definirExpressao('ouvindo', 200);
  r.avancar(100);
  const antes = m.quadro().params.esquerdo.altura;
  m.definirExpressao('pensando', 200);
  expect(m.quadro().params.esquerdo.altura).toBeCloseTo(antes, 5);
});

it('nome herdado de Object não é expressão', () => {
  const m = criarMotor();
  for (const n of ['constructor', 'toString', '__proto__']) expect(() => m.definirExpressao(n)).toThrow('Expressão desconhecida');
});
