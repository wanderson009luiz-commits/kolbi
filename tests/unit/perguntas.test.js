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

  it('não lança erro com lixo', () => {
    for (const l of [[], [''], ['p'], ['p', '0'], ['0', 'w'], ['w', '20']]) expect(() => lerPergunta(l)).not.toThrow();
  });
});

// Rodada 3: fala de oficina. Só recusa (sem-dado) quando a frase cita outra peça ou outro fluido.
const FALA_DE_OFICINA = {
  oleo: [
    'óleo por favor', 'Kolbi quanto de óleo por gentileza', 'quanto que vai de óleo nela', 'quanto é o óleo da C 200',
    'qual o volume do óleo', 'qual a capacidade do cárter', 'quantos litros vai no motor', 'quanto de óleo cabe no cárter',
    'quanto de óleo entra', 'e de óleo quanto vai', 'e de óleo', 'e o óleo', 'quantos litros de óleo são',
    'quantos litros de óleo pega a GLA 200', 'quanto de óleo tem que colocar', 'quanto de óleo o motor leva',
    'a C 200 leva quanto de óleo', 'o carro leva quanto de óleo', 'quanto óleo vai na bichinha', 'quanto óleo vai nessa nave',
    'quanto de óleo pro W205', 'vou trocar o óleo da C 200, quanto vai', 'troca de óleo da GLA 200 quantos litros',
    'a troca de óleo leva quantos litros', 'quanto de óleo compro', 'quantos litros de óleo tenho que comprar',
    'quanto óleo eu pego no almoxarifado', 'óleo da C 200 EQ Boost', 'óleo do GLA 200 Night Edition',
    'quanto vai de óleo nesse M 264', 'óleo do motor M 254', 'medida do óleo', 'quanto de óleo na primeira troca',
    'quanto de óleo eu ponho no C 180', 'quanto óleo vou colocar na C 200', 'quantos litros de óleo eu boto',
    'quanto de óleo pra ela', 'óleo do W205', 'quanto de óleo no total', 'quanto de óleo com filtro',
    'quantos litros de óleo com o filtro', 'quanto de óleo se eu trocar o filtro', 'quanto de óleo preciso',
    'qual a quantidade de óleo', 'quanto de óleo numa C 200', 'quanto de óleo dele', 'óleo desse carro', 'óleo deste motor',
    'volume de óleo do M274', 'óleo da classe A 200 2023', 'quanto de óleo na GLB 220 4MATIC', 'óleo do motor diesel da GLC 220',
    'meu irmão me diz aí quanto de óleo pega essa C 200 véi', 'me diz aí quanto de óleo pega essa C 200 2022',
    'quanto de óleo vai no motor da GLA 200 2021', 'quantos litros de óleo no carro do cliente', 'quanto de óleo na troca',
    'óleo do xablau',
  ],
  norma: [
    'qual a especificação do óleo do motor', 'qual o melhor óleo', 'qual é a especificação do óleo da GLA', 'qual a norma MB do óleo',
    'qual óleo é indicado pra ela', 'qual óleo a fábrica manda', 'qual óleo o manual pede', 'que óleo é esse que vai nela',
    'que óleo boto nesse motor', 'que óleo ponho na GLA', 'posso botar 5w30', 'posso usar 10w40 na C 180', 'serve óleo mineral',
    'óleo sintético ou mineral', 'qual a viscosidade certa', 'qual viscosidade usa', 'qual grau do óleo', '0w20 ou 5w30',
    'qual aprovação do óleo', 'óleo tem que ser 229.71', 'óleo 229.51', 'óleo mercedes 229.5 serve', 'mb 229.5',
    'que marca de óleo', 'qual o código do óleo', 'qual o nome do óleo', 'tipo de óleo do motor', 'que tipo de óleo vai',
    'que óleo eu coloco no C 300', 'qual óleo eu uso', 'que óleo vou usar', 'qual óleo devo usar', 'que óleo bota',
    'qual óleo original', 'qual óleo bom pra C 180', 'qual óleo dela', 'qual óleo usa no C 180 2018',
    'posso usar óleo 5w30 nesse motor', 'qual óleo a Mercedes recomenda',
  ],
  tanque: [
    'quantos litros vai no tanque', 'o tanque é de quantos litros', 'o tanque da GLA é de quanto', 'quanto cabe de gasolina',
    'quantos litros de combustível', 'quanto tem a reserva do tanque', 'litros do tanque', 'pra encher o tanque são quantos litros',
    'completar o tanque dá quanto', 'quanto o tanque aguenta', 'tanque da W205', 'tamanho do tanque dela', 'tanque desse carro',
    'tanque cheio quantos litros', 'tanque reserva quantos litros', 'o tanque pega quanto', 'tanque de combustível',
    'quantos litros no tanque da GLA 200',
  ],
  roda: ['quanto aperta a roda', 'quantos quilos na roda'],
  motor: ['motor de quantos litros'],
  'sem-dado': [
    'óleo ATF', 'quanto de óleo atf no C 200', 'quanto de óleo na 7g', 'quanto de óleo vai na 9g', 'óleo do câmbio 9G', 'óleo do DCT',
    'óleo hidráulico', 'óleo da suspensão', 'a suspensão leva quanto de óleo', 'quanto de óleo leva a suspensão',
    'quanto de óleo vai nessa suspensão', 'óleo do eixo traseiro', 'óleo da transferência', 'óleo do haldex',
    'o haldex leva quanto de óleo', 'a 7G pega quanto de óleo', 'óleo do compressor', 'óleo do limpador',
    'óleo do motor do limpador', 'óleo do motor de partida', 'óleo do motor elétrico', 'óleo da capota',
    'óleo lubrificante de corrente', 'óleo de cozinha', 'óleo da embreagem', 'quanto de óleo leva o diferencial',
    'a caixa leva quanto de óleo', 'quanto de óleo no conversor', 'quanto de óleo vai no conversor de torque', 'óleo da junta',
    'óleo na água', 'óleo no radiador', 'tem óleo no coletor', 'quantos litros de água vai no motor', 'quanto de óleo no filtro',
    'óleo do filtro', 'filtro de óleo', 'bomba de óleo', 'bujão do cárter', 'junta do cárter', 'luz do óleo acesa',
    'pressão do óleo', 'nível do óleo', 'quando troca o óleo', 'quanto custa o óleo', 'óleo vazando', 'aditivo de combustível',
    'aditivo do diesel', 'tanque do limpador', 'tanque de expansão', 'tanque de ureia', 'tanque do adblue', 'tanque de óleo',
    'tanque do radiador', 'o limpador tem tanque de quantos litros',
  ],
};

describe('lerPergunta: fala de oficina', () => {
  for (const [esperado, frases] of Object.entries(FALA_DE_OFICINA)) {
    it.each(frases)(`${esperado}: %s`, (frase) => {
      expect(lerPergunta(palavras(frase))).toBe(esperado);
    });
  }
});

describe('lerPergunta: rodada 1 (a palavra sozinha é a pergunta)', () => {
  it.each([
    ['pneu', 'pneu'], ['pneus', 'pneu'], ['e o pneu', 'pneu'], ['pneu traseiro', 'pneu'], ['pneu dianteiro', 'pneu'],
    ['roda', 'roda'], ['rodas', 'roda'], ['agora a roda', 'roda'],
    ['freio', 'freio'], ['freios', 'freio'], ['me fala o freio', 'freio'],
    ['motor', 'motor'], ['o motor', 'motor'],
    ['0W-20', 'norma'], ['0w20', 'norma'], ['0w 30', 'norma'], ['5W30', 'norma'], ['zero w vinte', 'norma'],
  ])('%s', (frase, esperado) => {
    expect(lerPergunta(palavras(frase))).toBe(esperado);
  });

  it.each([
    'pastilha de freio', 'disco de freio', 'freio de mão', 'aro da roda', 'medida do pneu', 'aro 18', 'roda aro 18',
    'pneu aro 19', 'roda 19', 'vazamento no motor', 'pressão',
  ])('continua sem-dado: %s', (frase) => {
    expect(lerPergunta(palavras(frase))).toBe('sem-dado');
  });
});

describe('lerPergunta: rodada 2', () => {
  it.each(['troca o óleo a cada quanto', 'de quanto em quanto tempo troca o óleo'])('intervalo é sem-dado: %s', (frase) => {
    expect(lerPergunta(palavras(frase))).toBe('sem-dado');
  });
});
