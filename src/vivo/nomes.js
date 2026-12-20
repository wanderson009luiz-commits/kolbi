// O ouvido que mora no celular nunca leu o nome de um Mercedes: "GLA 200" sai "gele a duzentos", "CLA" sai "selia".
// Aqui o som é comparado com o nome falado de cada modelo que ele conhece. O número ao lado decide entre dois parecidos.
import { lerAnoSolto, TEM_UNIDADE } from '../cabeca/carro.js';
import { palavras } from '../cabeca/texto.js';

const LETRAS = { a: 'a', b: 'be', c: 'ce', d: 'de', e: 'e', g: 'ge', k: 'ca', l: 'ele', m: 'eme', q: 'que', r: 'erre', s: 'esse', t: 'te', v: 've' };
const SOLTAS = new Set(['classe', 'mercedes', 'da', 'na', 'uma', 'numa', 'essa', 'dessa', 'nessa', 'pra', 'pela', 'é', 'e', 'a', 'com']);
const JANELA = 4; // palavras antes do número
const PARECIDO = 0.34;
const SEM_NUMERO = 0.2; // sem o número para ajudar, tem que soar quase igual
const CURTA = 0.36; // "é 400" só vale se nada maior soar parecido
const COMUNS = new Set('gelo gela gelar geral dele dela ele ela eles elas nele nela aquele aquela cela sela seria celular se sem seu sua que ja eu e a o as os da de do na no em essa esse isso esta este'.split(' '));

/** Como soa: letras que o ouvido troca viram a mesma. */
function som(t) {
  return t.normalize('NFD').replace(/[^a-z]/g, '').replace(/j(?=[ei])|g(?=[ei])/g, 'g').replace(/qu?(?=[ei])|c(?=[aou])|q/g, 'k').replace(/c|z|x|ss/g, 's')
    .replace(/h/g, '').replace(/[iy]/g, 'e').replace(/(.)\1+/g, '$1');
}
const soletrada = (sigla) => [...sigla.toLowerCase()].map((l) => LETRAS[l] ?? l).join('');

function distancia(a, b) {
  let antes = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const linha = [i];
    for (let j = 1; j <= b.length; j++) linha[j] = Math.min(linha[j - 1] + 1, antes[j] + 1, antes[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    antes = linha;
  }
  return antes[b.length] / Math.max(a.length, b.length);
}

/**
 * @param {string} dito o que o ouvido escreveu
 * @param {string[]} conhecidos modelos como "GLA 200" e "A 45 S", do mais comum para o menos
 * @returns {{modelo: string, ano: number|null, certeza: boolean}|null} `modelo` só com a classe ("GLB") se ele não disse o número
 */
export function acharCarro(dito, conhecidos) {
  const p = palavras(String(dito ?? '').replace(/\bclassa\b/gi, 'classe a'));
  const nomes = conhecidos.map((nome, ordem) => { const [sigla, numero = ''] = nome.split(' '); return { nome, sigla, numero, ordem, chave: som(soletrada(sigla)) }; });
  const siglas = new Set(nomes.map((n) => n.sigla.toLowerCase()));
  const daLetra = (w) => (siglas.has(w) ? soletrada(w) : LETRAS[w] ?? w); // às vezes o ouvido acerta e escreve a sigla
  const ano = (usado) => lerAnoSolto(p.filter((_, i) => i !== usado));
  let melhor = null;
  for (let i = 0; i < p.length; i++) {
    if (!/^\d{2,3}$/.test(p[i]) || TEM_UNIDADE(p, i)) continue;
    const comEsse = nomes.filter((n) => n.numero === p[i]);
    for (let de = Math.max(0, i - JANELA); de < i; de++) {
      const janela = p.slice(de, i);
      if (janela.some((w) => /^\d/.test(w))) continue;
      const chave = som(janela.map(daLetra).join(''));
      for (const n of comEsse) {
        const curta = n.sigla.length === 1;
        if (curta && (janela.length > 1 || (janela[0] === 'a' && de > 0 && !SOLTAS.has(p[de - 1])))) continue;
        const d = distancia(chave, n.chave);
        if (d > (curta ? 0 : PARECIDO)) continue;
        const nota = d + (curta ? CURTA : 0) + n.ordem * 1e-4;
        if (!melhor || nota < melhor.nota) melhor = { nota, n, i, certeza: d === 0 };
      }
    }
  }
  if (melhor) return { modelo: melhor.n.nome, ano: ano(melhor.i), certeza: melhor.certeza };
  for (let i = 0; i < p.length; i++) {
    for (let ate = i + 1; ate <= Math.min(p.length, i + 3); ate++) {
      const janela = p.slice(i, ate);
      if (janela.some((w) => /^\d/.test(w)) || janela.every((w) => COMUNS.has(w))) continue;
      const chave = som(janela.map(daLetra).join(''));
      const soletrou = janela.length > 1 && janela.at(-1).length === 1;
      for (const n of nomes) {
        if (n.sigla.length < 2 || chave[0] !== n.chave[0]) continue;
        const d = distancia(chave, n.chave);
        if (d <= (soletrou ? PARECIDO : SEM_NUMERO) && (!melhor || d + n.ordem * 1e-4 < melhor.nota)) melhor = { nota: d + n.ordem * 1e-4, n };
      }
    }
  }
  const daClasse = p.findIndex((w, i) => p[i - 1] === 'classe' && /^[a-z]$/.test(w));
  if (!melhor && daClasse > 0) return { modelo: p[daClasse].toUpperCase(), ano: ano(-1), certeza: true };
  return melhor ? { modelo: melhor.n.sigla, ano: ano(-1), certeza: false } : null;
}
