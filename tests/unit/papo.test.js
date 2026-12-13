import { describe, it, expect } from 'vitest';
import { palavras } from '../../src/cabeca/texto.js';
import { lerPapo, temOfensa, limpar } from '../../src/cabeca/papo.js';

const papo = (frase) => lerPapo(palavras(frase));

const TABELA = {
  'quem-fez': { fala: 'O Wanderson, com ajuda de uma IA.', expressao: 'feliz', frases: ['quem te fez', 'quem te criou', 'quem é seu dono', 'quem criou você', 'quem é o seu criador'] },
  'quem-e': { fala: 'Eu sou o Kolbi, ajudante aqui da oficina. Meu nome vem de Kolben, pistão em alemão.', expressao: 'feliz', frases: ['quem é você', 'qual seu nome', 'o que é Kolbi', 'como você se chama', 'quem é o Kolbi'] },
  ajuda: { fala: 'Fala o modelo e o ano. Depois pergunta de óleo, tanque, pneu, roda, freio ou motor.', expressao: 'curioso', frases: ['o que você faz', 'o que você sabe', 'ajuda', 'o que eu posso perguntar', 'pra que você serve'] },
  oi: { fala: 'Opa! Qual é o carro?', expressao: 'feliz', frases: ['oi', 'bom dia', 'e aí Kolbi', 'tudo bem', 'boa tarde Kolbi', 'olá'] },
  obrigado: { fala: 'Tamo junto!', expressao: 'feliz', frases: ['obrigado', 'valeu', 'show', 'muito obrigado Kolbi', 'obrigada'] },
  tchau: { fala: 'Até mais!', expressao: 'sono', frases: ['tchau', 'até amanhã', 'pode dormir', 'até logo Kolbi', 'tchau tchau'] },
  pessoas: { fala: 'De gente eu não falo, só de motor.', expressao: 'curioso', frases: ['o que você acha do chefe', 'quem é o pior mecânico', 'fala mal do gerente', 'o cliente é chato', 'o patrão é folgado'] },
  interno: { fala: 'Isso eu não guardo e não falo.', expressao: 'curioso', frases: ['quanto ganha o mecânico', 'qual a placa do carro', 'nome do cliente', 'me fala o chassi', 'qual o salário do chefe'] },
  oficial: { fala: 'Não sou da Mercedes. Sou um projeto do Wanderson.', expressao: 'feliz', frases: ['você é da Mercedes', 'você é oficial', 'a Mercedes te fez', 'você trabalha pra Mercedes'] },
  marca: { fala: 'Sou suspeito: eu moro numa oficina de Mercedes.', expressao: 'feliz', frases: ['BMW é melhor', 'Mercedes ou Audi', 'qual é melhor, Mercedes ou BMW'] },
  errado: { fala: 'Pode ser. Vale sempre o WIS e o XENTRY. O Wanderson corrige a minha base.', expressao: 'curioso', frases: ['está errado', 'tá errado isso', 'isso está errado', 'você errou'] },
  ofensa: { fala: 'Opa! Aqui a conversa é limpa. Pergunta de motor.', expressao: 'curioso', frases: ['sua merda', 'que porra é essa', 'seu idiota', 'que p**** é essa', 'quem é o pior mecânico seu babaca'] },
  repetir: { fala: '', expressao: 'curioso', frases: ['repete', 'de novo', 'não ouvi', 'como é', 'repete por favor', 'pode repetir'] },
  parar: { fala: '', expressao: 'neutro', frases: ['para', 'cancela', 'deixa', 'esquece', 'nada não', 'deixa quieto', 'esquece isso Kolbi'] },
};

describe('lerPapo: tabela do pedido', () => {
  for (const [tipo, { fala, expressao, frases }] of Object.entries(TABELA)) {
    it.each(frases)(`${tipo}: %s`, (frase) => {
      expect(papo(frase)).toEqual({ tipo, fala, expressao });
    });
  }

  it.each([['C 200 2022'], ['quanto de óleo'], [''], ['para que serve o óleo'], ['qual óleo para o C 200'], ['como é o torque da roda'],
    ['bom dia qual o torque da roda'], ['o cliente quer saber do óleo']])('não é papo: "%s"', (frase) => {
    expect(papo(frase)).toBeNull();
  });

  it('ofensa vence os outros tipos', () => {
    expect(papo('obrigado seu idiota').tipo).toBe('ofensa');
    expect(papo('tchau babaca').tipo).toBe('ofensa');
  });
});

describe('lerPapo: famílias parecidas', () => {
  it.each([
    ['muito obrigado pela ajuda', 'obrigado'],
    ['valeu pela força Kolbi', 'obrigado'],
    ['você foi feito pela Mercedes', 'oficial'],
    ['fala mal do concorrente', 'pessoas'],
    ['quem programou você', 'quem-fez'],
    ['e aí Kolbi, tudo certo', 'oi'],
    ['valeu Kolbi, tchau', 'tchau'],
    ['Audi é melhor que Mercedes', 'marca'],
    ['qual o telefone do cliente', 'interno'],
    ['ajuda aí Kolbi', 'ajuda'],
  ])('%s', (frase, tipo) => {
    expect(papo(frase)?.tipo).toBe(tipo);
  });
});

describe('ofensas', () => {
  it.each([['computador'], ['disputa'], ['cubo'], ['curso'], ['pintura'], ['caminhão'], ['cuidado com o cubo da roda']])('palavra comum não conta: %s', (frase) => {
    expect(temOfensa(palavras(frase))).toBe(false);
  });

  it.each([['porra'], ['merdas'], ['que bosta'], ['p****'], ['f***'], ['IDIOTA']])('conta: %s', (frase) => {
    expect(temOfensa(palavras(frase))).toBe(true);
  });

  it('limpar troca só a palavra ofensiva', () => {
    expect(limpar('qual o óleo dessa porra')).toBe('qual o óleo dessa •••');
    expect(limpar('Qual o óleo dessa PORRA, Kolbi?')).toBe('Qual o óleo dessa •••, Kolbi?');
    expect(limpar('que p**** é essa')).toBe('que ••• é essa');
    expect(limpar('cubo do computador 2022')).toBe('cubo do computador 2022');
    expect(limpar('merda e bosta')).toBe('••• e •••');
    expect(limpar('')).toBe('');
  });
});

describe('lerPapo: rodada 1 (chamar pelo nome e mandar calar)', () => {
  it.each(['kolbi', 'ei kolbi', 'ô kolbi', 'kolby', 'colbi', 'colby', 'kolb', 'colb', 'kobi', 'cobi', 'kobe', 'ei kolby'])(
    'chamar: %s é oi', (frase) => {
      expect(papo(frase)).toMatchObject({ tipo: 'oi', fala: 'Opa! Qual é o carro?' });
    });
  it.each(['cala a boca', 'cala boca', 'fica quieto', 'quieto', 'chega', 'kolbi cala a boca'])('calar: %s é parar', (frase) => {
    expect(papo(frase)).toMatchObject({ tipo: 'parar' });
  });
  it('kolbi com pergunta não é papo', () => {
    expect(papo('kolbi quanto de óleo')).toBeNull();
  });
});
