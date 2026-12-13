// Texto falado vira lista de palavras: minúsculas, sem acento, letras e dígitos separados,
// números por extenso viram dígitos.

const UNIDADES = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9 };
const ONZE_A_DEZENOVE = {
  dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15,
  dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
};
const DEZENAS = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };
const CENTENAS = {
  cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400,
  quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700,
  oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900,
};

// Cada peça só aceita, depois do "e", uma peça de nível menor: centena > dezena > unidade.
const SEGUINTES = { C: ['D', 'T', 'U'], D: ['U'], T: [], U: [] };

function tipoDaPeca(t) {
  if (t in CENTENAS) return { tipo: 'C', valor: CENTENAS[t] };
  if (t in DEZENAS) return { tipo: 'D', valor: DEZENAS[t] };
  if (t in ONZE_A_DEZENOVE) return { tipo: 'T', valor: ONZE_A_DEZENOVE[t] };
  if (t in UNIDADES) return { tipo: 'U', valor: UNIDADES[t] };
  return null;
}

/** Número por extenso (menor que 1000) a partir de `i`: peças ligadas por "e". */
function grupoPorExtenso(t, i) {
  let peca = tipoDaPeca(t[i] ?? '');
  if (!peca) return null;
  let valor = peca.valor;
  let pecas = 1;
  let k = i + 1;
  while (t[k] === 'e') {
    const prox = tipoDaPeca(t[k + 1] ?? '');
    if (!prox || !SEGUINTES[peca.tipo].includes(prox.tipo)) break;
    valor += prox.valor; peca = prox; pecas++; k += 2;
  }
  return { valor, pecas, prox: k };
}

/** Grupo da casa dos milhares ou do resto: por extenso ou até 3 dígitos. */
function grupoQualquer(t, i, aceitaDigitos) {
  const g = grupoPorExtenso(t, i);
  if (g) return g;
  if (aceitaDigitos && /^\d{1,3}$/.test(t[i] ?? '')) return { valor: Number(t[i]), pecas: 2, prox: i + 1 };
  return null;
}

function resto(t, i) {
  // depois do "mil": "e 22", "e vinte e dois" ou "vinte e dois"
  if (t[i] === 'e') {
    const g = grupoQualquer(t, i + 1, true);
    if (g) return g;
    return null;
  }
  return grupoPorExtenso(t, i);
}

function numerosPorExtenso(tokens) {
  const saida = [];
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    // "2000 e 22": milhar redondo em dígitos mais o resto
    if (/^\d{4,}$/.test(t) && Number(t) % 1000 === 0 && tokens[i + 1] === 'e') {
      const r = grupoQualquer(tokens, i + 2, true);
      if (r) { saida.push(String(Number(t) + r.valor)); i = r.prox; continue; }
    }
    const antes = grupoQualquer(tokens, i, true);
    if (antes && tokens[antes.prox] === 'mil') {
      let valor = antes.valor * 1000;
      let k = antes.prox + 1;
      const r = resto(tokens, k);
      if (r) { valor += r.valor; k = r.prox; }
      saida.push(String(valor)); i = k; continue;
    }
    if (t === 'mil') {
      let valor = 1000;
      let k = i + 1;
      const r = resto(tokens, k);
      if (r) { valor += r.valor; k = r.prox; }
      saida.push(String(valor)); i = k; continue;
    }
    const g = grupoPorExtenso(tokens, i);
    // "um" e "uma" sozinhos são artigo
    if (g && !(g.pecas === 1 && (t === 'um' || t === 'uma'))) { saida.push(String(g.valor)); i = g.prox; continue; }
    saida.push(t); i++;
  }
  return saida;
}

/**
 * @param {string|null|undefined} texto
 * @returns {string[]}
 */
export function palavras(texto) {
  if (typeof texto !== 'string') return [];
  const limpo = texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const brutos = limpo.match(/[a-z*]+|\d+/g) ?? [];
  const tokens = [];
  for (const b of brutos) {
    // "C 2002022" chega colado: modelo de 3 dígitos mais ano de 4
    if (/^\d{7}$/.test(b) && /^(19|20)\d\d$/.test(b.slice(3))) tokens.push(b.slice(0, 3), b.slice(3));
    else tokens.push(b);
  }
  return numerosPorExtenso(tokens);
}
