import { it, expect } from 'vitest';
import { criarVigia, numeros } from '../../src/vivo/vigia.js';

const valores = (t) => numeros(t).map((n) => n.valor);

it('a mesma medida falada de vários jeitos vira um número só', () => {
  for (const t of ['6,6 litros', '6.6 litros', 'seis vírgula seis litros']) expect(valores(t), t).toEqual(['6.6']);
  expect(valores('seis litros e meio')).toEqual(['6.5']);
  expect(valores('6 e meio litros')).toEqual(['6.5']);
  expect(valores('meio litro')).toEqual(['0.5']);
  expect(valores('meia hora')).toEqual([]);
});

it('acusa número técnico que não veio de lugar nenhum', () => {
  const v = criarVigia();
  v.permitir('{"diga":"Óleo do motor: 6,6 litros, com filtro"}');
  expect(v.suspeitos('Leva seis vírgula seis litros.')).toEqual([]);
  expect(v.suspeitos('Leva 7 litros e aperta com 130 newton-metro.')).toEqual(['7', '130']);
});

it('"cinco e oito litros" é jeito falado de 5,8', () => {
  const v = criarVigia();
  v.permitir('leva cinco vírgula oito litros');
  expect(v.suspeitos('Anotado: 5 e 8 litros.')).toEqual([]);
  expect(v.suspeitos('Anotado: 5,8 litros.')).toEqual([]);
});

it('número sem unidade técnica passa: ano, passo, quantidade', () => {
  expect(criarVigia().suspeitos('C 200 de 2019, passo 3 de 9, 4 parafusos.')).toEqual([]);
});
