import { it, expect, vi } from 'vitest';
import { PARTITURAS, VOLUME_PADRAO, FILA_MAXIMA_S, criarBipes } from '../../src/som/bipes.js';

const contextoFalso = () => {
  const osc = [];
  return {
    osc, currentTime: 0, destination: {}, state: 'suspended', resume: vi.fn(() => Promise.resolve()),
    createOscillator: () => { const o = { type: '', frequency: { setValueAtTime() {} }, connect: () => o, start() {}, stop() {} }; osc.push(o); return o; },
    createGain: () => { const g = { gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect: () => g }; return g; },
  };
};

it('volume baixo por padrão', () => { expect(VOLUME_PADRAO).toBe(0.15); });
it('partituras curtas e audíveis', () => {
  for (const notas of Object.values(PARTITURAS)) for (const n of notas) {
    expect(n.freq).toBeGreaterThanOrEqual(200); expect(n.freq).toBeLessThanOrEqual(2000);
    expect(n.ms).toBeGreaterThanOrEqual(40); expect(n.ms).toBeLessThanOrEqual(400);
  }
});
it('uma nota por oscilador senoidal', () => {
  const c = contextoFalso(); criarBipes(c).tocar('feliz');
  expect(c.osc).toHaveLength(2);
  expect(c.osc.every((o) => o.type === 'sine')).toBe(true);
});
it('desligado ou sem partitura não toca', () => {
  const c = contextoFalso(); const b = criarBipes(c);
  b.ligar(false); b.tocar('feliz');
  b.ligar(true); b.tocar('neutro');
  expect(c.osc).toHaveLength(0);
});
it('começa ligado e informa o estado', () => {
  const b = criarBipes(contextoFalso());
  expect(b.ligado()).toBe(true);
  b.ligar(false); expect(b.ligado()).toBe(false);
});
it('partituras do plano', () => {
  expect(PARTITURAS.feliz).toEqual([{ freq: 880, ms: 80 }, { freq: 1320, ms: 120 }]);
  expect(PARTITURAS.sono).toEqual([{ freq: 400, ms: 200 }, { freq: 300, ms: 300 }]);
});
it('notas em sequência e um bipe só começa quando o anterior termina', () => {
  const c = contextoFalso(); const inicios = [];
  c.createOscillator = () => { const o = { type: '', frequency: { setValueAtTime() {} }, connect: () => o, start: (t) => inicios.push(t), stop() {} }; return o; };
  const b = criarBipes(c);
  b.tocar('feliz'); // 80 + 120 ms
  b.tocar('susto');
  expect(inicios[0]).toBeCloseTo(0);
  expect(inicios[1]).toBeCloseTo(0.08);
  expect(inicios[2]).toBeCloseTo(0.2);
  expect(inicios[3]).toBeCloseTo(0.26);
});
it('com mais de 1 s de bipes na fila, o próximo é ignorado', () => {
  const c = contextoFalso(); const b = criarBipes(c);
  expect(FILA_MAXIMA_S).toBe(1);
  for (let i = 0; i < 50; i++) b.tocar('sono'); // sono dura 0,5 s
  expect(c.osc.length).toBeLessThanOrEqual(6); // no máximo 3 toques na fila
  expect(c.osc.length).toBeGreaterThan(0);
});
it('a fila esvazia com o tempo e volta a tocar', () => {
  const c = contextoFalso(); const b = criarBipes(c);
  for (let i = 0; i < 50; i++) b.tocar('sono');
  const antes = c.osc.length;
  c.currentTime = 10;
  b.tocar('sono');
  expect(c.osc.length).toBe(antes + 2);
});
it('retomar chama resume só com o contexto parado', () => {
  const c = contextoFalso(); const b = criarBipes(c);
  b.retomar();
  expect(c.resume).toHaveBeenCalledTimes(1);
  c.state = 'running'; b.retomar();
  expect(c.resume).toHaveBeenCalledTimes(1);
});
it('retomar ignora falha do resume, assíncrona ou não', async () => {
  const c = contextoFalso(); const b = criarBipes(c);
  c.resume = vi.fn(() => Promise.reject(new Error('negado')));
  expect(() => b.retomar()).not.toThrow();
  c.resume = vi.fn(() => { throw new Error('quebrou'); });
  expect(() => b.retomar()).not.toThrow();
  await new Promise((r) => setTimeout(r, 0)); // sem rejeição solta: o vitest falharia
});
