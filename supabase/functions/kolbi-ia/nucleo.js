// Regras do servidor do Kolbi, sem rede e sem banco (entram por fora): dá para testar no computador.
// O aparelho se identifica por um segredo que nasceu nele; aqui só se guarda o resumo (hash).
// A chave do Gemini nunca sai daqui: o aparelho recebe um passe curto, preso a um modelo.
import { evoluir } from './evoluir.js';
import { estudar, refletir } from './pensar.js';
import { abrir, enderecoDeSite, pesquisar } from './pesquisa.js';

export const MODELO = 'gemini-4-live';
export const TETO_DIA = 400; // passes por aparelho por dia
const PENDENTES_POR_HORA = 20; // pedidos de aprovação, somando todo mundo
const PASSE_MS = 30 * 60 * 1000;
const COMECAR_EM_MS = 28 * 60 * 1000; // o passe pode esperar no bolso: a conversa abre sem ir ao servidor antes
const URL_PASSE = 'https://generativelanguage.googleapis.com/v1beta/auth_tokens';
const MEMORIAS_POR_VEZ = 50;
export const TETO_PESQUISAS = 150; // pesquisas, estudos e reflexões, por aparelho por dia
const TIPOS = new Set(['dado', 'caso', 'licao', 'pessoa', 'tarefa', 'jeito', 'humor', 'diario', 'pesquisa', 'regra', 'habilidade', 'evolucao']);
const VERSAO_DAS_FICHAS = /^\d{8}-[0-9a-f]{8}$/; // o dia vem na frente: a maior é a mais nova
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const ORIGEM = /^(https:\/\/wanderson009luiz-commits\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?)$/;
export const origemAceita = (origem) => ORIGEM.test(origem ?? '');

export async function resumo(texto) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const texto = (v, maximo) => (typeof v === 'string' ? v.trim().slice(0, maximo) : '');
const data = (v) => {
  const d = new Date(typeof v === 'string' ? v : NaN);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

/** Uma memória como o banco aceita, ou null se vier torta. */
export function memoriaValida(m) {
  if (!m || typeof m !== 'object' || !UUID.test(m.id ?? '') || !TIPOS.has(m.tipo)) return null;
  const corpo = texto(m.texto, 1500);
  const criado = data(m.criado_em);
  const mudou = data(m.mudou_em);
  if (!corpo || !criado || !mudou) return null;
  const ano = Number.isInteger(m.ano) && m.ano >= 1950 && m.ano <= 2100 ? m.ano : null;
  return {
    id: m.id, tipo: m.tipo, carro: texto(m.carro, 60), ano, assunto: texto(m.assunto, 120), texto: corpo,
    dia: /^\d{4}-\d{2}-\d{2}$/.test(m.dia ?? '') ? data(m.dia)?.slice(0, 10) ?? null : null, feito: m.feito === true,
    criado_em: criado, mudou_em: mudou, apagado: m.apagado === true,
  };
}

const ok = (corpo) => ({ status: 200, corpo });
const recusa = (status, erro) => ({ status, corpo: { erro } });

/**
 * @param {{acao?: string, [k: string]: unknown}} pedido
 * @param {string} segredo o segredo do aparelho, do cabeçalho
 * @param {{banco: object, buscar: typeof fetch, chave: string|undefined, agora?: () => number, sortear?: () => string}} pecas
 * @returns {Promise<{status: number, corpo: object}>}
 */
export async function atender(pedido, segredo, { banco, buscar, chave, agora = Date.now, sortear = codigoNovo }) {
  if (!/^[A-Za-z0-9_-]{40,100}$/.test(segredo ?? '')) return recusa(401, 'sem-segredo');
  const hash = await resumo(segredo);
  let aparelho = await banco.aparelho(hash);

  if (pedido.acao === 'parear') {
    if (aparelho?.revogado) return recusa(403, 'revogado');
    if (!aparelho) {
      if (await banco.pendentesNaHora() >= PENDENTES_POR_HORA) return recusa(429, 'muitos-pedidos');
      aparelho = await banco.criarAparelho({ hash, codigo: sortear(), nome: texto(pedido.nome, 60) });
    }
    const convite = texto(pedido.convite, 100);
    if (!aparelho.aprovado && convite && await banco.usarConvite(await resumo(convite), aparelho.id)) aparelho = { ...aparelho, aprovado: true };
    return ok(aparelho.aprovado ? { estado: 'aprovado' } : { estado: 'esperando', codigo: aparelho.codigo });
  }

  if (!aparelho || aparelho.revogado) return recusa(403, 'desconhecido');
  if (!aparelho.aprovado) return recusa(403, 'esperando');

  if (pedido.acao === 'passe') {
    if (!chave) return recusa(503, 'sem-chave');
    if (!(await banco.contarPasse(aparelho.id, TETO_DIA))) return recusa(429, 'teto-do-dia');
    const t = agora();
    const resposta = await buscar(URL_PASSE, {
      method: 'POST',
      headers: { 'x-goog-api-key': chave, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uses: 1,
        expireTime: new Date(t + PASSE_MS).toISOString(),
        newSessionExpireTime: new Date(t + COMECAR_EM_MS).toISOString(),
        bidiGenerateContentSetup: { model: `models/${MODELO}` },
        fieldMask: 'model',
      }),
      signal: AbortSignal.timeout(10000),
    });
    const corpo = await resposta.json().catch(() => ({}));
    if (!resposta.ok || typeof corpo.name !== 'string') {
      // O motivo do Google ajuda a achar o defeito e não traz a chave.
      return { status: 502, corpo: { erro: 'gemini', codigo: resposta.status, motivo: texto(corpo?.error?.message, 300) } };
    }
    return ok({ passe: corpo.name, modelo: MODELO, comecarAte: t + COMECAR_EM_MS, vale: t + PASSE_MS });
  }

  if (['pesquisar', 'estudar', 'refletir'].includes(pedido.acao)) {
    const pergunta = texto(pedido.pergunta, 300);
    const conversa = texto(pedido.conversa, 16000);
    if (!(pedido.acao === 'refletir' ? conversa : pergunta)) return recusa(400, 'vazio');
    if (pedido.acao !== 'pesquisar' && !chave) return recusa(503, 'sem-chave');
    if (!(await banco.contarPesquisa(aparelho.id, TETO_PESQUISAS))) return recusa(429, 'teto-do-dia');
    const pecas = { buscar, chave, primeiro: texto(pedido.modelo, 40) };
    try {
      if (pedido.acao === 'refletir') {
        return ok(await refletir(pecas, {
          hoje: texto(pedido.hoje, 80), retrato: texto(pedido.retrato, 1500), anotado: texto(pedido.anotado, 8000), agenda: texto(pedido.agenda, 2000), conversa,
        }));
      }
      const achados = await pesquisar(buscar, pergunta, texto(pedido.em_ingles, 300));
      if (pedido.acao === 'pesquisar' || achados.length === 0) return ok({ achados });
      return ok(await estudar(pecas, pergunta, achados));
    } catch (e) {
      return { status: 502, corpo: { erro: pedido.acao, motivo: texto(e?.message, 1500) } }; // ajuda a achar o defeito e não traz a chave
    }
  }

  // Ele testa uma mudança no próprio jeito. Quem guarda e quem desfaz é o aparelho.
  if (pedido.acao === 'evoluir') {
    const linhas = (v, campos, maximo, letras) => (Array.isArray(v) ? v : []).slice(0, maximo).map((l) => Object.fromEntries(campos.map((c) => [c, texto(l?.[c], letras)])));
    const tropecos = linhas(pedido.tropecos, ['pedido', 'fez', 'queria'], 12, 500).filter((l) => l.pedido);
    if (tropecos.length === 0) return recusa(400, 'vazio');
    if (!chave) return recusa(503, 'sem-chave');
    if (!(await banco.contarPesquisa(aparelho.id, TETO_PESQUISAS))) return recusa(429, 'teto-do-dia');
    try {
      return ok(await evoluir({ buscar, chave, primeiro: texto(pedido.modelo, 40) }, {
        quem: texto(pedido.quem, 14000), ferramentas: texto(pedido.ferramentas, 4000), tropecos, regras: linhas(pedido.regras, ['id', 'tipo', 'assunto', 'texto'], 24, 400),
        licoes: texto(pedido.licoes, 5000), retrato: texto(pedido.retrato, 1500),
      }));
    } catch (e) { return { status: 502, corpo: { erro: 'evoluir', motivo: texto(e?.message, 1500) } }; }
  }

  if (pedido.acao === 'abrir') {
    const endereco = enderecoDeSite(pedido.endereco);
    if (!endereco) return recusa(400, 'endereco');
    if (!(await banco.contarPesquisa(aparelho.id, TETO_PESQUISAS))) return recusa(429, 'teto-do-dia');
    try { return ok(await abrir(buscar, endereco, texto(pedido.procura, 200))); } catch (e) { return { status: 502, corpo: { erro: 'abrir', motivo: texto(e?.message, 500) } }; }
  }

  if (pedido.acao === 'memoria') {
    const enviar = (Array.isArray(pedido.enviar) ? pedido.enviar : []).slice(0, MEMORIAS_POR_VEZ).map(memoriaValida).filter(Boolean);
    return ok(await banco.sincronizar(aparelho.id, enviar, data(pedido.desde) ?? '1970-01-01T00:00:00.000Z'));
  }

  // As fichas de fábrica: o aparelho do dono manda a mais nova e recebe de volta se for formatado. Aparelho de teste não mexe.
  if (pedido.acao === 'fichas') {
    const guardada = aparelho.teste ? null : await banco.versaoDasFichas();
    const { enviar } = pedido;
    if (enviar && !aparelho.teste) {
      if (!VERSAO_DAS_FICHAS.test(enviar.versao ?? '') || !Array.isArray(enviar.fichas) || !Array.isArray(enviar.linhas)) return recusa(400, 'ficha-torta');
      if (enviar.versao > (guardada ?? '')) await banco.guardarFichas(aparelho.id, enviar);
      return ok({ versao: enviar.versao > (guardada ?? '') ? enviar.versao : guardada });
    }
    const tenho = VERSAO_DAS_FICHAS.test(pedido.tenho ?? '') ? pedido.tenho : '';
    if ((guardada ?? '') > tenho) return ok({ versao: guardada, pacote: await banco.fichas() });
    return ok({ versao: guardada ?? '', ...(tenho > (guardada ?? '') && !aparelho.teste ? { mande: true } : {}) });
  }

  return recusa(400, 'acao');
}

function codigoNovo() {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return String(n[0] % 1000000).padStart(6, '0');
}
