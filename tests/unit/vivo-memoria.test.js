import { it, expect, vi } from 'vitest';
import { criarMemoria, semDadoDeCliente } from '../../src/vivo/memoria.js';
import { guardaFalsa } from './vivo-ajuda.js';

const servidorMudo = { sincronizar: () => Promise.reject(new Error('sem-internet')) };
const nova = (extra = {}) => {
  let n = 0;
  return criarMemoria({ guarda: guardaFalsa(), servidor: servidorMudo, agora: () => 1_790_000_000_000 + n * 1000, novoId: () => `id-${++n}`, ...extra });
};

it('placa, chassi, CPF e telefone não entram', () => {
  for (const t of ['placa ABC1D23', 'placa abc1d23', 'placa KGB-1234', 'placa KGB 1234', 'placa kgb1234', 'WDD2050421F123456', 'CPF 123.456.789-09', 'liga 81 98765-4321']) {
    expect(semDadoDeCliente(t), t).toContain('não guardad');
  }
});

it('ano, rotação, norma, código de motor e modelo continuam', () => {
  for (const t of ['o ano 2018 leva 6,6 litros', 'com 1500 rpm', 'pela 2015', 'GLA 2021 tem', 'gla 2021', 'CLA 2019', 'norma 229.52', 'ISO 9001', 'motor M 270', '130 Nm', 'motor 264.915', 'A 200 2016']) {
    expect(semDadoDeCliente(t), t).toBe(t);
  }
});

it('anota, acha pelo carro e pelo assunto e sobrevive a recarregar', () => {
  const guarda = guardaFalsa();
  const m = nova({ guarda });
  m.anotar({ tipo: 'dado', carro: 'A 200', ano: 2016, assunto: 'óleo do motor', texto: 'Leva 5,8 litros de óleo.' });
  m.anotar({ tipo: 'caso', carro: 'C 180', assunto: 'barulho na suspensão', texto: 'Era a bieleta.' });
  const depois = nova({ guarda });
  expect(depois.todos()).toHaveLength(2);
  expect(depois.buscar({ texto: 'oleo', carro: 'a200' })[0].texto).toBe('Leva 5,8 litros de óleo.');
  expect(depois.buscar({ texto: 'barulhos suspensão' })[0].texto).toBe('Era a bieleta.');
  expect(depois.buscar({ texto: 'airbag' })).toEqual([]);
});

it('ensinar a mesma coisa duas vezes não duplica; valor diferente vira outra', () => {
  const m = nova();
  const a = m.anotar({ tipo: 'dado', carro: 'A 200', ano: 2016, texto: 'A 200 2016 leva 5,8 litros de óleo.' });
  const b = m.anotar({ tipo: 'dado', carro: 'A200', ano: 2016, texto: 'O A 200 2016 leva 5,8 litros de óleo' });
  expect(b.id).toBe(a.id);
  m.anotar({ tipo: 'dado', carro: 'A 200', ano: 2016, texto: 'A 200 2016 leva 6,1 litros de óleo.' });
  expect(m.todos()).toHaveLength(2);
});

it('corrige e apaga; apagada some da busca', () => {
  const m = nova();
  const { id } = m.anotar({ tipo: 'dado', carro: 'A 200', texto: 'Leva 5 litros.' });
  m.mudar(id, { texto: 'Leva 5,8 litros.' });
  expect(m.todos()[0].texto).toBe('Leva 5,8 litros.');
  m.mudar(id, { apagado: true });
  expect(m.todos()).toEqual([]);
  expect(m.mudar(id, { texto: 'x' })).toBeNull();
});

it('vazio não anota e tipo estranho vira lição', () => {
  const m = nova();
  expect(m.anotar({ tipo: 'dado', texto: '   ' })).toBeNull();
  expect(m.anotar({ tipo: 'virus', texto: 'Aperta em cruz.' }).tipo).toBe('licao');
});

it('guardado estragado não derruba', () => {
  expect(nova({ guarda: guardaFalsa({ 'kolbi.memoria': '{quebrado' }) }).todos()).toEqual([]);
  expect(nova({ guarda: guardaFalsa({ 'kolbi.memoria': '[null,{"id":1}]' }) }).todos()).toEqual([]);
});

it('sincroniza: manda o que falta, traz o novo e o mais recente vence', async () => {
  const recebido = [];
  const servidor = {
    sincronizar: vi.fn(async (enviar, desde) => {
      recebido.push({ enviar, desde });
      return { memoria: [{ id: 'de-fora', tipo: 'pessoa', carro: '', ano: null, assunto: 'nome', texto: 'Se chama Fulano.', criado_em: '2026-12-01T10:00:00+00:00', mudou_em: '2026-12-01T10:00:00+00:00', apagado: false }], ate: '2026-12-14T00:00:00Z' };
    }),
  };
  const m = nova({ servidor });
  m.anotar({ tipo: 'licao', texto: 'Aperta em cruz.' });
  expect(m.pendentes()).toBe(1);
  expect(await m.sincronizar()).toBe(true);
  expect(m.pendentes()).toBe(0);
  expect(recebido[0].enviar[0]).not.toHaveProperty('enviado');
  expect(m.todos().map((x) => x.id).sort()).toEqual(['de-fora', 'id-1']);
  await m.sincronizar();
  expect(recebido[1]).toEqual({ enviar: [], desde: '2026-12-14T00:00:00Z' });
  expect(m.todos()).toHaveLength(2);
});

it('sem internet, guarda e tenta depois', async () => {
  const m = nova();
  m.anotar({ tipo: 'licao', texto: 'Aperta em cruz.' });
  expect(await m.sincronizar()).toBe(false);
  expect(m.pendentes()).toBe(1);
});
