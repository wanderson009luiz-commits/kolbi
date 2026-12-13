import { it, expect } from 'vitest';
import { fatorEm } from '../../src/tela/cartao.js';

const curva = { inicio: 1000, de: 1, para: 0.54 };

it('começa em de e termina em para', () => {
  expect(fatorEm(1000, curva)).toBe(1);
  expect(fatorEm(1300, curva)).toBeCloseTo(0.54, 10);
  expect(fatorEm(900, curva)).toBe(1);
  expect(fatorEm(99999, curva)).toBeCloseTo(0.54, 10);
});

it('não passa dos dois valores e é monótono, descendo e subindo', () => {
  for (const { de, para } of [{ de: 1, para: 0.54 }, { de: 0.54, para: 1 }]) {
    const alto = Math.max(de, para); const baixo = Math.min(de, para);
    let anterior = de;
    for (let t = 1000; t <= 1400; t += 5) {
      const f = fatorEm(t, { inicio: 1000, de, para });
      expect(f).toBeLessThanOrEqual(alto + 1e-12);
      expect(f).toBeGreaterThanOrEqual(baixo - 1e-12);
      if (para < de) expect(f).toBeLessThanOrEqual(anterior + 1e-12); else expect(f).toBeGreaterThanOrEqual(anterior - 1e-12);
      anterior = f;
    }
  }
});

it('é suave: no meio do caminho, está no meio', () => {
  expect(fatorEm(1150, curva)).toBeCloseTo(0.77, 5);
});
