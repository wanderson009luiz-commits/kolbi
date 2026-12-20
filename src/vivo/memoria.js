// O que o dono ensinou. Fica guardado no aparelho e tem cópia no servidor: formatar o celular não apaga nada.
import { palavras } from '../cabeca/texto.js';

const CHAVE = 'kolbi.memoria';
const DESDE = 'kolbi.memoria.desde';
const POR_VEZ = 50;
/** dado, caso, licao, pessoa: o dono ensinou. tarefa: agenda. jeito: como ele fala. humor, diario: dia a dia. pesquisa: estudo na internet.
 *  regra, habilidade: o que o Kolbi mudou em si mesmo. evolucao: o que ele tentou mudar e no que deu. */
const TIPOS = ['dado', 'caso', 'licao', 'pessoa', 'tarefa', 'jeito', 'humor', 'diario', 'pesquisa', 'regra', 'habilidade', 'evolucao'];
/** No lugar do carro, quando o dado vale para qualquer um. */
export const TODOS = 'todos os carros';
const FORA_DA_BUSCA = new Set(['jeito', 'humor', 'regra', 'habilidade', 'evolucao']); // estes já vão em toda conversa
const FOLHA = 1400; // letras por folha do diário
const VAZIAS = new Set(['a', 'o', 'as', 'os', 'de', 'do', 'da', 'dos', 'das', 'e', 'em', 'no', 'na', 'um', 'uma', 'que', 'com', 'para', 'pra', 'por', 'qual', 'quanto', 'leva', 'motor']);

/** Placa, chassi, CPF e telefone nunca entram na memória. */
export const semDadoDeCliente = (texto) => String(texto ?? '')
  .replace(/\b(?=[A-HJ-NPR-Z0-9]*\d)(?=[A-HJ-NPR-Z0-9]*[A-HJ-NPR-Z])[A-HJ-NPR-Z0-9]{17}\b/gi, '(chassi não guardado)')
  .replace(/\b[A-Z]{3}[- ]?\d[A-J]\d{2}\b/gi, '(placa não guardada)') // Mercosul: ABC1D23
  .replace(/\b(?!GL[ABCEKS]|CL[AS]|SL[CK]|NBR|ISO|DIN|SAE)(?:[A-Z]{3}[- ]?\d{4}|[a-z]{3}-?\d{4})\b/g, '(placa não guardada)') // antiga; "ano 2018" não é placa
  .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '(documento não guardado)')
  .replace(/\(?\b\d{2}\)?[ -]?9\d{4}[- ]?\d{4}\b/g, '(telefone não guardado)');

export const DIA = /^\d{4}-\d{2}-\d{2}$/;
/** O dia deste aparelho, AAAA-MM-DD. */
export const diaDe = (t) => new Intl.DateTimeFormat('sv-SE').format(t);

/** Duas anotações dizem a mesma coisa? Pontuação e artigo não contam. */
const igual = (m) => [m.tipo, palavras(m.carro).join(''), m.ano ?? '', m.dia ?? '', chaves(m.texto).join(' ')].join('|');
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

  /** `repetir`: guarda mesmo que já exista igual (dois GLC para revisão no mesmo dia). */
  function anotar({ tipo, carro = '', ano = null, assunto = '', texto, dia = null, repetir = false }) {
    const corpo = semDadoDeCliente(texto).trim().slice(0, 1500);
    if (!corpo) return null;
    const quando = new Date(agora()).toISOString();
    const item = {
      id: novoId(), tipo: TIPOS.includes(tipo) ? tipo : 'licao', carro: String(carro ?? '').trim().slice(0, 60),
      ano: Number.isInteger(ano) && ano >= 1950 && ano <= 2100 ? ano : null, assunto: semDadoDeCliente(assunto).trim().slice(0, 120),
      texto: corpo, dia: DIA.test(dia ?? '') ? dia : null, feito: false,
      criado_em: quando, mudou_em: quando, apagado: false, enviado: false,
    };
    const repetida = repetir ? null : vivos().find((m) => igual(m) === igual(item));
    if (repetida) return repetida;
    itens.push(item);
    salvar();
    return item;
  }

  function mudar(id, troca) {
    const item = vivos().find((m) => m.id === id);
    if (!item) return null;
    if (typeof troca.texto === 'string' && troca.texto.trim()) item.texto = semDadoDeCliente(troca.texto).trim().slice(0, 1500);
    if (typeof troca.carro === 'string' && troca.carro.trim()) item.carro = troca.carro.trim().slice(0, 60);
    if (typeof troca.feito === 'boolean') item.feito = troca.feito;
    if (troca.apagado === true) item.apagado = true;
    item.mudou_em = new Date(Math.max(agora(), Date.parse(item.mudou_em) + 1)).toISOString();
    item.enviado = false;
    salvar();
    return item;
  }

  const doDia = (m) => m.dia ?? diaDe(Date.parse(m.criado_em));

  /** Os que mais combinam com as palavras; o carro citado pesa mais. */
  function buscar({ texto = '', carro = '', tipos = null, dia = null, maximo = 8, parte = 0 } = {}) {
    const procuradas = new Set(chaves(`${texto} ${carro}`));
    const doCarro = chaves(carro).join('');
    return vivos()
      .filter((m) => (tipos ? tipos.includes(m.tipo) : !FORA_DA_BUSCA.has(m.tipo)) && (!dia || doDia(m) === dia))
      .map((m) => {
        const tem = new Set(chaves(`${m.carro} ${m.ano ?? ''} ${m.assunto} ${m.texto}`));
        let pontos = [...procuradas].filter((p) => tem.has(p)).length;
        if (doCarro && chaves(m.carro).join('') === doCarro) pontos += 2;
        return { m, pontos };
      })
      .filter(({ pontos }) => (parte ? pontos >= 2 && pontos / procuradas.size >= parte : pontos > 0 || procuradas.size === 0 || dia))
      .sort((a, b) => b.pontos - a.pontos || (a.m.mudou_em < b.m.mudou_em ? 1 : -1))
      .slice(0, maximo)
      .map(({ m }) => m);
  }

  /** Quase as mesmas palavras, mesmo que uma diga mais que a outra. `minimo`: parte das palavras que precisa bater. */
  function mesmaCoisa(a, b, minimo = 0.75) {
    const [x, y] = [new Set(chaves(a)), new Set(chaves(b))];
    const comuns = [...x].filter((p) => y.has(p)).length;
    return comuns > 0 && comuns / Math.min(x.size, y.size) >= minimo;
  }

  /** "GLC" e "GLC 300 2023" podem ser o mesmo carro. */
  function mesmoCarro(a, b) {
    const [x, y] = [a, b].map((c) => palavras(c).join(''));
    return x.startsWith(y) || y.startsWith(x);
  }

  /** Já tem uma anotação que diz isto? `so: 'assunto'` compara só o assunto. */
  const parecida = ({ tipo = null, carro = '', texto, so = 'texto' }) => vivos().find((m) => (
    (tipo ? m.tipo === tipo : ['dado', 'caso', 'licao', 'pessoa'].includes(m.tipo))
    && mesmoCarro(carro, m.carro) && mesmaCoisa(m[so], texto))) ?? null;

  /** Sem texto, lê; com texto, guarda o retrato de como o dono fala e gosta. É um só, que vai mudando. */
  function jeito(texto = '') {
    const atual = vivos().filter((m) => m.tipo === 'jeito').at(-1);
    if (texto && texto !== atual?.texto) { if (atual) mudar(atual.id, { texto }); else anotar({ tipo: 'jeito', texto }); }
    return texto || (atual?.texto ?? '');
  }

  /** Como ele está. Continua igual hoje? Só o motivo muda. */
  function humor(nome, motivo = '') {
    const dia = diaDe(agora());
    const texto = motivo ? `${nome}: ${motivo}` : nome;
    const ultimo = vivos().filter((m) => m.tipo === 'humor').at(-1);
    if (ultimo?.dia !== dia || ultimo.assunto !== nome) anotar({ tipo: 'humor', dia, assunto: nome, texto, repetir: true });
    else if (motivo && ultimo.texto !== texto) mudar(ultimo.id, { texto });
  }

  /** O resumo de uma conversa entra na folha do dia; folha cheia, abre outra. */
  function diario(resumo) {
    const dia = diaDe(agora());
    const linha = `${new Date(agora()).toTimeString().slice(0, 5)} ${resumo}`;
    const folha = vivos().filter((m) => m.tipo === 'diario' && m.dia === dia).at(-1);
    if (folha && folha.texto.length + linha.length < FOLHA) mudar(folha.id, { texto: `${folha.texto}\n${linha}` });
    else anotar({ tipo: 'diario', dia, assunto: 'conversas do dia', texto: linha });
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
    mesmaCoisa,
    mesmoCarro,
    parecida,
    jeito,
    humor,
    diario,
    /** Os carros de um dia, na ordem em que entraram; sem dia, os de hoje em diante. */
    agenda: (dia = null) => vivos().filter((m) => m.tipo === 'tarefa' && (dia ? m.dia === dia : m.dia >= diaDe(agora()))).sort((a, b) => a.criado_em.localeCompare(b.criado_em)).map((m) => ({ ...m })),
    todos: () => vivos().map((m) => ({ ...m })),
    pendentes: () => itens.filter((m) => !m.enviado).length,
    /** Manda o que falta e traz o que é novo. Sem internet, fica para a próxima. @returns {Promise<boolean>} */
    sincronizar() {
      mandando ??= trocar().then(() => true, () => false).finally(() => { mandando = null; });
      return mandando;
    },
  };
}
