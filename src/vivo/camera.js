// Câmera: abre só para uma foto e fecha. A foto vai para a conversa e não fica guardada.

const LADO_MAIOR = 1024;
const ASSENTAR_MS = 600; // a câmera abre escura e clareia

/** @returns {Promise<string>} JPEG em base64, sem o prefixo */
export async function tirarFoto({ lado = 'frente', nav = navigator, doc = document } = {}) {
  const fluxo = await nav.mediaDevices.getUserMedia({
    video: { facingMode: lado === 'tras' ? 'environment' : 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
  });
  try {
    const video = doc.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = fluxo;
    await video.play();
    await new Promise((pronto) => { setTimeout(pronto, ASSENTAR_MS); });
    const escala = Math.min(1, LADO_MAIOR / Math.max(video.videoWidth, video.videoHeight));
    const tela = doc.createElement('canvas');
    tela.width = Math.round(video.videoWidth * escala);
    tela.height = Math.round(video.videoHeight * escala);
    tela.getContext('2d').drawImage(video, 0, 0, tela.width, tela.height);
    return tela.toDataURL('image/jpeg', 0.8).split(',')[1];
  } finally {
    for (const trilha of fluxo.getTracks()) trilha.stop();
  }
}
