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
