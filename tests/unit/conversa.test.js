import { describe, it, expect } from 'vitest';
import { criarConversa } from '../../src/cabeca/conversa.js';
import { faixasDeAnos } from '../../src/cabeca/falas.js';
import { criarConsulta } from '../../src/base/consulta.js';
import * as BASE_REAL from '../../src/base/carros.js';

const v = (id, modelo, serie, de, ate, motor, situacao = 'a_conferir') => ({
  id, modelo, serie, de, ate, motor, resumo: 'resumo inventado', fontes: ['f1'], situacao,
});
const CAMPOS = {
  oleo: ['Óleo do motor', 'Óleo do motor: 9,9 L'],
  norma: ['Norma do óleo', 'Norma do óleo: MB 9,9'],
  tanque: ['Tanque de combustível', 'Tanque de combustível: 9,9 L'],
  roda: ['Parafuso da roda', 'Parafuso da roda: 9,9 Nm'],
  pneu: ['Pressão dos pneus', 'Pressão dos pneus: 9,9 bar'],
  freio: ['Fluido de freio', 'Fluido de freio: MB 9,9'],
  arrefecimento: ['Arrefecimento', 'Arrefecimento: 9,9 %'],
};
const dados = (serie, situacao, campos) => campos.map((campo) => ({
  id: `${serie}-${campo}`, serie, modelos: null, de: null, ate: null, campo,
  valor: `${campo} 9,9 L`, detalhe: `detalhe ${campo}`, fala: CAMPOS[campo][1], fontes: ['f1', 'f2'], situacao,
}));
const TODOS = Object.keys(CAMPOS);

const BASE = {
  FONTES: { f1: { titulo: 'Fonte inventada 1', url: 'https://x.test/1' }, f2: { titulo: 'Fonte inventada 2', url: 'https://x.test/2' } },
  VERSOES: [
    v('c180-w205', 'C 180', 'W205', 2015, 2018, 'M 274', 'confirmado'),
    v('c200-w205', 'C 200', 'W205', 2019, 2021, 'M 264'),
    v('c200-w206', 'C 200', 'W206', 2021, 2026, 'M 254'),
    v('gla200', 'GLA 200', 'H247', 2021, 2026, 'M 282'),
    v('gla250', 'GLA 250', 'H247', 2021, 2026, 'M 260'),
    v('glb200', 'GLB 200', 'X247', 2020, 2023, 'M 282'),
    v('cla200-c118', 'CLA 200', 'C118', 2023, 2026, 'M 282'),
    v('cla200-c178', 'CLA 200', 'C178', 2026, null, 'M 252'),
  ],
  DADOS: [
    ...dados('W205', 'confirmado', TODOS.filter((c) => c !== 'arrefecimento')),
    ...dados('W206', 'a_conferir', TODOS),
    ...dados('H247', 'a_conferir', TODOS),
    ...dados('X247', 'a_conferir', TODOS),
    ...dados('C118', 'a_conferir', TODOS),
    ...dados('C178', 'a_conferir', TODOS),
  ],
  FALTAS: [],
};

const nova = () => criarConversa({ base: BASE, anoAtual: 2026 });
/** Uma conversa, uma frase por vez; devolve a lista de respostas. */
const falar = (...frases) => { const c = nova(); return frases.map((f) => c.entender([f])); };
const ultima = (...frases) => falar(...frases).at(-1);

const CARRO_C200_2022 = {
  titulo: 'C 200 · 2022 · W206', rotulo: 'Série e motor', valor: 'W206', detalhe: 'M 254 · resumo inventado',
  fonte: 'Fonte inventada 1', situacao: 'a_conferir',
};

describe('tabela de falas', () => {
  it('carro definido, sem pergunta', () => {
    expect(ultima('C 200, 2022')).toEqual({
      entendeu: true, ouvi: 'C 200, 2022', perguntar: true, expressao: 'entendi', cartao: CARRO_C200_2022,
      fala: 'C 200, 2022: série W206, motor M 254, ainda a conferir. Quer saber o quê?',
    });
  });

  it('carro confirmado não diz "ainda a conferir"', () => {
    const r = ultima('C 180, 2016');
    expect(r.fala).toBe('C 180, 2016: série W205, motor M 274. Quer saber o quê?');
    expect(r.cartao.situacao).toBe('confirmado');
  });

  it('pergunta motor com carro', () => {
    const r = ultima('C 200, 2022', 'qual o motor');
    expect(r).toMatchObject({
      entendeu: true, perguntar: false, cartao: CARRO_C200_2022, expressao: 'neutro',
      fala: 'C 200, 2022: série W206, motor M 254, ainda a conferir.',
    });
  });

  it('dado com o carro já ativo', () => {
    const r = ultima('C 200, 2022', 'quanto de óleo');
    expect(r).toEqual({
      entendeu: true, ouvi: 'quanto de óleo', perguntar: false, expressao: 'neutro', fala: 'Óleo do motor: 9,9 L, ainda a conferir.',
      cartao: {
        titulo: 'C 200 · 2022 · W206', rotulo: 'Óleo do motor', valor: 'oleo 9,9 L', detalhe: 'detalhe oleo',
        fonte: 'Fonte inventada 1', situacao: 'a_conferir',
      },
    });
  });

  it('dado confirmado termina com ponto', () => {
    expect(ultima('C 180, 2016', 'quanto de óleo').fala).toBe('Óleo do motor: 9,9 L.');
  });

  it('dado com o carro dito agora', () => {
    const r = ultima('quanto de óleo do C 200 2022');
    expect(r.fala).toBe('C 200 2022. Óleo do motor: 9,9 L, ainda a conferir.');
    expect(r).toMatchObject({ perguntar: false, expressao: 'entendi' });
    expect(r.cartao.titulo).toBe('C 200 · 2022 · W206');
  });

  it.each([
    ['norma', 'qual a norma do óleo', 'Norma do óleo'],
    ['tanque', 'quantos litros no tanque', 'Tanque de combustível'],
    ['roda', 'torque da roda', 'Parafuso da roda'],
    ['pneu', 'pressão dos pneus', 'Pressão dos pneus'],
    ['freio', 'fluido de freio', 'Fluido de freio'],
    ['arrefecimento', 'aditivo do radiador', 'Arrefecimento'],
  ])('rótulo do cartão: %s', (campo, frase, rotulo) => {
    const r = ultima('C 200, 2022', frase);
    expect(r.cartao.rotulo).toBe(rotulo);
    expect(r.fala).toBe(`${CAMPOS[campo][1]}, ainda a conferir.`);
  });

  it('pergunta sem carro', () => {
    expect(ultima('quanto de óleo')).toEqual({
      entendeu: true, ouvi: 'quanto de óleo', fala: 'De qual carro? Fala o modelo e o ano.', cartao: null, perguntar: true, expressao: 'curioso',
    });
  });

  it('modelo sem ano', () => {
    expect(ultima('C 200')).toMatchObject({ fala: 'C 200 de que ano?', perguntar: true, cartao: null, expressao: 'curioso' });
  });

  it('só a família', () => {
    expect(ultima('GLA').fala).toBe('Qual GLA: 200 ou 250?');
    expect(ultima('classe C').fala).toBe('Qual Classe C: 180 ou 200?');
    expect(ultima('GLA').perguntar).toBe(true);
  });

  it('família com ano: só as opções do ano; uma só opção assume o modelo', () => {
    expect(ultima('GLA 2022').fala).toBe('Qual GLA: 200 ou 250?');
    expect(ultima('classe C 2016')).toMatchObject({ fala: 'C 180, 2016: série W205, motor M 274. Quer saber o quê?' });
    expect(ultima('GLB').fala).toBe('GLB 200 de que ano?');
  });

  it('só a série', () => {
    expect(ultima('W205').fala).toBe('Qual W205: C 180 ou C 200?');
    expect(ultima('W247').fala).toBe('Qual deles: GLA 200, GLA 250 ou GLB 200?');
    expect(ultima('W206').fala).toBe('C 200 de que ano?');
  });

  it('só o ano, sem carro', () => {
    expect(ultima('2022')).toMatchObject({ fala: 'Qual modelo de 2022?', perguntar: true, cartao: null });
  });

  it('duas versões no ano', () => {
    expect(ultima('C 200 2021')).toMatchObject({
      fala: 'Em 2021 tem duas: W205 com motor M 264 ou W206 com motor M 254. Qual é?', perguntar: true, cartao: null,
    });
  });

  it('ano fora da base deixa a pendência do ano aberta', () => {
    expect(ultima('C 200 2010')).toMatchObject({
      fala: 'Não tenho C 200 2010 na base. Tenho de 2019 a 2026.', perguntar: false, cartao: null,
    });
    expect(ultima('C 200 2010', '2022').fala).toBe('C 200, 2022: série W206, motor M 254, ainda a conferir. Quer saber o quê?');
  });

  it('ano fora da base: família, classe e "para cá"', () => {
    expect(ultima('GLA 2010').fala).toBe('Não tenho GLA 2010 na base. Tenho de 2021 a 2026.');
    expect(ultima('classe C 2010').fala).toBe('Não tenho Classe C 2010 na base. Tenho de 2015 a 2026.');
    expect(ultima('CLA 200 2010').fala).toBe('Não tenho CLA 200 2010 na base. Tenho de 2023 para cá.');
  });

  it('ano fora da base de uma família: o ano certo volta a perguntar o modelo', () => {
    expect(ultima('GLA 2010', '2022').fala).toBe('Qual GLA: 200 ou 250?');
  });

  it('faixas de anos: se tocam, buraco, um ano só, sem fim', () => {
    expect(faixasDeAnos([{ de: 2019, ate: 2021 }, { de: 2021, ate: 2026 }])).toBe('de 2019 a 2026');
    expect(faixasDeAnos([{ de: 2015, ate: 2017 }, { de: 2019, ate: 2026 }])).toBe('de 2015 a 2017 e de 2019 a 2026');
    expect(faixasDeAnos([{ de: 2024, ate: 2024 }])).toBe('de 2024');
    expect(faixasDeAnos([{ de: 2022, ate: null }])).toBe('de 2022 para cá');
    expect(faixasDeAnos([{ de: 2015, ate: 2018 }, { de: 2019, ate: 2020 }, { de: 2023, ate: null }])).toBe('de 2015 a 2020 e de 2023 para cá');
  });

  it('modelo fora da base', () => {
    expect(ultima('classe E 300 2022')).toMatchObject({
      fala: 'E 300 ainda não está na minha base. Confere no WIS.', perguntar: false, cartao: null,
    });
    expect(ultima('classe S').fala).toBe('Classe S ainda não está na minha base. Confere no WIS.');
    expect(ultima('W222').fala).toBe('W222 ainda não está na minha base. Confere no WIS.');
  });

  it('sem-dado e dado ausente', () => {
    expect(ultima('barulho no motor')).toMatchObject({
      fala: 'Isso eu não tenho confirmado. Confere no WIS.', perguntar: false, cartao: null, expressao: 'neutro',
    });
    expect(ultima('C 180, 2016', 'aditivo do radiador')).toMatchObject({
      fala: 'Isso eu não tenho confirmado. Confere no WIS.', cartao: null, perguntar: false,
    });
  });

  it('torque-motor e protocolo', () => {
    expect(ultima('torque do cabeçote')).toMatchObject({ fala: 'Torque de motor fica no WIS. Eu só tenho o da roda.', perguntar: false, cartao: null });
    expect(ultima('protocolo')).toMatchObject({ fala: 'Isso eu ainda vou aprender. Por enquanto, me pergunta do carro.', perguntar: false });
  });

  it('papo usa a fala e a expressão dele; só "oi" reabre a escuta', () => {
    expect(ultima('oi')).toMatchObject({ fala: 'Opa! Qual é o carro?', perguntar: true, expressao: 'feliz', entendeu: true });
    expect(ultima('obrigado')).toMatchObject({ fala: 'Tamo junto!', perguntar: false, expressao: 'feliz' });
    expect(ultima('tchau')).toMatchObject({ fala: 'Até mais!', perguntar: false, expressao: 'sono' });
  });

  it('repetir devolve a última fala, o último cartão e o mesmo perguntar', () => {
    const [a, , c] = falar('C 200, 2022', 'quanto de óleo', 'repete');
    expect(c).toEqual({ ...ultima('C 200, 2022', 'quanto de óleo'), ouvi: 'repete' });
    expect(a.cartao).not.toBeNull();
    const [, , d] = falar('C 200, 2022', 'oi', 'repete');
    expect(d).toMatchObject({ fala: 'Opa! Qual é o carro?', perguntar: true, cartao: null });
    const [, e] = falar('C 200, 2022', 'repete');
    expect(e).toMatchObject({ fala: a.fala, perguntar: true, cartao: a.cartao });
  });

  it('repetir sem última', () => {
    expect(ultima('repete')).toMatchObject({ fala: 'Ainda não falei nada. Qual é o carro?', cartao: null, entendeu: true });
  });

  it('parar', () => {
    expect(ultima('para')).toMatchObject({ fala: 'Beleza.', perguntar: false, cartao: null, expressao: 'neutro' });
  });

  describe('não entendeu', () => {
    it('1ª vez, com pendência', () => {
      expect(ultima('C 200 2021', 'blá')).toEqual({
        entendeu: false, ouvi: '', fala: 'Não entendi. W205 ou W206?', cartao: null, perguntar: true, expressao: 'curioso',
      });
      expect(ultima('C 200', 'blá').fala).toBe('Não entendi. C 200 de que ano?');
      expect(ultima('GLA', 'blá').fala).toBe('Não entendi. Qual GLA: 200 ou 250?');
      expect(ultima('2022', 'blá').fala).toBe('Não entendi. Qual modelo de 2022?');
    });
    it('1ª vez, sem carro', () => {
      expect(ultima('blá')).toMatchObject({ fala: 'Não entendi. Fala o modelo e o ano, tipo C 200, 2022.', perguntar: true, entendeu: false });
    });
    it('1ª vez, com carro', () => {
      expect(ultima('C 200, 2022', 'blá')).toMatchObject({
        fala: 'Não entendi. Pergunta de óleo, tanque, pneu, roda, freio ou motor.', perguntar: true,
      });
    });
    it('2ª vez seguida em diante', () => {
      const r = falar('blá', 'blá', 'blá');
      expect(r[1]).toMatchObject({ fala: 'Ainda não peguei. Toca em mim e fala mais perto.', perguntar: false, entendeu: false, cartao: null });
      expect(r[2].fala).toBe('Ainda não peguei. Toca em mim e fala mais perto.');
    });
  });
});

describe('escolher a versão', () => {
  const abrir = (c, frase = 'C 200 2021') => c.entender([frase]);
  it.each([
    ['série dita', 'W206', 'W206'], ['série falada', 'dáblio 205', 'W205'], ['três dígitos da série', '205', 'W205'],
    ['três dígitos do motor', '254', 'W206'], ['motor com a marca', 'M 264', 'W205'], ['primeira', 'a primeira', 'W205'],
    ['segunda', 'a segunda', 'W206'], ['nova', 'a nova', 'W206'], ['novo', 'o novo', 'W206'],
    ['antiga', 'a antiga', 'W205'], ['antigo', 'o antigo', 'W205'], ['velha', 'a velha', 'W205'], ['velho', 'o velho', 'W205'],
  ])('%s: "%s"', (_, frase, serie) => {
    const c = nova();
    abrir(c);
    const r = c.entender([frase]);
    expect(r.entendeu).toBe(true);
    expect(c.carro().versao.serie).toBe(serie);
    expect(r.cartao.titulo).toBe(`C 200 · 2021 · ${serie}`);
    expect(r.fala).toBe(`C 200, 2021: série ${serie}, motor ${serie === 'W205' ? 'M 264' : 'M 254'}, ainda a conferir. Quer saber o quê?`);
  });

  it('"cê 178" escolhe a série C178', () => {
    const c = nova();
    c.entender(['CLA 200 2026']);
    expect(c.entender(['cê 178']).cartao.titulo).toBe('CLA 200 · 2026 · C178');
  });

  it('número que não é de nenhuma opção não escolhe e a pendência continua', () => {
    const c = nova();
    abrir(c);
    expect(c.entender(['207']).entendeu).toBe(false);
    expect(c.entender(['W206']).entendeu).toBe(true);
  });

  it('outro modelo larga a pendência', () => {
    const c = nova();
    abrir(c);
    expect(c.entender(['GLA 200 2022']).fala).toContain('GLA 200, 2022');
    expect(c.entender(['W205']).fala).toBe('Qual W205: C 180 ou C 200?');
  });

  it('outra série e modelo fora da base também largam a pendência', () => {
    const c = nova();
    abrir(c);
    expect(c.entender(['W247']).fala).toBe('Qual deles: GLA 200, GLA 250 ou GLB 200?');
    abrir(c);
    expect(c.entender(['classe E 300']).fala).toBe('E 300 ainda não está na minha base. Confere no WIS.');
    expect(c.entender(['W206']).fala).toBe('C 200 de que ano?');
  });

  it('pergunta com a versão junto', () => {
    const c = nova();
    abrir(c);
    expect(c.entender(['W205 quanto de óleo']).fala).toBe('C 200 2021. Óleo do motor: 9,9 L.');
  });
});

describe('escolher o modelo', () => {
  it.each(['200', 'a 200', 'a duzentos', 'GLA 200'])('"%s" com o ano já dito', (frase) => {
    const c = nova();
    c.entender(['GLA 2022']);
    const r = c.entender([frase]);
    expect(r.fala).toBe('GLA 200, 2022: série H247, motor M 282, ainda a conferir. Quer saber o quê?');
  });

  it('com o ano que vem junto', () => {
    const c = nova();
    c.entender(['GLA']);
    expect(c.entender(['a 250 2023']).cartao.titulo).toBe('GLA 250 · 2023 · H247');
  });

  it('sem ano nenhum: pergunta o ano; depois o ano resolve', () => {
    const c = nova();
    c.entender(['GLA']);
    expect(c.entender(['200']).fala).toBe('GLA 200 de que ano?');
    expect(c.entender(['2022']).cartao.titulo).toBe('GLA 200 · 2022 · H247');
  });

  it('número que nenhuma opção tem, ou outro modelo, não escolhe', () => {
    const c = nova();
    c.entender(['GLA 2022']);
    expect(c.entender(['GLB 200']).fala).toBe('GLB 200 de que ano?');
    c.entender(['GLA 2022']);
    expect(c.entender(['300']).entendeu).toBe(false);
  });

  it('série com dois modelos: a escolha mantém a série', () => {
    const c = nova();
    c.entender(['W205']);
    expect(c.entender(['200 2019']).cartao.titulo).toBe('C 200 · 2019 · W205');
  });

  it('só o ano, depois o modelo', () => {
    const c = nova();
    c.entender(['2022']);
    expect(c.entender(['C 200']).cartao.titulo).toBe('C 200 · 2022 · W206');
  });

  it('modelo fraco perde para a pendência (base real)', () => {
    const real = criarConversa({ anoAtual: 2026 });
    expect(real.entender(['GLA']).fala).toBe('Qual GLA: 200 ou 250?');
    expect(real.entender(['a 200 2018']).cartao.titulo).toBe('GLA 200 · 2018 · X156');
  });
});

describe('pergunta guardada', () => {
  it('pergunta, depois modelo, depois ano', () => {
    const r = falar('quanto de óleo', 'C 200', '2022');
    expect(r[0].fala).toBe('De qual carro? Fala o modelo e o ano.');
    expect(r[1].fala).toBe('C 200 de que ano?');
    expect(r[2].fala).toBe('C 200 2022. Óleo do motor: 9,9 L, ainda a conferir.');
    expect(r[2].cartao.rotulo).toBe('Óleo do motor');
    expect(r[2].perguntar).toBe(false);
  });

  it('modelo, depois pergunta (repete a pendência), depois ano', () => {
    const r = falar('C 200', 'quanto de óleo', '2022');
    expect(r[1]).toMatchObject({ fala: 'C 200 de que ano?', perguntar: true, cartao: null });
    expect(r[2].fala).toBe('C 200 2022. Óleo do motor: 9,9 L, ainda a conferir.');
  });

  it('pergunta guardada vira a pergunta da versão', () => {
    const r = falar('quanto de óleo', 'C 200 2021', 'W205');
    expect(r[1].fala).toContain('Em 2021 tem duas');
    expect(r[2].fala).toBe('C 200 2021. Óleo do motor: 9,9 L.');
  });

  it('pergunta e modelo incompleto na mesma frase', () => {
    const r = falar('quanto de óleo do GLA 200', '2022');
    expect(r[0].fala).toBe('GLA 200 de que ano?');
    expect(r[1].fala).toBe('GLA 200 2022. Óleo do motor: 9,9 L, ainda a conferir.');
  });

  it('pergunta motor também fica guardada', () => {
    const r = falar('qual o motor', 'C 200 2022');
    expect(r[1].fala).toBe('C 200, 2022: série W206, motor M 254, ainda a conferir.');
    expect(r[1].cartao).toEqual(CARRO_C200_2022);
  });

  it('torque-motor, protocolo e sem-dado respondem na hora e não ficam guardados', () => {
    const r = falar('torque do cabeçote', 'protocolo', 'barulho no motor', 'C 200 2022');
    expect(r[0].fala).toBe('Torque de motor fica no WIS. Eu só tenho o da roda.');
    expect(r[3].fala).toBe('C 200, 2022: série W206, motor M 254, ainda a conferir. Quer saber o quê?');
  });

  it('tchau e parar largam a pendência e a pergunta guardada', () => {
    expect(falar('quanto de óleo', 'tchau', 'C 200 2022')[2].fala).toContain('Quer saber o quê?');
    expect(falar('quanto de óleo', 'para', 'C 200 2022')[2].fala).toContain('Quer saber o quê?');
    expect(falar('C 200', 'tchau', '2022')[2].fala).toBe('Qual modelo de 2022?');
    expect(falar('C 200', 'para', '2022')[2].fala).toBe('Qual modelo de 2022?');
  });

  it('oi não larga nada', () => {
    expect(falar('quanto de óleo', 'oi', 'C 200 2022')[2].fala).toBe('C 200 2022. Óleo do motor: 9,9 L, ainda a conferir.');
  });

  it('modelo fora da base apaga a pergunta guardada', () => {
    expect(falar('quanto de óleo', 'classe E 300 2022', 'C 200 2022')[2].fala).toContain('Quer saber o quê?');
  });

  it('pergunta com ambíguo fica guardada', () => {
    const r = falar('quanto de óleo do se 200', 'C 200 2022');
    expect(r[0].fala).toBe('De qual carro? Fala o modelo e o ano.');
    expect(r[1].fala).toBe('C 200 2022. Óleo do motor: 9,9 L, ainda a conferir.');
  });
});

describe('alternativas', () => {
  it('a de maior nota vence e ouvi é ela', () => {
    const c = nova();
    const r = c.entender(['seu 200 22', 'C 200 2022']);
    expect(r.ouvi).toBe('C 200 2022');
    expect(r.cartao.titulo).toBe('C 200 · 2022 · W206');
  });

  it('empate fica na primeira', () => {
    const r = nova().entender(['óleo do câmbio', 'óleo do motor']);
    expect(r.ouvi).toBe('óleo do câmbio');
    expect(r.fala).toBe('Isso eu não tenho confirmado. Confere no WIS.');
  });

  it('só a vencedora muda o estado', () => {
    const c = nova();
    c.entender(['C 200 2022']);
    c.entender(['GLA 200 2021', 'quanto de óleo']);
    expect(c.carro().versao.modelo).toBe('GLA 200');
  });

  it('[] e [""] contam como não entendeu', () => {
    const c = nova();
    expect(c.entender([])).toMatchObject({ entendeu: false, ouvi: '' });
    expect(c.entender([''])).toMatchObject({ entendeu: false, fala: 'Ainda não peguei. Toca em mim e fala mais perto.' });
  });

  it('nota: carro completo vence modelo sem ano, que vence família', () => {
    expect(nova().entender(['GLA', 'C 200', 'C 200 2022']).ouvi).toBe('C 200 2022');
    expect(nova().entender(['GLA', 'C 200']).ouvi).toBe('C 200');
  });

  it('pergunta soma ao carro', () => {
    expect(nova().entender(['C 200', 'quanto de óleo']).ouvi).toBe('C 200');
    expect(nova().entender(['GLA', 'quanto de óleo do GLA 200']).ouvi).toBe('quanto de óleo do GLA 200');
    expect(nova().entender(['C 200 2022', 'quanto de óleo do C 200']).ouvi).toBe('quanto de óleo do C 200');
  });

  it('ofensa só vale na primeira alternativa e vence tudo', () => {
    const r = nova().entender(['porra', 'C 200 2022']);
    expect(r).toMatchObject({ entendeu: true, ouvi: 'porra', fala: 'Opa! Aqui a conversa é limpa. Pergunta de motor.', cartao: null });
    expect(nova().entender(['C 200 2022', 'porra']).cartao.titulo).toBe('C 200 · 2022 · W206');
    expect(nova().entender(['blá', 'porra']).entendeu).toBe(false);
  });

  it('ofensa não mexe no carro', () => {
    const c = nova();
    c.entender(['C 200 2022']);
    c.entender(['porra']);
    expect(c.carro().ano).toBe(2022);
  });
});

describe('regras de dentro da alternativa', () => {
  it('carro vence papo', () => {
    expect(ultima('oi C 200 2022').fala).toContain('C 200, 2022');
  });
  it('pergunta vence papo', () => {
    expect(ultima('obrigado quanto de óleo').fala).toBe('De qual carro? Fala o modelo e o ano.');
  });
  it('papo vence sem-dado', () => {
    expect(ultima('obrigado barulho').fala).toBe('Tamo junto!');
  });
  it('série vence interno', () => {
    expect(ultima('qual é o chassi W206').fala).toBe('C 200 de que ano?');
  });
});

describe('o carro ativo (regra 5: nunca o carro errado)', () => {
  const comAtivo = () => { const c = nova(); c.entender(['C 200 2022']); return c; };

  it.each([
    ['modelo novo incompleto', 'GLA 200'],
    ['modelo fora da base', 'classe E 300 2022'],
    ['ano fora da base', 'C 200 2010'],
    ['família', 'GLA'],
    ['série', 'W205'],
    ['série fora da base', 'W222'],
    ['frase com dois carros', 'quanto de óleo do C 200 e do GLA 200'],
    ['outra série do mesmo modelo', 'C 200 W205'],
  ])('%s apaga o ativo na hora', (_, frase) => {
    const c = comAtivo();
    c.entender([frase]);
    expect(c.carro()).toBeNull();
  });

  it('e a pergunta seguinte não usa o carro velho', () => {
    let c = comAtivo();
    c.entender(['classe E 300 2022']);
    expect(c.entender(['quanto de óleo']).fala).toBe('De qual carro? Fala o modelo e o ano.');
    c = comAtivo();
    c.entender(['GLA 200']);
    expect(c.entender(['quanto de óleo']).fala).toBe('GLA 200 de que ano?');
    c = comAtivo();
    const r = c.entender(['quanto de óleo do C 200 e do GLA 200']);
    expect(r.fala).toBe('De qual carro? Fala o modelo e o ano.');
    expect(r.cartao).toBeNull();
  });

  it.each(['C 200', 'classe C', 'W206', 'C 200 W206'])('"%s" sem ano mantém o ativo', (frase) => {
    const c = comAtivo();
    c.entender([frase]);
    expect(c.carro().versao.id).toBe('c200-w206');
    expect(c.carro().ano).toBe(2022);
  });

  it('quanto de óleo do C 200 responde', () => {
    expect(comAtivo().entender(['quanto de óleo do C 200']).fala).toBe('C 200 2022. Óleo do motor: 9,9 L, ainda a conferir.');
  });

  it('quanto de óleo do C 200 e do GLA 200 pergunta o carro', () => {
    expect(comAtivo().entender(['quanto de óleo do C 200 e do GLA 200']).fala).toBe('De qual carro? Fala o modelo e o ano.');
  });

  it('modelo novo completo troca o carro', () => {
    const c = comAtivo();
    c.entender(['GLA 200 2023']);
    expect(c.carro().versao.id).toBe('gla200');
  });

  it('o carro devolvido por carro() é versão e ano', () => {
    expect(comAtivo().carro()).toEqual({ versao: BASE.VERSOES[2], ano: 2022 });
    expect(nova().carro()).toBeNull();
  });

  it('não entendeu não mexe em nada', () => {
    const c = comAtivo();
    c.entender(['quanto de óleo']);
    c.entender(['blá']);
    expect(c.carro().ano).toBe(2022);
    expect(c.entender(['repete']).fala).toBe('Óleo do motor: 9,9 L, ainda a conferir.');
  });
});

describe('só o ano (regra 6)', () => {
  it('com carro ativo troca o ano do mesmo modelo', () => {
    const c = nova();
    c.entender(['C 200 2022']);
    const r = c.entender(['e 2020?']);
    expect(r.fala).toBe('C 200, 2020: série W205, motor M 264, ainda a conferir. Quer saber o quê?');
    expect(c.carro().versao.serie).toBe('W205');
  });
  it('com carro ativo: ano com duas versões pergunta, ano fora da base apaga', () => {
    const c = nova();
    c.entender(['C 200 2022']);
    expect(c.entender(['e 2021']).fala).toContain('Em 2021 tem duas');
    expect(c.carro()).toBeNull();
    c.entender(['C 200 2022']);
    expect(c.entender(['e 2010']).fala).toBe('Não tenho C 200 2010 na base. Tenho de 2019 a 2026.');
    expect(c.carro()).toBeNull();
  });
  it('sem carro guarda o ano e pergunta o modelo', () => {
    expect(ultima('2022').fala).toBe('Qual modelo de 2022?');
  });
});

describe('pergunta com pendência aberta (regra 7)', () => {
  it('guarda e repete a pendência', () => {
    const r = falar('C 200 2021', 'quanto de óleo');
    expect(r[1]).toMatchObject({ fala: r[0].fala, perguntar: true, cartao: null });
  });
});

describe('não entendi (regra 8)', () => {
  it('uma frase entendida zera a conta', () => {
    const r = falar('blá', 'oi', 'blá');
    expect(r[2].fala).toBe('Não entendi. Fala o modelo e o ano, tipo C 200, 2022.');
  });
  it('a conta não mexe em carro, pendência e pergunta guardada', () => {
    const r = falar('quanto de óleo', 'C 200', 'blá', 'blá', '2022');
    expect(r[2].fala).toBe('Não entendi. C 200 de que ano?');
    expect(r[3].fala).toBe('Ainda não peguei. Toca em mim e fala mais perto.');
    expect(r[4].fala).toBe('C 200 2022. Óleo do motor: 9,9 L, ainda a conferir.');
  });
});

describe('robustez', () => {
  it.each([
    ['undefined', undefined], ['null', null], ['texto solto', 'C 200'], ['número', 7], ['objeto', {}],
    ['alternativas estranhas', [null, 7, {}, undefined]], ['vazio', []], ['só espaço', ['   ']],
    ['emoji', ['😀🚗']], ['5.000 letras', ['a'.repeat(5000)]], ['5.000 palavras', [`${'c 200 '.repeat(1000)}2022`]],
    ['pontuação', [',,,...!!!???']],
  ])('%s não lança erro', (_, entrada) => {
    const c = nova();
    c.entender(['C 200 2022']);
    const r = c.entender(entrada);
    expect(typeof r.fala).toBe('string');
    expect(typeof r.entendeu).toBe('boolean');
  });
});

describe('criarConversa sem argumentos', () => {
  it('usa a base real', () => {
    const c = criarConversa();
    const r = c.entender(['C 200 2022']);
    expect(r.entendeu).toBe(true);
    expect(c.carro().versao.id).toBe('c200-w206');
  });
});

describe('a regra do número (base real)', () => {
  const ANO_ATUAL = 2026;
  const consulta = criarConsulta({ base: BASE_REAL, anoAtual: ANO_ATUAL });
  const FRASES = {
    oleo: 'quanto de óleo', norma: 'qual a norma do óleo', tanque: 'quantos litros no tanque', roda: 'torque da roda',
    pneu: 'pressão dos pneus', freio: 'fluido de freio', arrefecimento: 'aditivo do radiador',
  };
  const SEM_DADO = 'Isso eu não tenho confirmado. Confere no WIS.';

  it('cada versão, cada ano até 2026, cada campo', () => {
    let conferidos = 0;
    for (const versao of BASE_REAL.VERSOES) {
      for (let ano = versao.de; ano <= Math.min(versao.ate ?? ANO_ATUAL, ANO_ATUAL); ano++) {
        for (const [campo, frase] of Object.entries(FRASES)) {
          const c = criarConversa({ base: BASE_REAL, anoAtual: ANO_ATUAL });
          let r = c.entender([`${versao.modelo} ${ano}`]);
          if (r.fala.startsWith('Em ')) r = c.entender([versao.serie]);
          expect(c.carro()?.versao.id, `${versao.id} ${ano}`).toBe(versao.id);
          r = c.entender([frase]);
          const dado = consulta.dadoDe(versao, ano, campo);
          const ctx = `${versao.id} ${ano} ${campo}`;
          if (dado) {
            const ponto = dado.situacao === 'a_conferir' ? ', ainda a conferir.' : '.';
            expect(r.fala.endsWith(`${dado.fala}${ponto}`), ctx).toBe(true);
            expect(r.cartao?.valor, ctx).toBe(dado.valor);
          } else {
            expect(r.fala, ctx).toBe(SEM_DADO);
            expect(r.cartao, ctx).toBeNull();
          }
          conferidos++;
        }
      }
    }
    expect(conferidos).toBeGreaterThan(500);
  }, 60_000);

  it('5.000 conversas aleatórias', () => {
    const vocab = [
      'c', '200', '2022', '2021', '2010', '22', '19', 'gla', '250', 'glb', 'cla', 'glc', '220', 'd', '300', 'classe', 'a', 'e', 'se', 'ce', 'ele',
      'w206', 'w205', 'w247', 'h247', 'w', 'xis', '254', 'm', '264', 'cê', '178', 'ano', 'duzentos', 'primeira', 'segunda', 'nova', 'antiga',
      'oleo', 'tanque', 'pneu', 'roda', 'freio', 'motor', 'quanto', 'qual', 'norma', 'torque', 'cabeçote', 'protocolo', 'barulho', 'radiador',
      'oi', 'tchau', 'obrigado', 'repete', 'para', 'chassi', 'quem', 'fez', 'você', 'porra', 'blá', 'de', 'do', 'no', 'o', 'que',
    ];
    let semente = 20261213;
    const aleatorio = () => { semente = (semente * 1664525 + 1013904223) % 4294967296; return semente / 4294967296; };
    const sorteia = () => vocab[Math.floor(aleatorio() * vocab.length)];
    let comCartao = 0;
    for (let i = 0; i < 5000; i++) {
      const c = criarConversa({ base: BASE_REAL, anoAtual: ANO_ATUAL });
      const turnos = 1 + Math.floor(aleatorio() * 5);
      for (let t = 0; t < turnos; t++) {
        const alternativas = Array.from({ length: 1 + Math.floor(aleatorio() * 3) },
          () => Array.from({ length: 1 + Math.floor(aleatorio() * 6) }, sorteia).join(' '));
        const r = c.entender(alternativas);
        const carro = c.carro();
        const ctx = JSON.stringify(alternativas);
        if (r.cartao) {
          comCartao++;
          expect(carro, ctx).not.toBeNull();
          expect(r.cartao.titulo, ctx).toBe(`${carro.versao.modelo} · ${carro.ano} · ${carro.versao.serie}`);
        } else {
          expect(r.fala.length, `${ctx}: ${r.fala}`).toBeLessThanOrEqual(90);
        }
      }
    }
    expect(comCartao).toBeGreaterThan(100);
  }, 60_000);
});

// ---------------------------------------------------------------------------------------------------
// Rodada 1: as frases exatas do achados-5-rodada-1.md, com a base real.
describe('rodada 1: frases de oficina com a base real', () => {
  const real = () => criarConversa({ anoAtual: 2026 });
  const comAtivo = (frase = 'C 200 2022') => { const c = real(); c.entender([frase]); return c; };
  const NAO_TEM = (nome) => `${nome} ainda não está na minha base. Confere no WIS.`;
  const DE_QUAL = 'De qual carro? Fala o modelo e o ano.';

  describe('1. carro errado', () => {
    it.each(['E 300', 'e 300', 'É 300', 'E300'])('"%s" é E 300, fora da base, e apaga o ativo', (frase) => {
      const c = comAtivo();
      const r = c.entender([frase]);
      expect(r.fala).toBe(NAO_TEM('E 300'));
      expect(c.carro()).toBeNull();
      expect(c.entender(['quanto de óleo']).fala).toBe(DE_QUAL);
    });

    it('frase do brief: "E 300" e depois "quanto de óleo" com GLA 200 2022 ativo', () => {
      const c = comAtivo('GLA 200 2022');
      c.entender(['E 300']);
      expect(c.carro()).toBeNull();
      expect(c.entender(['quanto de óleo']).fala).toBe(DE_QUAL);
    });

    it.each(['se 200', 'a 200', 'ele cê 200 2022'])('"%s" nunca deixa o óleo sair do GLA ativo', (frase) => {
      const c = comAtivo('GLA 200 2022');
      c.entender([frase]);
      expect(c.entender(['quanto de óleo']).fala).not.toContain('GLA 200');
      expect(c.carro()?.versao.modelo).not.toBe('GLA 200');
    });

    it('frase ambígua sem pendência: apaga o ativo, pergunta o carro e conta como não entendi', () => {
      const c = comAtivo();
      const r = c.entender(['C 200 e GLA 200']);
      expect(r).toMatchObject({ fala: DE_QUAL, perguntar: true, entendeu: false, cartao: null, ouvi: '' });
      expect(c.carro()).toBeNull();
      expect(c.entender(['ele cê 200 2022']).fala).toBe('Ainda não peguei. Toca em mim e fala mais perto.');
      expect(c.entender(['C 200 2022']).entendeu).toBe(true);
    });

    it('frase ambígua com pendência continua como antes', () => {
      const c = real();
      expect(c.entender(['CLA 200 2026']).fala).toContain('Em 2026 tem duas');
      expect(c.entender(['C 200 e GLA 200']).fala).toBe('Não entendi. C118 ou C178?');
    });

    it.each([['classe E'], ['classe E 2020']])('"%s"', (frase) => {
      const c = comAtivo();
      expect(c.entender([frase]).fala).toBe(NAO_TEM('Classe E'));
      expect(c.carro()).toBeNull();
    });

    it.each([['GLA 22', 'GLA 2022'], ['classe C 22', 'classe C 2022'], ['GLC 21', 'GLC 2021']])('"%s" é "%s"', (curta, longa) => {
      const a = comAtivo(); const b = comAtivo();
      const { ouvi, ...ra } = a.entender([curta]);
      const { ouvi: _, ...rb } = b.entender([longa]);
      expect(ra).toEqual(rb);
      expect(a.carro()).toEqual(b.carro());
      expect(ouvi).toBe(curta);
    });

    it.each([
      ['C 63', 'C 63'], ['C 63 2020', 'C 63'], ['C 43 2019', 'C 43'], ['CLA 45 2020', 'CLA 45'], ['GLA 35', 'GLA 35'],
      ['GLC 43 2019', 'GLC 43'], ['A 35 2021', 'A 35'], ['AMG A 35', 'A 35'],
    ])('AMG "%s"', (frase, nome) => {
      const c = comAtivo();
      expect(c.entender([frase]).fala).toBe(NAO_TEM(nome));
      expect(c.carro()).toBeNull();
    });

    it.each(['sprinter', 'sprinter 2020', 'óleo da sprinter'])('van "%s"', (frase) => {
      const c = comAtivo();
      const r = c.entender([frase]);
      expect(r).toMatchObject({ fala: NAO_TEM('Sprinter'), perguntar: false, cartao: null });
      expect(c.carro()).toBeNull();
    });

    it.each(['gol 2015', 'óleo do gol 2015', 'BMW 320 2020', 'fusca 1970', 'óleo do corolla'])('outra marca "%s"', (frase) => {
      const c = comAtivo();
      const r = c.entender([frase]);
      expect(r).toMatchObject({ fala: 'Esse carro não está na minha base.', perguntar: false, cartao: null });
      expect(c.carro()).toBeNull();
    });

    it('um modelo da base na mesma frase continua mandando', () => {
      const c = real();
      expect(c.entender(['C 200 2022 da Toyota']).cartao.titulo).toBe('C 200 · 2022 · W206');
    });

    it('bicho 2015', () => {
      const c = comAtivo();
      expect(c.entender(['bicho 2015']).fala).toBe(DE_QUAL);
      expect(c.carro()).toBeNull();
    });

    it.each([
      'pneu aro 19', 'aro 18', 'roda aro 18', 'roda 19', 'são 15 horas', 'faltam 20 minutos', '0W-20', '0w 30', 'zero w vinte',
    ])('número solto em "%s" não vira ano: o ativo fica', (frase) => {
      const c = comAtivo();
      c.entender([frase]);
      expect(c.carro()).toMatchObject({ ano: 2022 });
      expect(c.carro().versao.id).toBe('c200-w206');
    });

    it.each(['0W-20', '0w 30', 'zero w vinte'])('viscosidade "%s" responde a norma do ativo', (frase) => {
      expect(comAtivo().entender([frase]).cartao.rotulo).toBe('Norma do óleo');
    });

    it.each(['e 2020', 'e 20', 'a 2020', 'ano 20', 'troca pra 2020', 'não, é 2020', 'quis dizer 2020'])('ano solto "%s"', (frase) => {
      const c = comAtivo();
      const r = c.entender([frase]);
      expect(r.fala.startsWith('C 200, 2020: ')).toBe(true);
      expect(c.carro().ano).toBe(2020);
    });

    it.each(['óleo 2019', 'quanto de óleo no 2019'])('pergunta com ano "%s"', (frase) => {
      const c = comAtivo();
      expect(c.entender([frase]).fala.startsWith('C 200 2019. Óleo do motor: ')).toBe(true);
      expect(c.carro().ano).toBe(2019);
    });

    it('pendência de ano continua aceitando dois dígitos', () => {
      const c = real();
      c.entender(['C 200']);
      expect(c.entender(['22']).cartao.titulo).toBe('C 200 · 2022 · W206');
    });
  });

  describe('1h. pergunta com palavra desconhecida', () => {
    it('palavra fora do vocabulário põe o carro na frente', () => {
      expect(comAtivo().entender(['quanto de óleo na nave']).fala.startsWith('C 200 2022. Óleo do motor: ')).toBe(true);
    });
    it.each(['quanto de óleo vai aí', 'qual óleo eu uso nele', 'me fala o óleo', 'quero saber o tanque', 'kolbi quanto de óleo'])(
      'frase comum "%s" fica sem o prefixo', (frase) => {
        const r = comAtivo().entender([frase]);
        expect(r.cartao).not.toBeNull();
        expect(r.fala.startsWith('C 200 2022.')).toBe(false);
      });
  });

  describe('2. resposta natural à pergunta do Kolbi', () => {
    it.each(['A 200', 'A200', 'a 200'])('"%s" é A 200', (frase) => {
      expect(real().entender([frase]).fala).toBe('A 200 de que ano?');
    });
    it('classe A pergunta a família', () => {
      expect(real().entender(['classe A']).fala).toBe('Qual Classe A: 200 ou 250?');
    });
    it.each(['é 300', 'é a 300', 'e 300', 'a 300', 'é a trezentos'])('GLC 2021, "%s"', (frase) => {
      const c = real();
      expect(c.entender(['GLC 2021']).fala).toBe('Qual GLC: 220 d ou 300?');
      expect(c.entender([frase]).cartao.titulo.startsWith('GLC 300 · 2021')).toBe(true);
    });
    it.each(['diesel', 'a diesel', 'é diesel'])('GLC 2021, "%s" é a 220 d', (frase) => {
      const c = real();
      c.entender(['GLC 2021']);
      expect(c.entender([frase]).cartao.titulo.startsWith('GLC 220 d · 2021')).toBe(true);
    });
    it.each(['gasolina', 'a gasolina', 'é a gasolina'])('GLC 2021, "%s" é a 300', (frase) => {
      const c = real();
      c.entender(['GLC 2021']);
      expect(c.entender([frase]).cartao.titulo.startsWith('GLC 300 · 2021')).toBe(true);
    });
    it.each(['é 200', 'é a 200', 'é a duzentos'])('classe C 2022, "%s"', (frase) => {
      const c = real();
      expect(c.entender(['classe C 2022']).fala).toBe('Qual Classe C: 200 ou 300?');
      expect(c.entender([frase]).cartao.titulo).toBe('C 200 · 2022 · W206');
    });
    it.each(['2022', 'é 2022', 'ano 22'])('classe C, depois "%s": não esquece a família', (frase) => {
      const c = real();
      expect(c.entender(['classe C']).fala).toBe('Qual Classe C: 180, 200, 250 ou 300?');
      expect(c.entender([frase]).fala).toBe('Qual Classe C: 200 ou 300?');
    });
    it('classe A, depois um ano com uma só opção: assume o modelo', () => {
      const c = real();
      c.entender(['classe A']);
      expect(c.entender(['2025']).cartao.titulo).toBe('A 200 · 2025 · W177');
    });
  });

  describe('3. o que o Kolbi sugere', () => {
    it.each([['pneu', 'Pressão dos pneus'], ['e o pneu', 'Pressão dos pneus'], ['agora a roda', 'Parafuso da roda'],
      ['me fala o freio', 'Fluido de freio'], ['pneu traseiro', 'Pressão dos pneus'], ['motor', 'Série e motor']])('"%s"', (frase, rotulo) => {
      expect(comAtivo().entender([frase]).cartao.rotulo).toBe(rotulo);
    });
  });

  describe('4. chamar pelo nome e mandar calar', () => {
    it.each(['kolbi', 'ei kolbi', 'ô kolbi', 'kolby', 'colbi', 'colby', 'kolb', 'colb', 'kobi', 'cobi', 'kobe'])('"%s" é oi', (frase) => {
      expect(real().entender([frase])).toMatchObject({ fala: 'Opa! Qual é o carro?', perguntar: true });
    });
    it.each(['cala a boca', 'cala boca', 'fica quieto', 'quieto', 'chega'])('"%s" é parar', (frase) => {
      expect(real().entender([frase])).toMatchObject({ fala: 'Beleza.', perguntar: false });
    });
  });
});

describe('rodada 2: medida dita em voz alta e troca de carro', () => {
  const comAtivo = () => { const c = criarConversa({ anoAtual: 2026 }); c.entender(['C 200 2022']); return c; };
  const DE_QUAL = 'De qual carro? Fala o modelo e o ano.';
  const MANTEM = [
    'calibra a 35 libras', 'pneu a 35 libras', 'pneu calibrado a 35', 'pneu a 32 psi', 'roda a 120', 'a 150 Nm', 'roda a 150 newtons',
    'óleo a 300 graus', 'e 300 ml de óleo', 'quanto de óleo a 200 km', 'se 200 km rodados', 'a 100 por hora', 'tanque e 55 litros', 'e 35 libras',
  ];

  it.each(MANTEM)('"%s" mantém o ativo e nunca pergunta o carro', (frase) => {
    const c = comAtivo();
    const r = c.entender([frase]);
    expect(r.fala).not.toBe(DE_QUAL);
    expect(c.carro()).toMatchObject({ ano: 2022 });
    expect(c.carro().versao.id).toBe('c200-w206');
  });

  it.each([['calibra a 35 libras', 'Pressão dos pneus'], ['pneu a 32 psi', 'Pressão dos pneus'], ['tanque e 55 litros', 'Tanque de combustível']])(
    '"%s" responde a pergunta', (frase, rotulo) => {
      expect(comAtivo().entender([frase]).cartao.rotulo).toBe(rotulo);
    });

  it.each(['quanto de óleo do se 200', 'óleo do E 350', 'quanto de óleo na E 300'])('"%s" apaga o ativo e pergunta o carro', (frase) => {
    const c = comAtivo();
    expect(c.entender([frase]).fala).toBe(DE_QUAL);
    expect(c.carro()).toBeNull();
  });

  it.each([['E 300', 'E 300'], ['A 35', 'A 35'], ['A 35 2021', 'A 35'], ['AMG A 35', 'A 35'], ['classe E 53', 'E 53']])(
    '"%s" é fora da base', (frase, nome) => {
      const c = comAtivo();
      expect(c.entender([frase]).fala).toBe(`${nome} ainda não está na minha base. Confere no WIS.`);
      expect(c.carro()).toBeNull();
    });

  it.each([['quanto de óleo do A 35', 'A 35'], ['óleo da A 45', 'A 45'], ['óleo do E 53', 'E 53']])('"%s" é modelo fora da base', (frase, nome) => {
    const c = comAtivo();
    expect(c.entender([frase]).fala).toBe(`${nome} ainda não está na minha base. Confere no WIS.`);
    expect(c.carro()).toBeNull();
  });

  it.each(['calibra a 35 libras', 'pneu calibrado a 35', 'pneu a 35 libras', 'baixou pra 35 libras'])('"%s" não fala de outro carro', (frase) => {
    const c = comAtivo();
    const r = c.entender([frase]);
    expect(r.fala).not.toContain('ainda não está na minha base');
    expect(r.fala).not.toBe('De qual carro? Fala o modelo e o ano.');
    expect(c.carro().versao.id).toBe('c200-w206');
  });

  it('C 200 2022 por favor', () => {
    const c = comAtivo();
    expect(c.entender(['C 200 2022 por favor']).cartao.titulo).toBe('C 200 · 2022 · W206');
  });

  it.each(['são 2022', 'ah 2020', 'acho que é 2020', 'o carro é 2020', 'é esse carro 2020', 'tipo 2020 aqui'])('ligação nova: "%s" troca o ano', (frase) => {
    const c = comAtivo();
    c.entender([frase]);
    expect(c.carro().ano).toBe(Number(frase.match(/\d{4}/)[0]));
  });

  it.each(['outro carro', 'próximo carro', 'novo carro', 'trocar de carro', 'mudar de carro'])('"%s" apaga tudo e pergunta o carro', (frase) => {
    const c = criarConversa({ anoAtual: 2026 });
    c.entender(['quanto de óleo']);
    c.entender(['C 200']);
    const r = c.entender([frase]);
    expect(r).toMatchObject({ fala: DE_QUAL, perguntar: true, entendeu: true, cartao: null });
    expect(c.entender(['2022']).fala).toBe('Qual modelo de 2022?');
    const d = comAtivo();
    d.entender([frase]);
    expect(d.carro()).toBeNull();
    expect(d.entender(['quanto de óleo']).fala).toBe(DE_QUAL);
  });

  it.each(['troca o óleo a cada quanto', 'de quanto em quanto tempo troca o óleo'])('intervalo "%s" é sem-dado', (frase) => {
    expect(comAtivo().entender([frase]).fala).toBe('Isso eu não tenho confirmado. Confere no WIS.');
  });
});
