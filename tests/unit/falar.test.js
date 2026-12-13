import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { criarVoz, paraFala, nivelDaFala, limiteDaFala, COMECAR_MS } from '../../src/voz/falar.js';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

class Fala { constructor(texto) { this.text = texto; } }
const sinteseFalsa = (vozes = []) => {
  const falas = [];
  return {
    falas,
    getVoices: () => vozes,
    speak: vi.fn((u) => { falas.push(u); }),
    cancel: vi.fn(),
  };
};
const criar = (sintese, extra = {}) => criarVoz({ sintese, Fala, ...extra });

it('fala com lang, pitch, rate e a voz pt-BR local primeiro', () => {
  const nuvem = { name: 'nuvem', lang: 'pt-BR', localService: false };
  const local = { name: 'local', lang: 'pt_BR', localService: true };
  const ingles = { name: 'en', lang: 'en-US', localService: true };
  const s = sinteseFalsa([ingles, nuvem, local]);
  criar(s).falar('oi');
  const u = s.falas[0];
  expect(u).toMatchObject({ text: 'oi', lang: 'pt-BR', pitch: 1.4, rate: 1.05 });
  expect(u.voice).toBe(local);
});

it('lê as vozes na hora de falar, não na criação', () => {
  const vozes = [];
  const s = { ...sinteseFalsa(), getVoices: () => vozes };
  const voz = criar(s);
  const pt = { name: 'pt', lang: 'pt-BR', localService: true };
  vozes.push(pt); // a lista chegou depois
  voz.falar('oi');
  expect(s.falas[0].voice).toBe(pt);
});

it('sem voz em português fala só com lang; getVoices vazio ou ausente não quebra', () => {
  const s = sinteseFalsa([{ name: 'en', lang: 'en-US', localService: true }]);
  criar(s).falar('oi');
  expect(s.falas[0].voice).toBeUndefined();
  expect(s.falas[0].lang).toBe('pt-BR');
  const s2 = sinteseFalsa(); delete s2.getVoices;
  expect(() => criar(s2).falar('oi')).not.toThrow();
  expect(s2.falas).toHaveLength(1);
});

it('onend: fim', async () => {
  const s = sinteseFalsa();
  const voz = criar(s);
  const p = voz.falar('oi');
  expect(voz.falando()).toBe(true);
  s.falas[0].onend();
  expect(await p).toBe('fim');
  expect(voz.falando()).toBe(false);
});

it('calar: cortado e cancel chamado', async () => {
  const s = sinteseFalsa();
  const voz = criar(s);
  const p = voz.falar('oi');
  voz.calar();
  expect(await p).toBe('cortado');
  expect(s.cancel).toHaveBeenCalled();
  expect(voz.falando()).toBe(false);
  expect(() => voz.calar()).not.toThrow();
});

it('onerror, speak que lança e sem speechSynthesis: sem-voz, nunca rejeita', async () => {
  const s = sinteseFalsa();
  const p = criar(s).falar('oi');
  s.falas[0].onerror({ error: 'synthesis-failed' });
  expect(await p).toBe('sem-voz');

  const q = { ...sinteseFalsa(), speak: () => { throw new Error('x'); } };
  expect(await criar(q).falar('oi')).toBe('sem-voz');

  const sem = criarVoz({ sintese: null, Fala });
  expect(sem.disponivel()).toBe(false);
  expect(await sem.falar('oi')).toBe('sem-voz');
  expect(criar(sinteseFalsa()).disponivel()).toBe(true);
});

it('onstart sem onend: fim em limiteDaFala contado do onstart e cancel', async () => {
  const s = sinteseFalsa();
  const texto = 'uma fala qualquer';
  const p = criar(s).falar(texto);
  s.falas[0].onstart(); // o prazo do limite conta do onstart
  await vi.advanceTimersByTimeAsync(limiteDaFala(texto) - 1);
  expect(s.cancel).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(await p).toBe('fim');
  expect(s.cancel).toHaveBeenCalled();
});

it('limiteDaFala: 110 ms por letra, cada dígito vale 9 letras, entre 2500 e 30000', () => {
  expect(limiteDaFala('oi')).toBe(2500);
  expect(limiteDaFala('a'.repeat(100))).toBe(11000);
  expect(limiteDaFala('2022')).toBe(3960);
  expect(limiteDaFala('a'.repeat(400))).toBe(30000);
});

it('o limite do timer vem do texto já convertido por paraFala', async () => {
  const s = sinteseFalsa();
  const texto = 'MB 229.71, 229.51 e 229.52, tudo em 2022 e 2023';
  const p = criar(s).falar(texto);
  s.falas[0].onstart();
  const limite = limiteDaFala(paraFala(texto));
  expect(limite).not.toBe(limiteDaFala(texto));
  await vi.advanceTimersByTimeAsync(limite - 1);
  expect(s.cancel).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(await p).toBe('fim');
});

it('falar de novo no meio: a primeira é cortada e a segunda começa', async () => {
  const s = sinteseFalsa();
  const voz = criar(s);
  const a = voz.falar('primeira');
  const b = voz.falar('segunda');
  expect(await a).toBe('cortado');
  expect(s.falas).toHaveLength(2);
  expect(s.falas[1].text).toBe('segunda');
  s.falas[0].onend?.(); // atraso da primeira não afeta a segunda
  expect(voz.falando()).toBe(true);
  s.falas[1].onend();
  expect(await b).toBe('fim');
});

it('passa o texto por paraFala antes de falar', () => {
  const s = sinteseFalsa();
  criar(s).falar('GLA 200');
  expect(s.falas[0].text).toBe('G L A 200');
});

it.each([
  ['GLA 200', 'G L A 200'],
  ['CLA 180', 'C L A 180'],
  ['GLB 200', 'G L B 200'],
  ['GLC 300', 'G L C 300'],
  ['GLE 350', 'G L E 350'],
  ['GLS 450', 'G L S 450'],
  ['W206', 'W 206'],
  ['MB 229.71', 'M B 229 ponto 71'],
  ['MB 229.51, 229.52 ou 229.61', 'M B 229 ponto 51, 229 ponto 52 ou 229 ponto 61'],
  ['MB 229.5', 'M B 229 ponto 5'],
  ['MB 331.0', 'M B 331 ponto 0'],
  ['0W-20', '0 W 20'],
  ['150 Nm', '150 newton-metro'],
  ['80 Nm', '80 newton-metro'],
  ['6,0 L', '6 litros'],
  ['7,0 L', '7 litros'],
  ['5,5 L', '5,5 litros'],
  ['1,0 L', '1 litro'],
  ['50 %', '50 por cento'],
  ['50%', '50 por cento'],
  ['C 200', 'C 200'],
  ['C 200 EQ Boost', 'C 200 E Q Boost'],
  ['M 274', 'M 274'],
  ['OM 654', 'O M 654'],
  ['O óleo do motor é 6,0 L, ainda a conferir.', 'O óleo do motor é 6 litros, ainda a conferir.'],
  ['Isso eu não tenho confirmado. Confere no WIS.', 'Isso eu não tenho confirmado. Confere no W I S.'],
])('paraFala(%j)', (entrada, saida) => {
  expect(paraFala(entrada)).toBe(saida);
});

it('nivelDaFala fica entre 0 e 1 e varia mais de 0,3 em 1 s', () => {
  let min = 1; let max = 0;
  for (let ms = 0; ms <= 1000; ms += 10) {
    const n = nivelDaFala(ms);
    expect(n).toBeGreaterThanOrEqual(0); expect(n).toBeLessThanOrEqual(1);
    min = Math.min(min, n); max = Math.max(max, n);
  }
  expect(max - min).toBeGreaterThan(0.3);
});

it('construtor da fala que lança: sem-voz, não fica falando e não sobra timer', async () => {
  class Quebrada { constructor() { throw new Error('x'); } }
  const voz = criarVoz({ sintese: sinteseFalsa(), Fala: Quebrada });
  expect(await voz.falar('oi')).toBe('sem-voz');
  expect(voz.falando()).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});

it('speak que dispara onend na hora: fim e nenhum timer sobra', async () => {
  const s = sinteseFalsa();
  s.speak = vi.fn((u) => { s.falas.push(u); u.onend(); });
  const voz = criar(s);
  expect(await voz.falar('oi')).toBe('fim');
  expect(voz.falando()).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});

it('situacao diz se há voz em português, sem português ou nenhuma', () => {
  const pt = { name: 'pt', lang: 'pt-BR', localService: true };
  const ingles = { name: 'en', lang: 'en-US', localService: true };
  expect(criar(sinteseFalsa([ingles, pt])).situacao()).toBe('português');
  expect(criar(sinteseFalsa([ingles])).situacao()).toBe('sem português');
  expect(criar(sinteseFalsa([])).situacao()).toBe('sem português');
  expect(criar(null).situacao()).toBe('nenhuma');
  expect(criarVoz({ sintese: sinteseFalsa(), Fala: undefined }).situacao()).toBe('nenhuma');
});

// ------------------------------------------------------------------ revisão final (C7)

it('chama getVoices uma vez quando a voz é criada (o Android só carrega a lista assim)', () => {
  const s = sinteseFalsa();
  const antes = vi.spyOn(s, 'getVoices');
  criar(s);
  expect(antes).toHaveBeenCalledTimes(1);
});

it('voz que começa 3 s depois e fala 3 s termina em fim, sem corte', async () => {
  const s = sinteseFalsa();
  const texto = 'Óleo do motor: seis litros, com filtro';
  const p = criar(s).falar(texto);
  await vi.advanceTimersByTimeAsync(3000); // a voz do Android liga no primeiro uso
  expect(s.cancel).not.toHaveBeenCalled();
  s.falas[0].onstart();
  await vi.advanceTimersByTimeAsync(3000);
  expect(s.cancel).not.toHaveBeenCalled();
  s.falas[0].onend();
  expect(await p).toBe('fim');
});

it('o prazo da fala conta do onstart, não do speak', async () => {
  const s = sinteseFalsa();
  const texto = 'uma fala qualquer';
  const p = criar(s).falar(texto);
  await vi.advanceTimersByTimeAsync(5000);
  s.falas[0].onstart();
  await vi.advanceTimersByTimeAsync(limiteDaFala(texto) - 1);
  expect(s.cancel).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(await p).toBe('fim');
  expect(s.cancel).toHaveBeenCalled();
});

it('nada em 8 s, nem onstart nem onend: sem-voz e cancela', async () => {
  const s = sinteseFalsa();
  const p = criar(s).falar('oi');
  await vi.advanceTimersByTimeAsync(COMECAR_MS - 1);
  expect(s.cancel).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(await p).toBe('sem-voz');
  expect(s.cancel).toHaveBeenCalled();
});

it('onend sem onstart continua valendo como fim', async () => {
  const s = sinteseFalsa();
  const p = criar(s).falar('oi');
  await vi.advanceTimersByTimeAsync(2000);
  s.falas[0].onend();
  expect(await p).toBe('fim');
  expect(vi.getTimerCount()).toBe(0);
});
