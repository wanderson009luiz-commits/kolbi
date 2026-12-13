import { describe, it, expect } from 'vitest';
import { palavras } from '../../src/cabeca/texto.js';

const juntar = (t) => palavras(t).join(' ');

describe('palavras', () => {
  it.each([
    ['Kolbi, C200 2022', 'kolbi c 200 2022'],
    ['cê duzentos, dois mil e vinte e dois', 'ce 200 2022'],
    ['GLC trezentos dois mil vinte e três', 'glc 300 2023'],
    ['2 mil e 22', '2022'],
    ['2000 e 22', '2022'],
    ['dois mil', '2000'],
    ['cento e oitenta', '180'],
    ['duzentos e cinquenta', '250'],
    ['C 2002022', 'c 200 2022'],
    ['óleo 0W20', 'oleo 0 w 20'],
    ['um C 200', 'um c 200'],
    ['vinte e um', '21'],
    ['C 200 e 300', 'c 200 e 300'],
    ['C 180 1.6 2018', 'c 180 1 6 2018'],
    ['C 180 1,6 2018', 'c 180 1 6 2018'],
    ['GLB 220 4MATIC', 'glb 220 4 matic'],
    ['que p**** é essa', 'que p**** e essa'],
    ['mil e quinhentos', '1500'],
    ['mil novecentos e noventa e nove', '1999'],
    ['dezesseis valvulas', '16 valvulas'],
    ['Ação', 'acao'],
  ])('%s', (texto, esperado) => {
    expect(juntar(texto)).toBe(esperado);
  });

  it.each([[null], [''], ['...'], [undefined]])('vazio: %s', (texto) => {
    expect(palavras(texto)).toEqual([]);
  });
});
