import { it, expect } from 'vitest';
import { FRASES } from '../../teste-voz/frases.js';
import { pontuarFrase } from '../../teste-voz/pontuar.js';

it('20 frases com ids f01 a f20', () => {
  expect(FRASES.map((f) => f.id)).toEqual(Array.from({ length: 20 }, (_, i) => `f${String(i + 1).padStart(2, '0')}`));
});
it('o próprio texto acerta todos os termos', () => {
  for (const f of FRASES) expect(pontuarFrase(f.texto, f.termos).perdidos).toEqual([]);
});
