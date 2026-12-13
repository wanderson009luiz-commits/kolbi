import { describe, it, expect } from 'vitest';
import { palavras } from '../../src/cabeca/texto.js';
import { lerPergunta } from '../../src/cabeca/perguntas.js';

const TABELA = {
  oleo: ['quanto de óleo leva esse motor', 'quantos litros de óleo', 'qual a capacidade de óleo', 'óleo', 'óleo do motor',
    'quanto pega de óleo', 'quantos litros na troca de óleo', 'capacidade do cárter', 'troca de óleo'],
  norma: ['qual a norma do óleo', 'qual óleo vai nele', 'que óleo usa', 'viscosidade do óleo', 'é 0W20?', 'posso colocar 5W30', 'qual óleo do motor'],
  'sem-dado': [
    'óleo do câmbio', 'óleo da caixa', 'óleo da transmissão', 'óleo do diferencial', 'óleo da direção', 'quanto de óleo vai no câmbio',
    'quando troca o óleo', 'de quanto em quanto tempo troca o óleo', 'intervalo da troca de óleo', 'filtro de óleo', 'nível do óleo',
    'vareta do óleo', 'luz do óleo', 'pressão do óleo', 'temperatura do óleo', 'vazamento de óleo', 'está baixando óleo',
    'quando troca o fluido de freio', 'disco de freio', 'freio de mão', 'vazamento de fluido de freio',
    'rolamento da roda', 'roda empenada', 'aro da roda', 'medida do pneu', 'pneu furado', 'desgaste do pneu',
    'pressão do rail baixa', 'pressão de alta', 'pressão do turbo', 'qual a pressão',
    'pressão de combustível', 'bomba de combustível', 'filtro de combustível', 'cheiro de combustível', 'vazamento no tanque',
    'quantos litros de aditivo', 'quanto de água no radiador', 'vazamento no radiador', "bomba d'água", 'temperatura da água',
    'filtro de ar', 'vela', 'bateria', 'pastilha de freio', 'falha P0087', 'código P0455'],
  freio: ['óleo de freio', 'fluido de freio', 'qual DOT do freio'],
  roda: ['torque da roda', 'aperto do parafuso da roda', 'quantos newton na roda', 'aperto das rodas'],
  'torque-motor': ['torque do cabeçote', 'torque da biela', 'torque do bujão', 'qual o torque', 'torque do cubo da roda', 'torque da vela', 'aperto do filtro de óleo'],
  pneu: ['pressão dos pneus', 'calibragem', 'quanto calibra'],
  tanque: ['tanque', 'quantos litros cabe no tanque', 'quanto de combustível', 'tamanho do tanque'],
  arrefecimento: ['água do radiador', 'aditivo', 'líquido de arrefecimento', 'aditivo do radiador'],
  motor: ['qual motor', 'que motor é esse', 'esse é o motor M 254', 'quantos cavalos', 'é flex', 'qual combustível ele usa', 'qual a série'],
  protocolo: ['tirei o AKT', 'teste de entrada feito', 'próximo passo', 'iniciar no workshop', 'qual foi a causa no último caso'],
};

describe('lerPergunta: tabela do pedido', () => {
  for (const [esperado, frases] of Object.entries(TABELA)) {
    it.each(frases)(`${esperado}: %s`, (frase) => {
      expect(lerPergunta(palavras(frase))).toBe(esperado);
    });
  }

  it.each([['bom dia'], ['C 200 2022'], ['']])('sem assunto: "%s"', (frase) => {
    expect(lerPergunta(palavras(frase))).toBeNull();
  });
});

describe('lerPergunta: famílias parecidas', () => {
  it.each([
    ['quantos litros leva de óleo no motor', 'oleo'],
    ['Kolbi, quanto de óleo?', 'oleo'],
    ['que óleo coloca nele', 'norma'],
    ['posso usar 0 w 30', 'norma'],
    ['cinco w trinta serve', 'norma'],
    ['qual a norma MB do óleo do motor', 'norma'],
    ['quanto de óleo no diferencial traseiro', 'sem-dado'],
    ['quanto custa a troca de óleo', 'sem-dado'],
    ['o óleo está sujo', 'sem-dado'],
    ['de quantos em quantos km troca o óleo', 'sem-dado'],
    ['aperto do bujão do cárter', 'torque-motor'],
    ['torque do parafuso da roda', 'roda'],
    ['qual o aperto das rodas', 'roda'],
    ['quantas libras nos pneus', 'pneu'],
    ['quanto calibra os pneus', 'pneu'],
    ['quanto de combustível cabe', 'tanque'],
    ['qual a capacidade do tanque', 'tanque'],
    ['tanque de expansão', 'sem-dado'],
    ['qual aditivo usa no radiador', 'arrefecimento'],
    ['qual a proporção do aditivo', 'arrefecimento'],
    ['qual o DOT', 'freio'],
    ['qual fluido de freio usa', 'freio'],
    ['quantos cavalos tem', 'motor'],
    ['é diesel', 'motor'],
    ['quanto de óleo e quanto de combustível', 'sem-dado'],
    ['quantos litros de gasolina cabem', 'tanque'],
    ['quando abre amanhã', null],
    ['quanto custa 200 reais', null],
    ['barulho no motor', 'sem-dado'],
  ])('%s', (frase, esperado) => {
    expect(lerPergunta(palavras(frase))).toBe(esperado);
  });

  it.each([
    'quanto de óleo atf no C 200', 'óleo ATF', 'quanto de óleo na 7g', 'quanto de óleo vai na 9g', 'óleo do DCT', 'óleo hidráulico',
    'óleo da suspensão', 'óleo do eixo traseiro', 'óleo da transferência', 'óleo do haldex', 'óleo do 4matic', 'óleo do compressor',
    'óleo do limpador', 'óleo do xablau', 'qual óleo do xablau', 'quanto de óleo no xablau', 'óleo xablau',
    'aditivo de combustível', 'aditivo do diesel', 'aditivo para diesel', 'aditivo da gasolina',
    'tanque do limpador', 'tanque do xablau',
  ])('sem-dado (só vale o que está na lista do aceito): %s', (frase) => {
    expect(lerPergunta(palavras(frase))).toBe('sem-dado');
  });

  it.each([
    ['me diz aí quanto de óleo pega essa C 200 2022', 'oleo'],
    ['quanto de óleo vai no motor da GLA 200 2021', 'oleo'],
    ['quantos litros de óleo no carro do cliente', 'oleo'],
    ['quanto de óleo na troca', 'oleo'],
    ['qual óleo usa no C 180 2018', 'norma'],
    ['posso usar óleo 5w30 nesse motor', 'norma'],
    ['quantos litros de óleo para o motor', 'oleo'],
    ['tamanho do tanque', 'tanque'],
    ['quantos litros no tanque da GLA 200', 'tanque'],
    ['tanque de combustível', 'tanque'],
    ['tanque de gasolina', 'tanque'],
  ])('continua valendo: %s', (frase, esperado) => {
    expect(lerPergunta(palavras(frase))).toBe(esperado);
  });

  it('não lança erro com lixo', () => {
    for (const l of [[], [''], ['p'], ['p', '0'], ['0', 'w'], ['w', '20']]) expect(() => lerPergunta(l)).not.toThrow();
  });
});
