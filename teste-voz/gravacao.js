// Gravador do navegador (só roda no navegador): microfone -> AudioWorklet -> 16 kHz mono.
import { reamostrar } from './wav.js';

const TAXA_SAIDA = 16000;

/**
 * Grava um clipe do microfone. Para por botão (parar) ou ao fim de maxMs.
 * @param {{deviceId?: string, maxMs?: number}} [opcoes]
 * @returns {Promise<{parar(): void, pronto: Promise<{amostras: Float32Array, taxa: number}>}>}
 */
export async function gravarClipe({ deviceId, maxMs = 6000 } = {}) {
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  if (deviceId) audio.deviceId = deviceId;
  const fluxo = await navigator.mediaDevices.getUserMedia({ audio });

  let ctx;
  try {
    ctx = new AudioContext();
    await ctx.audioWorklet.addModule(new URL('./gravador-processor.js', import.meta.url));
    await ctx.resume();
  } catch (erro) {
    fluxo.getTracks().forEach((f) => f.stop());
    if (ctx) ctx.close().catch(() => {});
    throw erro;
  }

  const fonte = ctx.createMediaStreamSource(fluxo);
  const no = new AudioWorkletNode(ctx, 'gravador');
  const mudo = ctx.createGain(); // o nó só processa se estiver ligado ao destino
  mudo.gain.value = 0;
  fonte.connect(no);
  no.connect(mudo);
  mudo.connect(ctx.destination);

  const blocos = [];
  no.port.onmessage = (e) => blocos.push(e.data);

  let encerrar;
  const pronto = new Promise((resolve) => {
    encerrar = async () => {
      clearTimeout(timer);
      no.port.onmessage = null;
      fonte.disconnect();
      no.disconnect();
      fluxo.getTracks().forEach((f) => f.stop());
      const taxa = ctx.sampleRate;
      await ctx.close();
      const total = blocos.reduce((s, b) => s + b.length, 0);
      const bruto = new Float32Array(total);
      let pos = 0;
      for (const b of blocos) {
        bruto.set(b, pos);
        pos += b.length;
      }
      resolve({ amostras: reamostrar(bruto, taxa, TAXA_SAIDA), taxa: TAXA_SAIDA });
    };
  });

  let parado = false;
  const parar = () => {
    if (parado) return;
    parado = true;
    encerrar();
  };
  const timer = setTimeout(parar, maxMs);

  return { parar, pronto };
}
