// Bipes suaves do Kolbi: um oscilador senoidal por nota, em sequência.

export const VOLUME_PADRAO = 0.15;

/** @type {Record<string, {freq: number, ms: number}[]>} */
export const PARTITURAS = {
  feliz: [{ freq: 880, ms: 80 }, { freq: 1320, ms: 120 }],
  susto: [{ freq: 1400, ms: 60 }, { freq: 700, ms: 120 }],
  curioso: [{ freq: 600, ms: 80 }, { freq: 900, ms: 120 }],
  entendi: [{ freq: 1046, ms: 90 }, { freq: 1318, ms: 90 }],
  sono: [{ freq: 400, ms: 200 }, { freq: 300, ms: 300 }],
  parafusadeira: [{ freq: 300, ms: 70 }, { freq: 280, ms: 70 }],
};

export const FILA_MAXIMA_S = 1; // com mais que isso já na fila, o bipe novo é ignorado

const SUBIDA = 0.01; // segundos de subida do envelope, evita estalo

/**
 * @param {AudioContext} contexto
 * @param {{volume?: number}} [opcoes]
 */
export function criarBipes(contexto, { volume = VOLUME_PADRAO } = {}) {
  let ligado = true;
  let fimAnterior = 0; // quando o último bipe agendado termina (segundos do contexto)

  function nota({ freq, ms }, inicio) {
    const dur = ms / 1000;
    const osc = contexto.createOscillator();
    const ganho = contexto.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, inicio);
    ganho.gain.setValueAtTime(0, inicio);
    ganho.gain.linearRampToValueAtTime(volume, inicio + Math.min(SUBIDA, dur / 2));
    ganho.gain.linearRampToValueAtTime(0, inicio + dur);
    osc.connect(ganho);
    ganho.connect(contexto.destination);
    osc.start(inicio);
    osc.stop(inicio + dur);
    return inicio + dur;
  }

  return {
    /** Um bipe pedido com outro ainda tocando espera o outro terminar. */
    tocar(nome) {
      const notas = PARTITURAS[nome];
      if (!ligado || !notas) return;
      if (fimAnterior - contexto.currentTime > FILA_MAXIMA_S) return;
      let t = Math.max(contexto.currentTime, fimAnterior);
      for (const n of notas) t = nota(n, t);
      fimAnterior = t;
    },
    /** O Android suspende o áudio quando a página vai ao fundo; ao voltar, é preciso acordá-lo. */
    retomar() {
      if (contexto.state === 'running') return;
      try { Promise.resolve(contexto.resume()).catch(() => {}); } catch { /* sem áudio, sem bipe */ }
    },
    ligar(sim) { ligado = Boolean(sim); },
    ligado: () => ligado,
  };
}
