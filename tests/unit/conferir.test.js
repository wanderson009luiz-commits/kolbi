import { describe, it, expect } from 'vitest';
import * as BASE from '../../src/base/carros.js';
import { VERSAO } from '../../src/versao.js';
import {
  itens, faltas, assinar, situacaoDoItem, responder, desfazer, contar, resumo, preenchidas, lerArmazenado, guardarArmazenado, CHAVE,
} from '../../conferir/conferir.js';

const FONTES = {
  a: { titulo: 'Fonte A', url: 'https://exemplo.test/a' },
  b: { titulo: 'Fonte B', url: 'https://exemplo.test/b' },
  c: { titulo: 'Fonte C', url: 'https://exemplo.test/c' },
};
const versao = (id, modelo, serie, de, ate) => ({ id, modelo, serie, de, ate, motor: 'M 1', resumo: `resumo ${id}`, fontes: ['a'], situacao: 'a_conferir' });
const dado = (id, serie, campo, valor, extra = {}) => ({
  id, serie, modelos: null, de: null, ate: null, campo, valor, detalhe: `det ${campo}`, fala: `fala ${campo} ${valor}`, fontes: ['a'], situacao: 'a_conferir', ...extra,
});
const pequena = () => ({
  FONTES,
  VERSOES: [versao('v1', 'C 200', 'W1', 2015, 2017), versao('v2', 'C 300', 'W2', 2018, null)],
  DADOS: [
    dado('w1-oleo', 'W1', 'oleo', '7 L'),
    dado('w2-oleo', 'W2', 'oleo', '7 L', { fontes: ['b'] }),
    dado('w1-roda', 'W1', 'roda', '130 Nm', { fontes: ['a', 'b'] }),
    dado('w2-roda', 'W2', 'roda', '130 Nm', { fontes: ['b', 'c'] }),
    dado('w2-freio', 'W2', 'freio', 'MB 331.0'),
  ],
  FALTAS: [
    { versao: 'v1', campo: 'oleo', motivo: 'sem manual' },
    { versao: 'v1', campo: 'norma', motivo: 'sem manual' },
    { versao: 'v2', campo: 'tanque', motivo: 'outro motivo' },
  ],
});

describe('itens', () => {
  it('na base real, todo id de versão e de dado aparece uma vez só, em algum ids', () => {
    const todos = itens(BASE).flatMap((i) => i.ids);
    const esperados = [...BASE.VERSOES.map((v) => v.id), ...BASE.DADOS.map((d) => d.id)];
    expect([...todos].sort()).toEqual([...esperados].sort());
    expect(new Set(todos).size).toBe(todos.length);
  });

  it('cada item tem id, grupo, título, rótulo, valor, detalhe, fontes e situação', () => {
    for (const i of itens(BASE)) {
      expect(i.ids).toContain(i.id);
      for (const campo of ['grupo', 'titulo', 'rotulo', 'valor', 'detalhe']) expect(typeof i[campo], `${i.id} ${campo}`).toBe('string');
      for (const campo of ['grupo', 'titulo', 'rotulo', 'valor']) expect(i[campo].length, `${i.id} ${campo}`).toBeGreaterThan(0);
      expect(i.fontes.length).toBeGreaterThan(0);
      for (const f of i.fontes) expect(f).toMatchObject({ titulo: expect.any(String), url: expect.stringMatching(/^https:\/\//) });
      expect(['a_conferir', 'confirmado']).toContain(i.situacao);
    }
  });

  it('as fontes do item são todas as das linhas, sem repetir', () => {
    const todas = new Set(itens(BASE).flatMap((i) => i.fontes.map((f) => f.url)));
    const daBase = new Set([...BASE.VERSOES, ...BASE.DADOS].flatMap((x) => x.fontes.map((k) => BASE.FONTES[k].url)));
    expect(todas).toEqual(daBase);
  });

  it('versão e dado: grupo por série, com o modelo e os anos no título', () => {
    const lista = itens(pequena());
    const v1 = lista.find((i) => i.ids.includes('v1'));
    expect(v1).toMatchObject({ grupo: 'Classe C · W1', rotulo: 'Motor', valor: 'M 1', detalhe: 'resumo v1', titulo: 'C 200 · 2015 a 2017' });
    expect(lista.find((i) => i.ids.includes('v2')).titulo).toBe('C 300 · 2018 em diante');
    const o1 = lista.find((i) => i.ids.includes('w1-oleo'));
    expect(o1).toMatchObject({ grupo: 'Classe C · W1', rotulo: 'Óleo do motor', valor: '7 L', titulo: 'Todos os modelos W1 · todos os anos' });
  });

  it('roda, pneu, freio e arrefecimento iguais viram um item só; óleo igual fica um por linha', () => {
    const lista = itens(pequena());
    const roda = lista.filter((i) => i.rotulo === 'Parafuso da roda');
    expect(roda).toHaveLength(1);
    expect(roda[0]).toMatchObject({ grupo: 'Vale para várias séries', ids: ['w1-roda', 'w2-roda'], id: 'w1-roda' });
    expect(roda[0].linhas).toEqual(['Classe C · W1 · todos os anos', 'Classe C · W2 · todos os anos']);
    expect(roda[0].fontes.map((f) => f.titulo)).toEqual(['Fonte A', 'Fonte B', 'Fonte C']);
    expect(lista.filter((i) => i.rotulo === 'Óleo do motor')).toHaveLength(2);
    // freio sozinho (nenhuma linha igual) continua na série dele
    expect(lista.find((i) => i.ids.includes('w2-freio')).grupo).toBe('Classe C · W2');
  });

  it('linhas com o mesmo campo mas número diferente não se juntam', () => {
    const base = pequena();
    base.DADOS.push(dado('w3-roda', 'W2', 'roda', '150 Nm'));
    expect(itens(base).filter((i) => i.rotulo === 'Parafuso da roda')).toHaveLength(2);
  });

  it('na base real, o item juntado lista uma linha por série, com o modelo quando há e os anos', () => {
    const varias = itens(BASE).filter((i) => i.grupo === 'Vale para várias séries');
    const r130 = varias.find((i) => i.rotulo === 'Parafuso da roda' && i.valor === '130 Nm');
    expect(r130.linhas).toEqual([
      'Classe C · W205 · 2019 a 2021', 'GLA · H247 · todos os anos', 'GLB · X247 · todos os anos',
      'Classe A · W177 · todos os anos', 'Classe A · V177 · todos os anos', 'CLA · C118 · todos os anos',
    ]);
    const r150 = varias.find((i) => i.rotulo === 'Parafuso da roda' && i.valor === '150 Nm');
    expect(r150.linhas).toContain('GLC · X253 · GLC 220 d · todos os anos');
    for (const i of varias) expect(i.linhas).toHaveLength(i.ids.length);
  });

  it('na base real existe o grupo de várias séries e todo item dele tem mais de um id', () => {
    const varias = itens(BASE).filter((i) => i.grupo === 'Vale para várias séries');
    expect(varias.length).toBeGreaterThan(0);
    for (const i of varias) expect(i.ids.length).toBeGreaterThan(1);
    for (const i of itens(BASE).filter((x) => ['Óleo do motor', 'Norma do óleo', 'Tanque de combustível'].includes(x.rotulo))) expect(i.ids).toHaveLength(1);
  });
});

describe('faltas', () => {
  it('todas as da base aparecem: uma linha por versão e motivo, com os campos', () => {
    const lista = faltas(pequena());
    expect(lista).toHaveLength(2);
    expect(lista[0]).toMatchObject({ versao: { id: 'v1' }, campos: ['oleo', 'norma'], motivo: 'sem manual' });
    expect(lista[1]).toMatchObject({ versao: { id: 'v2' }, campos: ['tanque'], motivo: 'outro motivo' });
  });
  it('na base real, cada par versão e campo aparece uma vez', () => {
    const pares = faltas(BASE).flatMap((f) => f.campos.map((c) => `${f.versao.id} ${c}`));
    expect(pares.sort()).toEqual(BASE.FALTAS.map((f) => `${f.versao} ${f.campo}`).sort());
  });
  it('sem FALTAS na base, lista vazia', () => {
    const base = pequena();
    delete base.FALTAS;
    expect(faltas(base)).toEqual([]);
  });
});

describe('respostas', () => {
  const lista = itens(pequena());
  const roda = lista.find((i) => i.ids.length === 2);
  const oleo = lista.find((i) => i.id === 'w1-oleo');

  it('sem resposta, nada conferido', () => {
    expect(situacaoDoItem(oleo, {})).toEqual({ estado: null, texto: '', mudou: false });
    expect(contar(lista, {})).toEqual({ feitos: 0, errados: 0, total: lista.length });
  });

  it('responder guarda por id, com a assinatura da linha vista', () => {
    const r = responder({}, oleo, 'errado', '6,5 L');
    expect(r['w1-oleo']).toEqual({ estado: 'errado', texto: '6,5 L', assinatura: oleo.assinaturas['w1-oleo'] });
    expect(situacaoDoItem(oleo, r)).toEqual({ estado: 'errado', texto: '6,5 L', mudou: false });
  });

  const certoComBase = (mexer, id) => {
    const antes = pequena();
    const r = responder({}, itens(antes).find((i) => i.ids.includes(id)), 'certo');
    const depois = pequena();
    mexer(depois);
    return { r, depois: itens(depois), item: itens(depois).find((i) => i.ids.includes(id)) };
  };

  it.each([
    ['valor', { valor: '6 L' }], ['detalhe', { detalhe: 'outro' }], ['fala', { fala: 'outra fala' }], ['serie', { serie: 'W9' }],
    ['modelos', { modelos: ['C 200'] }], ['de', { de: 2019 }], ['ate', { ate: 2020 }],
  ])('dado: mudar só %s na base derruba a resposta', (_, mudanca) => {
    const { r, depois, item } = certoComBase((b) => Object.assign(b.DADOS[0], mudanca), 'w1-oleo');
    expect(situacaoDoItem(item, r)).toEqual({ estado: null, texto: '', mudou: true });
    expect(contar(depois, r).feitos).toBe(0);
    expect(resumo(depois, r)).not.toContain('w1-oleo');
  });

  it.each([
    ['modelo', { modelo: 'C 250' }], ['motor', { motor: 'M 2' }], ['resumo', { resumo: 'outro' }], ['de', { de: 2014 }], ['ate', { ate: 2018 }],
  ])('versão: mudar só %s na base derruba a resposta', (_, mudanca) => {
    const { r, item } = certoComBase((b) => Object.assign(b.VERSOES[0], mudanca), 'v1');
    expect(situacaoDoItem(item, r)).toMatchObject({ estado: null, mudou: true });
  });

  it('mudar só fontes ou situação não derruba a resposta', () => {
    const { r, item } = certoComBase((b) => { b.DADOS[0].fontes = ['b', 'c']; b.DADOS[0].situacao = 'confirmado'; }, 'w1-oleo');
    expect(situacaoDoItem(item, r).estado).toBe('certo');
    const v = certoComBase((b) => { b.VERSOES[0].fontes = ['c']; b.VERSOES[0].situacao = 'confirmado'; }, 'v1');
    expect(situacaoDoItem(v.item, v.r).estado).toBe('certo');
  });

  it('mudar a família de uma série (modelo nas VERSOES) derruba o certo dos dados dela', () => {
    const { r, item } = certoComBase((b) => { b.VERSOES[0].modelo = 'GLC 200'; }, 'w1-oleo');
    expect(situacaoDoItem(item, r)).toEqual({ estado: null, texto: '', mudou: true });
  });

  it('item juntado: mudar uma só das linhas derruba a resposta do item', () => {
    const { r, item } = certoComBase((b) => { b.DADOS.find((d) => d.id === 'w2-roda').de = 2020; }, 'w1-roda');
    expect(situacaoDoItem(item, r)).toMatchObject({ estado: null, mudou: true });
  });

  it('item com vários ids só conta quando todos têm resposta', () => {
    const parcial = { 'w1-roda': { estado: 'certo', texto: '', assinatura: roda.assinaturas['w1-roda'] } };
    expect(situacaoDoItem(roda, parcial).estado).toBeNull();
    expect(contar([roda], parcial).feitos).toBe(0);
    const completo = responder({}, roda, 'certo');
    expect(Object.keys(completo)).toEqual(['w1-roda', 'w2-roda']);
    expect(contar([roda], completo).feitos).toBe(1);
  });

  it('um dos ids com número velho tira o item de conferido', () => {
    const r = responder({}, roda, 'certo');
    r['w2-roda'] = { ...r['w2-roda'], assinatura: 'de outro número' };
    expect(situacaoDoItem(roda, r)).toMatchObject({ estado: null, mudou: true });
  });

  it('desfazer apaga todos os ids do item e não mexe nos outros', () => {
    let r = responder({}, oleo, 'certo');
    r = responder(r, roda, 'certo');
    r = desfazer(r, roda);
    expect(Object.keys(r)).toEqual(['w1-oleo']);
  });

  it('responder não altera o objeto de antes', () => {
    const antes = {};
    responder(antes, oleo, 'certo');
    expect(antes).toEqual({});
  });
});

describe('resumo', () => {
  const lista = itens(pequena());
  const roda = lista.find((i) => i.ids.length === 2);
  const oleo = lista.find((i) => i.id === 'w1-oleo');

  it('começa com a versão do app e fecha com o total', () => {
    const linhas = resumo(lista, {}).split('\n');
    expect(linhas[0]).toBe(`Kolbi ${VERSAO}, conferência`);
    expect(linhas.at(-1)).toBe(`Total: 0 de ${lista.length} conferidos, 0 errados, 0 faltas preenchidas.`);
  });

  it('uma linha por id respondido; item com vários ids gera uma linha para cada', () => {
    let r = responder({}, roda, 'certo');
    r = responder(r, oleo, 'errado', 'sete litros\ne meio');
    const linhas = resumo(lista, r).split('\n');
    expect(linhas).toContain('w1-roda (130 Nm): certo');
    expect(linhas).toContain('w2-roda (130 Nm): certo');
    expect(linhas).toContain('w1-oleo (7 L): errado → sete litros e meio');
    expect(linhas.at(-1)).toBe(`Total: 2 de ${lista.length} conferidos, 1 errados, 0 faltas preenchidas.`);
  });

  it('o texto do Errado só sai com o estado errado', () => {
    const r = responder({}, oleo, 'certo', 'sobra de antes');
    expect(resumo(lista, r)).toContain('\nw1-oleo (7 L): certo\n');
    expect(resumo(lista, r)).not.toContain('sobra');
  });

  it('errado sem texto sai só como errado', () => {
    expect(resumo(lista, responder({}, oleo, 'errado'))).toContain('\nw1-oleo (7 L): errado\n');
  });

  it('falta preenchida sai no resultado; em branco não', () => {
    const lf = faltas(pequena());
    const cheias = preenchidas(lf, { 'v1 oleo': '  5 L ', 'v1 norma': '   ', 'v2 tanque': '60 L', 'xx oleo': 'sobra' });
    expect(cheias).toEqual([{ versao: 'v1', campo: 'oleo', texto: '5 L' }, { versao: 'v2', campo: 'tanque', texto: '60 L' }]);
    const linhas = resumo(lista, {}, cheias).split('\n');
    expect(linhas).toContain('falta v1 oleo → 5 L');
    expect(linhas).toContain('falta v2 tanque → 60 L');
    expect(linhas.at(-1)).toBe(`Total: 0 de ${lista.length} conferidos, 0 errados, 2 faltas preenchidas.`);
  });
});

describe('armazenamento', () => {
  const falso = (conteudo) => {
    const mapa = new Map(conteudo ? [[CHAVE, conteudo]] : []);
    return { getItem: (k) => mapa.get(k) ?? null, setItem: (k, v) => mapa.set(k, v), mapa };
  };

  it('a chave é kolbi.conferencia.v1', () => expect(CHAVE).toBe('kolbi.conferencia.v1'));

  it('guarda e lê de volta', () => {
    const s = falso();
    const estado = {
      respostas: { a: { estado: 'certo', texto: '', assinatura: 'x' } }, faltas: { 'v1 oleo': '5 L' }, digitados: { a: { texto: '6 L', assinatura: 'x' } },
    };
    expect(guardarArmazenado(s, estado)).toBe(true);
    expect(lerArmazenado(s)).toEqual({ ...estado, guarda: true });
  });

  it('vazio, estragado ou com formato errado volta a começar do zero', () => {
    for (const lixo of [null, '{', '[]', '"x"', '{"respostas":3,"faltas":[]}']) {
      expect(lerArmazenado(falso(lixo))).toEqual({ respostas: {}, faltas: {}, digitados: {}, guarda: true });
    }
  });

  it('só fica o que está bem formado; o resto some', () => {
    const bom = { estado: 'errado', texto: '6 L', assinatura: 's' };
    const ruins = [null, 3, 'x', [], {}, { ...bom, estado: 'xpto' }, { ...bom, texto: 5 }, { ...bom, texto: undefined }, { ...bom, assinatura: 5 }, { estado: 'certo', texto: '' }];
    const respostas = { bom, ...Object.fromEntries(ruins.map((r, i) => [`ruim${i}`, r])) };
    const lido = lerArmazenado(falso(JSON.stringify({
      respostas, faltas: { 'v1 oleo': '5 L', 'v1 norma': 7, 'v2 tanque': null, 'v2 oleo': { a: 1 } },
      digitados: { a: { texto: 'x', assinatura: 'y' }, b: null, c: { texto: 1, assinatura: 'y' }, d: 'x' },
    })));
    expect(lido.respostas).toEqual({ bom });
    expect(lido.faltas).toEqual({ 'v1 oleo': '5 L' });
    expect(lido.digitados).toEqual({ a: { texto: 'x', assinatura: 'y' } });
  });

  it('sem a parte digitados, ela vem vazia', () => {
    expect(lerArmazenado(falso('{"respostas":{},"faltas":{}}')).digitados).toEqual({});
  });

  it('armazenamento negado: a página funciona sem guardar', () => {
    const negado = { getItem() { throw new Error('negado'); }, setItem() { throw new Error('negado'); } };
    expect(lerArmazenado(negado)).toEqual({ respostas: {}, faltas: {}, digitados: {}, guarda: false });
    expect(guardarArmazenado(negado, { respostas: {}, faltas: {} })).toBe(false);
    expect(lerArmazenado(null)).toEqual({ respostas: {}, faltas: {}, digitados: {}, guarda: false });
    expect(guardarArmazenado(null, { respostas: {}, faltas: {} })).toBe(false);
  });
});
