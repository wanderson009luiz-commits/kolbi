import { describe, it, expect } from 'vitest';
import { criarConsulta } from '../../src/base/consulta.js';

const v = (id, modelo, serie, de, ate) => ({
  id, modelo, serie, de, ate, motor: 'M 999', resumo: 'inventado', fontes: ['f'], situacao: 'a_conferir',
});
const d = (id, serie, modelos, de, ate, campo, valor) => ({
  id, serie, modelos, de, ate, campo, valor, detalhe: 'x', fala: valor, fontes: ['f'], situacao: 'a_conferir',
});

const BASE = {
  FONTES: { f: { titulo: 'Fonte inventada', url: 'https://www2.mercedes-benz.com.br/x' } },
  VERSOES: [
    v('x1-a', 'X1 100', 'X1', 2015, 2018),
    v('x1-b', 'X1 100', 'Y1', 2018, 2020),
    v('x1-c', 'X1 100', 'Z1', 2021, null),
    v('x1-d', 'X1 200', 'X1', 2015, 2018),
  ],
  DADOS: [
    d('serie-oleo', 'X1', null, null, null, 'oleo', '9,9 L'),
    d('modelo-oleo', 'X1', ['X1 200'], null, null, 'oleo', '8,8 L'),
    d('janela-tanque', 'X1', null, 2016, 2017, 'tanque', '9,9 L'),
  ],
  FALTAS: [],
};
const consulta = criarConsulta({ base: BASE, anoAtual: 2026 });

describe('criarConsulta: modelos e séries', () => {
  it('modelos() e series() sem repetição, na ordem da base', () => {
    expect(consulta.modelos()).toEqual(['X1 100', 'X1 200']);
    expect(consulta.series()).toEqual(['X1', 'Y1', 'Z1']);
  });
});

describe('versoesDe', () => {
  it('ano fora da faixa devolve []', () => {
    expect(consulta.versoesDe('X1 100', 2010)).toEqual([]);
    expect(consulta.versoesDe('X1 200', 2019)).toEqual([]);
  });

  it('modelo que não existe devolve []', () => {
    expect(consulta.versoesDe('Q9 900', 2020)).toEqual([]);
  });

  it('ano com duas versões devolve as duas, na ordem da base', () => {
    expect(consulta.versoesDe('X1 100', 2018).map((x) => x.id)).toEqual(['x1-a', 'x1-b']);
  });

  it('ano: null devolve todas as versões do modelo', () => {
    expect(consulta.versoesDe('X1 100', null).map((x) => x.id)).toEqual(['x1-a', 'x1-b', 'x1-c']);
  });

  it('ate: null aceita anoAtual + 1 e recusa anoAtual + 2', () => {
    expect(consulta.versoesDe('X1 100', 2027).map((x) => x.id)).toEqual(['x1-c']);
    expect(consulta.versoesDe('X1 100', 2028)).toEqual([]);
  });

  it('o anoAtual é de quem cria a consulta', () => {
    const outra = criarConsulta({ base: BASE, anoAtual: 2030 });
    expect(outra.versoesDe('X1 100', 2031)).toHaveLength(1);
    expect(outra.versoesDe('X1 100', 2032)).toEqual([]);
  });
});

describe('dadoDe', () => {
  const versao = (id) => BASE.VERSOES.find((x) => x.id === id);

  it('linha do modelo vence linha da série', () => {
    expect(consulta.dadoDe(versao('x1-d'), 2016, 'oleo').id).toBe('modelo-oleo');
    expect(consulta.dadoDe(versao('x1-a'), 2016, 'oleo').id).toBe('serie-oleo');
  });

  it('campo ausente devolve null', () => {
    expect(consulta.dadoDe(versao('x1-a'), 2016, 'freio')).toBeNull();
  });

  it('dado só vale nos anos dele', () => {
    expect(consulta.dadoDe(versao('x1-a'), 2015, 'tanque')).toBeNull();
    expect(consulta.dadoDe(versao('x1-a'), 2016, 'tanque').id).toBe('janela-tanque');
    expect(consulta.dadoDe(versao('x1-a'), 2017, 'tanque').id).toBe('janela-tanque');
    expect(consulta.dadoDe(versao('x1-a'), 2018, 'tanque')).toBeNull();
  });

  it('dado de outra série não vale', () => {
    expect(consulta.dadoDe(versao('x1-b'), 2019, 'oleo')).toBeNull();
  });
});

describe('fonteDe', () => {
  it('devolve a fonte pela chave', () => {
    expect(consulta.fonteDe('f').titulo).toBe('Fonte inventada');
  });
});

describe('criarConsulta sem argumentos', () => {
  it('usa a base real', () => {
    const real = criarConsulta();
    expect(real.modelos()).toContain('C 200');
    expect(real.series()).toContain('W206');
  });
});
