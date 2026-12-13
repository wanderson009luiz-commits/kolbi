// Medidas em frações de u = Math.min(altura, largura / 2).
// Tipos (NomeExpressao, Olho, Parametros): ver o contexto global do projeto.

export const CORES = {
  ambar: '#FFB300',
  ambarFraco: '#7A5500',
  incomodado: '#FF4D00',
  clarao: '#FFFFFF',
};

/** Distância de cada olho ao centro, em u. */
export const ESPACAMENTO = 0.34;

const olho = (largura, altura, extra = {}) => ({
  dx: 0, dy: 0, largura, altura, raio: 0.3, inclinacao: 0, ...extra,
});

const expressao = (forma, esquerdo, direito, extra = {}) => ({
  forma, esquerdo, direito, cor: CORES.ambar, icone: null, flash: null, pisca: false, ...extra,
});

/** Expressão com os dois olhos iguais (cada olho é um objeto próprio). */
const simetrica = (forma, largura, altura, extraOlho = {}, extra = {}) =>
  expressao(forma, olho(largura, altura, extraOlho), olho(largura, altura, extraOlho), extra);

export const NOMES_EXPRESSOES = [
  'neutro', 'curioso', 'feliz', 'susto', 'parafusadeira', 'entendi',
  'sono', 'conta-giros', 'ouvindo', 'pensando', 'falando',
];

export const EXPRESSOES = {
  neutro: simetrica('caixa', 0.36, 0.6, {}, { pisca: true }),
  curioso: expressao('caixa', olho(0.36, 0.62), olho(0.3, 0.44, { inclinacao: 8 }), { icone: '?', pisca: true }),
  feliz: simetrica('arco', 0.36, 0.3, {}, { icone: 'brilho' }),
  susto: simetrica('caixa', 0.42, 0.7, { raio: 0.45, dy: -0.04 }, { flash: { cor: CORES.clarao, ms: 120 } }),
  parafusadeira: simetrica('seta', 0.3, 0.4, {}, { cor: CORES.incomodado, icone: 'gota' }),
  entendi: simetrica('arco', 0.36, 0.3, {}, { icone: 'lampada' }),
  sono: simetrica('linha', 0.36, 0.05, {}, { cor: CORES.ambarFraco, icone: 'zzz' }),
  'conta-giros': simetrica('medidor', 0.4, 0.4),
  ouvindo: simetrica('caixa', 0.38, 0.62, { dy: 0.05 }, { icone: 'microfone', pisca: true }),
  pensando: simetrica('caixa', 0.34, 0.48, { dx: 0.05, dy: -0.07 }, { pisca: true }),
  falando: simetrica('caixa', 0.36, 0.6, {}, { pisca: true }),
};
