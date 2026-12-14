// Percebe gente falando perto, no meio do barulho da oficina. Roda no aparelho: nada sai daqui.
// Voz = mais alta que o fundo, com tom (martelada não tem) e subindo e descendo (motor e compressor são constantes).

export const QUADRO_MS = 32;
const JANELA = 19; // quadros olhados juntos: 600 ms
const COM_TOM = 6; // quantos deles precisam ter tom
const BALANCO_DB = 2; // só entre os quadros com tom: o silêncio antes de um motor ligar não conta como balanço
const CONSTANTE_DB = 1; // tom parado por 600 ms: é motor, não é gente
const MARGEM_DB = 9;
const SILENCIO_DB = -55;
const TOM = 0.55;
const SOLTAR = 25; // 800 ms sem tom encerra a fala

/** Volume do quadro em dB (0 = máximo). */
export function volumeDb(som) {
  let soma = 0;
  for (let i = 0; i < som.length; i++) soma += som[i] * som[i];
  return 10 * Math.log10(soma / som.length / 1073741824 + 1e-10);
}

/** 0 a 1: quanto o quadro se repete no ritmo da voz humana (70 a 400 Hz). */
export function tomDaVoz(som) {
  const n = som.length >> 1;
  const x = new Float32Array(n); // metade das amostras: 8 kHz basta e gasta um quarto da conta
  for (let i = 0; i < n; i++) x[i] = (som[2 * i] + som[2 * i + 1]) / 2;
  let melhor = 0;
  for (let atraso = 20; atraso <= 114; atraso++) {
    let xy = 0; let xx = 0; let yy = 0;
    for (let i = 0; i + atraso < n; i++) { xy += x[i] * x[i + atraso]; xx += x[i] * x[i]; yy += x[i + atraso] * x[i + atraso]; }
    const r = xy / Math.sqrt(xx * yy + 1);
    if (r > melhor) melhor = r;
  }
  return melhor;
}

/** Quanto o volume sobe e desce (desvio padrão, em dB). */
function balanco(quadros) {
  const media = quadros.reduce((s, q) => s + q.db, 0) / quadros.length;
  return Math.sqrt(quadros.reduce((s, q) => s + (q.db - media) ** 2, 0) / quadros.length);
}

export function criarDetector() {
  let piso = -50;
  let extra = 0;
  let janela = [];
  let fala = false;
  let semTom = 0;

  return {
    /** @param {Int16Array} som um quadro de 32 ms @returns {{fala: boolean, db: number, piso: number}} */
    ouvir(som) {
      const db = volumeDb(som);
      // O fundo desce rápido e sobe devagar: uma conversa não vira fundo, um compressor ligado vira.
      piso = db < piso ? piso * 0.7 + db * 0.3 : piso + (fala ? 0.004 : 0.03);
      const alto = db > Math.max(SILENCIO_DB, piso + MARGEM_DB + extra);
      const comTom = alto && tomDaVoz(som) >= TOM;
      janela.push({ db, comTom });
      if (janela.length > JANELA) janela.shift();
      semTom = comTom ? 0 : semTom + 1;
      const altos = janela.filter((q) => q.comTom);
      if (fala) { if (semTom >= SOLTAR || (altos.length === JANELA && balanco(altos) < CONSTANTE_DB)) fala = false; }
      else fala = comTom && altos.length >= COM_TOM && balanco(altos) >= BALANCO_DB;
      return { fala, db, piso };
    },
    /** Passou um tempo sem ouvir (ele estava falando): o que ficou para trás não é fala de ninguém. */
    esquecer() { janela = []; fala = false; semTom = 0; },
    /** Depois de abrir à toa, só voz mais perto abre de novo. */
    exigir(db) { extra = db; },
  };
}
