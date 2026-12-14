// Microfone sempre aberto: entrega quadros de 32 ms a 16 kHz. Se o aparelho tirar o microfone, avisa.

/**
 * @param {{aoQuadro: (som: Int16Array) => void, aoCair: () => void, cancelarEco?: boolean, nav?: Navigator, Contexto?: typeof AudioContext}} opcoes
 *   `cancelarEco`: no Android ele põe o aparelho em modo de ligação, com a voz baixa e abafada. Como o Kolbi não ouve enquanto fala, o app dispensa.
 * @returns {{ligar(): Promise<void>, desligar(): void, retomar(): Promise<void>, ligado(): boolean}}
 */
export function criarMicrofone({ aoQuadro, aoCair, cancelarEco = true, nav = navigator, Contexto = globalThis.AudioContext }) {
  let fluxo = null;
  let contexto = null;

  function desligar() {
    for (const trilha of fluxo?.getTracks() ?? []) trilha.stop();
    contexto?.close().catch(() => {});
    fluxo = null;
    contexto = null;
  }

  return {
    async ligar() {
      if (fluxo) return;
      const novo = await nav.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: cancelarEco, noiseSuppression: true, autoGainControl: true },
      });
      fluxo = novo;
      try {
        contexto = new Contexto({ sampleRate: 16000 });
        await contexto.audioWorklet.addModule(new URL('./captura.worklet.js', import.meta.url));
        const no = new AudioWorkletNode(contexto, 'kolbi-captura');
        no.port.onmessage = (e) => aoQuadro(new Int16Array(e.data));
        const mudo = contexto.createGain(); // o nó só trabalha ligado à saída; o volume zero não deixa nada tocar
        mudo.gain.value = 0;
        contexto.createMediaStreamSource(novo).connect(no).connect(mudo).connect(contexto.destination);
      } catch (e) { desligar(); throw e; }
      novo.getAudioTracks()[0].addEventListener('ended', () => {
        if (fluxo !== novo) return;
        desligar();
        aoCair();
      });
    },
    desligar,
    /** O navegador nasce com o som suspenso até um toque; no app do A54, não. */
    retomar: () => contexto?.resume() ?? Promise.resolve(),
    ligado: () => contexto?.state === 'running',
  };
}
