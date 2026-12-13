// Achados da revisão final (C1 a C10): cada linha com a base real e a frase exata.
import { describe, it, expect } from 'vitest';
import { criarConversa } from '../../src/cabeca/conversa.js';

const nova = (extra = {}) => criarConversa({ anoAtual: 2026, ...extra });
const SEM_CARRO = 'De qual carro? Fala o modelo e o ano.';
const SEM_DADO = 'Isso eu não tenho confirmado. Confere no WIS.';
const modeloAtivo = (c) => (c.carro() ? `${c.carro().versao.modelo} ${c.carro().ano}` : null);
/** Conversa que já tem o carro ativo. */
const com = (carro, extra) => { const c = nova(extra); c.entender([carro]); return c; };

describe('C1: número de outro carro não vira resposta do ativo', () => {
  for (const frase of [
    'quanto de óleo na 250', 'óleo no 274', 'óleo da 205', 'óleo do motor 264', 'óleo no 651', 'óleo do 722.9',
    'óleo do diesel', 'óleo da AMG', 'quanto de óleo na', 'quanto de óleo do',
  ]) {
    it(`A 200 2020 + "${frase}": pergunta o carro e apaga o ativo`, () => {
      const c = com('A 200 2020');
      const r = c.entender([frase]);
      expect(r.fala).toBe(SEM_CARRO);
      expect(r.cartao).toBeNull();
      expect(c.carro()).toBeNull();
    });
  }

  it('A 200 2020 + "quanto de óleo na 250", depois "A 250 2020": 5,5 litros do A 250', () => {
    const c = com('A 200 2020');
    expect(c.entender(['quanto de óleo na 250']).fala).toBe(SEM_CARRO);
    const r = c.entender(['A 250 2020']);
    expect(r.fala).toContain('5,5 litros');
    expect(r.cartao.titulo).toMatch(/^A 250 · 2020/);
    expect(modeloAtivo(c)).toBe('A 250 2020');
  });

  for (const frase of ['quanto de óleo na 200', 'óleo do motor 282', 'óleo da 177']) {
    it(`A 200 2020 + "${frase}": 5,1 litros e o carro continua`, () => {
      const c = com('A 200 2020');
      const r = c.entender([frase]);
      expect(r.fala).toContain('5,1 litros');
      expect(modeloAtivo(c)).toBe('A 200 2020');
    });
  }

  for (const frase of ['quanto de óleo na 220', 'óleo do 722.9']) {
    it(`GLC 300 2021 + "${frase}": pergunta o carro`, () => {
      const c = com('GLC 300 2021');
      expect(c.entender([frase]).fala).toBe(SEM_CARRO);
      expect(c.carro()).toBeNull();
    });
  }
  for (const frase of ['óleo da 253', 'óleo do motor 264']) {
    it(`GLC 300 2021 + "${frase}": 6 litros`, () => {
      const c = com('GLC 300 2021');
      expect(c.entender([frase]).fala).toContain('6 litros');
      expect(modeloAtivo(c)).toBe('GLC 300 2021');
    });
  }

  for (const frase of [
    'aperta a roda no 150', 'roda no 130', 'óleo a 120 graus', 'trocou com 250 mil', 'norma 229.5', 'norma 229 ponto 5', '229.71 serve', 'me fala do',
  ]) {
    it(`A 200 2020 + "${frase}": a mesma resposta de hoje e o carro continua`, () => {
      const c = com('A 200 2020');
      c.entender([frase]);
      expect(modeloAtivo(c)).toBe('A 200 2020');
      expect(c.entender([frase]).fala).not.toBe(SEM_CARRO);
    });
  }
  it('as respostas "de hoje" não mudaram', () => {
    const dito = (f) => com('A 200 2020').entender([f]).fala;
    expect(dito('aperta a roda no 150')).toBe('Parafuso da roda: até 80 Nm em cruz, depois 130 Nm, ainda a conferir.');
    expect(dito('roda no 130')).toBe(SEM_DADO);
    expect(dito('trocou com 250 mil')).toBe('Não entendi. Pergunta de óleo, tanque, pneu, roda, freio ou motor.');
    expect(dito('norma 229.5')).toBe('Óleo do motor: norma MB 229.51, 52, 61 ou 71, ainda a conferir.');
    expect(dito('me fala do')).toBe('Não entendi. Pergunta de óleo, tanque, pneu, roda, freio ou motor.');
  });
});

describe('C2: "d" e "diesel" não são ignorados', () => {
  for (const frase of ['óleo do GLC 300 d 2021', 'GLC 300 diesel 2021']) {
    it(`"${frase}" não está na base`, () => {
      const c = nova();
      expect(c.entender([frase]).fala).toBe('GLC 300 d ainda não está na minha base. Confere no WIS.');
      expect(c.carro()).toBeNull();
    });
  }
  it('GLC 220 d 2021 continua o que é', () => {
    const c = nova();
    c.entender(['GLC 220 d 2021']);
    expect(modeloAtivo(c)).toBe('GLC 220 d 2021');
  });
});

describe('C3: alternativa de baixo não troca o carro', () => {
  it('E 300 em cima, C 300 embaixo: fica o E 300', () => {
    expect(nova().entender(['óleo do E 300 2020', 'óleo do C 300 2020']).fala).toBe('E 300 ainda não está na minha base. Confere no WIS.');
  });
  it('com o A 200 ativo, a de cima ambígua e a de baixo sem modelo: pergunta o carro', () => {
    const c = com('A 200 2020');
    expect(c.entender(['quanto de óleo na 250', 'quanto de óleo na 50']).fala).toBe(SEM_CARRO);
    expect(c.carro()).toBeNull();
  });
  it('a de cima sem modelo legível, a de baixo diz C 200 2022', () => {
    const r = nova().entender(['óleo do se 200 2022', 'óleo do C 200 2022']);
    expect(r.fala).toContain('6 litros');
    expect(r.cartao.titulo).toMatch(/^C 200 · 2022/);
  });
  it('a de baixo completa o ano do mesmo modelo', () => {
    const r = nova().entender(['óleo do C 200', 'óleo do C 200 2022']);
    expect(r.fala).toContain('6 litros');
    expect(r.cartao.titulo).toMatch(/^C 200 · 2022/);
  });
  it('só a família em cima: a de baixo completa dentro da mesma família', () => {
    const r = nova().entender(['óleo da GLA', 'óleo da GLA 200 2021']);
    expect(r.fala).toContain('5,1 litros');
    expect(r.cartao.titulo).toMatch(/^GLA 200 · 2021/);
  });
});

describe('C4: par de ano', () => {
  for (const frase of [
    'óleo do C 200 2021/22', 'óleo do C 200 2021 22', 'óleo do C 200 2021 e 22', 'óleo do C 200 21 barra 22', 'óleo do C 200 20 22',
  ]) {
    it(`"${frase}": C 200 2022, 6 litros`, () => {
      const r = nova().entender([frase]);
      expect(r.fala).toContain('6 litros');
      expect(r.cartao.titulo).toMatch(/^C 200 · 2022/);
    });
  }
  it('C 200 2021 22 litros: C 200 2021', () => {
    const c = nova();
    c.entender(['C 200 2021 22 litros']);
    expect(modeloAtivo(c)).toBe('C 200 2021');
  });
  it('C 180 2019 com 2 anos: C 180 2019', () => {
    const c = nova();
    c.entender(['C 180 2019 com 2 anos']);
    expect(modeloAtivo(c)).toBe('C 180 2019');
  });
});

describe('C5: torque de outra peça não é o da roda', () => {
  for (const frase of [
    'torque do rolamento da roda', 'torque do sensor da roda', 'torque da pinça da roda', 'torque do amortecedor da roda', 'torque do semieixo da roda',
  ]) {
    it(`"${frase}": sem dado`, () => {
      const r = com('A 200 2020').entender([frase]);
      expect(r.fala).toBe(SEM_DADO);
      expect(r.cartao).toBeNull();
    });
  }
  for (const frase of ['torque da roda', 'torque do parafuso da roda', 'aperto da porca da roda']) {
    it(`"${frase}": responde`, () => {
      expect(com('A 200 2020').entender([frase]).fala).toContain('Parafuso da roda: até 80 Nm em cruz, depois 130 Nm');
    });
  }
});

describe('C6: ele não nega um carro que tem', () => {
  it('GLA 2019, depois GLA 200 2021', () => {
    const c = nova();
    expect(c.entender(['GLA 2019']).fala).toBe('Qual GLA: 200 ou 250?');
    const r = c.entender(['GLA 200 2021']);
    expect(r.fala).toContain('GLA 200');
    expect(r.cartao.titulo).toBe('GLA 200 · 2021 · H247');
    expect(modeloAtivo(c)).toBe('GLA 200 2021');
  });
});

describe('C8: carro esquecido na conversa', () => {
  const montar = () => {
    let agora = 1_000_000;
    const c = nova({ agora: () => agora });
    return { c, passar: (ms) => { agora += ms; } };
  };
  it('com menos de 5 min a resposta não leva o carro na frente', () => {
    const { c, passar } = montar();
    c.entender(['C 200 2022']);
    passar(299_000);
    expect(c.entender(['quanto de óleo']).fala).toBe('Óleo do motor: 6 litros, com filtro, ainda a conferir.');
  });
  it('passados 5 min o carro vai na frente', () => {
    const { c, passar } = montar();
    c.entender(['C 200 2022']);
    passar(300_000);
    expect(c.entender(['quanto de óleo']).fala).toBe('C 200 2022. Óleo do motor: 6 litros, com filtro, ainda a conferir.');
  });
  it('o prazo conta da última frase entendida: depois de responder, a seguinte volta ao normal', () => {
    const { c, passar } = montar();
    c.entender(['C 200 2022']);
    passar(300_000);
    c.entender(['quanto de óleo']);
    passar(1000);
    expect(c.entender(['e o tanque']).fala.startsWith('C 200 2022.')).toBe(false);
  });
  it('a conta de falhas volta a zero', () => {
    const { c, passar } = montar();
    c.entender(['C 200 2022']);
    expect(c.entender(['blablabla xyzzy']).perguntar).toBe(true); // primeira falha pergunta
    expect(c.entender(['blablabla xyzzy']).perguntar).toBe(false); // segunda não
    passar(300_000);
    expect(c.entender(['blablabla xyzzy']).perguntar).toBe(true); // contagem zerada
  });
});

describe('C10: menores', () => {
  const dito = (f) => com('A 200 2020').entender([f]);
  for (const f of ['especificação do pneu', 'especificação da roda', 'especificação do motor']) {
    it(`"${f}": sem dado`, () => expect(dito(f).fala).toBe(SEM_DADO));
  }
  it('"especificação do óleo" continua dando a norma', () => {
    expect(dito('especificação do óleo').fala).toBe('Óleo do motor: norma MB 229.51, 52, 61 ou 71, ainda a conferir.');
  });
  for (const f of ['quantos litros vai no motor com filtro', 'quantos litros vai no motor']) {
    it(`"${f}": os litros do óleo`, () => expect(dito(f).fala).toContain('Óleo do motor: 5,1 litros, com filtro, ainda a conferir.'));
  }
  for (const f of ['não', 'só isso', 'ok', 'tá bom', 'beleza', 'nada', 'não precisa']) {
    it(`"${f}": Beleza., microfone fechado, o carro continua`, () => {
      const c = com('A 200 2020');
      const r = c.entender([f]);
      expect(r.fala).toBe('Beleza.');
      expect(r.perguntar).toBe(false);
      expect(modeloAtivo(c)).toBe('A 200 2020');
    });
  }
  it('a pendência some', () => {
    const c = nova();
    c.entender(['GLA 2021']);
    expect(c.entender(['não']).fala).toBe('Beleza.');
    expect(c.entender(['200']).fala).not.toMatch(/^GLA/);
  });
  it('com outras palavras junto fica como hoje', () => {
    expect(dito('não quero óleo').fala).toContain('5,1 litros');
    expect(dito('beleza e o óleo').fala).toContain('5,1 litros');
  });
  for (const nome of 'ducato strada toro argo mobi cronos onix tracker cruze spin creta hb20 tucson virtus nivus saveiro amarok voyage kwid duster sandero logan compass renegade hilux etios yaris civic corsa celta'.split(' ')) {
    it(`"${nome}" é de outra marca`, () => {
      expect(nova().entender([`óleo do ${nome}`]).fala).toMatch(/não está na minha base/);
    });
  }
});
