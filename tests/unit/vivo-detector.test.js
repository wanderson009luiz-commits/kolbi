import { it, expect } from 'vitest';
import { criarDetector } from '../../src/vivo/detector.js';
import { fala, quadroDeRuido, quadroDeVoz } from './vivo-ajuda.js';

const passar = (d, quadros) => quadros.map((q) => d.ouvir(q).fala);
const silencio = (n, v) => Array.from({ length: n }, () => quadroDeRuido(v));

it('percebe a fala em menos de 1 segundo e solta quando ela acaba', () => {
  const d = criarDetector();
  expect(passar(d, silencio(60)).some(Boolean)).toBe(false);
  const abriu = passar(d, fala(60)).indexOf(true);
  expect(abriu).toBeGreaterThanOrEqual(0);
  expect(abriu * 32).toBeLessThan(1000);
  expect(passar(d, silencio(60)).at(-1)).toBe(false);
});

it('martelada, chiado e motor constante não são fala', () => {
  const d = criarDetector();
  passar(d, silencio(60));
  const martelo = Array.from({ length: 90 }, (_, q) => quadroDeRuido(q % 15 === 0 ? 0.9 : 0.003));
  expect(passar(d, martelo).some(Boolean)).toBe(false);
  expect(passar(criarDetector(), silencio(200, 0.2)).some(Boolean)).toBe(false);
  const motor = criarDetector();
  passar(motor, silencio(60));
  expect(passar(motor, Array.from({ length: 200 }, (_, q) => quadroDeVoz(0.2, q * 512))).filter(Boolean).length).toBeLessThan(60);
});

it('ouve a fala por cima do compressor ligado', () => {
  const d = criarDetector();
  passar(d, silencio(1500, 0.03)); // o fundo sobe e vira fundo
  expect(passar(d, fala(60, 0.5)).some(Boolean)).toBe(true);
});

it('esquecer: a fala de antes não conta mais', () => {
  const d = criarDetector();
  passar(d, silencio(60));
  expect(passar(d, fala(60)).at(-1)).toBe(true);
  d.esquecer();
  expect(d.ouvir(silencio(1)[0]).fala).toBe(false);
  expect(passar(d, fala(60)).some(Boolean)).toBe(true);
});

it('depois de abrir à toa, exige voz mais perto', () => {
  const baixa = fala(60, 0.05);
  const d = criarDetector();
  passar(d, silencio(60));
  expect(passar(d, baixa).some(Boolean)).toBe(true);
  const exigente = criarDetector();
  passar(exigente, silencio(60));
  exigente.exigir(30);
  expect(passar(exigente, baixa).some(Boolean)).toBe(false);
});
