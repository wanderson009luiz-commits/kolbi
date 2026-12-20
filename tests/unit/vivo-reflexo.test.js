import { it, expect, vi, beforeEach } from 'vitest';
import { criarReflexo } from '../../src/vivo/reflexo.js';

const AGORA = new Date(2026, 11, 21, 14, 30).getTime(); // segunda-feira
let lista; let estudar; let r;
beforeEach(() => {
  lista = [];
  estudar = vi.fn();
  r = criarReflexo({ modelos: () => ['GLA 200', 'GLC 300', 'C 180', 'E 300', 'GLB 200'], agenda: (dia) => (dia === '2026-12-21' ? lista : []), estudar, agora: () => AGORA, sortear: () => 0 });
});
const pedido = (dito) => { const x = r.ler(dito); return x?.usar ? [x.usar, x.args] : x?.fala ?? null; };

it.each([
  ['marca dez minutos pro óleo escorrer', { acao: 'comecar', segundos: 600, nome: 'óleo escorrendo' }],
  ['marca cinco minutos', { acao: 'comecar', segundos: 300, nome: '' }],
  ['me avisa em meia hora', { acao: 'comecar', segundos: 1800, nome: '' }],
  ['cronometra vinte segundos', { acao: 'comecar', segundos: 20, nome: '' }],
  ['conta uma hora e meia', { acao: 'comecar', segundos: 5400, nome: '' }],
  ['quanto falta?', { acao: 'ver' }],
  ['para o cronômetro', { acao: 'parar' }],
])('tempo: %s', (dito, args) => { const [nome, a] = pedido(dito); expect([nome, { ...a, ...(a.nome === undefined ? {} : { nome: a.nome.replace('oleo', 'óleo') }) }]).toEqual(['cronometro', args]); });

it('dado do carro: modelo e ano juntos, e o que falta ele pergunta', () => {
  expect(pedido('quanto leva de óleo a gele a duzentos de dois mil e vinte e três')).toEqual(['consultar_carro', { modelo: 'GLA 200', ano: 2023, assunto: 'óleo do motor' }]);
  expect(pedido('e o câmbio?')).toEqual(['consultar_carro', { modelo: 'GLA 200', ano: 2023, assunto: 'câmbio' }]);
  expect(r.contar('consultar_carro', { modelo: 'C 180', assunto: 'óleo do motor' }, { falta: 'ano' })).toBe('C 180 de que ano?');
  expect(pedido('dois mil e dezenove')).toEqual(['consultar_carro', { modelo: 'C 180', assunto: 'óleo do motor', ano: 2019 }]);
});

it('sem dizer o carro, pergunta; a resposta completa', () => {
  expect(pedido('qual a norma do óleo?')).toBe('De qual carro?');
  expect(pedido('gele c trezentos dois mil e vinte')).toEqual(['consultar_carro', { assunto: 'óleo do motor', modelo: 'GLC 300', ano: 2020 }]);
});

it('defeito e teoria não são ficha: vão para o pensamento', () => {
  for (const t of ['a C 180 tá vazando óleo', 'por que o óleo do câmbio fica escuro', 'a GLA 200 tá com barulho na frente', 'o que você acha da E 300', 'me conta uma história']) expect(pedido(t)).toBeNull();
});

it('a ficha vira uma frase com o carro, o número e o aviso', () => {
  const ficha = { carro: 'GLA 200 2023', itens: [{ diga: 'Óleo do motor: 9,9 litros com filtro, norma 999.9', avise: 'Só com o motor quente' }] };
  expect(r.contar('consultar_carro', { modelo: 'GLA 200', assunto: 'óleo do motor' }, { ficha_de_fabrica: ficha })).toBe('GLA 200 2023. Óleo do motor: 9,9 litros com filtro, norma 999.9. Só com o motor quente.');
  const duas = { carro: 'C 180', itens: [{ quando: 'motor 264', diga: 'Óleo do motor: 8 litros' }, { quando: 'motor 274', diga: 'Óleo do motor: 9 litros' }] };
  expect(r.contar('consultar_carro', { modelo: 'C 180', assunto: 'óleo do motor' }, { ficha_de_fabrica: duas })).toBe('C 180, depende. motor 264: 8 litros; motor 274: 9 litros.');
  expect(r.contar('consultar_carro', { modelo: 'GLB 200', ano: 2022 }, { carro_na_base: false })).toBe('GLB 200 2022: esse dado eu não tenho. Me passa que eu anoto.');
});

it('ensinou, anota; número com carro é dado', () => {
  expect(pedido('anota aí: na GLB eu troco sempre a arruela do bujão')).toEqual(['anotar', { tipo: 'licao', carro: 'GLB', ano: null, texto: 'na GLB eu troco sempre a arruela do bujão' }]);
  expect(pedido('anota que a C 180 leva nove litros')).toEqual(['anotar', { tipo: 'dado', carro: 'C 180', ano: null, texto: 'a C 180 leva nove litros' }]);
  expect(pedido('anota aí')).toBe('Pode falar.');
  expect(pedido('o elevador três tá com vazamento')).toEqual(['anotar', { tipo: 'licao', carro: '', ano: null, texto: 'o elevador três tá com vazamento' }]);
});

it('agenda: vê, marca e termina', () => {
  lista = [{ carro: 'GLC 300', texto: 'revisão', feito: false }, { carro: 'C 180', texto: 'freio', feito: false }];
  expect(pedido('o que tem pra hoje?')).toEqual(['agenda', { acao: 'ver', dia: '2026-12-21' }]);
  expect(pedido('o que tem na agenda de amanhã?')).toEqual(['agenda', { acao: 'ver', dia: '2026-12-22' }]);
  expect(pedido('e na sexta, o que tem na agenda?')).toEqual(['agenda', { acao: 'ver', dia: '2026-12-25' }]);
  expect(pedido('terminei a C 180')).toEqual(['agenda', { acao: 'feito', dia: '2026-12-21', numero: 2 }]);
  expect(pedido('anota para amanhã a GLA 200 troca de óleo')).toEqual(['agenda', { acao: 'anotar', dia: '2026-12-22', itens: [{ carro: 'GLA 200', servico: 'a GLA 200 troca de óleo' }] }]);
  expect(r.contar('agenda', { acao: 'ver', dia: '2026-12-21' }, { lista: ['1. GLC 300: revisão (feito)', '2. C 180: freio'] })).toBe('Hoje falta um. C 180: freio.');
  expect(r.contar('agenda', { acao: 'ver', dia: '2026-12-22' }, { lista: [] })).toBe('Amanhã não tem nada marcado.');
});

it('aparelho, hora, proveta e despedida', () => {
  expect(pedido('liga a lanterna')).toEqual(['aparelho', { acao: 'ligar_lanterna' }]);
  expect(pedido('apaga a luz')).toEqual(['aparelho', { acao: 'desligar_lanterna' }]);
  expect(pedido('fala mais alto')).toEqual(['aparelho', { acao: 'aumentar_volume' }]);
  expect(pedido('quanto de bateria você tem?')).toEqual(['aparelho', { acao: 'bateria' }]);
  expect(r.contar('aparelho', { acao: 'bateria' }, { por_cento: 81, carregando: true })).toBe('Tô com 81%, carregando.');
  expect(pedido('que horas são?')).toBe('São 14 horas e 30.');
  expect(pedido('que dia é hoje?')).toBe('Hoje é segunda-feira, 21 de dezembro.');
  expect(pedido('a proveta deu sessenta e três')).toEqual(['calcular_etanol', { volume: 63 }]);
  expect(pedido('tchau')).toEqual(['encerrar_conversa', {}]);
  expect(pedido('e aí, beleza?')).toBe('Fala, chefe!');
});

it('pesquisa fica guardada para quando a internet voltar', () => {
  expect(pedido('pesquisa na internet o recall da GLC')).toMatch(/Guardei/);
  expect(estudar).toHaveBeenCalledWith('o recall da GLC');
});

it('tudo que o Kolbi responde tem fala, mesmo com a ferramenta falhando', () => {
  for (const nome of ['consultar_carro', 'cronometro', 'anotar', 'agenda', 'aparelho', 'protocolo', 'calcular_etanol', 'encerrar_conversa', 'outra']) {
    const dito = r.contar(nome, { acao: 'ver', dia: '2026-12-21', itens: [{ carro: 'GLA' }] }, { erro: 'Falhou. Detalhe.', contando: [], lista: [] });
    expect(dito, nome).toMatch(/\S/);
  }
});

it('"e o câmbio?" sem carro nenhum: pergunta de qual', () => {
  expect(r.ler('E o óleo do câmbio?')).toEqual({ fala: 'De qual carro?' });
});
