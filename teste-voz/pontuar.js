// Pontuação e decisão do teste de voz. Módulo puro, sem DOM.

const LIMITE = 0.9;

/** Tira acentos e caixa. @param {string} texto @returns {string} */
const normalizar = (texto) => String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Tira acentos, caixa e tudo que não for letra ou dígito.
 * @param {string|null} texto @returns {string} */
export function compactar(texto) {
  if (texto == null) return '';
  return normalizar(texto).replace(/[^a-z0-9]/g, '');
}

/** Palavras sem acento e sem caixa; letras e dígitos colados se separam ("65ml" vira "65" e "ml").
 * Número com vírgula ou ponto decimal fica numa palavra só, sempre com vírgula: "5.2" vira "5,2", que não é "52".
 * @param {string|null} texto @returns {string[]} */
function palavras(texto) {
  if (texto == null) return [];
  return (normalizar(texto).match(/\d+(?:[.,]\d+)*|[a-z]+/g) ?? []).map((p) => p.replace(/\./g, ','));
}

const POR_EXTENSO = new Set(('zero um uma dois duas tres quatro cinco seis sete oito nove dez onze doze treze '
  + 'quatorze catorze quinze dezesseis dezessete dezoito dezenove vinte trinta quarenta cinquenta sessenta '
  + 'setenta oitenta noventa cem cento duzentos duzentas trezentos trezentas quatrocentos quatrocentas '
  + 'quinhentos quinhentas seiscentos seiscentas setecentos setecentas oitocentos oitocentas novecentos '
  + 'novecentas mil').split(' '));

const ehNumero = (p) => p !== undefined && (/^\d/.test(p) || POR_EXTENSO.has(p));

/** Um número por extenso não vale como pedaço de outro maior: "dois mil e vinte" não acerta dentro de
 * "dois mil e vinte e dois", nem "sessenta e cinco" dentro de "cento e sessenta e cinco",
 * nem "pê zero quatro cinco cinco" dentro de "pê zero quatro cinco cinco cinco".
 * @param {string[]} texto @param {number} inicio primeira palavra do trecho @param {number} fim logo depois da última
 * @param {string[]} alvo palavras da alternativa @returns {boolean} */
function numeroContinua(texto, inicio, fim, alvo) {
  const depois = POR_EXTENSO.has(alvo[alvo.length - 1])
    && (ehNumero(texto[fim]) || (texto[fim] === 'e' && ehNumero(texto[fim + 1])));
  const antes = POR_EXTENSO.has(alvo[0]) && texto[inicio - 1] === 'e' && ehNumero(texto[inicio - 2]);
  return depois || antes;
}

/** A alternativa acerta quando é igual a palavras inteiras e seguidas da transcrição, juntas sem espaço
 * ("C200", "C-200" e "C 200" valem igual), e não é só o começo ou o fim de um número maior.
 * @param {string[]} texto palavras da transcrição @param {string} alternativa @returns {boolean} */
function acerta(texto, alternativa) {
  const alvo = palavras(alternativa);
  const junto = alvo.join('');
  if (!junto) return false;
  for (let inicio = 0; inicio < texto.length; inicio++) {
    let trecho = '';
    for (let fim = inicio; fim < texto.length && trecho.length < junto.length; fim++) {
      trecho += texto[fim];
      if (trecho === junto && !numeroContinua(texto, inicio, fim + 1, alvo)) return true;
    }
  }
  return false;
}

/** @param {string|null} transcricao @param {string[][]} termos
 * @returns {{acertos:number, total:number, perdidos:string[]}} */
export function pontuarFrase(transcricao, termos) {
  const texto = palavras(transcricao);
  const perdidos = [];
  let acertos = 0;
  for (const alternativas of termos) {
    if (alternativas.some((alt) => acerta(texto, alt))) acertos += 1;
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
