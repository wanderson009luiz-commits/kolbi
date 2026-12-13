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

  it.each([
    ['quanto de óleo eu ponho no C 180', 'oleo'],
    ['quanto óleo vou colocar na C 200', 'oleo'],
    ['quanto de óleo eu coloco', 'oleo'],
    ['quantos litros de óleo eu boto', 'oleo'],
    ['quanto de óleo pra ela', 'oleo'],
    ['quanto de óleo pra ele', 'oleo'],
    ['óleo do W205', 'oleo'],
    ['óleo da W206', 'oleo'],
    ['quanto de óleo no total', 'oleo'],
    ['quanto de óleo pra trocar', 'oleo'],
    ['quanto de óleo com filtro', 'oleo'],
    ['quantos litros de óleo com o filtro', 'oleo'],
    ['quanto de óleo se eu trocar o filtro', 'oleo'],
    ['quanto de óleo preciso', 'oleo'],
    ['quanto de óleo devo colocar', 'oleo'],
    ['quanto de óleo bota', 'oleo'],
    ['qual a quantidade de óleo', 'oleo'],
    ['quanto de óleo na máquina', 'oleo'],
    ['quanto de óleo numa C 200', 'oleo'],
    ['quanto de óleo num GLA 200', 'oleo'],
    ['quanto de óleo dele', 'oleo'],
    ['óleo dela', 'oleo'],
    ['óleo desse carro', 'oleo'],
    ['óleo dessa C 200', 'oleo'],
    ['óleo deste motor', 'oleo'],
    ['quanto de óleo na troca de óleo', 'oleo'],
    ['quanto de óleo aguenta', 'oleo'],
    ['volume de óleo do M274', 'oleo'],
    ['óleo do M 264', 'oleo'],
    ['óleo da classe A 200 2023', 'oleo'],
    ['quanto de óleo leva o motor da C 200', 'oleo'],
    ['qual a capacidade de óleo do motor', 'oleo'],
    ['meu irmão me diz aí quanto de óleo pega essa C 200 véi', 'oleo'],
    ['que óleo eu coloco no C 300', 'norma'],
    ['qual óleo eu uso', 'norma'],
    ['que óleo vou usar', 'norma'],
    ['qual óleo devo usar', 'norma'],
    ['que óleo bota', 'norma'],
    ['qual óleo original', 'norma'],
    ['qual óleo bom pra C 180', 'norma'],
    ['qual óleo dela', 'norma'],
    ['qual óleo a Mercedes recomenda', 'norma'],
    ['qual o óleo certo', 'norma'],
    ['que tipo de óleo vai', 'norma'],
    ['qual a viscosidade do óleo', 'norma'],
    ['quanto o tanque aguenta', 'tanque'],
    ['tanque da W205', 'tanque'],
    ['tamanho do tanque dela', 'tanque'],
    ['tanque desse carro', 'tanque'],
    ['tanque dessa GLA', 'tanque'],
    ['tanque cheio quantos litros', 'tanque'],
    ['tanque reserva quantos litros', 'tanque'],
    ['quanto cabe no tanque', 'tanque'],
    ['o tanque pega quanto', 'tanque'],
    ['quanto aperta a roda', 'roda'],
    ['quantos quilos na roda', 'roda'],
    ['a suspensão leva quanto de óleo', 'sem-dado'],
    ['o haldex leva quanto de óleo', 'sem-dado'],
    ['a 7G pega quanto de óleo', 'sem-dado'],
    ['quanto de óleo leva a suspensão', 'sem-dado'],
    ['quanto óleo pega o haldex', 'sem-dado'],
    ['quanto de óleo eu ponho na suspensão', 'sem-dado'],
    ['que óleo eu uso no haldex da C 200', 'sem-dado'],
    ['quanto de óleo vai nessa suspensão', 'sem-dado'],
    ['quanto de óleo no filtro', 'sem-dado'],
    ['óleo do filtro', 'sem-dado'],
    ['óleo do motor elétrico', 'sem-dado'],
    ['óleo do motor do limpador', 'sem-dado'],
    ['óleo do motor de partida', 'sem-dado'],
    ['o limpador tem tanque de quantos litros', 'sem-dado'],
    ['óleo lubrificante de corrente', 'sem-dado'],
    ['óleo da capota', 'sem-dado'],
    ['óleo de cozinha', 'sem-dado'],
    ['óleo do xablau', 'sem-dado'],
  ])('fala de oficina: %s', (frase, esperado) => {
    expect(lerPergunta(palavras(frase))).toBe(esperado);
  });

  it('não lança erro com lixo', () => {
    for (const l of [[], [''], ['p'], ['p', '0'], ['0', 'w'], ['w', '20']]) expect(() => lerPergunta(l)).not.toThrow();
  });
});
