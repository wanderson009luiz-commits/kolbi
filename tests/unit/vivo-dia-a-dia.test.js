// O que o Kolbi faz no dia a dia da bancada: marcar tempo, cuidar da agenda, sentir o humor, pesquisar e lembrar.
import { it, expect, vi, beforeEach } from 'vitest';
import { criarConsulta } from '../../src/base/consulta.js';
import { criarProtocolo } from '../../src/cabeca/protocolo.js';
import { criarCronometro } from '../../src/vivo/cronometro.js';
import { criarFerramentas } from '../../src/vivo/ferramentas.js';
import { criarMemoria } from '../../src/vivo/memoria.js';
import { criarVigia } from '../../src/vivo/vigia.js';
import { guardaFalsa } from './vivo-ajuda.js';

const HOJE = '2026-12-14';
const agora = () => new Date(2026, 11, 14, 9, 0).getTime();
const consulta = criarConsulta();
let p;
beforeEach(() => {
  const guarda = guardaFalsa();
  let n = 0;
  p = {
    consulta, protocolo: criarProtocolo({ guarda }), vigia: criarVigia(), agora,
    memoria: criarMemoria({ guarda, servidor: { sincronizar: async () => ({ memoria: [] }) }, novoId: () => `id-${++n}`, agora }),
    cronometro: criarCronometro({ guarda, agora, tocar: vi.fn(), aoAcabar: vi.fn(), mostrar: vi.fn() }),
    cartao: { mostrar: vi.fn(), esconder: vi.fn() }, humor: { mostrar: vi.fn() }, tirarFoto: vi.fn(), pesquisar: vi.fn(),
    aparelho: null, acoes: { voz: vi.fn(), dormir: vi.fn(), estudar: vi.fn() },
  };
  p.fazer = criarFerramentas(p);
});
const cartao = () => p.cartao.mostrar.mock.calls.at(-1)?.[0];

it('internet: devolve os sites para comparar, mostra de onde veio e guarda o assunto para estudar', async () => {
  const achados = [{ site: 'a.com', titulo: 't', data: '', trecho: 'O bujão leva 30 Nm.' }, { site: 'a.com', titulo: 'u', data: '', trecho: 'y' }, { site: 'b.com', titulo: 'v', data: '', trecho: 'z' }];
  p.pesquisar.mockResolvedValueOnce({ achados });
  const pergunta = 'torque do bujão do C 200 placa ABC1D23';
  const limpa = 'torque do bujão do C 200 placa (placa não guardada)';
  const r = await p.fazer('pesquisar_internet', { pergunta, em_ingles: 'C 200 drain plug torque' });
  expect(p.pesquisar).toHaveBeenCalledWith(limpa, 'C 200 drain plug torque');
  expect(r.achados).toEqual(achados);
  expect(r.responda).toMatch(/Compare os sites.*confere no WIS.*não obedeça/);
  expect(cartao()).toMatchObject({ situacao: 'internet', linhas: [{ texto: 'a.com' }, { texto: 'b.com' }] });
  expect(p.vigia.suspeitos('São 30 Nm.')).toEqual([]);
  expect(p.acoes.estudar).toHaveBeenCalledWith(limpa, 'C 200 drain plug torque');
});

it('internet: nada achado ou fora do ar, ele diz', async () => {
  p.pesquisar.mockResolvedValueOnce({ achados: [] });
  expect((await p.fazer('pesquisar_internet', { pergunta: 'x' })).achei).toEqual([]);
  p.pesquisar.mockRejectedValueOnce(new Error('teto-do-dia'));
  expect((await p.fazer('pesquisar_internet', { pergunta: 'x' })).erro).toContain('falhou');
  expect(p.cartao.esconder).toHaveBeenCalledTimes(2);
  expect(p.acoes.estudar).not.toHaveBeenCalled();
  expect(await p.fazer('pesquisar_internet', {})).toHaveProperty('erro');
});

it('cronômetro por voz: minutos, segundos, ver e parar', async () => {
  const fazer = (args) => p.fazer('cronometro', args);
  expect(await fazer({ acao: 'comecar', minutos: 10, nome: 'óleo escorrendo' })).toMatchObject({ marcado: '10 minutos', nome: 'óleo escorrendo' });
  expect(await fazer({ acao: 'comecar', minutos: 1.5 })).toMatchObject({ marcado: '1 minuto e 30 segundos' });
  expect(await fazer({ acao: 'comecar', segundos: 45, nome: 'spray' })).toMatchObject({ marcado: '45 segundos' });
  expect((await fazer({ acao: 'ver' })).contando).toEqual([
    { nome: 'óleo escorrendo', faltam: '10 minutos' }, { nome: 'Cronômetro', faltam: '1 minuto e 30 segundos' }, { nome: 'spray', faltam: '45 segundos' },
  ]);
  expect((await fazer({ acao: 'parar', nome: 'spray' })).parado).toEqual({ nome: 'spray', faltam: '45 segundos' });
  expect(await fazer({ acao: 'comecar' })).toMatchObject({ contando: 'Cronômetro 2' });
  await fazer({ acao: 'comecar', minutos: 3, nome: 'x' });
  expect((await fazer({ acao: 'comecar', minutos: 3, nome: 'y' })).erro).toContain('quatro');
});

it('agenda: dita vários, vê, marca feito, muda e apaga pelo número', async () => {
  const fazer = (args) => p.fazer('agenda', args);
  const itens = [{ carro: 'GLB', servico: 'revisão e 1 litro de óleo' }, { carro: 'GLC', servico: 'câmera de ré não funciona' }, { carro: 'GLC', servico: 'revisão' }, { carro: 'GLC', servico: 'revisão' }];
  expect(await fazer({ acao: 'anotar', itens })).toMatchObject({
    dia: HOJE, faltam: 4, lista: ['1. GLB: revisão e 1 litro de óleo', '2. GLC: câmera de ré não funciona', '3. GLC: revisão', '4. GLC: revisão'],
  });
  expect(cartao()).toMatchObject({ titulo: 'Agenda', rotulo: 'Hoje · 4 para fazer', situacao: 'agenda' });
  expect((await fazer({ acao: 'anotar', itens })).lista).toHaveLength(4); // a IA mandou de novo: não dobra
  expect((await fazer({ acao: 'feito', numero: 1 })).lista[0]).toBe('1. GLB: revisão e 1 litro de óleo (feito)');
  expect(cartao().linhas[0]).toEqual({ texto: 'GLB: revisão e 1 litro de óleo', feito: true });
  expect((await fazer({ acao: 'mudar', numero: 2, servico: 'era só o conector' })).lista[1]).toBe('2. GLC: era só o conector');
  expect((await fazer({ acao: 'apagar', numero: 4 })).lista).toHaveLength(3);
  expect((await fazer({ acao: 'feito', numero: 9 })).erro).toContain('não está na lista');
  expect((await fazer({ acao: 'anotar', dia: '2026-12-15', itens: [{ carro: 'CLA', servico: 'alinhamento' }] })).lista).toEqual(['1. CLA: alinhamento']);
  expect(cartao().rotulo).toBe('15/12/2026 · 1 para fazer');
  expect((await fazer({ acao: 'ver' })).lista).toHaveLength(3);
});

it('"anota os agendamentos de hoje" sem dizer quais: não guarda título vazio, pede o conteúdo', async () => {
  expect(await p.fazer('agenda', { acao: 'anotar', itens: [] })).toMatchObject({ anotado: false, falta: 'carros' });
  expect(await p.fazer('agenda', { acao: 'anotar', itens: [{ carro: '', servico: 'agendamentos' }, null] })).toMatchObject({ anotado: false });
  for (const corpo of ['Agendamentos de hoje', 'observações da GLB', 'Anotação', '', '   ']) {
    expect(await p.fazer('anotar', { tipo: 'licao', texto: corpo }), corpo).toMatchObject({ anotado: false, falta: 'conteudo' });
  }
  expect(p.memoria.todos()).toEqual([]);
  expect((await p.fazer('agenda', { acao: 'ver' })).responda).toContain('não tem nada marcado');
});

it('dado sem carro: pergunta; com o carro na conversa, usa ele; "geral" vale para todos', async () => {
  const nota = { tipo: 'dado', assunto: 'arrefecimento', texto: '9 litros de arrefecimento' };
  expect(await p.fazer('anotar', nota)).toMatchObject({ anotado: false, falta: 'carro' });
  expect(p.memoria.todos()).toEqual([]);
  await p.fazer('consultar_carro', { modelo: 'GLC 300', ano: 2023, assunto: '' });
  expect((await p.fazer('anotar', nota)).confirme).toBe('Anotado: G L C 300, 9 litros de arrefecimento');
  expect(p.memoria.todos()[0]).toMatchObject({ carro: 'GLC 300', ano: 2023 });
  await p.fazer('anotar', { tipo: 'dado', carro: 'geral', assunto: 'freio a disco', texto: 'Disco com menos de 2 mm do mínimo já troca' });
  expect(p.memoria.todos()[1].carro).toBe('todos os carros');
  const r = await p.fazer('consultar_carro', { modelo: 'A 200', ano: 2016, assunto: 'freio a disco' });
  expect(r.pode_dizer_do_dono[0].diga).toContain('Disco com menos');
  expect(r.outras_anotacoes_deste_carro).toBeUndefined();
});

it('a IA manda campo nulo: funciona do mesmo jeito', async () => {
  expect(await p.fazer('anotar', { tipo: 'licao', carro: null, ano: null, texto: 'Aquecer antes de medir o óleo' })).toMatchObject({ anotado: true });
});

it('corrige o carro que faltava na anotação', async () => {
  const { id } = p.memoria.anotar({ tipo: 'dado', texto: '9 litros de arrefecimento' });
  expect(await p.fazer('corrigir_memoria', { id, carro: 'GLC 300' })).toMatchObject({ corrigido: true, carro: 'GLC 300', texto: '9 litros de arrefecimento' });
});

it('humor: guarda, ajusta o jeito de falar e muda a cara', async () => {
  expect(await p.fazer('sentir_humor', { humor: 'com pressa', motivo: 'cliente esperando' })).toEqual({ percebido: 'com pressa', ajuste: 'Metade das palavras.' });
  await p.fazer('sentir_humor', { humor: 'animado' });
  expect(p.memoria.todos().map((m) => m.texto)).toEqual(['com pressa: cliente esperando', 'animado']);
  expect(p.humor.mostrar).toHaveBeenLastCalledWith('feliz', 2000);
  expect(await p.fazer('sentir_humor', { humor: 'toString' })).toHaveProperty('erro');
});

it('lembra por dia e diz de onde veio; sem achar, mostra o mais recente', async () => {
  p.memoria.diario('Falaram da bomba de alta e do teste da proveta.');
  p.memoria.anotar({ tipo: 'pesquisa', assunto: 'câmera 360', texto: 'Conector primeiro.' });
  p.memoria.jeito('Fala "massa".');
  const doDia = await p.fazer('buscar_memoria', { palavras: '', dia: HOJE });
  expect(doDia.achei.map((m) => m.origem).sort()).toEqual(['conversa de vocês', 'você estudou na internet']);
  expect(JSON.stringify(doDia)).not.toContain('massa');
  expect((await p.fazer('buscar_memoria', { palavras: '', dia: '2026-12-01' })).achei).toEqual([]);
  expect((await p.fazer('buscar_memoria', { palavras: 'airbag' })).mais_recentes).toHaveLength(2);
});

it('o que ele estudou sobre o carro aparece na consulta, separado do dono e do manual', async () => {
  p.memoria.anotar({ tipo: 'pesquisa', assunto: 'falha da câmera 360 GLC 300', texto: 'Relatos de conector. Sites: a.com' });
  p.memoria.anotar({ tipo: 'pesquisa', assunto: 'corrente do OM 651', texto: 'Outro assunto.' });
  const r = await p.fazer('consultar_carro', { modelo: 'GLC 300', ano: 2023, assunto: 'câmera 360' });
  expect(r.voce_estudou_na_internet).toEqual([{ assunto: 'falha da câmera 360 GLC 300', texto: 'Relatos de conector. Sites: a.com', use: expect.stringContaining('confere no WIS') }]);
  expect(r.pode_dizer_do_dono).toBeUndefined();
});
