import { describe, expect, it } from 'vitest';
import { criarFichas, lerAssunto, lerModelo, linhaFalada, quantidadeFalada } from '../../src/base/fichas.js';

// Números inventados: os de verdade não entram no repositório, que é público.
const L = [
  { t: 'motor', n: 'Óleo do motor', q: '9,1\u00a0l', r: 'com filtro', l: [['901.1'], ['901.2']] },
  { t: 'motor', n: 'Óleo do motor', q: '9,1\u00a0l', r: 'com filtro', l: [['901.2 · 0W-99'], ['901.3']] },
  { t: 'motor', n: 'Óleo do motor', q: '7,0\u00a0l', r: 'com filtro', l: [['901.1']], w: 1, d: 'DOC-1' },
  { t: 'cambio', n: 'Óleo do câmbio', q: '≈8,0\u00a0l', r: 'câmbio vazio', l: [['902.5 · ATF']] },
  { t: 'traseiro', n: 'Óleo do diferencial traseiro', q: '1,1\u00a0l', l: [['903.1 · 75W-99']], i: 'relação 9,99', o: ['No WIS: 1,2 l'] },
  { t: 'gas', n: 'Gás do ar-condicionado', q: '999\u00a0g', l: [['904.0']], w: 1 },
];
const PACOTE = {
  versao: 'teste-1', lido: '01/01/2030', linhas: L,
  fichas: [
    { modelo: 'C 180 sedan / C 200 sedan', tipo: '299.042', motor: '964.915', cambio: '925.008', l: [0, 3, 4], anos: { 2018: 3, 2019: 5 } },
    { modelo: 'C 180 sedan / C 200 sedan', tipo: '299.142', motor: '964.920', cambio: '925.008', l: [1, 3, 4], anos: { 2019: 2, 2021: 1 } },
    { modelo: 'C 200 Coupé', tipo: '299.342', motor: '974.920', cambio: '922.906', l: [2, 4], anos: { 2016: 4 } },
    { modelo: 'GLC 220 d 4MATIC Off-Road', tipo: '293.915', motor: '954.920', cambio: '925.058', l: [2, 3, 5], anos: { 2022: 6 } },
    { modelo: 'Mercedes-AMG C 63 S Coupé', tipo: '299.387', motor: '977.980', cambio: '922.931', l: [2], anos: { 2017: 1 } },
  ],
};
const FINAIS = { versao: 'teste-1', mapa: { R000123: [2, '05/2016'], R990123: [3, '02/2022'], F777777: [0, '11/2019'] } };

function guarda(inicio = { 'kolbi.fichas': JSON.stringify(PACOTE), 'kolbi.finais': JSON.stringify(FINAIS) }) {
  const g = { ...inicio };
  return { getItem: (k) => g[k] ?? null, setItem: (k, v) => { g[k] = v; } };
}
const fichas = () => criarFichas({ guarda: guarda() });

describe('entender o nome do carro', () => {
  it.each([
    ['C200', ['C 200']], ['glc 300 d coupé', ['GLC 300']], ['ML 320/350 CDI', ['ML 320', 'ML 350']], ['Mercedes-AMG GT R', ['GT']], ['smart fortwo', ['SMART']], ['Corolla 2020', []],
  ])('%s', (dito, nomes) => expect(lerModelo(dito).nomes).toEqual(nomes));
  it('separa série, tipo, motor e carroceria', () => {
    expect(lerModelo('W205')).toMatchObject({ nomes: [], serie: '205' });
    expect(lerModelo('C 200 motor 264 cupê')).toMatchObject({ motor: '264', corpo: 'coupe', serie: null });
    expect(lerModelo('253.384')).toMatchObject({ tipo: '253.384' });
    expect(lerModelo('C 63 S')).toMatchObject({ s: true });
  });
});

describe('entender o assunto', () => {
  it.each([
    ['óleo do motor', ['motor']], ['norma', ['motor']], ['óleo do compressor do ar', ['compressor']], ['caixa de transferência', ['transferencia']], ['diferencial', ['dianteiro', 'traseiro']],
    ['diferencial de trás', ['traseiro']], ['câmbio', ['cambio']], ['água do radiador', ['radiador']], ['gás do ar-condicionado', ['gas', 'compressor']], ['', []], ['tudo', []], ['torque da roda', null], ['pneu', null],
    ['torque do bujão do cárter', null], ['aperto da tampa do filtro de óleo', null], ['pressão do óleo do motor', null], ['intervalo de troca do óleo', null],
  ])('%s', (dito, tipos) => expect(lerAssunto(dito)).toEqual(tipos));
});

describe('falar a ficha', () => {
  it('quantidade vira fala de gente', () => {
    expect(quantidadeFalada('≈5,0\u00a0l')).toBe('cerca de 5 litros');
    expect(quantidadeFalada('0,95 a 1,2 l')).toBe('0,95 a 1,2 litro');
    expect(quantidadeFalada('970 g')).toBe('970 gramas');
    expect(quantidadeFalada('110 (±10) cm³')).toBe('110 mais ou menos 10 mililitros');
  });
  it('câmbio vazio é avisado, para ninguém pôr tudo na troca', () => {
    expect(linhaFalada(L[3])).toBe('Óleo do câmbio: cerca de 8 litros com o câmbio vazio (na troca entra menos), norma 902.5, ATF');
  });
  it('sem quantidade ou sem norma, diz que falta', () => {
    expect(linhaFalada({ n: 'Óleo', q: '', l: [['o Parts não informa a norma']] })).toBe('Óleo: a quantidade não veio na lista, a norma não veio na lista, confere no WIS');
  });
});

describe('responder', () => {
  it('junta as fichas do ano quando o que serve é igual, sem perguntar nada', () => {
    const r = fichas().responder({ modelo: 'C 200', ano: 2019, assunto: 'óleo' });
    expect(r.carro).toBe('C 200 sedan 2019');
    expect(r.itens).toHaveLength(1);
    expect(r.itens[0].diga).toBe('Óleo do motor: 9,1 litros com filtro, norma 901.2, 0W-99');
    expect(r.cartao).toMatchObject({ rotulo: 'Óleo do motor', valor: '9,1 l' });
  });
  it('se muda, diz o que decide', () => {
    const r = fichas().responder({ modelo: 'C 200', assunto: 'óleo do motor' });
    expect(r.itens.map((i) => i.quando)).toEqual(['motor 964, câmbio 925.0, 2018 a 2019', 'motor 974, câmbio 922.9, 2016', 'motor 964, câmbio 925.0, 2019 a 2021']);
    expect(r.responda).toContain('quando');
  });
  it('carroceria, diesel e S separam', () => {
    expect(fichas().responder({ modelo: 'C 200 coupé', ano: 2016, assunto: 'óleo' }).itens[0]).toMatchObject({ diga: expect.stringContaining('7 litros'), fonte: 'WIS DOC-1' });
    expect(fichas().responder({ modelo: 'C 63 S', assunto: 'óleo' }).tipo).toBe('299.387');
  });
  it('leva o aviso junto', () => expect(fichas().responder({ modelo: 'C 200', ano: 2016, assunto: 'diferencial traseiro' }).itens[0].avise).toBe('relação 9,99. No WIS: 1,2 l'));
  it('peça que o carro não tem: diz isso', () => expect(fichas().responder({ modelo: 'GLC 220 d', ano: 2022, assunto: 'diferencial' })).toMatchObject({ itens: [], responda: expect.stringContaining('não aparece') }));
  it('ano vizinho vale com aviso; ano longe pergunta', () => {
    expect(fichas().responder({ modelo: 'GLC 220 d', ano: 2023, assunto: 'óleo' }).responda).toContain('ano vizinho');
    expect(fichas().responder({ modelo: 'GLC 220 d', ano: 2010, assunto: 'óleo' })).toMatchObject({ falta: 'ano', responda: expect.stringContaining('2022') });
  });
  it('sem assunto, dá a ficha toda', () => {
    const r = fichas().responder({ modelo: 'GLC 220 d', ano: 2022 });
    expect(r.itens).toHaveLength(3);
    expect(r.cartao.linhas.map((l) => l.texto)).toEqual(['Óleo do motor: 7,0 l', 'Óleo do câmbio: ≈8,0 l', 'Gás do ar-condicionado: 999 g']);
  });
  it('final do chassi acha o carro certo; final repetido pergunta o modelo', () => {
    expect(fichas().responder({ final: '777777', assunto: 'óleo' })).toMatchObject({ deste_chassi: true, tipo: '299.042', carro: 'C 180 sedan 2019' });
    expect(fichas().responder({ final: '0123', assunto: 'óleo' })).toMatchObject({ falta: 'modelo' });
    expect(fichas().responder({ final: '0123', modelo: 'GLC', assunto: 'óleo' })).toMatchObject({ itens: expect.any(Array) });
    expect(fichas().responder({ final: '0123', modelo: 'GLC 220', assunto: 'óleo' }).tipo).toBe('293.915');
  });
  it('não inventa: carro ou assunto fora da ficha volta vazio', () => {
    expect(fichas().responder({ modelo: 'Corolla', ano: 2020, assunto: 'óleo' })).toBeNull();
    expect(fichas().responder({ modelo: 'C 200', ano: 2019, assunto: 'pressão do pneu' })).toBeNull();
    expect(criarFichas({ guarda: guarda({}) }).responder({ modelo: 'C 200' })).toBeNull();
  });
});

describe('receber fichas', () => {
  it('guarda a nova, recusa a torta e a repetida', () => {
    const g = guarda({});
    const f = criarFichas({ guarda: g });
    expect(f.tem()).toBe(false);
    expect(f.receber({ versao: 'x' })).toBe(false);
    expect(f.receber(PACOTE)).toBe(true);
    expect(f.receber(PACOTE)).toBe(false);
    expect(criarFichas({ guarda: g }).resumo()).toEqual({ modelos: 4, carros: 22, lido: '01/01/2030' });
  });
});

it('diz os modelos que mais passam na oficina, com o motor', () => {
  expect(fichas().comuns().slice(0, 3)).toEqual([{ modelo: 'C 180', motor: 'M 964' }, { modelo: 'GLC 220', motor: 'OM 954' }, { modelo: 'C 200', motor: 'M 974' }]);
});

it('nomes: todos os modelos, do mais comum para o menos', () => {
  expect(fichas().nomes()).toEqual(['C 200', 'C 180', 'GLC 220', 'C 63']);
  expect(criarFichas({ guarda: guarda({}) }).nomes()).toEqual([]);
});
