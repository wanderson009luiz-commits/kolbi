import { describe, it, expect } from 'vitest';
import { compactar, pontuarFrase, resumir, decidir } from '../../teste-voz/pontuar.js';

describe('pontuar', () => {
  it('compacta acentos, caixa, espaços e pontuação', () => {
    expect(compactar('C-200, Pressão 5,2 bar')).toBe('c200pressao52bar');
    expect(compactar(null)).toBe('');
  });
  it('acerta termo com qualquer alternativa', () => {
    expect(pontuarFrase('kolbi c 200 dois mil e vinte e dois', [['C 200'], ['2022', 'dois mil e vinte e dois']]))
      .toEqual({ acertos: 2, total: 2, perdidos: [] });
  });
  it('lista a primeira alternativa do termo perdido', () => {
    expect(pontuarFrase('kolbi c 300 2022', [['C 200'], ['2022']]))
      .toEqual({ acertos: 1, total: 2, perdidos: ['C 200'] });
  });
  it('transcrição nula perde tudo', () => {
    expect(pontuarFrase(null, [['feito']])).toEqual({ acertos: 0, total: 1, perdidos: ['feito'] });
  });
  it('resume taxa de termos e frases perfeitas', () => {
    expect(resumir([
      { transcricao: 'feito', termos: [['feito']] },
      { transcricao: 'proximo', termos: [['próximo'], ['passo']] },
    ])).toEqual({ taxaTermos: 2 / 3, frasesPerfeitas: 1, totalFrases: 2 });
    expect(resumir([])).toEqual({ taxaTermos: 0, frasesPerfeitas: 0, totalFrases: 0 });
  });
  it('decide pelo limite de 90%', () => {
    expect(decidir({})).toBe('sem-dados');
    expect(decidir({ navegadorA54: 0.9 })).toBe('a54-navegador');
    expect(decidir({ navegadorA54: 0.8, whisperA54: 0.93 })).toBe('a54-nuvem');
    expect(decidir({ navegadorA54: 0.8, whisperA54: 0.85 })).toBe('testar-lapela');
    expect(decidir({ navegadorA54: 0.8, whisperA54: 0.85, whisperLapela: 0.95 })).toBe('comprar-microfone');
    expect(decidir({ navegadorA54: 0.8, whisperA54: 0.85, navegadorLapela: 0.7, whisperLapela: 0.8 })).toBe('repensar');
  });
});

describe('pontuar por palavras inteiras', () => {
  it('a alternativa precisa ser palavras inteiras e seguidas da transcrição', () => {
    expect(pontuarFrase('efeito', [['feito']]).acertos).toBe(0);
    expect(pontuarFrase('kolbi glc 200', [['C 200']]).acertos).toBe(0);
    for (const t of ['kolbi c 200', 'kolbi C200', 'kolbi c-200.']) expect(pontuarFrase(t, [['C 200']]).acertos).toBe(1);
  });
  it('número com vírgula ou ponto fica inteiro: 5,2 não é 52', () => {
    expect(pontuarFrase('deu 52 bar', [['5,2']]).acertos).toBe(0);
    expect(pontuarFrase('deu 5,2 bar', [['5,2']]).acertos).toBe(1);
    expect(pontuarFrase('deu 5.2 bar', [['5,2']]).acertos).toBe(1);
    expect(pontuarFrase('deu 6,5 ml', [['65']]).acertos).toBe(0);
    expect(pontuarFrase('deu 65ml', [['65'], ['ml']]).acertos).toBe(2);
  });
  it('número por extenso não acerta como pedaço de um número maior', () => {
    expect(pontuarFrase('classe a 200 dois mil e vinte', [['dois mil e vinte']]).acertos).toBe(1);
    expect(pontuarFrase('classe a 200 dois mil e vinte e dois', [['dois mil e vinte']]).acertos).toBe(0);
    expect(pontuarFrase('classe a 200 dois mil e vinte e um', [['dois mil e vinte']]).acertos).toBe(0);
    expect(pontuarFrase('a proveta deu cento e sessenta e cinco', [['sessenta e cinco']]).acertos).toBe(0);
    expect(pontuarFrase('falha pê zero quatro cinco cinco cinco', [['pê zero quatro cinco cinco']]).acertos).toBe(0);
    expect(pontuarFrase('kolbi cê duzentos dois mil e vinte e dois', [['dois mil e vinte e dois']]).acertos).toBe(1);
  });
});
