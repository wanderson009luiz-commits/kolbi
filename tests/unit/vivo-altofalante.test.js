import { it, expect, vi } from 'vitest';
import { criarAltoFalante } from '../../src/vivo/altofalante.js';

function contextoFalso() {
  const inicios = [];
  const no = () => ({ connect: vi.fn(), gain: { value: 1 }, fftSize: 0, getFloatTimeDomainData: vi.fn() });
  return {
    inicios, currentTime: 0, state: 'running', destination: {}, createGain: no, createAnalyser: no, resume: vi.fn(),
    createBuffer: (_, n, taxa) => ({ duration: n / taxa, getChannelData: () => new Float32Array(n) }),
    createBufferSource: () => ({ connect: vi.fn(), start: (t) => inicios.push(Math.round(t * 1000)), stop: vi.fn() }),
  };
}
const MEIO_SEGUNDO = new Int16Array(12000);

it('emenda os pedaços; engasgou no meio da frase, junta mais som antes de seguir', () => {
  const contexto = contextoFalso();
  const voz = criarAltoFalante({ contexto });
  voz.tocar(MEIO_SEGUNDO, 24000);
  voz.tocar(MEIO_SEGUNDO, 24000);
  expect(contexto.inicios).toEqual([150, 650]);
  expect(voz.falando()).toBe(true);
  contexto.currentTime = 2; // a internet atrasou
  expect(voz.falando()).toBe(false);
  voz.tocar(MEIO_SEGUNDO, 24000);
  expect(contexto.inicios.at(-1)).toBe(2500);
  voz.fimDaFrase();
  contexto.currentTime = 4; // frase nova: responde sem demora
  voz.tocar(MEIO_SEGUNDO, 24000);
  expect(contexto.inicios.at(-1)).toBe(4150);
  voz.parar();
  contexto.currentTime = 6;
  voz.tocar(MEIO_SEGUNDO, 24000);
  expect(contexto.inicios.at(-1)).toBe(6150);
});
