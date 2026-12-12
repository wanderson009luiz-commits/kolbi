// Gravador do navegador (só roda no navegador): microfone -> AudioWorklet -> 16 kHz mono.
import { reamostrar } from './wav.js';

const TAXA_SAIDA = 16000;

/**
 * Grava um clipe do microfone. Para por botão (parar) ou ao fim de maxMs.
 * Se algo falhar, solta o microfone e fecha o áudio: na montagem, gravarClipe rejeita; no fim, `pronto` rejeita.
 * @param {{deviceId?: string, maxMs?: number}} [opcoes]
 * @returns {Promise<{parar(): void, pronto: Promise<{amostras: Float32Array, taxa: number}>}>}
 */
export async function gravarClipe({ deviceId, maxMs = 6000 } = {}) {
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  if (deviceId) audio.deviceId = deviceId;
  const fluxo = await navigator.mediaDevices.getUserMedia({ audio });

  const blocos = [];
  let ctx;
  let fonte;
  let no;
  try {
    ctx = new AudioContext();
    await ctx.audioWorklet.addModule(new URL('./gravador-processor.js', import.meta.url));
    await ctx.resume();
    fonte = ctx.createMediaStreamSource(fluxo);
    no = new AudioWorkletNode(ctx, 'gravador');
    const mudo = ctx.createGain(); // o nó só processa se estiver ligado ao destino
    mudo.gain.value = 0;
    fonte.connect(no);
    no.connect(mudo);
    mudo.connect(ctx.destination);
    no.port.onmessage = (e) => blocos.push(e.data);
  } catch (erro) {
    fluxo.getTracks().forEach((f) => f.stop());
    if (ctx) ctx.close().catch(() => {});
    throw erro;
  }

  let timer;
  async function encerrar() {
    clearTimeout(timer);
    const taxa = ctx.sampleRate;
    try {
      no.port.onmessage = null;
      fonte.disconnect();
      no.disconnect();
    } finally {
      fluxo.getTracks().forEach((f) => f.stop());
      await ctx.close();
    }
    const total = blocos.reduce((s, b) => s + b.length, 0);
    const bruto = new Float32Array(total);
    let pos = 0;
    for (const b of blocos) {
      bruto.set(b, pos);
      pos += b.length;
    }
    return { amostras: reamostrar(bruto, taxa, TAXA_SAIDA), taxa: TAXA_SAIDA };
  }

  let pedirFim;
  const pronto = new Promise((resolve) => { pedirFim = resolve; }).then(encerrar);
  let parado = false;
  const parar = () => {
    if (parado) return;
    parado = true;
    pedirFim();
  };
  timer = setTimeout(parar, maxMs);

  return { parar, pronto };
}
