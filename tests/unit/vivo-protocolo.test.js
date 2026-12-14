import { it, expect } from 'vitest';
import { criarProtocolo, PASSOS } from '../../src/cabeca/protocolo.js';
import { guardaFalsa } from './vivo-ajuda.js';

it('anda um passo por vez, volta e guarda onde parou', () => {
  const guarda = guardaFalsa();
  const p = criarProtocolo({ guarda });
  expect(p.onde()).toEqual({ aberto: false });
  expect(p.comecar('GLA 200 2022')).toMatchObject({ aberto: true, passo: 1, de: 9, agora: 'Cobrir banco e volante' });
  expect(p.feito()).toMatchObject({ passo: 2, agora: 'Entrar com o XENTRY e tirar o AKT' });
  expect(criarProtocolo({ guarda }).onde()).toMatchObject({ carro: 'GLA 200 2022', passo: 2 });
  expect(p.voltar()).toMatchObject({ passo: 1 });
  expect(p.voltar()).toMatchObject({ passo: 1 });
});

it('não troca de carro sem confirmar', () => {
  const p = criarProtocolo({ guarda: guardaFalsa() });
  p.comecar('C 200');
  expect(p.comecar('A 200')).toMatchObject({ carro: 'C 200', aviso: expect.any(String) });
  expect(p.comecar('A 200', true)).toMatchObject({ carro: 'A 200', passo: 1 });
});

it('no fim diz quanto tempo levou e pede a causa', () => {
  let t = 0;
  const p = criarProtocolo({ guarda: guardaFalsa(), agora: () => t });
  p.comecar('C 200');
  for (let i = 1; i < PASSOS.length; i++) p.feito();
  t = 95 * 60000;
  expect(p.feito()).toMatchObject({ aberto: false, terminou: 'C 200', minutos: 95 });
  expect(p.onde()).toEqual({ aberto: false });
});

it('guardado estragado começa do zero', () => {
  for (const lixo of ['{', '{"passo":99}', '{"passo":-1}', '"x"']) expect(criarProtocolo({ guarda: guardaFalsa({ 'kolbi.protocolo': lixo }) }).onde()).toEqual({ aberto: false });
});
