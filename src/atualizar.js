// Troca de versão: quando um service worker novo assume e o Kolbi está dormindo, recarrega a página uma vez.
// Acordado (conversando), não recarrega na hora: com `insistirMs`, tenta de novo até ele ficar à toa; sem, fica para a próxima abertura.
export function recarregarAoAtualizar({ sw = globalThis.navigator?.serviceWorker, podeRecarregar, recarregar, insistirMs = 0, relogio = globalThis }) {
  if (!sw) return;
  const haviaControlador = !!sw.controller; // sem controlador é a primeira instalação, não uma troca
  let recarregado = false;
  sw.addEventListener('controllerchange', function tentar() {
    if (!haviaControlador || recarregado) return;
    if (!podeRecarregar()) { if (insistirMs > 0) relogio.setTimeout(tentar, insistirMs); return; }
    recarregado = true;
    recarregar();
  });
}
