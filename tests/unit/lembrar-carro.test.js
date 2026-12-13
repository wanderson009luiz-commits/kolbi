// A resposta diz de qual carro é: depois de uma frase não entendida, sem dado e na classe dita sem modelo.
import { describe, it, expect } from 'vitest';
import { criarConversa } from '../../src/cabeca/conversa.js';

const nova = () => criarConversa({ anoAtual: 2026 });
const dizer = (c, ...frases) => frases.map((f) => c.entender([f]));

describe('depois de não entender, a próxima resposta leva o nome do carro', () => {
  it.each(['o do cliente é 350', 'agora outro carro, 450'])('"%s"', (frase) => {
    const c = nova();
    const [, nao, oleo, tanque] = dizer(c, 'A 200 2020', frase, 'quanto de óleo', 'e o tanque');
    expect(nao.entendeu).toBe(false);
    expect(oleo.fala).toMatch(/^A 200 2020\. Óleo do motor: 5,1 litros/);
    expect(tanque.fala).toMatch(/^Tanque de combustível/);
  });

  it('só a primeira resposta entendida leva o nome, mesmo com duas frases não entendidas antes', () => {
    const c = nova();
    const [, , , oleo, tanque] = dizer(c, 'A 200 2020', 'o do cliente é 350', 'o do cliente é 350', 'quanto de óleo', 'e o tanque');
    expect(oleo.fala).toMatch(/^A 200 2020\. /);
    expect(tanque.fala).toMatch(/^Tanque/);
  });

  it('uma frase entendida normal não leva o nome', () => {
    const c = nova();
    const [, oleo] = dizer(c, 'A 200 2020', 'quanto de óleo');
    expect(oleo.fala).toMatch(/^Óleo do motor/);
  });
});

describe('sem dado, com o carro dito na frase, a fala diz o carro', () => {
  it('C 200 2022 ativo, "óleo do 15"', () => {
    const [, r] = dizer(nova(), 'C 200 2022', 'óleo do 15');
    expect(r.fala).toBe('C 200 2015. Isso eu não tenho confirmado. Confere no WIS.');
  });
  it('sem carro ativo, "óleo do C 200 2015"', () => {
    const [r] = dizer(nova(), 'óleo do C 200 2015');
    expect(r.fala).toBe('C 200 2015. Isso eu não tenho confirmado. Confere no WIS.');
  });
  it('sem carro dito na frase, continua só a fala sem dado', () => {
    // o carro ativo está sem dado de óleo: C 200 2015 não tem
    const c = nova();
    c.entender(['óleo do C 200 2015']);
    const r = c.entender(['e o óleo']);
    expect(r.fala).toBe('Isso eu não tenho confirmado. Confere no WIS.');
  });
});

describe('"a classe A" com outro carro ativo pergunta qual', () => {
  it('classe A', () => {
    const [, r] = dizer(nova(), 'C 200 2022', 'a classe A leva quanto de óleo');
    expect(r.fala).toBe('Qual Classe A: 200 ou 250?');
  });
  it('classe C continua o C 200 2022', () => {
    const [, r] = dizer(nova(), 'C 200 2022', 'a classe C leva quanto de óleo');
    expect(r.fala).toMatch(/^C 200 2022\. Óleo do motor/);
  });
});

describe('o nome volta até ser dito: só uma resposta sobre o carro gasta o aviso', () => {
  it('sem dado depois de não entender: a fala leva o nome', () => {
    const [, nao, r] = dizer(nova(), 'C 200 2015', 'blah qualquer 123', 'quanto de óleo');
    expect(nao.entendeu).toBe(false);
    expect(r.fala).toBe('C 200 2015. Isso eu não tenho confirmado. Confere no WIS.');
  });

  it.each(['obrigado', 'qual o torque do motor'])('"%s" no meio não gasta o aviso', (meio) => {
    const c = nova();
    const [, nao, papo, oleo, tanque] = dizer(c, 'A 200 2020', 'o do cliente é 350', meio, 'quanto de óleo', 'e o tanque');
    expect(nao.entendeu).toBe(false);
    expect(papo.entendeu).toBe(true);
    expect(papo.fala).not.toMatch(/^A 200 2020/);
    expect(oleo.fala).toMatch(/^A 200 2020\. Óleo do motor: 5,1 litros/);
    expect(tanque.fala).toMatch(/^Tanque de combustível/);
  });
});
