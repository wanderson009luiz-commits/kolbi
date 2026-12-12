// Tela ligada (Wake Lock), tela cheia e paisagem. Nada aqui lança erro:
// negado ou sem suporte é normal em muitos aparelhos e vira `false`.

/**
 * Mantém a tela ligada. Pede ao ser criado e de novo quando a página volta a ficar visível
 * (o navegador solta o pedido ao esconder a página).
 * @param {{doc?: Document, nav?: Navigator}} [opcoes]
 * @returns {{ativo():boolean, pedir():Promise<boolean>}}
 */
export function manterTelaLigada({ doc = document, nav = navigator } = {}) {
  let sentinela = null;
  let emCurso = null;

  const ativo = () => sentinela !== null;

  function pedir() {
    if (ativo()) return Promise.resolve(true);
    if (emCurso) return emCurso;
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') return Promise.resolve(false);
    emCurso = (async () => {
      try {
        const pedido = await nav.wakeLock.request('screen');
        sentinela = pedido;
        pedido.addEventListener('release', () => { if (sentinela === pedido) sentinela = null; });
        return true;
      } catch {
        return false;
      } finally {
        emCurso = null;
      }
    })();
    return emCurso;
  }

  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState === 'visible' && !ativo()) pedir();
  });
  pedir();

  return { ativo, pedir };
}

/**
 * Tela cheia, paisagem e tela ligada. Chamar dentro de um toque (a ativação do usuário vale só um instante).
 * @param {{doc?: Document, tela?: Screen, telaLigada: {ativo():boolean, pedir():Promise<boolean>}}} opcoes
 * @returns {Promise<{telaCheia:boolean, orientacao:boolean, telaLigada:boolean}>}
 */
export async function acordar({ doc = document, tela = screen, telaLigada }) {
  let telaCheia = false;
  try {
    if (doc.fullscreenElement) telaCheia = true;
    else { await doc.documentElement.requestFullscreen(); telaCheia = true; }
  } catch { /* recusado ou sem suporte */ }

  let orientacao = false;
  try {
    await tela.orientation.lock('landscape');
    orientacao = true;
  } catch { /* só funciona em tela cheia/PWA, e nem em todo aparelho */ }

  const ligada = telaLigada.ativo() || await telaLigada.pedir();
  return { telaCheia, orientacao, telaLigada: ligada };
}
