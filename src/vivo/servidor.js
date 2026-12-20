// Fala com o servidor do Kolbi: aprovação deste aparelho, passe do Gemini e cópia da memória.
// O segredo nasce aqui, fica aqui e só vai para o servidor do Kolbi.

const ENDERECO = 'https://vldiylyynkgprpfxyyej.supabase.co/functions/v1/kolbi-ia';
const SEGREDO = 'kolbi.segredo';
const APROVADO = 'kolbi.aprovado';
const PRAZO_MS = 12000;
const PENSAR_MS = 140000; // refletir e estudar podem passar por mais de um modelo

/** @param {{guarda?: Storage, buscar?: typeof fetch, agora?: () => number}} [opcoes] */
export function criarServidor({ guarda = localStorage, buscar = (...a) => fetch(...a), agora = Date.now } = {}) {
  let bolso = null; // passe guardado: a conversa abre sem esperar o servidor
  let buscando = null;

  function segredo() {
    let s = guarda.getItem(SEGREDO);
    if (!s) {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      s = btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
      guarda.setItem(SEGREDO, s);
    }
    return s;
  }

  async function pedir(corpo, prazo = PRAZO_MS) {
    let resposta;
    try {
      resposta = await buscar(ENDERECO, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-kolbi-segredo': segredo() },
        body: JSON.stringify(corpo),
        signal: AbortSignal.timeout(prazo),
      });
    } catch { throw new Error('sem-internet'); }
    const dados = await resposta.json().catch(() => ({}));
    if (resposta.ok) return dados;
    if (['desconhecido', 'revogado', 'esperando'].includes(dados.erro)) guarda.removeItem(APROVADO);
    throw new Error(dados.erro ?? 'servidor');
  }

  const serve = (p) => p && p.comecarAte - 30000 > agora();
  function encherBolso() {
    if (serve(bolso)) return Promise.resolve(bolso);
    buscando ??= pedir({ acao: 'passe' }).then((p) => { bolso = p; return p; }).finally(() => { buscando = null; });
    return buscando;
  }

  return {
    aprovado: () => guarda.getItem(APROVADO) === '1',
    /** @returns {Promise<{estado: 'aprovado'}|{estado: 'esperando', codigo: string}>} */
    async parear({ convite = '', nome = '' } = {}) {
      const r = await pedir({ acao: 'parear', convite, nome });
      if (r.estado === 'aprovado') guarda.setItem(APROVADO, '1');
      return r;
    },
    encherBolso,
    /** Cada passe abre uma conversa só: sai do bolso ao ser usado. */
    async passe() { const p = await encherBolso(); bolso = null; return p; },
    /** Fichas de fábrica: diz a versão que tem; recebe a mais nova ou manda a sua. */
    fichas: ({ tenho = '', enviar } = {}) => pedir({ acao: 'fichas', tenho, enviar }, 30000),
    sincronizar: (enviar, desde) => pedir({ acao: 'memoria', enviar, desde }),
    /** Procura em vários sites. @returns {Promise<{achados: {site: string, titulo: string, data: string, trecho: string}[]}>} */
    pesquisar: (pergunta, emIngles = '') => pedir({ acao: 'pesquisar', pergunta, em_ingles: emIngles }),
    /** Testa uma mudança no jeito dele. Demora um ou dois minutos. */
    evoluir: (material) => pedir({ acao: 'evoluir', ...material }, 150000),
    /** Abre um site e traz o texto. @returns {Promise<{site: string, titulo: string, data: string, texto: string}>} */
    abrir: (endereco, procura = '') => pedir({ acao: 'abrir', endereco, procura }, 22000),
    /** Compara os sites com calma e devolve a conclusão. @returns {Promise<{achou: boolean, texto: string, sites: string[]}>} */
    estudar: (pergunta, emIngles = '') => pedir({ acao: 'estudar', pergunta, em_ingles: emIngles }, PENSAR_MS),
    /** Pensa na conversa que acabou: resumo, humor, jeito do dono, o que ele ensinou, agenda e dúvidas. */
    refletir: (conversa) => pedir({ acao: 'refletir', ...conversa }, PENSAR_MS),
  };
}
