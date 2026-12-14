// Voz do Kolbi saindo pelo alto-falante: emenda os pedaços que chegam e mede o volume para os olhos pulsarem.

const FOLGA_S = 0.15; // espera curta antes do primeiro pedaço, para não picotar

/** @param {{contexto: AudioContext}} opcoes */
export function criarAltoFalante({ contexto }) {
  const volume = contexto.createGain();
  const medidor = contexto.createAnalyser();
  medidor.fftSize = 512;
  volume.connect(medidor);
  medidor.connect(contexto.destination);
  const onda = new Float32Array(medidor.fftSize);
  const tocando = new Set();
  let fim = 0;

  return {
    /** @param {Int16Array} som @param {number} taxa */
    tocar(som, taxa) {
      if (som.length === 0) return;
      const pedaco = contexto.createBuffer(1, som.length, taxa);
      const canal = pedaco.getChannelData(0);
      for (let i = 0; i < som.length; i++) canal[i] = som[i] / 32768;
      const fonte = contexto.createBufferSource();
      fonte.buffer = pedaco;
      fonte.connect(volume);
      const inicio = Math.max(contexto.currentTime + FOLGA_S, fim);
      fonte.start(inicio);
      fim = inicio + pedaco.duration;
      tocando.add(fonte);
      fonte.onended = () => tocando.delete(fonte);
    },
    parar() {
      for (const fonte of tocando) { try { fonte.stop(); } catch { /* já parou */ } }
      tocando.clear();
      fim = 0;
    },
    falando: () => contexto.state === 'running' && contexto.currentTime < fim,
    /** 0 a 1, para a boca (os olhos pulsam). */
    nivel() {
      medidor.getFloatTimeDomainData(onda);
      let soma = 0;
      for (const v of onda) soma += v * v;
      return Math.min(1, Math.sqrt(soma / onda.length) * 4);
    },
    volume(v) { volume.gain.value = Math.min(1, Math.max(0, v)); },
    retomar: () => contexto.resume(),
    pronto: () => contexto.state === 'running',
  };
}
