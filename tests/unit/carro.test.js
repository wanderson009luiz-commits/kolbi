import { describe, it, expect } from 'vitest';
import { palavras } from '../../src/cabeca/texto.js';
import { lerCarro, lerAnoSolto, lerOutroCarro } from '../../src/cabeca/carro.js';

const CONHECIDOS = ['A 200', 'A 250', 'C 180', 'C 200', 'C 300', 'CLA 200', 'GLA 200', 'GLA 250', 'GLB 200', 'GLC 220 d', 'GLC 300'];
const SERIES = ['W205', 'W206', 'X156', 'H247', 'X247', 'W177', 'V177', 'C117', 'C118', 'C178', 'X253', 'C253', 'X254'];
const ler = (fala) => lerCarro(palavras(fala), CONHECIDOS, SERIES);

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
    ['W206', ['W206']],
    ['dáblio 206', ['W206']],
    ['W 205', ['W205']],
    ['H247', ['H247']],
    ['W247', ['H247', 'X247']],
    ['W156', ['X156']],
    ['aga 247', ['H247']],
    ['xis 254', ['X254']],
    ['V177', ['V177']],
    ['ve 177', ['V177']],
    ['W177', ['W177']],
    ['cê 118', ['C118']],
    ['C 178', ['C178']],
    ['sei 253', ['C253']],
    ['W205 ou W206', ['W205', 'W206']],
  ])('série: %s', (fala, series) => {
    const r = ler(fala);
    expect(r.series).toEqual(series);
    expect(r.modelo).toBeNull();
    expect(r.desconhecido).toBeNull();
    expect(r.ambiguo).toBe(false);
  });

  it.each([
    ['C 180 2018'],
    ['C 200'],
    ['cê 180'],
    ['se 200 2022'],
  ])('C com número que não é série não vira série: %s', (fala) => {
    expect(ler(fala).series).toEqual([]);
  });

  it('C 180 continua modelo e C 178 é série', () => {
    expect(ler('C 180 2018')).toMatchObject({ modelo: 'C 180', ano: 2018, series: [] });
    expect(ler('C 178')).toMatchObject({ modelo: null, series: ['C178'] });
  });

  it('a série sai da frase antes de procurar o modelo e o ano', () => {
    expect(ler('C 200 W206 2022')).toMatchObject({ modelo: 'C 200', series: ['W206'], ano: 2022, motor: null });
    expect(ler('CLA 200 C178 2026')).toMatchObject({ modelo: 'CLA 200', series: ['C178'], ano: 2026 });
    expect(ler('C 200 W206 22')).toMatchObject({ modelo: 'C 200', series: ['W206'], ano: 2022 });
    expect(ler('GLA 200 H247')).toMatchObject({ modelo: 'GLA 200', series: ['H247'], ano: null });
  });

  it.each([
    ['W222', 'W222'],
    ['dáblio 222', 'W222'],
    ['H222', 'H222'],
  ])('série que a base não tem: %s', (fala, desconhecido) => {
    const r = ler(fala);
    expect(r.desconhecido).toBe(desconhecido);
    expect(r.series).toEqual([]);
    expect(r.modelo).toBeNull();
  });

  it('série desconhecida junto de um modelo não é desconhecido', () => {
    const r = ler('W222 C 200');
    expect(r.desconhecido).toBeNull();
    expect(r.modelo).toBe('C 200');
  });

  it('série desconhecida junto de série conhecida: ambíguo', () => {
    const r = ler('W206 W222');
    expect(r).toMatchObject({ series: ['W206'], desconhecido: null, ambiguo: true });
  });

  it.each([
    ['motor M 254', '254'],
    ['eme 254', '254'],
  ])('motor: %s', (fala, motor) => {
    const r = ler(fala);
    expect(r.motor).toBe(motor);
    expect(r.modelo).toBeNull();
    expect(r.series).toEqual([]);
  });

  it('modelo, série e ano na mesma frase', () => {
    const r = ler('C 200 W206 2022');
    expect(r).toMatchObject({ modelo: 'C 200', series: ['W206'], ano: 2022, motor: null });
  });
});

describe('lerCarro: ambíguo e fraco', () => {
  it.each([
    ['C 200 e GLA 200'],
    ['ele cê 200 2022'],
    ['quanto de óleo do se 200'],
  ])('ambíguo: %s', (fala) => {
    expect(ler(fala).ambiguo).toBe(true);
  });

  it.each([
    ['C 200'],
    ['quanto de óleo'],
    ['C 200 2022'],
    ['se 200 2022'],
    ['classe A 200 2020'],
    ['C 200 e 300 2022'],
    ['GLA 2021'],
  ])('não ambíguo: %s', (fala) => {
    expect(ler(fala).ambiguo).toBe(false);
  });

  it('duas famílias na frase são ambíguas', () => {
    expect(ler('classe C 2020 classe B 2021').ambiguo).toBe(true);
  });

  it('dois modelos com o mesmo número e sufixo não dito são ambíguos', () => {
    const r = lerCarro(palavras('GLC 220 2020'), ['GLC 220 d', 'GLC 220 e']);
    expect(r).toMatchObject({ modelo: null, ambiguo: true });
    expect(lerCarro(palavras('GLC 220 d 2020'), ['GLC 220 d', 'GLC 220 e'])).toMatchObject({ modelo: 'GLC 220 d', ambiguo: false });
  });

  it('fraco: o modelo só vale por causa do ano', () => {
    expect(ler('a 200 2020')).toMatchObject({ modelo: 'A 200', fraco: true });
    expect(ler('se 200 2022')).toMatchObject({ modelo: 'C 200', fraco: true });
    expect(ler('classe A 200 2020').fraco).toBe(false);
    expect(ler('C 200 2022').fraco).toBe(false);
    expect(ler('quanto de óleo').fraco).toBe(false);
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

describe('lerCarro: rodada 1', () => {
  it.each([
    ['E 300', null, 'E 300'], ['e 300', null, 'E 300'], ['É 300', null, 'E 300'], ['E300', null, 'E 300'],
    ['a 200', 'A 200', null], ['A 200', 'A 200', null], ['A200', 'A 200', null], ['se 200', 'C 200', null],
    ['classe E 300', null, 'E 300'], ['mercedes a 200', 'A 200', null], ['o a 200', 'A 200', null],
  ])('nome comum sozinho na frase é nome de carro: %s', (fala, modelo, desconhecido) => {
    expect(ler(fala)).toMatchObject({ modelo, desconhecido, ambiguo: false, fraco: false });
  });

  it('nome comum com outras palavras continua ambíguo', () => {
    expect(ler('quanto de óleo do se 200').ambiguo).toBe(true);
    expect(ler('quanto de óleo do e 300').ambiguo).toBe(true);
  });

  it.each([
    ['classe E', 'E'], ['classe E 2020', 'E'], ['classe S', 'S'],
  ])('classe antes da letra: %s é desconhecido', (fala, desconhecido) => {
    expect(ler(fala)).toMatchObject({ desconhecido, familia: null, ambiguo: false });
  });

  it('classe A é família, com ou sem ano', () => {
    expect(ler('classe A')).toMatchObject({ familia: 'A', ambiguo: false });
    expect(ler('classe A 2020')).toMatchObject({ familia: 'A', ano: 2020 });
  });

  it.each([['GLA 22', 'GLA', 2022], ['classe C 22', 'C', 2022], ['GLC 21', 'GLC', 2021], ['GLA 10', 'GLA', 2010], ['GLA 34', 'GLA', 2034]])(
    'família com ano de dois dígitos: %s', (fala, familia, ano) => {
      expect(ler(fala)).toMatchObject({ familia, ano });
    });

  it.each([
    ['C 63', 'C 63', null], ['C 63 2020', 'C 63', 2020], ['C 43 2019', 'C 43', 2019], ['CLA 45 2020', 'CLA 45', 2020],
    ['GLA 35', 'GLA 35', null], ['GLC 43 2019', 'GLC 43', 2019], ['A 35 2021', 'A 35', 2021], ['AMG A 35', 'A 35', null],
    ['E 53', 'E 53', null], ['C 65', 'C 65', null], ['GLE 55', 'GLE 55', null],
  ])('AMG é modelo fora da base: %s', (fala, desconhecido, ano) => {
    expect(ler(fala)).toMatchObject({ modelo: null, familia: null, desconhecido, ano, ambiguo: false });
  });

  it('35 não é mais ano, 34 ainda é', () => {
    expect(lerAnoSolto(palavras('35'))).toBeNull();
    expect(lerAnoSolto(palavras('34'))).toBe(2034);
  });

  it('AMG com sigla comum depois de "do/da/no/na...": modelo fora da base, não ambíguo', () => {
    expect(ler('quanto de óleo do a 35')).toMatchObject({ ambiguo: false, desconhecido: 'A 35' });
    expect(ler('óleo da A 45')).toMatchObject({ ambiguo: false, desconhecido: 'A 45' });
    expect(ler('óleo do E 53')).toMatchObject({ ambiguo: false, desconhecido: 'E 53' });
    expect(ler('baixou pra 35 libras')).toMatchObject({ desconhecido: null });
    expect(ler('pneu calibrado a 35')).toMatchObject({ desconhecido: null, ambiguo: false });
  });
});

describe('lerOutroCarro', () => {
  it.each([['sprinter', 'Sprinter'], ['sprinter 2020', 'Sprinter'], ['óleo da sprinter', 'Sprinter'], ['actros', 'Actros'], ['vito', 'Vito']])(
    'van ou caminhão: %s', (fala, nome) => {
      expect(lerOutroCarro(palavras(fala))).toEqual({ tipo: 'van', nome });
    });
  it.each(['gol 2015', 'óleo do gol 2015', 'BMW 320 2020', 'fusca 1970', 'óleo do corolla', 'hb20', 'toyota'])(
    'outra marca ou modelo: %s', (fala) => {
      expect(lerOutroCarro(palavras(fala))).toEqual({ tipo: 'marca' });
    });
  it.each(['C 200 2022', 'quanto de óleo', 'bicho 2015', ''])('nada: "%s"', (fala) => {
    expect(lerOutroCarro(palavras(fala))).toBeNull();
  });
});

describe('lerCarro: rodada 2 (medida dita em voz alta não é carro)', () => {
  it.each([
    'calibra a 35 libras', 'pneu a 35 libras', 'pneu calibrado a 35', 'pneu a 32 psi', 'roda a 120', 'a 150 Nm', 'roda a 150 newtons',
    'óleo a 300 graus', 'e 300 ml de óleo', 'quanto de óleo a 200 km', 'se 200 km rodados', 'a 100 por hora', 'tanque e 55 litros', 'e 35 libras',
  ])('"%s" não cita carro', (fala) => {
    expect(ler(fala)).toMatchObject({ modelo: null, familia: null, desconhecido: null, ambiguo: false });
  });

  it.each(['GLA 35 libras', 'C 43 psi', 'GLA 200 cv'])('unidade vale para qualquer sigla: %s', (fala) => {
    expect(ler(fala).desconhecido).toBeNull();
  });

  it.each([
    ['quanto de óleo do se 200', true], ['óleo do E 350', true], ['quanto de óleo na E 300', true],
  ])('sigla comum com número de modelo e "do/na" na frente: %s', (fala, ambiguo) => {
    expect(ler(fala).ambiguo).toBe(ambiguo);
  });

  it.each([['E 300', 'E 300'], ['A 35', 'A 35'], ['A 35 2021', 'A 35'], ['AMG A 35', 'A 35'], ['classe E 53', 'E 53']])(
    '"%s" continua sendo carro fora da base', (fala, desconhecido) => {
      expect(ler(fala).desconhecido).toBe(desconhecido);
    });

  it('C 200 por favor continua sendo C 200', () => {
    expect(ler('C 200 2022 por favor')).toMatchObject({ modelo: 'C 200', ano: 2022 });
    expect(ler('C 200 por favor').modelo).toBe('C 200');
  });
});
