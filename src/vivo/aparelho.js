// O celular por dentro: só existe no app do A54, que entrega o objeto KolbiNativo. No navegador, é null.

/** @param {{nativo?: object}} [opcoes] */
export function criarAparelho({ nativo = globalThis.KolbiNativo } = {}) {
  if (!nativo) return null;
  const acoes = {
    ligar_lanterna: () => ({ feito: nativo.lanterna(true) }),
    desligar_lanterna: () => ({ feito: nativo.lanterna(false) }),
    aumentar_volume: () => ({ volume_por_cento: nativo.volume(15) }),
    diminuir_volume: () => ({ volume_por_cento: nativo.volume(-15) }),
    bateria: () => JSON.parse(nativo.bateria()),
  };
  return { fazer: (acao) => (Object.hasOwn(acoes, acao) ? acoes[acao]() : { erro: 'Não sei fazer isso.' }) };
}
