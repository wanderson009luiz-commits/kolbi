// Cronômetros na tela: uma faixa em cima com o nome e o tempo de cada um. Texto entra por textContent.

/** @param {{raiz: HTMLElement}} opcoes @returns {(itens: {nome: string, tempo: string, acabou: boolean}[]) => void} */
export function criarMostrador({ raiz }) {
  const doc = raiz.ownerDocument;
  const faixa = doc.createElement('div');
  faixa.className = 'relogios';
  faixa.dataset.teste = 'relogios';
  faixa.hidden = true;
  raiz.append(faixa);

  return (itens) => {
    faixa.replaceChildren(...itens.map(({ nome, tempo, acabou }) => {
      const caixa = doc.createElement('div');
      caixa.className = 'relogio';
      if (acabou) caixa.dataset.acabou = '';
      for (const [classe, texto] of [['relogio-tempo', tempo], ['relogio-nome', nome]]) {
        const parte = doc.createElement('span');
        parte.className = classe;
        parte.textContent = texto;
        caixa.append(parte);
      }
      return caixa;
    }));
    faixa.hidden = itens.length === 0;
  };
}
