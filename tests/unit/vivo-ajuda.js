// Peças falsas para testar o Kolbi ao vivo sem microfone, sem internet e sem relógio de verdade.
export function guardaFalsa(inicio = {}) {
  const dados = new Map(Object.entries(inicio));
  return {
    getItem: (k) => dados.get(k) ?? null,
    setItem: (k, v) => { dados.set(k, String(v)); },
    removeItem: (k) => { dados.delete(k); },
  };
}

/** Quadro de 32 ms com "voz": tom de 140 Hz com harmônicos, no volume pedido (0 a 1). */
export function quadroDeVoz(volume = 0.3, inicio = 0) {
  const som = new Int16Array(512);
  for (let i = 0; i < som.length; i++) {
    const t = (inicio + i) / 16000;
    som[i] = 32767 * volume * (0.6 * Math.sin(2 * Math.PI * 140 * t) + 0.3 * Math.sin(2 * Math.PI * 280 * t) + 0.1 * Math.sin(2 * Math.PI * 420 * t));
  }
  return som;
}

let semente = 7;
const sorte = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647 - 0.5; };
export function quadroDeRuido(volume = 0.003) {
  const som = new Int16Array(512);
  for (let i = 0; i < som.length; i++) som[i] = 65534 * volume * sorte();
  return som;
}

/** Uma fala: sílabas subindo e descendo, com pausas curtas, por `quadros` quadros. */
export const fala = (quadros, volume = 0.3) => Array.from({ length: quadros }, (_, q) => (
  q % 8 === 7 ? quadroDeRuido() : quadroDeVoz(volume * (0.35 + 0.65 * Math.abs(Math.sin(q / 2.2))), q * 512)));
