// Legenda do que o Kolbi ouviu: uma faixa embaixo, que some sozinha. Texto entra por textContent.

const MAXIMO_LETRAS = 90;

/**
 * @param {{raiz: HTMLElement, relogio?: {setTimeout: Function, clearTimeout: Function}}} opcoes
 * @returns {{mostrar(texto: string, opcoes?: {ms?: number}): void, esconder(): void}}
 */
export function criarLegenda({ raiz, relogio = globalThis }) {
  const caixa = raiz.ownerDocument.createElement('div');
  caixa.className = 'legenda';
  caixa.dataset.teste = 'legenda';
  caixa.hidden = true;
  raiz.append(caixa);
  let timer = null;

  function esconder() {
    relogio.clearTimeout(timer);
    caixa.hidden = true;
    caixa.textContent = '';
  }

  return {
    /** `ms: Infinity` fica até a próxima legenda ou até esconder(). */
    mostrar(texto, { ms = 4000 } = {}) {
      relogio.clearTimeout(timer);
      const inteiro = String(texto ?? '').trim();
      if (!inteiro) { esconder(); return; }
      caixa.textContent = inteiro.length > MAXIMO_LETRAS ? `…${inteiro.slice(-(MAXIMO_LETRAS - 1)).trimStart()}` : inteiro;
      caixa.hidden = false;
      if (Number.isFinite(ms)) timer = relogio.setTimeout(esconder, ms);
    },
    esconder,
  };
}
