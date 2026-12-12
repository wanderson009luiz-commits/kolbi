// Pontuação e decisão do teste de voz. Módulo puro, sem DOM.

const LIMITE = 0.9;

/** Tira acentos, caixa e tudo que não for letra ou dígito.
 * @param {string|null} texto @returns {string} */
export function compactar(texto) {
  if (texto == null) return '';
  return String(texto)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** @param {string|null} transcricao @param {string[][]} termos
 * @returns {{acertos:number, total:number, perdidos:string[]}} */
export function pontuarFrase(transcricao, termos) {
  const base = compactar(transcricao);
  const perdidos = [];
  let acertos = 0;
  for (const alternativas of termos) {
    if (alternativas.some((alt) => base.includes(compactar(alt)))) acertos += 1;
    else perdidos.push(alternativas[0]);
  }
  return { acertos, total: termos.length, perdidos };
}

/** @param {{transcricao: string|null, termos: string[][]}[]} itens
 * @returns {{taxaTermos:number, frasesPerfeitas:number, totalFrases:number}} */
export function resumir(itens) {
  let acertos = 0;
  let total = 0;
  let frasesPerfeitas = 0;
  for (const item of itens) {
    const p = pontuarFrase(item.transcricao, item.termos);
    acertos += p.acertos;
    total += p.total;
    if (p.acertos === p.total) frasesPerfeitas += 1;
  }
  return { taxaTermos: total === 0 ? 0 : acertos / total, frasesPerfeitas, totalFrases: itens.length };
}

const tem = (n) => typeof n === 'number';

/** @param {{navegadorA54?: number|null, whisperA54?: number|null, navegadorLapela?: number|null, whisperLapela?: number|null}} taxas
 * @returns {'a54-navegador'|'a54-nuvem'|'comprar-microfone'|'testar-lapela'|'repensar'|'sem-dados'} */
export function decidir({ navegadorA54, whisperA54, navegadorLapela, whisperLapela }) {
  if (!tem(navegadorA54) && !tem(whisperA54)) return 'sem-dados';
  if (tem(navegadorA54) && navegadorA54 >= LIMITE) return 'a54-navegador';
  if (tem(whisperA54) && whisperA54 >= LIMITE) return 'a54-nuvem';
  if (!tem(navegadorLapela) && !tem(whisperLapela)) return 'testar-lapela';
  if ((tem(navegadorLapela) && navegadorLapela >= LIMITE) || (tem(whisperLapela) && whisperLapela >= LIMITE)) {
    return 'comprar-microfone';
  }
  return 'repensar';
}

export const TEXTO_DECISAO = {
  'a54-navegador': 'O microfone do A54 e a transcrição do navegador bastam.',
  'a54-nuvem': 'O microfone do A54 serve, mas a transcrição precisa ser na nuvem.',
  'comprar-microfone': 'Com a lapela funciona: vale comprar uma só para o Kolbi.',
  'testar-lapela': 'O microfone do A54 não deu conta. Teste com a sua lapela antes de comprar outra.',
  'repensar': 'Nem com a lapela deu certo. Precisamos mudar o jeito de falar com o Kolbi.',
  'sem-dados': 'Faltam os resultados do microfone do A54.',
};
