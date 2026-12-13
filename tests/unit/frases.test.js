import { it, expect } from 'vitest';
import { FRASES } from '../../teste-voz/frases.js';
import { pontuarFrase } from '../../teste-voz/pontuar.js';

it('20 frases com ids f01 a f20', () => {
  expect(FRASES.map((f) => f.id)).toEqual(Array.from({ length: 20 }, (_, i) => `f${String(i + 1).padStart(2, '0')}`));
});
it('o próprio texto acerta todos os termos', () => {
  for (const f of FRASES) expect(pontuarFrase(f.texto, f.termos).perdidos).toEqual([]);
});

const termosDe = (id) => FRASES.find((f) => f.id === id).termos;

it.each([
  ['f01', 'Kolbi GLC 200 2022', 1, ['C 200']],
  ['f08', 'classe GLA 200 dois mil e vinte e dois', 0, ['A 200', '2020']],
  ['f17', 'A pressão de baixa deu 52 bar', 2, ['5,2']],
  ['f18', 'A proveta deu 6,5 ml', 2, ['65']],
  ['f18', 'A proveta deu 165 em lá', 1, ['65', 'mililitros']],
  ['f13', 'efeito', 0, ['feito']],
  // O mesmo modelo errado, com as letras separadas ou ditas pelo nome.
  ['f01', 'Kolbi G L C 200 2022', 1, ['C 200']],
  ['f01', 'Kolbi GL C200 2022', 1, ['C 200']],
  ['f01', 'Kolbi gê ele cê 200 2022', 1, ['C 200']],
  ['f08', 'C.L.A. 200, 2020', 1, ['A 200']],
  // Decimal falado é um número só: 65,5 não é 65.
  ['f18', 'A proveta deu 65 vírgula 5 ml', 2, ['65']],
  ['f18', 'A proveta deu sessenta e cinco vírgula cinco mililitros', 2, ['65']],
])('modelo ou número errado não conta como acerto: %s "%s"', (id, transcricao, acertos, perdidos) => {
  expect(pontuarFrase(transcricao, termosDe(id))).toMatchObject({ acertos, perdidos });
});
it.each([
  ['f01', 'Col B C 200 2022'],
  ['f01', 'Kolbi é C 200, é 2022'],
  ['f02', 'agora G L A 200 2021'],
  ['f03', 'novo carro GL C300 2023'],
  ['f08', 'classe a 200 2020'],
  ['f17', 'a pressão de baixa deu 5 vírgula 2 bar'],
  ['f17', 'a pressão de baixa deu cinco vírgula dois bar'],
])('certo escrito de outro jeito conta tudo: %s "%s"', (id, transcricao) => {
  expect(pontuarFrase(transcricao, termosDe(id)).perdidos).toEqual([]);
});
it('"em 254" e "eme 254" valem como M 254', () => {
  expect(pontuarFrase('esse é o motor em 254', termosDe('f07')).perdidos).toEqual([]);
  expect(pontuarFrase('esse é o motor eme 254', termosDe('f07')).perdidos).toEqual([]);
});
