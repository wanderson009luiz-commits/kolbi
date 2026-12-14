// O que o dono ensinou. Fica guardado no aparelho e tem cópia no servidor: formatar o celular não apaga nada.
import { palavras } from '../cabeca/texto.js';

const CHAVE = 'kolbi.memoria';
const DESDE = 'kolbi.memoria.desde';
const POR_VEZ = 50;
const TIPOS = ['dado', 'caso', 'licao', 'pessoa'];
const VAZIAS = new Set(['a', 'o', 'as', 'os', 'de', 'do', 'da', 'dos', 'das', 'e', 'em', 'no', 'na', 'um', 'uma', 'que', 'com', 'para', 'pra', 'por', 'qual', 'quanto', 'leva', 'motor']);

/** Placa, chassi, CPF e telefone nunca entram na memória. */
export const semDadoDeCliente = (texto) => String(texto ?? '')
  .replace(/\b(?=[A-HJ-NPR-Z0-9]*\d)(?=[A-HJ-NPR-Z0-9]*[A-HJ-NPR-Z])[A-HJ-NPR-Z0-9]{17}\b/gi, '(chassi não guardado)')
  .replace(/\b[A-Z]{3}[- ]?\d[A-J]\d{2}\b/gi, '(placa não guardada)') // Mercosul: ABC1D23
  .replace(/\b(?!GL[ABCEKS]|CL[AS]|SL[CK]|NBR|ISO|DIN|SAE)(?:[A-Z]{3}[- ]?\d{4}|[a-z]{3}-?\d{4})\b/g, '(placa não guardada)') // antiga; "ano 2018" não é placa
  .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '(documento não guardado)')
  .replace(/\(?\b\d{2}\)?[ -]?9\d{4}[- ]?\d{4}\b/g, '(telefone não guardado)');

/** Duas anotações dizem a mesma coisa? Pontuação e artigo não contam. */
const igual = (m) => [m.tipo, palavras(m.carro).join(''), m.ano ?? '', chaves(m.texto).join(' ')].join('|');
const chaves = (texto) => palavras(texto).filter((p) => !VAZIAS.has(p)).map((p) => (p.length > 4 ? p.replace(/(oes|aes|s)$/, '') : p));

/**
 * @param {{guarda?: Storage, servidor: {sincronizar: Function}, agora?: () => number, novoId?: () => string}} pecas
 */
export function criarMemoria({ guarda = localStorage, servidor, agora = Date.now, novoId = () => crypto.randomUUID() }) {
  let itens = ler();
  let mandando = null;

  function ler() {
    try {
      const lido = JSON.parse(guarda.getItem(CHAVE) ?? '[]');
      return Array.isArray(lido) ? lido.filter((m) => m && typeof m.id === 'string' && typeof m.texto === 'string') : [];
    } catch { return []; }
  }
  const salvar = () => guarda.setItem(CHAVE, JSON.stringify(itens));
  const vivos = () => itens.filter((m) => !m.apagado);

  function anotar({ tipo, carro = '', ano = null, assunto = '', texto }) {
    const corpo = semDadoDeCliente(texto).trim().slice(0, 1500);
    if (!corpo) return null;
    const quando = new Date(agora()).toISOString();
    const item = {
      id: novoId(), tipo: TIPOS.includes(tipo) ? tipo : 'licao', carro: String(carro ?? '').trim().slice(0, 60),
      ano: Number.isInteger(ano) && ano >= 1950 && ano <= 2100 ? ano : null, assunto: semDadoDeCliente(assunto).trim().slice(0, 120),
      texto: corpo, criado_em: quando, mudou_em: quando, apagado: false, enviado: false,
    };
    const repetida = vivos().find((m) => igual(m) === igual(item));
    if (repetida) return repetida;
    itens.push(item);
    salvar();
    return item;
  }

  function mudar(id, troca) {
    const item = vivos().find((m) => m.id === id);
    if (!item) return null;
    if (typeof troca.texto === 'string' && troca.texto.trim()) item.texto = semDadoDeCliente(troca.texto).trim().slice(0, 1500);
    if (troca.apagado === true) item.apagado = true;
    item.mudou_em = new Date(Math.max(agora(), Date.parse(item.mudou_em) + 1)).toISOString();
    item.enviado = false;
    salvar();
    return item;
  }

  /** Os que mais combinam com as palavras; o carro citado pesa mais. */
  function buscar({ texto = '', carro = '', tipo = null, maximo = 8 } = {}) {
    const procuradas = new Set(chaves(`${texto} ${carro}`));
    const doCarro = chaves(carro).join('');
    return vivos()
      .filter((m) => !tipo || m.tipo === tipo)
      .map((m) => {
        const tem = new Set(chaves(`${m.carro} ${m.ano ?? ''} ${m.assunto} ${m.texto}`));
        let pontos = [...procuradas].filter((p) => tem.has(p)).length;
        if (doCarro && chaves(m.carro).join('') === doCarro) pontos += 2;
        return { m, pontos };
      })
      .filter(({ pontos }) => pontos > 0 || procuradas.size === 0)
      .sort((a, b) => b.pontos - a.pontos || (a.m.mudou_em < b.m.mudou_em ? 1 : -1))
      .slice(0, maximo)
      .map(({ m }) => m);
  }

  async function trocar() {
    let mais = true;
    while (mais) {
      const pendentes = itens.filter((m) => !m.enviado).slice(0, POR_VEZ);
      const { memoria = [], ate } = await servidor.sincronizar(pendentes.map(({ enviado, ...m }) => m), guarda.getItem(DESDE));
      for (const p of pendentes) {
        const atual = itens.find((m) => m.id === p.id);
        if (atual && atual.mudou_em === p.mudou_em) atual.enviado = true;
      }
      for (const veio of memoria) {
        const aqui = itens.find((m) => m.id === veio.id);
        const novo = { ...veio, criado_em: new Date(veio.criado_em).toISOString(), mudou_em: new Date(veio.mudou_em).toISOString(), enviado: true };
        if (!aqui) itens.push(novo);
        else if (novo.mudou_em > aqui.mudou_em) Object.assign(aqui, novo);
      }
      salvar();
      if (ate) guarda.setItem(DESDE, ate);
      mais = itens.some((m) => !m.enviado) && pendentes.length === POR_VEZ;
    }
  }

  return {
    anotar,
    mudar,
    buscar,
    todos: () => vivos().map((m) => ({ ...m })),
    pendentes: () => itens.filter((m) => !m.enviado).length,
    /** Manda o que falta e traz o que é novo. Sem internet, fica para a próxima. @returns {Promise<boolean>} */
    sincronizar() {
      mandando ??= trocar().then(() => true, () => false).finally(() => { mandando = null; });
      return mandando;
    },
  };
}
