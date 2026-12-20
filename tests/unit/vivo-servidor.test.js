import { it, expect, vi } from 'vitest';
import { atender, memoriaValida, origemAceita, resumo, TETO_DIA } from '../../supabase/functions/kolbi-ia/nucleo.js';
import { criarServidor } from '../../src/vivo/servidor.js';
import { montarInstrucao, montarSetup } from '../../src/vivo/instrucao.js';
import { guardaFalsa } from './vivo-ajuda.js';

const SEGREDO = 'a'.repeat(43);
function bancoFalso() {
  const b = {
    aparelhos: new Map(), convites: new Map(), passes: 0, recebidas: [],
    aparelho: async (h) => b.aparelhos.get(h) ?? null,
    pendentesNaHora: async () => [...b.aparelhos.values()].filter((a) => !a.aprovado).length,
    criarAparelho: async ({ hash, codigo }) => { const a = { id: hash.slice(0, 8), codigo, aprovado: false, revogado: false }; b.aparelhos.set(hash, a); return a; },
    usarConvite: async (h) => { const valia = b.convites.get(h) === 'novo'; if (valia) b.convites.set(h, 'usado'); return valia; },
    contarPasse: async (_, teto) => { if (b.passes >= teto) return false; b.passes++; return true; },
    sincronizar: async (_, enviar, desde) => { b.recebidas.push(...enviar); return { memoria: [], ate: desde }; },
  };
  return b;
}
const google = (corpo = { name: 'auth_tokens/x' }, ok = true) => vi.fn(async () => ({ ok, status: ok ? 200 : 400, json: async () => corpo }));
const pedir = (pedido, pecas = {}) => atender(pedido, pecas.segredo ?? SEGREDO, { banco: pecas.banco ?? bancoFalso(), buscar: pecas.buscar ?? google(), chave: 'chave' in pecas ? pecas.chave : 'CHAVE', agora: () => 1_790_000_000_000, sortear: () => '123456' });

it('sem segredo ou sem aprovação não sai passe', async () => {
  const buscar = google();
  expect((await pedir({ acao: 'passe' }, { segredo: '', buscar })).status).toBe(401);
  expect(await pedir({ acao: 'passe' }, { buscar })).toEqual({ status: 403, corpo: { erro: 'desconhecido' } });
  const banco = bancoFalso();
  expect((await pedir({ acao: 'parear' }, { banco })).corpo).toEqual({ estado: 'esperando', codigo: '123456' });
  expect(await pedir({ acao: 'passe' }, { banco, buscar })).toEqual({ status: 403, corpo: { erro: 'esperando' } });
  expect((await pedir({ acao: 'memoria', enviar: [] }, { banco })).status).toBe(403);
  expect(buscar).not.toHaveBeenCalled();
});

it('convite aprova um aparelho, uma vez só', async () => {
  const banco = bancoFalso();
  banco.convites.set(await resumo('CONVITE'), 'novo');
  expect((await pedir({ acao: 'parear', convite: 'errado' }, { banco })).corpo.estado).toBe('esperando');
  expect((await pedir({ acao: 'parear', convite: 'CONVITE' }, { banco })).corpo).toEqual({ estado: 'aprovado' });
  expect((await pedir({ acao: 'parear', convite: 'CONVITE' }, { banco, segredo: 'b'.repeat(43) })).corpo.estado).toBe('esperando');
});

async function aprovado() {
  const banco = bancoFalso();
  banco.aparelhos.set(await resumo(SEGREDO), { id: 'x', codigo: '1', aprovado: true, revogado: false });
  return banco;
}

it('passe: curto, preso ao modelo, e a chave nunca volta', async () => {
  const buscar = google();
  const r = await pedir({ acao: 'passe' }, { banco: await aprovado(), buscar });
  expect(r).toEqual({ status: 200, corpo: { passe: 'auth_tokens/x', modelo: 'gemini-4-live', comecarAte: 1_790_000_000_000 + 28 * 60000, vale: 1_790_000_000_000 + 30 * 60000 } });
  const [, opcoes] = buscar.mock.calls[0];
  expect(opcoes.headers['x-goog-api-key']).toBe('CHAVE');
  expect(JSON.parse(opcoes.body)).toMatchObject({ uses: 1, fieldMask: 'model', bidiGenerateContentSetup: { model: 'models/gemini-4-live' } });
  expect(JSON.stringify(r)).not.toContain('CHAVE');
});

it('teto do dia, revogado, sem chave e Google fora', async () => {
  const banco = await aprovado();
  banco.passes = TETO_DIA;
  expect(await pedir({ acao: 'passe' }, { banco })).toEqual({ status: 429, corpo: { erro: 'teto-do-dia' } });
  const cortado = bancoFalso();
  cortado.aparelhos.set(await resumo(SEGREDO), { id: 'x', aprovado: true, revogado: true });
  expect((await pedir({ acao: 'passe' }, { banco: cortado })).status).toBe(403);
  expect((await pedir({ acao: 'parear' }, { banco: cortado })).corpo.erro).toBe('revogado');
  expect((await pedir({ acao: 'passe' }, { banco: await aprovado(), chave: undefined })).corpo.erro).toBe('sem-chave');
  expect(await pedir({ acao: 'passe' }, { banco: await aprovado(), buscar: google({ error: { message: 'x' } }, false) })).toMatchObject({ status: 502, corpo: { erro: 'gemini', codigo: 400 } });
});

it('muitos pedidos de aprovação param, e ação estranha é recusada', async () => {
  const banco = bancoFalso();
  for (let i = 0; i < 20; i++) await pedir({ acao: 'parear' }, { banco, segredo: String(i).padStart(43, 'z') });
  expect((await pedir({ acao: 'parear' }, { banco })).status).toBe(429);
  expect((await pedir({ acao: 'apagar-tudo' }, { banco: await aprovado() })).status).toBe(400);
});

it('memória torta não entra no banco', async () => {
  const boa = { id: '00000000-0000-4000-8000-000000000001', tipo: 'dado', carro: 'A 200', ano: 2016, assunto: 'óleo', texto: ' leva 5,8 ', criado_em: '2026-12-14T00:00:00Z', mudou_em: '2026-12-14T00:00:00Z', apagado: false };
  expect(memoriaValida(boa)).toMatchObject({ texto: 'leva 5,8', ano: 2016 });
  for (const ruim of [null, {}, { ...boa, id: 'x' }, { ...boa, tipo: 'y' }, { ...boa, texto: ' ' }, { ...boa, criado_em: 'ontem' }]) expect(memoriaValida(ruim)).toBeNull();
  expect(memoriaValida({ ...boa, ano: 99999, extra: 1 })).not.toHaveProperty('extra');
  expect(memoriaValida(boa)).toMatchObject({ dia: null, feito: false }); // anotação de antes da agenda
  expect(memoriaValida({ ...boa, tipo: 'tarefa', dia: '2026-12-14', feito: true })).toMatchObject({ dia: '2026-12-14', feito: true });
  for (const dia of ['2026-13-45', 'hoje', 7]) expect(memoriaValida({ ...boa, dia }).dia, String(dia)).toBeNull();
  const banco = await aprovado();
  await pedir({ acao: 'memoria', enviar: [boa, { id: 'x' }] }, { banco });
  expect(banco.recebidas).toHaveLength(1);
});

it('só o endereço do Kolbi conversa com o servidor', () => {
  for (const o of ['https://wanderson009luiz-commits.github.io', 'http://localhost:5190', 'http://127.0.0.1:4173']) expect(origemAceita(o), o).toBe(true);
  for (const o of ['', null, 'https://evil.com', 'https://wanderson009luiz-commits.github.io.evil.com', 'http://localhost.evil.com', 'https://evil.com/https://wanderson009luiz-commits.github.io']) expect(origemAceita(o), String(o)).toBe(false);
});

it('aparelho: o segredo nasce uma vez, o passe fica no bolso e cada um abre uma conversa', async () => {
  const guarda = guardaFalsa();
  let n = 0; let agora = 0;
  const buscar = vi.fn(async (_, o) => {
    const { acao } = JSON.parse(o.body);
    return { ok: true, json: async () => (acao === 'parear' ? { estado: 'aprovado' } : { passe: `p${++n}`, modelo: 'm', comecarAte: agora + 28 * 60000 }) };
  });
  const s = criarServidor({ guarda, buscar, agora: () => agora });
  expect(s.aprovado()).toBe(false);
  await s.parear({ convite: 'c' });
  expect(s.aprovado()).toBe(true);
  await s.encherBolso(); await s.encherBolso();
  expect((await s.passe()).passe).toBe('p1');
  expect((await s.passe()).passe).toBe('p2');
  await s.encherBolso();
  agora = 28 * 60000;
  expect((await s.passe()).passe).toBe('p4'); // o do bolso venceu
  const segredos = new Set(buscar.mock.calls.map(([, o]) => o.headers['x-kolbi-segredo']));
  expect(segredos.size).toBe(1);
  expect([...segredos][0]).toMatch(/^[A-Za-z0-9_-]{43}$/);
});

it('aparelho: revogado deixa de ser aprovado; sem internet tem nome próprio', async () => {
  const guarda = guardaFalsa({ 'kolbi.aprovado': '1' });
  const revogado = criarServidor({ guarda, buscar: async () => ({ ok: false, json: async () => ({ erro: 'desconhecido' }) }) });
  await expect(revogado.passe()).rejects.toThrow('desconhecido');
  expect(revogado.aprovado()).toBe(false);
  await expect(criarServidor({ guarda, buscar: async () => { throw new TypeError('x'); } }).passe()).rejects.toThrow('sem-internet');
});

it('instrução leva o que ele ensinou e o passo aberto; a configuração tem voz e retomada', () => {
  const memorias = [
    { tipo: 'dado', carro: 'A 200', ano: 2016, assunto: 'óleo do motor', texto: 'Leva 5,8 litros.', mudou_em: '2026-12-14' },
    { tipo: 'pessoa', carro: '', ano: null, assunto: '', texto: 'Gosta de café sem açúcar.', mudou_em: '2026-12-13' },
  ];
  const t = montarInstrucao({ agora: new Date('2026-12-14T12:00:00Z'), memorias, passo: { aberto: true, carro: 'C 200', passo: 2, de: 9, agora: 'Entrar com o XENTRY e tirar o AKT' } });
  expect(t).toContain('- A 200 2016, óleo do motor: Leva 5,8 litros.');
  expect(t).toContain('SEU DONO\n- Gosta de café sem açúcar.');
  expect(t).toContain('passo 2 de 9');
  expect(t).not.toContain('SEUS SENTIDOS');
  expect(montarInstrucao({ agora: new Date(), memorias, noCelular: true })).toContain('Você percebe quem está na sua frente');
  const muitas = Array.from({ length: 500 }, (_, i) => ({ ...memorias[0], texto: `x${i} `.repeat(200), mudou_em: String(i) }));
  expect(montarInstrucao({ agora: new Date(), memorias: muitas }).length).toBeLessThan(14000);
  const s = montarSetup({ modelo: 'm', voz: 'Puck', instrucao: t, declaracoes: [], retomar: 'h' });
  expect(s).toMatchObject({ model: 'models/m', sessionResumption: { handle: 'h' }, generationConfig: { speechConfig: { languageCode: 'pt-BR' } } });
  expect(montarSetup({ modelo: 'm', voz: 'Puck', instrucao: t, declaracoes: [] }).sessionResumption).toEqual({});
});

const PACOTE = (versao) => ({ versao, lido: '', linhas: [], fichas: [{ modelo: 'X' }] });
const bancoDeFichas = (teste = false) => {
  const b = { guardado: null };
  return Object.assign(b, {
    aparelho: async () => ({ id: 'x', aprovado: true, revogado: false, teste }),
    versaoDasFichas: async () => b.guardado?.versao ?? null, fichas: async () => b.guardado, guardarFichas: vi.fn(async (_, p) => { b.guardado = p; }),
  });
};

it('fichas: guarda a mais nova, devolve para quem tem velha, pede de quem tem nova', async () => {
  const banco = bancoDeFichas();
  const fichas = async (o) => (await pedir({ acao: 'fichas', ...o }, { banco })).corpo;
  expect(await fichas({ tenho: '' })).toEqual({ versao: '' });
  expect(await fichas({ tenho: '20300101-aaaaaaaa' })).toEqual({ versao: '', mande: true });
  expect(await fichas({ enviar: PACOTE('20300101-aaaaaaaa') })).toEqual({ versao: '20300101-aaaaaaaa' });
  expect(await fichas({ enviar: PACOTE('20290101-bbbbbbbb') })).toEqual({ versao: '20300101-aaaaaaaa' });
  expect(banco.guardarFichas).toHaveBeenCalledTimes(1);
  expect(await fichas({ tenho: '20300101-aaaaaaaa' })).toEqual({ versao: '20300101-aaaaaaaa' });
  expect((await fichas({ tenho: '20290101-bbbbbbbb' })).pacote.versao).toBe('20300101-aaaaaaaa');
  expect((await fichas({ tenho: "x' or 1=1" })).pacote.versao).toBe('20300101-aaaaaaaa');
  expect((await pedir({ acao: 'fichas', enviar: { versao: 'torta', fichas: [], linhas: [] } }, { banco })).status).toBe(400);
});

it('fichas: aparelho de teste não lê nem grava as do dono', async () => {
  const banco = bancoDeFichas(true);
  banco.guardado = PACOTE('20300101-aaaaaaaa');
  expect((await pedir({ acao: 'fichas', tenho: '' }, { banco })).corpo).toEqual({ versao: '' });
  await pedir({ acao: 'fichas', enviar: PACOTE('20310101-cccccccc') }, { banco });
  expect(banco.guardarFichas).not.toHaveBeenCalled();
});
