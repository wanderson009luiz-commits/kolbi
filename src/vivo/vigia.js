// Vigia dos números: se o Kolbi disser um número técnico que não veio da base nem do dono, a tela avisa.
import { palavras } from '../cabeca/texto.js';

// Como as palavras ficam depois de palavras(): sem acento, minúsculas, número em dígito.
const UNIDADES = new Set([
  'litro', 'litros', 'l', 'ml', 'mililitro', 'mililitros', 'nm', 'newton', 'newtons', 'bar', 'bares', 'psi', 'libra', 'libras',
  'mm', 'milimetro', 'milimetros', 'volt', 'volts', 'ampere', 'amperes', 'grau', 'graus', 'kgf', 'kpa',
]);

const decimal = (inteiro, fracao) => `${Number(inteiro)}.${fracao.replace(/0+$/, '')}`.replace(/\.$/, '');

/**
 * Números da frase em forma única: "6,6", "seis vírgula seis" e "6.6" viram "6.6"; "seis litros e meio" vira "6.5".
 * `ou`: outras leituras do mesmo trecho. "5 e 8 litros" pode ser "cinco e oito", jeito falado de 5,8.
 * @returns {{valor: string, unidade: boolean, ou: string[]}[]}
 */
export function numeros(texto) {
  const p = palavras(String(texto ?? '').replace(/(\d)[.,](\d)/g, '$1 virgula $2').replace(/(?<!\be )\bmei[oa] (?=litro|bar|grau|volt|mil)/gi, '0 virgula 5 '));
  const numero = (i) => /^\d+$/.test(p[i] ?? '');
  const achados = [];
  for (let i = 0; i < p.length; i++) {
    if (!numero(i)) continue;
    let valor = String(Number(p[i]));
    let k = i + 1;
    if ((p[k] === 'virgula' || p[k] === 'ponto') && numero(k + 1)) { valor = decimal(p[i], p[k + 1]); k += 2; }
    const unidade = UNIDADES.has(p[k]);
    const meio = k + (unidade ? 1 : 0); // "6 e meio litros" e "6 litros e meio"
    const ou = [];
    if (p[meio] === 'e' && ['meio', 'meia'].includes(p[meio + 1])) { ou.push(valor); valor = String(Number(valor) + 0.5); }
    if (p[i - 1] === 'e' && numero(i - 2)) ou.push(decimal(p[i - 2], p[i]));
    if (p[k] === 'e' && numero(k + 1)) ou.push(decimal(p[i], p[k + 1]));
    achados.push({ valor, unidade: unidade || (p[k] === 'e' && UNIDADES.has(p[k + 2])), ou });
    i = k - 1;
  }
  return achados;
}

export function criarVigia() {
  const permitidos = new Set();
  return {
    /** Números que ele pode dizer: os da ferramenta, os da memória e os que o dono acabou de falar. */
    permitir(texto) { for (const { valor, ou } of numeros(texto)) for (const v of [valor, ...ou]) permitidos.add(v); },
    /** @returns {string[]} números com unidade técnica que não vieram de lugar nenhum */
    suspeitos: (texto) => [...new Set(numeros(texto)
      .filter((n) => n.unidade && ![n.valor, ...n.ou].some((v) => permitidos.has(v))).map((n) => n.valor))],
    zerar() { permitidos.clear(); },
  };
}
