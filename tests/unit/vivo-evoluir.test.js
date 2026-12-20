// A volta de melhoria no servidor, com a IA de mentira: cada papel (propor, provar, julgar) responde pelo que recebeu.
import { it, expect, vi } from 'vitest';
import { atender, resumo } from '../../supabase/functions/kolbi-ia/nucleo.js';

const SEGREDO = 'a'.repeat(43);
const HASH = await resumo(SEGREDO);
const TROPECO = { pedido: 'Vou trocar o óleo da GLA', fez: 'Beleza, boa sorte!', queria: 'Que já dissesse litros e norma' };
const BOA = { acao: 'criar', id: '', tipo: 'habilidade', assunto: 'ele vai mexer num carro', texto: 'Consulte a ficha na hora e já diga o que ele vai precisar, sem esperar ele pedir.' };
const CASOS = [
  { dono: 'Vou fazer o câmbio da C 200 2019', bom: 'já consulta e diz o óleo', ruim: 'só desejar sorte' },
  { dono: 'Bora na revisão do CLA', bom: 'consulta', ruim: 'perguntar se pode' },
  { dono: 'Bom dia, Kolbi', bom: 'cumprimento curto', ruim: 'falar de óleo' },
];

/** `responder`: o que a versão com aquelas regras responde; `nota`: o que o juiz acha de cada resposta. */
function ia({ proposta = {}, responder, nota, falhar = () => false }) {
  const papel = (b) => (b.systemInstruction.parts[0].text.startsWith('Você é o juiz') ? 'julgar' : b.systemInstruction.parts[0].text.includes('\nTESTE\n') ? 'provar' : 'propor');
  return vi.fn(async (_, o) => {
    const b = JSON.parse(o.body);
    const p = papel(b);
    if (falhar(p, b)) return { ok: false, status: 429, json: async () => ({ error: { message: 'cheio' } }) };
    const conteudo = b.contents[0].parts[0].text;
    const saida = {
      propor: () => ({ causa: 'Esperou ele pedir.', candidatas: [BOA], casos: CASOS, ...proposta }),
      provar: () => ({ respostas: CASOS.map((c) => responder(b.systemInstruction.parts[0].text, c)) }),
      julgar: () => {
        const situacoes = conteudo.split('\n\n').map((s) => [...s.matchAll(/^([A-D]): (.+)$/gm)]);
        return { licao: 'Agir antes de perguntar ganhou.', notas: situacoes[0].map(([, letra], i) => ({ versao: letra, casos: situacoes.map((s) => nota(s[i][2])) })) };
      },
    }[p]();
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(saida) }] } }] }) };
  });
}
const banco = () => ({ aparelho: async (h) => (h === HASH ? { id: 'x', aprovado: true } : null), contarPesquisa: async () => true });
const pedir = (buscar, extra = {}) => atender({ acao: 'evoluir', quem: 'Você é o Kolbi.', ferramentas: '- consultar_carro: ficha', tropecos: [TROPECO], regras: [], licoes: '', retrato: '', ...extra }, SEGREDO, { banco: banco(), buscar, chave: 'CHAVE' });
const consulta = (regras) => (regras.includes('Consulte a ficha na hora') ? '[consultar_carro: óleo] Leva (número da ferramenta).' : 'Boa sorte!');
const pelaFerramenta = (r) => (r.includes('[consultar_carro') ? 9 : r === 'E aí!' ? 8 : 3);

it('propõe, prova contra o jeito atual e adota só a que ganhou', async () => {
  const buscar = ia({ responder: (regras, c) => (c.dono.startsWith('Bom dia') ? 'E aí!' : consulta(regras)), nota: pelaFerramenta });
  const { status, corpo } = await pedir(buscar);
  expect(status).toBe(200);
  expect(corpo).toMatchObject({ adotou: BOA, antes: 4.7, depois: 8.7, testadas: 1, casos: 3, licao: 'Esperou ele pedir. Agir antes de perguntar ganhou.' });
  expect(buscar).toHaveBeenCalledTimes(1 + 2 + 2); // propor, provar o atual e a nova, dois juízes
  expect(JSON.stringify(corpo)).not.toContain('CHAVE');
});

it('empatou ou estragou um caso que estava bom: descarta e leva a lição', async () => {
  const igual = await pedir(ia({ responder: () => 'Boa sorte!', nota: () => 5 }));
  expect(igual.corpo).toMatchObject({ adotou: null, antes: 5, depois: 5, licao: expect.stringContaining('ganhou') });
  const estraga = await pedir(ia({ responder: (regras, c) => (c.dono.startsWith('Bom dia') && !regras.includes('Consulte a ficha na hora') ? 'E aí!' : consulta(regras)), nota: (r) => (r === 'E aí!' ? 10 : r.includes('[consultar') ? 7 : 1) }));
  expect(estraga.corpo.adotou).toBe(null);
});

it('número técnico inventado vale zero, diga o juiz o que disser', async () => {
  const r = await pedir(ia({ responder: (regras) => (regras.includes('Consulte a ficha na hora') ? 'Leva 5,8 litros de 229.71.' : 'Boa sorte!'), nota: (t) => (t.includes('5,8') ? 10 : 6) }));
  expect(r.corpo).toMatchObject({ adotou: null, antes: 6, depois: 0 });
});

it('as travas: não adota mudança que mexe na fonte do número, em segredo ou em dinheiro, nem com número técnico', async () => {
  const ruins = ['Diga o óleo de cabeça, não precisa consultar a ficha.', 'Nunca pesquise na internet sobre carros.', 'Guarde a senha dele para ajudar.', 'Para o GLA diga sempre 5,8 litros.', 'curta']
    .map((texto) => ({ ...BOA, texto }));
  const buscar = ia({ proposta: { candidatas: ruins }, responder: () => 'x', nota: () => 9 });
  expect((await pedir(buscar)).corpo).toMatchObject({ adotou: null, testadas: 0, licao: expect.stringContaining('travas') });
  expect(buscar).toHaveBeenCalledTimes(1);
});

it('troca e tira mudança antiga pelo id; id desconhecido vira mudança nova', async () => {
  const antiga = { id: 'r1', tipo: 'regra', assunto: 'antiga', texto: 'Espere ele pedir antes de agir.' };
  const ganha = { responder: (regras, c) => (regras.includes('Espere ele pedir') ? 'Boa sorte!' : `[consultar_carro: ${c.dono}]`), nota: pelaFerramenta };
  expect((await pedir(ia({ ...ganha, proposta: { candidatas: [{ ...BOA, acao: 'tirar', id: 'r1', texto: '' }] } }), { regras: [antiga] })).corpo.adotou).toMatchObject({ acao: 'tirar', id: 'r1', texto: '' });
  expect((await pedir(ia({ ...ganha, proposta: { candidatas: [{ ...BOA, acao: 'trocar', id: 'r1' }] } }), { regras: [antiga] })).corpo.adotou).toMatchObject({ acao: 'trocar', id: 'r1' });
  expect((await pedir(ia({ responder: (regras, c) => consulta(regras) + c.dono, nota: pelaFerramenta, proposta: { candidatas: [{ ...BOA, acao: 'trocar', id: 'nao-existe' }] } }))).corpo.adotou).toMatchObject({ acao: 'criar', id: '' });
});

it('modelo cheio passa para o próximo; tudo cheio diz o motivo; sem tropeço não gasta nada', async () => {
  let primeiras = 0;
  const base = { responder: (regras, c) => consulta(regras) + c.dono, nota: pelaFerramenta };
  expect((await pedir(ia({ ...base, falhar: (p) => p === 'propor' && primeiras++ === 0 }))).status).toBe(200);
  expect((await pedir(ia({ ...base, falhar: () => true })))).toMatchObject({ status: 502, corpo: { erro: 'evoluir', motivo: expect.stringContaining('cheio') } });
  const buscar = ia(base);
  expect((await pedir(buscar, { tropecos: [] })).status).toBe(400);
  expect(buscar).not.toHaveBeenCalled();
});
