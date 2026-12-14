import { it, expect, vi, beforeEach } from 'vitest';
import { criarConsulta } from '../../src/base/consulta.js';
import { criarProtocolo } from '../../src/cabeca/protocolo.js';
import { criarFerramentas, declaracoes, VOZES } from '../../src/vivo/ferramentas.js';
import { criarMemoria } from '../../src/vivo/memoria.js';
import { criarVigia } from '../../src/vivo/vigia.js';
import { guardaFalsa } from './vivo-ajuda.js';

const consulta = criarConsulta();
let p;
beforeEach(() => {
  const guarda = guardaFalsa();
  let n = 0;
  p = {
    consulta, protocolo: criarProtocolo({ guarda }), vigia: criarVigia(),
    memoria: criarMemoria({ guarda, servidor: { sincronizar: async () => ({ memoria: [] }) }, novoId: () => `id-${++n}` }),
    cartao: { mostrar: vi.fn(), esconder: vi.fn() }, humor: { mostrar: vi.fn() }, tirarFoto: vi.fn(async () => 'FOTO'),
    aparelho: null, acoes: { foto: vi.fn(), voz: vi.fn(), dormir: vi.fn() }, dito: '', anoAtual: 2026,
  };
  p.fazer = criarFerramentas({ ...p, ouvido: () => p.dito });
});
const cartao = () => p.cartao.mostrar.mock.calls.at(-1)?.[0];

it('toda ferramenta declarada existe, trava a conversa e tem descrição', async () => {
  const todas = declaracoes({ comAparelho: true });
  expect(new Set(todas.map((d) => d.name)).size).toBe(todas.length);
  for (const d of todas) {
    expect(d).toMatchObject({ behavior: 'BLOCKING', description: expect.any(String), parameters: { type: 'object' } });
    for (const campo of d.parameters.required) expect(d.parameters.properties).toHaveProperty(campo);
    expect((await p.fazer(d.name, {})).erro).not.toBe('Ferramenta desconhecida.');
  }
  expect(declaracoes().some((d) => d.name === 'aparelho')).toBe(false);
  expect(await p.fazer('toString', {})).toEqual({ erro: 'Ferramenta desconhecida.' });
});

it('carro conhecido: diz o do manual, mostra o cartão e libera o número', async () => {
  const r = await p.fazer('consultar_carro', { modelo: 'C 200', ano: 2019, assunto: 'óleo do motor' });
  expect(r.versoes[0].pode_dizer_do_manual[0].diga).toContain('6 vírgula 6 litros');
  expect(cartao()).toMatchObject({ situacao: 'manual', valor: '6,6 L' });
  expect(p.vigia.suspeitos('Leva 6,6 litros.')).toEqual([]);
  expect(p.vigia.suspeitos('Leva 8 litros.')).toEqual(['8']);
});

it('aceita o modelo escrito de vários jeitos', async () => {
  for (const modelo of ['C200', 'c 200', 'Mercedes C 200 Avantgarde', 'Classe C 200 Sedan']) {
    expect((await p.fazer('consultar_carro', { modelo, ano: 2019, assunto: 'oleo' })).carro_na_base, modelo).toBe(true);
  }
});

it('a IA esqueceu o ano: vale o que o dono acabou de dizer, e depois o do carro de agora', async () => {
  p.dito = 'Quanto de óleo leva o C200 de 2019?';
  expect((await p.fazer('consultar_carro', { modelo: 'C 200', ano: 0, assunto: 'oleo' })).versoes).toHaveLength(1);
  p.dito = 'E o torque da roda?';
  const r = await p.fazer('consultar_carro', { modelo: 'C 200', ano: 0, assunto: 'roda' });
  expect(r.versoes[0].carro).toContain('C 200 2019');
  expect((await p.fazer('consultar_carro', { modelo: 'GLA 200', ano: 0, assunto: 'roda' })).falta).toBe('ano');
});

it('o carro do protocolo vale para a pergunta seguinte', async () => {
  await p.fazer('protocolo', { acao: 'comecar', carro: 'GLA 200 2022' });
  expect(cartao()).toMatchObject({ situacao: 'passo', rotulo: 'Passo 1 de 9' });
  expect((await p.fazer('consultar_carro', { modelo: 'GLA 200', ano: 0, assunto: 'roda' })).versoes[0].carro).toContain('2022');
});

it('"Classe C" sozinho pede o modelo, sem dizer que não conhece', async () => {
  const r = await p.fazer('consultar_carro', { modelo: 'Classe C', ano: 2019, assunto: 'oleo' });
  expect(r.falta).toBe('modelo');
  expect(r.tenho).toContain('C 200');
  expect(r.tenho.every((m) => /^C \d/.test(m))).toBe(true);
});

it('carro que ele não sabe: pede, anota como foi dito e depois responde com o que aprendeu', async () => {
  const pergunta = { modelo: 'Sprinter 415', ano: 2018, assunto: 'óleo do motor' };
  const antes = await p.fazer('consultar_carro', pergunta);
  expect(antes).toMatchObject({ carro_na_base: false });
  expect(antes.responda).toContain('anote');
  const anotou = await p.fazer('anotar', { tipo: 'dado', carro: 'Sprinter 415', ano: 2018, assunto: 'óleo do motor', texto: 'Sprinter 415 2018 leva 11,5 litros de óleo' });
  expect(anotou.confirme).toContain('11 vírgula 5 litros');
  expect(p.humor.mostrar).toHaveBeenCalledWith('entendi');
  const depois = await p.fazer('consultar_carro', pergunta);
  expect(depois.pode_dizer_do_dono[0].diga).toContain('11 vírgula 5 litros');
  expect(depois.responda).toBe('Use o que o dono ensinou.');
  expect(cartao()).toMatchObject({ situacao: 'ensinado' });
});

it('o que ele ensinou de um carro não vaza para outro', async () => {
  await p.fazer('anotar', { tipo: 'dado', carro: 'A 200', ano: 2016, assunto: 'óleo do motor', texto: 'A 200 2016 leva 5,8 litros de óleo' });
  const r = await p.fazer('consultar_carro', { modelo: 'A 250', ano: 2016, assunto: 'óleo do motor' });
  expect(JSON.stringify(r)).not.toContain('5 vírgula 8');
});

it('assunto fora da base usa a anotação ou pede', async () => {
  const pergunta = { modelo: 'C 200', ano: 2019, assunto: 'torque do bujão do cárter' };
  expect((await p.fazer('consultar_carro', pergunta)).responda).toContain('não tem esse dado');
  await p.fazer('anotar', { tipo: 'dado', carro: 'C 200', ano: 2019, assunto: 'torque do bujão do cárter', texto: 'Bujão do cárter com 30 Nm' });
  expect((await p.fazer('consultar_carro', pergunta)).pode_dizer_do_dono[0].diga).toContain('30 newton-metro');
});

it('procura, corrige e esquece anotações', async () => {
  await p.fazer('anotar', { tipo: 'caso', carro: 'GLC 250', assunto: 'barulho na frente', texto: 'Barulho na frente era a bandeja.' });
  const { achei } = await p.fazer('buscar_memoria', { palavras: 'barulho frente' });
  expect(achei[0].texto).toBe('Barulho na frente era a bandeja.');
  expect(await p.fazer('corrigir_memoria', { id: achei[0].id, texto: 'Barulho na frente era a bieleta.' })).toMatchObject({ corrigido: true });
  expect(await p.fazer('corrigir_memoria', { id: achei[0].id, apagar: true })).toEqual({ apagado: true });
  expect((await p.fazer('buscar_memoria', { palavras: 'barulho frente' })).achei).toEqual([]);
});

it('câmera: manda a foto; sem permissão, explica', async () => {
  expect((await p.fazer('olhar', { lado: 'tras' })).foto).toBe('enviada');
  expect(p.acoes.foto).toHaveBeenCalledWith('FOTO');
  p.tirarFoto.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'NotAllowedError' }));
  expect((await p.fazer('olhar', {})).erro).toContain('sem permissão');
});

it('etanol pela proveta e valor impossível', async () => {
  expect(await p.fazer('calcular_etanol', { volume: 63 })).toMatchObject({ teor_de_etanol_por_cento: 27 });
  expect(await p.fazer('calcular_etanol', { volume: 130 })).toHaveProperty('erro');
  expect(await p.fazer('calcular_etanol', {})).toHaveProperty('erro');
});

it('tela grande não aceita número sem fonte', async () => {
  expect(await p.fazer('mostrar', { titulo: 'Torque', palavra: '45 Nm' })).toHaveProperty('erro');
  expect(await p.fazer('mostrar', { titulo: 'Torquímetro em alemão', palavra: 'der Drehmomentschlüssel' })).toEqual({ na_tela: true });
});

it('voz, despedida e aparelho', async () => {
  expect(await p.fazer('mudar_voz', { voz: 'Kore' })).toEqual({ feito: true });
  expect(p.acoes.voz).toHaveBeenCalledWith('Kore');
  expect(await p.fazer('mudar_voz', { voz: 'Robocop' })).toHaveProperty('erro');
  expect(Object.keys(VOZES)).toContain('Puck');
  await p.fazer('encerrar_conversa', {});
  expect(p.acoes.dormir).toHaveBeenCalled();
  expect(await p.fazer('aparelho', { acao: 'bateria' })).toHaveProperty('erro');
});
