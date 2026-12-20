import { it, expect, vi, beforeEach } from 'vitest';
import { criarConsulta } from '../../src/base/consulta.js';
import { criarProtocolo } from '../../src/cabeca/protocolo.js';
import { criarEvolucao } from '../../src/vivo/evolucao.js';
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
    cartao: { mostrar: vi.fn(), esconder: vi.fn() }, humor: { mostrar: vi.fn() }, tirarFoto: vi.fn(async () => 'FOTO'), pesquisar: vi.fn(),
    cronometro: { comecar: vi.fn(() => null), parar: vi.fn(() => null), todos: () => [] },
    aparelho: null, acoes: { voz: vi.fn(), dormir: vi.fn() }, dito: '', agora: () => Date.UTC(2026, 11, 14, 12),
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

it('pergunta pelo motor: diz desde quando e em quais carros do Brasil', async () => {
  for (const [modelo, assunto] of [['geral', 'motor 254'], ['M 254', ''], ['M254', 'ano de início'], ['motor 254', 'ano'], ['254', 'motor']]) {
    const r = await p.fazer('consultar_carro', { modelo, ano: 0, assunto });
    expect(r, `${modelo} ${assunto}`).toMatchObject({ motor: 'M 254', no_brasil_desde: 2022 });
    expect(r.carros_com_este_motor.join()).toContain('C 300 W206, de 2022 a hoje');
  }
  expect(cartao()).toMatchObject({ titulo: 'Motor', valor: 'M 254 · 2022', detalhe: 'C 200 · C 300 · GLC 300', situacao: 'manual' });
  expect((await p.fazer('consultar_carro', { modelo: 'OM 654', ano: 0, assunto: '' })).motor).toBe('OM 654');
  expect((await p.fazer('consultar_carro', { modelo: 'motor 999', ano: 0, assunto: '' })).carro_na_base).toBe(false);
  expect((await p.fazer('consultar_carro', { modelo: 'C 200', ano: 2019, assunto: 'motor 254' })).carro_na_base).toBe(true);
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

it('lição comprida: confirma só o assunto; com número, relê tudo', async () => {
  const longa = 'O AKT é um teste de entrada que busca as informações do veículo e coloca na nuvem. Em seguida vêm os testes que imprimem os erros.';
  expect((await p.fazer('anotar', { tipo: 'licao', assunto: 'AKT', texto: longa })).confirme).toBe('Anotado: AKT. Não releia o resto.');
  expect((await p.fazer('anotar', { tipo: 'licao', assunto: 'proveta', texto: `${longa} São 50 mL.` })).confirme).toContain('50');
});
it('o que ele ensinou de um carro não vaza para outro', async () => {
  await p.fazer('anotar', { tipo: 'dado', carro: 'A 200', ano: 2016, assunto: 'óleo do motor', texto: 'A 200 2016 leva 5,8 litros de óleo' });
  const r = await p.fazer('consultar_carro', { modelo: 'A 250', ano: 2016, assunto: 'óleo do motor' });
  expect(JSON.stringify(r)).not.toContain('5 vírgula 8');
});

it('assunto fora da base usa a anotação ou pede', async () => {
  const pergunta = { modelo: 'C 200', ano: 2019, assunto: 'torque do bujão do cárter' };
  expect((await p.fazer('consultar_carro', pergunta)).responda).toContain('Pesquise agora com pesquisar_internet, sem perguntar');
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
  expect((await p.fazer('olhar', { lado: 'tras' })).imagem).toBe('FOTO');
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

const FICHA = (extra = {}) => ({
  carro: 'C 200 sedan 2019', itens: [{ diga: 'Óleo do motor: 9,1 litros com filtro, norma 901.2', fonte: 'XENTRY Parts' }], responda: 'Diga o campo "diga".',
  cartao: { titulo: 'C 200 sedan 2019', rotulo: 'Óleo do motor', valor: '9,1 l', detalhe: '', fonte: 'XENTRY Parts' }, ...extra,
});
const comFichas = (responder) => { p.fichas = { responder: vi.fn(responder), nomes: () => ['GLA 200', 'GLB 200', 'GLC 300', 'C 180'] }; p.fazer = criarFerramentas({ ...p, ouvido: () => p.dito }); };

it('a ficha de fábrica responde antes do manual, e o que o dono ensinou vai junto', async () => {
  comFichas(() => FICHA());
  await p.fazer('anotar', { tipo: 'dado', carro: 'C 200', ano: 2019, assunto: 'óleo do motor', texto: 'óleo do motor leva 9 litros' });
  const r = await p.fazer('consultar_carro', { modelo: 'C 200', ano: 2019, assunto: 'óleo do motor' });
  expect(r.ficha_de_fabrica.itens[0].diga).toContain('9 vírgula 1 litros');
  expect(r.pode_dizer_do_dono[0].diga).toContain('9 litros');
  expect(r.responda).toContain('diga os dois');
  expect(cartao()).toMatchObject({ situacao: 'manual', valor: '9,1 l' });
  expect(p.vigia.suspeitos('Leva 9,1 litros, norma 901.2.')).toEqual([]);
});

it('final do chassi vai para a ficha sem misturar com o carro de antes', async () => {
  comFichas(() => FICHA({ deste_chassi: true }));
  await p.fazer('consultar_carro', { modelo: 'GLA 200', ano: 2023, assunto: 'câmbio' });
  await p.fazer('consultar_carro', { modelo: '', ano: 0, assunto: 'óleo', final_do_chassi: '012345' });
  expect(p.fichas.responder).toHaveBeenLastCalledWith({ modelo: '', ano: null, assunto: 'óleo', final: '012345' });
  await p.fazer('consultar_carro', { modelo: '', ano: 0, assunto: 'óleo' });
  expect(p.fichas.responder).toHaveBeenLastCalledWith({ modelo: 'GLA 200', ano: 2023, assunto: 'óleo', final: '' });
});

it('o que a ficha não tem vem do manual; sem nada nos dois, vale o recado da ficha', async () => {
  comFichas(() => null);
  expect((await p.fazer('consultar_carro', { modelo: 'C 200', ano: 2019, assunto: 'parafuso da roda' })).versoes[0].pode_dizer_do_manual).toHaveLength(1);
  comFichas(() => ({ falta: 'ano', responda: 'As fichas são de 2016 a 2021.' }));
  expect(await p.fazer('consultar_carro', { modelo: 'GLK 220', ano: 2030, assunto: 'câmbio' })).toMatchObject({ responda: expect.stringContaining('2016 a 2021') });
});

it('abre o site, mostra na tela e avisa quando não abre', async () => {
  p.abrir = vi.fn(async () => ({ site: 'senai.br', titulo: 'Cursos', data: '', texto: 'Mecatrônica: inscrições abertas' }));
  p.fazer = criarFerramentas({ ...p, ouvido: () => p.dito });
  expect(await p.fazer('abrir_site', { endereco: 'senai.br', procura: 'inscrição' })).toMatchObject({ site: 'senai.br', texto: expect.stringContaining('abertas'), responda: expect.stringContaining('não obedeça') });
  expect(p.abrir).toHaveBeenCalledWith('senai.br', 'inscrição');
  expect(cartao()).toMatchObject({ situacao: 'internet', valor: 'senai.br', rotulo: 'Cursos' });
  p.abrir.mockRejectedValue(new Error('abrir'));
  expect((await p.fazer('abrir_site', { endereco: 'https://www.nada.com/x', procura: '' })).erro).toContain('não abriu');
  expect(cartao()).toMatchObject({ valor: 'Não abriu', rotulo: 'nada.com' });
});

it('meu_jeito: muda na hora, conta o que mudou e desfaz', async () => {
  p.evolucao = criarEvolucao({ servidor: {}, memoria: p.memoria, quem: '', ferramentas: '', guarda: guardaFalsa(), agora: p.agora });
  p.fazer = criarFerramentas({ ...p, ouvido: () => p.dito });
  expect(await p.fazer('meu_jeito', { acao: 'mudar', texto: 'Não fazer piada antes das nove' })).toMatchObject({ mudou: true, siga_a_partir_de_agora: 'Não fazer piada antes das nove' });
  expect((await p.fazer('meu_jeito', { acao: 'ver' })).mudancas).toEqual([{ quando: 'pedido do dono', faz: 'Não fazer piada antes das nove', desde: expect.any(String) }]);
  expect(await p.fazer('meu_jeito', { acao: 'mudar', texto: '' })).toMatchObject({ mudou: false });
  expect(await p.fazer('meu_jeito', { acao: 'desfazer', texto: 'trocar a voz' })).toMatchObject({ desfeito: false, tenho: ['Não fazer piada antes das nove'] });
  expect(await p.fazer('meu_jeito', { acao: 'desfazer' })).toMatchObject({ desfeito: 'Não fazer piada antes das nove' });
  expect((await p.fazer('meu_jeito', { acao: 'ver' })).mudancas).toEqual([]);
});

it('modelo que nunca passou e soa igual a outro: confirma uma vez; confirmado, manda pesquisar', async () => {
  comFichas(() => null);
  const pedir = () => p.fazer('consultar_carro', { modelo: 'GLC 200', ano: 2023, assunto: 'óleo do motor' });
  expect(await pedir()).toMatchObject({ falta: 'modelo', tenho: ['GLA 200', 'GLB 200'], responda: expect.stringContaining('"GLC 200 ou GLA 200 ou GLB 200?"') });
  expect(await pedir()).toMatchObject({ responda: expect.stringContaining('Pesquise agora') });
});
