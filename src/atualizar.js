// Troca de versão: quando um service worker novo assume e o Kolbi está dormindo, recarrega a página uma vez.
// Acordado (conversando), nunca recarrega: a versão nova entra na próxima abertura.
export function recarregarAoAtualizar({ sw = globalThis.navigator?.serviceWorker, podeRecarregar, recarregar }) {
  if (!sw) return;
  const haviaControlador = !!sw.controller; // sem controlador é a primeira instalação, não uma troca
  let recarregado = false;
  sw.addEventListener('controllerchange', () => {
    if (!haviaControlador || recarregado || !podeRecarregar()) return;
    recarregado = true;
    recarregar();
  });
}
