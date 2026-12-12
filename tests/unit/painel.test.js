import { it, expect } from 'vitest';
import { detectorTriploToque, medidorFps } from '../../src/tela/painel.js';

it('3 toques no canto em 600 ms abrem', () => {
  const d = detectorTriploToque();
  expect(d(10, 10, 0)).toBe(false);
  expect(d(20, 15, 200)).toBe(false);
  expect(d(5, 30, 400)).toBe(true);
});
it('toques lentos ou fora do canto não abrem', () => {
  const lento = detectorTriploToque();
  lento(10, 10, 0); lento(10, 10, 300);
  expect(lento(10, 10, 700)).toBe(false);
  const fora = detectorTriploToque();
  fora(10, 10, 0); fora(10, 10, 100);
  expect(fora(200, 10, 200)).toBe(false);
});
it('zera depois de abrir: o quarto toque não abre de novo', () => {
  const d = detectorTriploToque();
  d(10, 10, 0); d(10, 10, 100);
  expect(d(10, 10, 200)).toBe(true);
  expect(d(10, 10, 300)).toBe(false);
  expect(d(10, 10, 400)).toBe(false);
  expect(d(10, 10, 500)).toBe(true);
});
it('um toque fora do canto no meio zera a contagem', () => {
  const d = detectorTriploToque();
  d(10, 10, 0); d(10, 10, 100); d(400, 200, 150);
  expect(d(10, 10, 200)).toBe(false);
});
it('respeita janela e tamanho configurados', () => {
  const d = detectorTriploToque({ janelaMs: 100, tamanho: 20 });
  d(10, 10, 0); d(10, 10, 40);
  expect(d(10, 10, 90)).toBe(true);
  const e = detectorTriploToque({ janelaMs: 100, tamanho: 20 });
  e(10, 10, 0); e(10, 10, 40);
  expect(e(30, 10, 90)).toBe(false);
});
it('mede 60 quadros por segundo', () => {
  const f = medidorFps();
  for (let i = 0; i <= 120; i++) f.registrar((i * 1000) / 60);
  expect(f.fps()).toBeGreaterThanOrEqual(59);
  expect(f.fps()).toBeLessThanOrEqual(61);
});
it('mede 120 quadros por segundo e começa em zero', () => {
  const f = medidorFps();
  expect(f.fps()).toBe(0);
  for (let i = 0; i <= 240; i++) f.registrar((i * 1000) / 120);
  expect(f.fps()).toBeGreaterThanOrEqual(119);
  expect(f.fps()).toBeLessThanOrEqual(121);
});
