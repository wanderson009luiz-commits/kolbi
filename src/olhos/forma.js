// Interpolação entre expressões. Nunca altera os argumentos: sempre devolve objetos novos.

/** easeInOutCubic */
export function suavizar(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
}

const mistura = (x, y, t) => x + (y - x) * t;

/** Mistura duas cores #RRGGBB; devolve #RRGGBB maiúsculo. */
export function misturarCor(a, b, t) {
  let saida = '#';
  for (const i of [1, 3, 5]) {
    const ca = parseInt(a.slice(i, i + 2), 16);
    const cb = parseInt(b.slice(i, i + 2), 16);
    saida += Math.round(mistura(ca, cb, t)).toString(16).padStart(2, '0');
  }
  return saida.toUpperCase();
}

const CAMPOS_OLHO = ['dx', 'dy', 'largura', 'altura', 'raio', 'inclinacao'];

const copiarFlash = (f) => (f ? { ...f } : null);

function misturarOlho(a, b, t) {
  const o = {};
  for (const c of CAMPOS_OLHO) o[c] = mistura(a[c], b[c], t);
  return o;
}

/** Copia os parâmetros, multiplicando a altura dos dois olhos por `fator`. */
function copiarComAltura(p, fator) {
  return {
    ...p,
    esquerdo: { ...p.esquerdo, altura: p.esquerdo.altura * fator },
    direito: { ...p.direito, altura: p.direito.altura * fator },
    flash: copiarFlash(p.flash),
  };
}

/**
 * Interpola linearmente em t (quem chama aplica `suavizar`).
 * Mesma forma: números e cor misturados; ícone, flash e pisca trocam em t >= 0.5.
 * Formas diferentes: fecha a forma de `a` (t < 0.5) e abre a de `b` (t >= 0.5).
 */
export function interpolar(a, b, t) {
  if (a.forma !== b.forma) {
    return t < 0.5 ? copiarComAltura(a, 1 - 2 * t) : copiarComAltura(b, 2 * t - 1);
  }
  const fim = t >= 0.5 ? b : a;
  return {
    forma: a.forma,
    esquerdo: misturarOlho(a.esquerdo, b.esquerdo, t),
    direito: misturarOlho(a.direito, b.direito, t),
    cor: misturarCor(a.cor, b.cor, t),
    icone: fim.icone,
    flash: copiarFlash(fim.flash),
    pisca: fim.pisca,
  };
}
