// Pesquisa na internet em duas buscas abertas, sem conta e sem chave. Cada uma acha sites diferentes: dá para comparar.

const PARALLEL = 'https://mcp.parallel.ai/mcp';
const EXA = 'https://mcp.exa.ai/mcp';
const PRAZO_MS = 9000;
const ACHADOS = 6;
const POR_SITE = 2;
const TRECHO = 700;
const PAGINA = 6000; // letras de um site aberto

const limpo = (v, maximo) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, maximo) : '');
const siteDe = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

/** A resposta vem em JSON puro ou em linhas "data: {...}". */
async function chamar(buscar, url, name, args) {
  const r = await buscar(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
    signal: AbortSignal.timeout(PRAZO_MS),
  });
  if (!r.ok) throw new Error(`busca ${r.status}`);
  const bruto = await r.text();
  const linhas = bruto.split('\n').filter((l) => l.startsWith('data:'));
  const { result } = JSON.parse(linhas.length ? linhas.at(-1).slice(5) : bruto);
  if (!result || result.isError) throw new Error('busca recusada');
  return result.content.map((c) => c.text ?? '').join('\n');
}

async function naParallel(buscar, pergunta, buscas) {
  const { results = [] } = JSON.parse(await chamar(buscar, PARALLEL, 'web_search', { objective: pergunta, search_queries: buscas }));
  return results.map((r) => ({ url: r.url, titulo: r.title, data: r.publish_date, trecho: (r.excerpts ?? []).join(' ') }));
}

async function naExa(buscar, pergunta, buscas) {
  const texto = await chamar(buscar, EXA, 'web_search_exa', { query: buscas.at(-1), objective: pergunta, numResults: 5 });
  return texto.split(/\n+---\n+/).map((bloco) => ({
    url: /^URL: (.+)$/m.exec(bloco)?.[1], titulo: /^Title: (.+)$/m.exec(bloco)?.[1],
    data: /^Published: (\d{4}-\d{2}-\d{2})/m.exec(bloco)?.[1], trecho: bloco.split(/^(?:Highlights|Text):\s*$/m)[1] ?? '',
  }));
}

/**
 * @param {typeof fetch} buscar
 * @param {string} pergunta
 * @param {string} [emIngles] a mesma pergunta em inglês: assunto técnico tem mais site
 * @returns {Promise<{site: string, endereco: string, titulo: string, data: string, trecho: string}[]>} um de cada busca, alternado
 */
export async function pesquisar(buscar, pergunta, emIngles = '') {
  const buscas = [pergunta, emIngles].filter(Boolean);
  const voltas = await Promise.allSettled([naParallel(buscar, pergunta, buscas), naExa(buscar, pergunta, buscas)]);
  const listas = voltas.filter((v) => v.status === 'fulfilled').map((v) => v.value);
  if (listas.length === 0) throw new Error(voltas.map((v) => v.reason?.message).join('; '));
  const vistos = new Set();
  const achados = [];
  for (let i = 0; i < Math.max(...listas.map((l) => l.length)); i++) {
    for (const r of listas.map((l) => l[i])) {
      const site = siteDe(r?.url);
      const trecho = limpo(r?.trecho, TRECHO);
      if (!site || !trecho || vistos.has(r.url) || achados.filter((a) => a.site === site).length >= POR_SITE) continue;
      vistos.add(r.url);
      achados.push({ site, endereco: r.url, titulo: limpo(r.titulo, 100), data: limpo(r.data, 10), trecho });
    }
  }
  return achados.slice(0, ACHADOS);
}

/** Endereço público como a pessoa fala ("senai.br") ou como veio da busca. null: não é site. */
export function enderecoDeSite(dito) {
  const t = limpo(dito, 500);
  try {
    const u = new URL(/^[a-z]+:/i.test(t) ? t : `https://${t}`);
    const nome = u.hostname;
    if (!/^https?:$/.test(u.protocol)) return null;
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(nome) || /\.(?:local|internal|localhost|test)$/i.test(nome) || u.username || u.port) return null;
    return u.href;
  } catch { return null; }
}

/** Abre um site e traz o texto dele, com a parte que interessa na frente. */
export async function abrir(buscar, endereco, procura) {
  const ler = [
    async () => {
      const { results = [] } = JSON.parse(await chamar(buscar, PARALLEL, 'web_fetch', { urls: [endereco], objective: procura.slice(0, 200) || null }));
      return { titulo: results[0]?.title, data: results[0]?.publish_date, texto: (results[0]?.excerpts ?? []).join('\n') };
    },
    async () => {
      const bruto = await chamar(buscar, EXA, 'web_fetch_exa', { urls: [endereco], maxCharacters: PAGINA });
      return { titulo: /^(?:Title: |# )(.+)$/m.exec(bruto)?.[1], data: '', texto: bruto };
    },
  ];
  const erros = [];
  for (const tentar of ler) {
    try {
      const r = await tentar();
      const texto = String(r.texto ?? '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, PAGINA);
      if (texto.length > 40) return { site: siteDe(endereco), titulo: limpo(r.titulo, 120), data: limpo(r.data, 10), texto };
      erros.push('vazio');
    } catch (e) { erros.push(e?.message); }
  }
  throw new Error(erros.join('; '));
}
