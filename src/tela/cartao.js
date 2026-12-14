// Cartão do número: título, rótulo, valor grande (ou uma lista), detalhe, selo de situação e fonte, no lado direito.
// Some sozinho em CARTAO_MS (evita marca na tela OLED). Todo texto entra por textContent.

export const CARTAO_MS = 20000;
export const FATOR_COM_CARTAO = 0.54; // os olhos encolhem para deixar o lado direito livre
const TRANSICAO_MS = 300;
const VALOR_MAXIMO_PX = 100;
const VALOR_MINIMO_PX = 32;
const VALOR_PASSO_PX = 4;
const LISTA_PX = [24, 21, 18, 16, 14]; // a maior letra em que a lista cabe na altura da tela

/**
 * Fator (escala dos olhos) no instante t: de `de` a `para` em TRANSICAO_MS, suave e sem passar dos dois.
 * @param {number} t
 * @param {{inicio: number, de: number, para: number}} curva
 */
export function fatorEm(t, { inicio, de, para }) {
  const p = Math.min(1, Math.max(0, (t - inicio) / TRANSICAO_MS));
  return de + (para - de) * p * p * (3 - 2 * p);
}

const SELOS = {
  a_conferir: 'A CONFERIR', confirmado: 'CONFERIDO',
  manual: 'DO MANUAL', ensinado: 'VOCÊ ENSINOU', licao: 'LIÇÃO', passo: 'PROTOCOLO', aviso: 'SEM FONTE', internet: 'DA INTERNET', agenda: 'AGENDA', // conversa ao vivo
};

/**
 * @param {{raiz: HTMLElement, agora?: () => number, relogio?: {setTimeout: Function, clearTimeout: Function}}} opcoes
 *   `raiz` é o body: recebe o cartão e o atributo `data-cartao` enquanto ele está aberto.
 * @returns {{mostrar(c: import('../tipos.js').Cartao): void, esconder(): void, renovar(): void, visivel(): boolean, fator(): number}}
 */
export function criarCartao({ raiz, agora = () => performance.now(), relogio = globalThis }) {
  const doc = raiz.ownerDocument;
  const el = (classe, filhos = []) => {
    const e = doc.createElement('div');
    e.className = classe;
    e.dataset.teste = classe;
    e.append(...filhos);
    return e;
  };
  const titulo = el('cartao-titulo');
  const rotulo = el('cartao-rotulo');
  const valor = el('cartao-valor');
  const lista = el('cartao-lista');
  const detalhe = el('cartao-detalhe');
  const selo = el('cartao-selo');
  const fonte = el('cartao-fonte');
  const caixa = el('cartao', [titulo, rotulo, valor, lista, detalhe, selo, fonte]);
  caixa.setAttribute('role', 'status');
  caixa.hidden = true;
  raiz.append(caixa);

  let aberto = false;
  let timer = null;
  let curva = { inicio: 0, de: 1, para: 1 };

  const mudarFator = (para) => { curva = { inicio: agora(), de: fatorEm(agora(), curva), para }; };
  const armar = () => { relogio.clearTimeout(timer); timer = relogio.setTimeout(esconder, CARTAO_MS); };

  // Maior corpo (de 100 px, de 4 em 4) em que o valor cabe numa linha; abaixo do mínimo, quebra a linha.
  function ajustarValor() {
    valor.style.whiteSpace = 'nowrap';
    let px = VALOR_MAXIMO_PX;
    for (; px >= VALOR_MINIMO_PX; px -= VALOR_PASSO_PX) {
      valor.style.fontSize = `${px}px`;
      if (valor.scrollWidth <= valor.clientWidth) return;
    }
    valor.style.fontSize = `${VALOR_MINIMO_PX}px`;
    valor.style.whiteSpace = 'normal';
  }

  function ajustarLista() {
    for (const px of LISTA_PX) {
      lista.style.fontSize = `${px}px`;
      if (caixa.scrollHeight <= caixa.clientHeight) return;
    }
    const linhas = [...lista.children];
    while (linhas.length > 1 && caixa.scrollHeight > caixa.clientHeight) { // não coube nem na letra menor: diz quantas faltaram
      linhas.pop().remove();
      linhas.at(-1).textContent = `e mais ${lista.dataset.total - linhas.length + 1}`;
    }
  }

  function mostrar(c) {
    titulo.textContent = c.titulo;
    rotulo.textContent = c.rotulo;
    valor.textContent = c.valor;
    valor.hidden = !c.valor;
    lista.hidden = !c.linhas?.length;
    lista.dataset.total = c.linhas?.length ?? 0;
    lista.replaceChildren(...(c.linhas ?? []).map(({ texto, feito }) => {
      const linha = doc.createElement('div');
      linha.textContent = texto;
      if (feito) linha.dataset.feito = '';
      return linha;
    }));
    detalhe.textContent = c.detalhe;
    detalhe.hidden = !c.detalhe;
    selo.textContent = SELOS[c.situacao] ?? SELOS.a_conferir;
    selo.dataset.situacao = SELOS[c.situacao] ? c.situacao : 'a_conferir';
    fonte.textContent = c.fonte;
    const jaAberto = aberto;
    caixa.hidden = false;
    if (c.valor) ajustarValor();
    if (!lista.hidden) ajustarLista();
    aberto = true;
    raiz.dataset.cartao = '';
    if (!jaAberto) mudarFator(FATOR_COM_CARTAO);
    armar();
  }

  function esconder() {
    relogio.clearTimeout(timer);
    if (!aberto) return;
    aberto = false;
    caixa.hidden = true;
    delete raiz.dataset.cartao;
    mudarFator(1);
  }

  return {
    mostrar,
    esconder,
    renovar() { if (aberto) armar(); },
    visivel: () => aberto,
    fator: () => fatorEm(agora(), curva),
  };
}
