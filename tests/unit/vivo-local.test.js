import { it, expect, vi, beforeEach } from 'vitest';
import { abrirLocal, cortar, pedacos } from '../../src/vivo/local.js';
import { criarReflexo } from '../../src/vivo/reflexo.js';
import { criarVigia } from '../../src/vivo/vigia.js';

const Q = new Int16Array(512);
const SOM = new Int16Array(10);
let t; let ao; let ditos; let cabeca; let pensa; let deFrente; let naoSabe; let linha; let vigia;
const respirar = async () => { for (let i = 0; i < 60; i++) await Promise.resolve(); };

beforeEach(async () => {
  t = 1000; ditos = []; deFrente = false; pensa = ['Essa é boa.']; naoSabe = vi.fn();
  vigia = criarVigia();
  ao = Object.fromEntries(['pronto', 'som', 'voce', 'ele', 'fimDaVez', 'ferramentas', 'vaiFechar', 'fechou'].map((n) => [n, vi.fn()]));
  ao.ferramentas.mockImplementation((chamadas) => linha.responder(chamadas.map(({ id, name }) => ({ id, name, response: { marcado: '10 minutos', contando: [] } }))));
  cabeca = {
    acordar: vi.fn(async () => {}), calar: vi.fn(), ouvir: vi.fn(async () => ditos.shift() ?? ''),
    falar: vi.fn(async (texto, aoSom) => { aoSom(SOM, 24000); }),
    pensar: vi.fn(async (_, aoPedaco) => { for (const p of pensa) aoPedaco(p); }),
  };
  linha = abrirLocal({
    cabeca, vigia, ao, deFrente: () => deFrente, aoNaoSaber: naoSabe, agora: () => t, sortear: () => 0,
    reflexo: criarReflexo({ modelos: () => ['GLA 200'], agenda: () => [], estudar: vi.fn(), sortear: () => 0 }),
    contexto: (dito) => (dito.includes('preto') ? { pronta: 'É fuligem da queima.' } : { sistema: 'Você é o Kolbi.', sabe: dito.includes('correia') ? 'a correia é banhada a óleo' : '' }),
  });
  await respirar();
});
const quadros = (n, fala) => { for (let i = 0; i < n; i++) { t += 32; linha.som(Q, fala); } };
async function frase(dito, n = 30) { ditos.push(dito); quadros(n, true); quadros(1, false); await respirar(); }
const tudo = () => cabeca.falar.mock.calls.map(([texto]) => texto);
const falou = () => tudo().filter((x) => x !== 'Deixa eu ver.');

it('acorda a cabeça e só então fica pronta', () => {
  expect(cabeca.acordar).toHaveBeenCalledTimes(1);
  expect(ao.pronto).toHaveBeenCalledTimes(1);
});

it('a frase inteira vai para o ouvido, com o começo que o detector não viu', async () => {
  quadros(40, false);
  await frase('Kolbi', 10);
  expect(cabeca.ouvir.mock.calls[0][0]).toHaveLength((25 + 10 + 1) * 512);
});

it('pedido claro vira ação na hora, sem passar pelo pensamento', async () => {
  await frase('Cobi, marca dez minutos pro óleo escorrer.');
  expect(ao.voce).toHaveBeenCalledWith('Cobi, marca dez minutos pro óleo escorrer.');
  expect(ao.ferramentas.mock.calls[0][0][0]).toMatchObject({ name: 'cronometro', args: { acao: 'comecar', segundos: 600 } });
  expect(cabeca.pensar).not.toHaveBeenCalled();
  expect(falou()).toEqual(['Marcado: dez minutos.']);
  expect(ao.som).toHaveBeenCalledWith(SOM, 24000);
  expect(ao.fimDaVez).toHaveBeenCalledTimes(1);
});

it('chamou só pelo nome: responde e espera', async () => {
  await frase('Cobe.');
  expect(falou()).toEqual(['Opa!']);
});

it('o resto ele pensa, com o que tem anotado, e fala frase por frase', async () => {
  pensa = ['A correia trabalha ', 'dentro do óleo. Óleo errado ', 'come a borracha dela.'];
  await frase('Por que a correia estraga?');
  expect(cabeca.pensar.mock.calls[0][0]).toEqual({ sistema: 'Você é o Kolbi.', pergunta: '(Você tem anotado: a correia é banhada a óleo)\nPor que a correia estraga?' });
  expect(falou()).toEqual(['A correia trabalha dentro do óleo.', 'Óleo errado come a borracha dela.']);
  expect(ao.ele.mock.calls.flat().join('')).toBe('A correia trabalha dentro do óleo. Óleo errado come a borracha dela. ');
});

it('número que saiu da cabeça dele não é dito', async () => {
  pensa = ['Esse motor leva 7 litros de óleo. ', 'Troca junto com o filtro, sempre.'];
  await frase('Quero saber do motor novo');
  expect(falou()).toEqual(['Troca junto com o filtro, sempre.', 'O número certo eu não tenho aqui: confere no uís.']);
});

it('não respondeu nada: assume que não sabe e guarda para pesquisar', async () => {
  pensa = [];
  await frase('Me explica o sensor novo');
  expect(naoSabe).toHaveBeenCalledWith('Me explica o sensor novo');
  expect(falou().join(' ')).toMatch(/pesquisar quando ela voltar/);
  expect(ao.fimDaVez).toHaveBeenCalledTimes(1);
});

it('papo dos outros passa batido; nome, rosto na frente ou conversa em andamento, não', async () => {
  await frase('Kolbi, beleza?');
  cabeca.falar.mockClear();
  linha.pausa(); quadros(1, false); // terminou de falar agora
  t += 20000;
  await frase('e o jogo de ontem, hein');
  expect(falou()).toEqual([]);
  expect(ao.voce).toHaveBeenCalledTimes(1);
  deFrente = true;
  await frase('e o jogo de ontem, hein');
  expect(falou()).toHaveLength(1);
  deFrente = false;
  linha.pausa(); quadros(1, false);
  await frase('e por que isso?');
  expect(falou()).toHaveLength(2);
});

it('ele parou para respirar e continuou: responde tudo junto', async () => {
  let soltar;
  cabeca.pensar.mockImplementationOnce(() => new Promise((_, erro) => { soltar = () => erro(new Error('calado')); }));
  cabeca.calar.mockImplementation(() => soltar?.());
  await frase('Me explica a correia');
  await frase('do motor novo');
  expect(cabeca.pensar).toHaveBeenLastCalledWith(expect.objectContaining({ pergunta: expect.stringMatching(/Me explica a correia do motor novo$/) }), expect.any(Function));
  expect(ao.voce.mock.calls.flat().join('')).toBe('Me explica a correia do motor novo');
  expect(falou()).toEqual(['Essa é boa.']);
  expect(ao.fimDaVez).toHaveBeenCalledTimes(1);
});

it('recado para a IA é ignorado; aviso com a fala pronta é dito', async () => {
  linha.texto('(Diga agora em voz alta)');
  await respirar();
  expect(falou()).toEqual([]);
  linha.texto('(Acabou o tempo)', 'Acabou o tempo: óleo.');
  await respirar();
  expect(falou()).toEqual(['Acabou o tempo: óleo.']);
});

it('barulho que não vira palavra não gasta a vez dele', async () => {
  await frase('');
  await frase('marca cinco minutos');
  expect(ao.ferramentas).toHaveBeenCalledTimes(1);
});

it('a internet voltou antes de ele responder: responde primeiro', async () => {
  linha.voltou();
  expect(ao.vaiFechar).not.toHaveBeenCalled();
  await frase('Kolbi');
  expect(ao.vaiFechar).toHaveBeenCalledTimes(1);
});

it('a internet voltou: passa a vez depois de responder', async () => {
  await frase('Kolbi');
  linha.voltou();
  expect(ao.vaiFechar).toHaveBeenCalledTimes(1); // estava à toa
  quadros(5, true);
  linha.voltou();
  expect(ao.vaiFechar).toHaveBeenCalledTimes(1); // no meio da frase, espera
  ditos.push('marca cinco minutos');
  quadros(1, false);
  await respirar();
  expect(ao.fimDaVez.mock.invocationCallOrder[1]).toBeLessThan(ao.vaiFechar.mock.invocationCallOrder[1]);
});

it('frase de mais de trinta segundos não se perde', async () => {
  ditos.push('anota aí: primeiro tira a proteção,', 'depois solta os parafusos');
  quadros(1000, true); quadros(1, false);
  await respirar();
  expect(cabeca.ouvir).toHaveBeenCalledTimes(2);
  expect(ao.voce).toHaveBeenCalledTimes(2);
});

it('sem cabeça não fica mudo: avisa que a linha fechou; fechada, não responde mais', async () => {
  const outro = { ...ao, fechou: vi.fn() };
  abrirLocal({ cabeca: { ...cabeca, acordar: async () => { throw new Error('demorou'); } }, vigia, ao: outro, reflexo: {}, contexto: vi.fn() });
  await respirar();
  expect(outro.fechou).toHaveBeenCalledWith('cabeca');
  linha.fechar();
  await frase('Kolbi, marca dez minutos');
  expect(ao.ferramentas).not.toHaveBeenCalled();
});

it('corta no fim da frase e guarda o resto', () => {
  expect(cortar('Opa. Isso é o filtro entupido. E tem m')).toEqual({ frases: ['Opa. Isso é o filtro entupido.'], resto: 'E tem m' });
  expect(cortar('leva 5.1 litros ')).toEqual({ frases: [], resto: 'leva 5.1 litros ' });
});

it('o que ele já sabe de oficina sai na hora, sem pensar', async () => {
  await frase('Por que o óleo fica preto?');
  expect(cabeca.pensar).not.toHaveBeenCalled();
  expect(falou()).toEqual(['É fuligem da queima.']);
  expect(ao.fimDaVez).toHaveBeenCalledTimes(1);
});

it('pensar demora: avisa que ouviu, uma vez só', async () => {
  await frase('Me conta do teu dia.');
  await frase('Kolbi, e do meu dia?');
  expect(tudo()).toEqual(['Deixa eu ver.', 'Essa é boa.', 'Essa é boa.']);
  expect(ao.ele).not.toHaveBeenCalledWith(expect.stringContaining('Deixa'));
});

it('chamou e emendou o pedido: ele não fala por cima nem perde o começo', async () => {
  let ouvir;
  cabeca.ouvir.mockImplementationOnce(() => new Promise((ok) => { ouvir = ok; }));
  quadros(10, true); quadros(1, false);
  quadros(5, true); // já está dizendo outra coisa
  ouvir('Combi');
  await respirar();
  expect(tudo()).toEqual([]);
  ditos.push('marca dez minutos');
  quadros(20, true); quadros(1, false);
  await respirar();
  expect(ao.ferramentas).toHaveBeenCalledTimes(1);
  expect(tudo()).toEqual(['Marcado: dez minutos.']);
});

it('a resposta pensada espera ele terminar; se ele completou a pergunta, vale a nova', async () => {
  let soltar; let pedaco;
  cabeca.pensar.mockImplementationOnce((_, aoPedaco) => new Promise((ok) => { pedaco = aoPedaco; soltar = ok; }));
  await frase('Me explica a correia');
  cabeca.falar.mockClear();
  quadros(5, true);
  pedaco('Resposta velha, que não serve mais.'); soltar();
  await respirar();
  expect(tudo()).toEqual([]);
  ditos.push('do motor novo');
  quadros(20, true); quadros(1, false);
  await respirar();
  expect(tudo()).toEqual(['Essa é boa.']);
  expect(ao.fimDaVez).toHaveBeenCalledTimes(1);
});

it('barulho sem fim: espera quatro segundos e fala', async () => {
  linha.texto('(x)', 'Primeiro aviso.');
  await respirar();
  cabeca.falar.mockClear();
  quadros(5, true);
  linha.texto('(Acabou o tempo)', 'Acabou o tempo: óleo.');
  await respirar();
  quadros(100, true); await respirar();
  expect(tudo()).toEqual([]);
  quadros(30, true); await respirar();
  expect(tudo()).toEqual(['Acabou o tempo: óleo.']);
});

it('"Combi" no começo é ele; no meio da frase é a perua', async () => {
  await frase('Combi.');
  expect(falou()).toEqual(['Opa!']);
  linha.pausa(); quadros(1, false); t += 20000;
  cabeca.falar.mockClear();
  await frase('o rapaz da Kombi chegou');
  expect(tudo()).toEqual([]);
  await frase('Combi, marca dez minutos');
  expect(tudo()).toEqual(['Marcado: dez minutos.']);
});

it('frase comprida vira voz em pedaços, o primeiro bem curto', () => {
  expect(pedacos('GLA 200 2023. Óleo do motor: 5,1 litros com filtro, norma 229.71 ou 229.72.')).toEqual(['GLA 200 2023.', 'Óleo do motor: 5,1 litros com filtro,', 'norma 229.71 ou 229.72.']);
  expect(pedacos('É o óleo trabalhando: ele recolhe a fuligem da queima e escurece.')).toEqual(['É o óleo trabalhando:', 'ele recolhe a fuligem da queima e escurece.']);
  for (const inteira of ['Acabou o tempo: óleo.', 'Marcado: dez minutos.', 'O número certo eu não tenho aqui: confere no WIS.']) expect(pedacos(inteira)).toEqual([inteira]);
});
