// As frases vieram do ouvido do celular ouvindo a voz sintética dizer cada nome.
import { it, expect } from 'vitest';
import { acharCarro } from '../../src/vivo/nomes.js';

const MODELOS = ['GLA 200', 'GLC 300', 'GLB 200', 'C 180', 'A 200', 'CLA 250', 'E 300', 'GLE 400', 'EQB 350', 'A 45', 'E 400', 'C 300'];

it.each([
  ['Quanto leva de óleo a gele a duzentos de dois mil e vinte e três?', 'GLA 200', 2023],
  ['Óleo da Giele B duzentos', 'GLB 200', null],
  ['Quanto de óleo vai na gélice é trezentos?', 'GLC 300', null],
  ['Quanto de óleo vai na gele se trezentos?', 'GLC 300', null],
  ['Qual óleo da giela é quatrocentos?', 'GLE 400', null],
  ['Óleo da selia duzentos e cinquenta.', 'CLA 250', null],
  ['Classa duzentos dois mil e vinte', 'A 200', 2020],
  ['É kebê trezentos e cinquenta.', 'EQB 350', null],
  ['É uma é trezentos, dois mil e vinte e dois.', 'E 300', 2022],
  ['quanto leva a C 180 2019', 'C 180', 2019],
  ['na Geia B eu troco sempre a arruela', 'GLB', null],
  ['Terminei o G a C', 'GLC', null],
  ['a classe B tá com barulho', 'B', null],
])('%s', (dito, modelo, ano) => { expect(acharCarro(dito, MODELOS)).toMatchObject({ modelo, ano }); });

it.each(['marca dez minutos pro óleo escorrer', 'liga a lanterna', 'trinta e cinco libras', 'se ela vier amanhã eu faço', 'ele a trocou ontem', 'e aí beleza', 'o gelo derreteu',
  'a gente vai ali', 'minha sogra tem 60 anos', 'ele pesa duzentos quilos', 'calibra a 35', ''])('não é carro: %s', (dito) => { expect(acharCarro(dito, MODELOS)).toBeNull(); });
