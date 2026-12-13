import { describe, it, expect } from 'vitest';
import { palavras } from '../../src/cabeca/texto.js';
import { lerCarro, lerAnoSolto } from '../../src/cabeca/carro.js';

const CONHECIDOS = ['A 200', 'A 250', 'C 180', 'C 200', 'C 300', 'CLA 200', 'GLA 200', 'GLA 250', 'GLB 200', 'GLC 220 d', 'GLC 300'];
const ler = (fala) => lerCarro(palavras(fala), CONHECIDOS);

describe('lerCarro: modelo e ano', () => {
  it.each([
    ['C 200, 2022', 'C 200', 2022],
    ['C200 2022', 'C 200', 2022],
    ['se 200 2022', 'C 200', 2022],
    ['cê duzentos 2022', 'C 200', 2022],
    ['ser 200 2022', 'C 200', 2022],
    ['classe C 200 2022', 'C 200', 2022],
    ['agora GLA 200, 2021', 'GLA 200', 2021],
    ['g l a 200 2021', 'GLA 200', 2021],
    ['gê ele a 200 2021', 'GLA 200', 2021],
    ['GL A200 2021', 'GLA 200', 2021],
    ['novo carro: GLC 300, 2023', 'GLC 300', 2023],
    ['gê ele cê 300 2023', 'GLC 300', 2023],
    ['GLC 220 d 2020', 'GLC 220 d', 2020],
    ['GLC 220 2020', 'GLC 220 d', 2020],
    ['classe A 200, 2020', 'A 200', 2020],
    ['a 200 2020', 'A 200', 2020],
    ['a C 200', 'C 200', null],
    ['agora a GLA 200', 'GLA 200', null],
    ['C L A 200 2019', 'CLA 200', 2019],
    ['cê ele a 200 2019', 'CLA 200', 2019],
    ['C 200 2021 2022', 'C 200', 2022],
    ['C 200 2021/2022', 'C 200', 2022],
    ['C 200 21/22', 'C 200', 2022],
    ['C 200 22', 'C 200', 2022],
    ['C 200 ano 22', 'C 200', 2022],
    ['C 200 modelo 2022', 'C 200', 2022],
    ['C 200 do ano de 2022', 'C 200', 2022],
    ['Mercedes C 200 2022', 'C 200', 2022],
    ['C 180 1.6 flex 2018', 'C 180', 2018],
    ['C 200 EQ Boost 2020', 'C 200', 2020],
    ['C 200 AMG Line 2023', 'C 200', 2023],
    ['GLA 200 de 2021', 'GLA 200', 2021],
    // famílias parecidas, fora da tabela
    ['A250 2019', 'A 250', 2019],
    ['gê ele bê 200 2020', 'GLB 200', 2020],
    ['cê ele a 200', 'CLA 200', null],
    ['é um c trezentos de dois mil e dezoito', 'C 300', 2018],
    ['GLC 300 4Matic 2022', 'GLC 300', 2022],
    ['C 300 vinte e um', 'C 300', 2021],
  ])('%s', (fala, modelo, ano) => {
    const r = ler(fala);
    expect(r.modelo).toBe(modelo);
    expect(r.ano).toBe(ano);
  });

  it.each([
    ['ele cê 200 2022'],
    ['GL 200 2022'],
    ['classe 200 2022'],
    ['quanto de óleo'],
    ['quanto custa 200 reais'],
    ['em 2022'],
    ['pressão a 250 kpa'],
    ['tem 300 aí'],
    ['ele a 200 2020'],
    ['C 200 e GLA 200'],
  ])('sem modelo: %s', (fala) => {
    expect(ler(fala).modelo).toBeNull();
  });

  it.each([
    ['GLC 200 2022', 'GLC 200'],
    ['E 300 2020', 'E 300'],
    ['GLE 400 2021', 'GLE 400'],
    ['gê ele e 400 2021', 'GLE 400'],
    ['C 250 2019', 'C 250'],
  ])('modelo que a base não tem: %s', (fala, desconhecido) => {
    const r = ler(fala);
    expect(r.modelo).toBeNull();
    expect(r.desconhecido).toBe(desconhecido);
  });

  it.each([
    ['C 200 12 válvulas', null],
    ['C 200 12 anos', null],
    ['C 180 16 válvulas 2015', 2015],
    ['C 200 16v 2018', 2018],
    ['C 200 20 mil km', null],
    ['C 200 22 2020', 2020],
    ['C 200 22', 2022],
    ['C 200 ano 22', 2022],
    ['C 200 21/22', 2022],
  ])('número que não é ano: %s', (fala, ano) => {
    expect(ler(fala).ano).toBe(ano);
  });

  it('e 300 não vira Classe E quando há outro modelo na frase', () => {
    const r = ler('C 200 e 300 2022');
    expect(r.modelo).toBe('C 200');
    expect(r.desconhecido).toBeNull();
  });
});

describe('lerCarro: família', () => {
  it.each([
    ['GLA 2021', 'GLA', 2021],
    ['classe C 2022', 'C', 2022],
    ['classe C', 'C', null],
    ['gê ele b 2020', 'GLB', 2020],
  ])('%s', (fala, familia, ano) => {
    const r = ler(fala);
    expect(r.modelo).toBeNull();
    expect(r.familia).toBe(familia);
    expect(r.ano).toBe(ano);
  });

  it('letra solta sem "classe" não é família', () => {
    expect(ler('c 2022').familia).toBeNull();
    expect(ler('a 2021').familia).toBeNull();
  });
});

describe('lerCarro: série e motor', () => {
  it.each([
    ['W206', '206'],
    ['dáblio 206', '206'],
    ['W 205', '205'],
    ['H247', '247'],
  ])('série: %s', (fala, serie) => {
    const r = ler(fala);
    expect(r.serie).toBe(serie);
    expect(r.modelo).toBeNull();
  });

  it.each([
    ['motor M 254', '254'],
    ['eme 254', '254'],
  ])('motor: %s', (fala, motor) => {
    const r = ler(fala);
    expect(r.motor).toBe(motor);
    expect(r.modelo).toBeNull();
  });

  it('modelo, série e ano na mesma frase', () => {
    const r = ler('C 200 W206 2022');
    expect(r).toMatchObject({ modelo: 'C 200', serie: '206', ano: 2022, motor: null });
  });
});

describe('lerCarro: segurança', () => {
  it('modelo ambíguo na base não é adivinhado', () => {
    const r = lerCarro(palavras('GLC 220 2020'), ['GLC 220 d', 'GLC 220 e']);
    expect(r.modelo).toBeNull();
    const d = lerCarro(palavras('GLC 220 d 2020'), ['GLC 220 d', 'GLC 220 e']);
    expect(d.modelo).toBe('GLC 220 d');
  });

  it('5.000 frases aleatórias nunca lançam erro e o modelo é conhecido', () => {
    const vocab = [...new Set(['C 200, 2022', 'cê duzentos 2022', 'ele cê 200 2022', 'gê ele a 200 2021', 'classe C 2022', 'W206', 'dáblio 206',
      'motor M 254', 'quanto de óleo', 'GLC 220 d 2020', 'C 200 21/22', 'e 300', 'a', 'um', 'mil', 'e', 'dois mil e vinte e dois',
      'ano', 'modelo', 'classe', 'de', 'cento e oitenta', '1.6', 'EQ Boost'].join(' ').split(' '))];
    let semente = 12345;
    const aleatorio = () => { semente = (semente * 1664525 + 1013904223) % 4294967296; return semente / 4294967296; };
    for (let n = 0; n < 5000; n++) {
      const tam = 1 + Math.floor(aleatorio() * 8);
      const fala = Array.from({ length: tam }, () => vocab[Math.floor(aleatorio() * vocab.length)]).join(' ');
      const r = ler(fala);
      expect(r.modelo === null || CONHECIDOS.includes(r.modelo)).toBe(true);
    }
  });
});

describe('lerAnoSolto', () => {
  it.each([
    ['2022', 2022],
    ['22', 2022],
    ['é de 2021', 2021],
    ['ano 22', 2022],
    ['vinte e dois', 2022],
    ['dois mil e dezenove', 2019],
    ['21/22', 2022],
    ['não sei', null],
    ['duzentos', null],
    ['2015 2022', null],
    ['', null],
  ])('%s', (fala, esperado) => {
    expect(lerAnoSolto(palavras(fala))).toBe(esperado);
  });
});
