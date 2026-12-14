// Roda na trilha de som do navegador: junta o microfone em quadros de 32 ms (512 amostras a 16 kHz).
const QUADRO = 512;

class Captura extends AudioWorkletProcessor {
  constructor() {
    super();
    this.quadro = new Int16Array(QUADRO);
    this.n = 0;
  }

  process([entrada]) {
    const canal = entrada[0];
    if (!canal) return true;
    for (let i = 0; i < canal.length; i++) {
      const v = Math.max(-1, Math.min(1, canal[i]));
      this.quadro[this.n++] = v < 0 ? v * 32768 : v * 32767;
      if (this.n === QUADRO) {
        this.port.postMessage(this.quadro.buffer, [this.quadro.buffer]);
        this.quadro = new Int16Array(QUADRO);
        this.n = 0;
      }
    }
    return true;
  }
}

registerProcessor('kolbi-captura', Captura);
