import { it, expect } from 'vitest';
import { emPalavras, porExtensoTudo } from '../../src/voz/extenso.js';

it.each([[0, 'zero'], [16, 'dezesseis'], [21, 'vinte e um'], [100, 'cem'], [101, 'cento e um'], [229, 'duzentos e vinte e nove'], [1000, 'mil'], [1100, 'mil e cem'],
  [1999, 'mil novecentos e noventa e nove'], [2023, 'dois mil e vinte e três'], [2500, 'dois mil e quinhentos'], [45000, 'quarenta e cinco mil']])('%i: %s', (n, dito) => { expect(emPalavras(n)).toBe(dito); });

it.each([
  ['Óleo do motor: 5,1 litros com filtro, norma 229.71, 0W-20.', 'Óleo do motor: cinco vírgula um litros com filtro, norma duzentos e vinte e nove ponto setenta e um, zero dáblio vinte.'],
  ['GLA 200 de 2023', 'gê éle á duzentos de dois mil e vinte e três'],
  ['C 180, A 200, EQB 350, A 45 S', 'cê cento e oitenta, á duzentos, é quê bê trezentos e cinquenta, á quarenta e cinco ésse'],
  ['E 300 d', 'é trezentos dê'],
  ['M 254, OM 654, W206', 'ême duzentos e cinquenta e quatro, ó ême seiscentos e cinquenta e quatro, dáblio duzentos e seis'],
  ['São 14:30 e são 9:00', 'São quatorze e trinta e são nove horas'],
  ['Faltam 2 horas e 2 minutos', 'Faltam duas horas e dois minutos'],
  ['*Troca* de 1.500 km', 'Troca de mil e quinhentos quilômetros'],
  ['Confere no WIS: DOT 4, 12 V, 90 °C', 'Confere no uís: dót quatro, doze volts, noventa graus'],
  ['Deu 27% 😀', 'Deu vinte e sete por cento'],
  ['O dono e a moto. OK?', 'O dono e a moto. ok?'],
])('%s', (escrito, falado) => { expect(porExtensoTudo(escrito)).toBe(falado); });

it('não sobra dígito nenhum para a voz', () => {
  for (const t of ['Final 000123', 'peça 123456789', '0,5 bar a 20 graus', '1ª troca aos 10.000']) expect(porExtensoTudo(t)).not.toMatch(/\d/);
});
