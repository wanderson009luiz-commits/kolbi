import { describe, it, expect } from 'vitest';
import { FONTES, VERSOES, DADOS, FALTAS } from '../../src/base/carros.js';

const repetidos = (lista) => lista.filter((x, i) => lista.indexOf(x) !== i);
const CAMPOS_OBRIGATORIOS = ['oleo', 'norma', 'tanque', 'roda', 'pneu'];
const ANO_FINAL = 2026;
const modelosDaSerie = (serie) => new Set(VERSOES.filter((v) => v.serie === serie).map((v) => v.modelo));
const valeNoAno = (d, ano) => (d.de === null || d.de <= ano) && (d.ate === null || ano <= d.ate);

describe('base real: fontes', () => {
  it('tem o tamanho esperado', () => {
    expect(Object.keys(FONTES)).toHaveLength(136);
    expect(VERSOES).toHaveLength(30);
    expect(DADOS).toHaveLength(104);
    expect(FALTAS).toHaveLength(46);
  });

  it('toda URL é https e de um dos dois sites oficiais', () => {
    for (const [chave, f] of Object.entries(FONTES)) {
      expect(f.titulo, chave).toBeTruthy();
      expect(f.url.startsWith('https://'), chave).toBe(true);
      expect(['www2.mercedes-benz.com.br', 'imprensa.mercedes-benz.com.br'], chave).toContain(new URL(f.url).hostname);
    }
  });

  it('cada versão e cada dado tem de 1 a 3 fontes, todas em FONTES', () => {
    for (const x of [...VERSOES, ...DADOS]) {
      expect(x.fontes.length, x.id).toBeGreaterThanOrEqual(1);
      expect(x.fontes.length, x.id).toBeLessThanOrEqual(3);
      for (const chave of x.fontes) expect(FONTES[chave], `${x.id}: ${chave}`).toBeDefined();
    }
  });

  it('nenhuma fonte sobra sem uso', () => {
    const usadas = new Set([...VERSOES, ...DADOS].flatMap((x) => x.fontes));
    expect(Object.keys(FONTES).filter((c) => !usadas.has(c))).toEqual([]);
  });
});

describe('base real: versões', () => {
  it('ids únicos', () => {
    expect(repetidos(VERSOES.map((v) => v.id))).toEqual([]);
  });

  it('anos em ordem e situação válida', () => {
    for (const v of VERSOES) {
      expect(v.de, v.id).toBeLessThanOrEqual(v.ate ?? 9999);
      expect(['a_conferir', 'confirmado'], v.id).toContain(v.situacao);
      expect(v.motor, v.id).toBeTruthy();
      expect(v.resumo, v.id).toBeTruthy();
    }
  });
});

describe('base real: dados', () => {
  it('ids únicos', () => {
    expect(repetidos(DADOS.map((d) => d.id))).toEqual([]);
  });

  it('anos em ordem, situação válida, valor, detalhe e fala preenchidos, fala sem ponto final', () => {
    for (const d of DADOS) {
      expect(d.de ?? 0, d.id).toBeLessThanOrEqual(d.ate ?? 9999);
      expect(['a_conferir', 'confirmado'], d.id).toContain(d.situacao);
      expect(d.valor.trim(), d.id).not.toBe('');
      expect(d.detalhe.trim(), d.id).not.toBe('');
      expect(d.fala.trim(), d.id).not.toBe('');
      expect(d.fala.endsWith('.'), d.id).toBe(false);
    }
  });

  it('toda série existe em VERSOES e todo modelo citado existe na série', () => {
    for (const d of DADOS) {
      const modelos = modelosDaSerie(d.serie);
      expect(modelos.size, `${d.id}: série ${d.serie}`).toBeGreaterThan(0);
      for (const m of d.modelos ?? []) expect(modelos.has(m), `${d.id}: ${m}`).toBe(true);
    }
  });

  it('nenhum par de dados cobre o mesmo modelo, ano e campo', () => {
    const vistos = new Map();
    const conflitos = [];
    for (const v of VERSOES) {
      for (let ano = v.de; ano <= (v.ate ?? ANO_FINAL); ano++) {
        for (const d of DADOS) {
          if (d.serie !== v.serie || !(d.modelos === null || d.modelos.includes(v.modelo)) || !valeNoAno(d, ano)) continue;
          const chave = `${v.modelo} ${v.serie} ${ano} ${d.campo} ${d.modelos === null ? 'serie' : 'modelo'}`;
          if (vistos.has(chave)) conflitos.push(`${vistos.get(chave)} e ${d.id}: ${chave}`);
          else vistos.set(chave, d.id);
        }
      }
    }
    expect(conflitos).toEqual([]);
  });

  it('em todo ano de cada versão, óleo, norma, tanque, roda e pneu têm dado ou falta', () => {
    const buracos = [];
    for (const v of VERSOES) {
      for (let ano = v.de; ano <= (v.ate ?? ANO_FINAL); ano++) {
        for (const campo of CAMPOS_OBRIGATORIOS) {
          const temDado = DADOS.some((d) => d.serie === v.serie && d.campo === campo
            && (d.modelos === null || d.modelos.includes(v.modelo)) && valeNoAno(d, ano));
          const temFalta = FALTAS.some((f) => f.versao === v.id && f.campo === campo);
          if (!temDado && !temFalta) buracos.push(`${v.id} ${ano} ${campo}`);
        }
      }
    }
    expect(buracos).toEqual([]);
  });

  it('pneu não tem dígito no valor: a pressão vem da etiqueta do carro', () => {
    for (const d of DADOS.filter((x) => x.campo === 'pneu')) expect(d.valor, d.id).not.toMatch(/\d/);
  });

  it('em óleo, tanque e roda, todo número do valor aparece na fala', () => {
    for (const d of DADOS.filter((x) => ['oleo', 'tanque', 'roda'].includes(x.campo))) {
      const numeros = d.valor.match(/\d+(?:[.,]\d+)?/g) ?? [];
      expect(numeros.length, d.id).toBeGreaterThan(0);
      for (const n of numeros) expect(d.fala, `${d.id}: ${n}`).toContain(n.replace(/,0$/, ''));
    }
  });
});

describe('base real: faltas', () => {
  it('toda falta aponta versão que existe e campo sem dado', () => {
    const ids = new Set(VERSOES.map((v) => v.id));
    for (const f of FALTAS) {
      expect(ids.has(f.versao), f.versao).toBe(true);
      expect(f.motivo.trim(), f.versao).not.toBe('');
      const v = VERSOES.find((x) => x.id === f.versao);
      const algumAno = [];
      for (let ano = v.de; ano <= (v.ate ?? ANO_FINAL); ano++) {
        for (const d of DADOS) {
          if (d.serie === v.serie && d.campo === f.campo && (d.modelos === null || d.modelos.includes(v.modelo)) && valeNoAno(d, ano)) algumAno.push(`${d.id} ${ano}`);
        }
      }
      expect(algumAno, `${f.versao} ${f.campo}`).toEqual([]);
    }
  });
});
