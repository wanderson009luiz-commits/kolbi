// Reconhece a palavra "Kolbi" dentro do aparelho. Enquanto ninguém chama, nenhum som sai daqui.
// A conta pesada roda em outra linha (src/nome/ouvido.worker.js) e só quando há som mais alto que o fundo.

const ANTES = 16; // quadros de 32 ms guardados antes do som alto: meio segundo
const DEPOIS = 47; // continua ouvindo 1,5 s depois do último som alto: o nome só é confirmado no fim

/** @param {{Trabalhador?: typeof Worker}} [pecas] */
export function criarNome({ Trabalhador = globalThis.Worker } = {}) {
  let linha = null;
  let pronto = false;
  let chamou = false;
  let antes = [];
  let faltam = 0;

  try {
    linha = new Trabalhador(new URL('../nome/ouvido.worker.js', import.meta.url));
    linha.onmessage = ({ data }) => { if (data === 'pronto') pronto = true; else if (data === 'kolbi') chamou = true; else parar(); };
    linha.onerror = () => parar();
  } catch { linha = null; }

  function parar() { pronto = false; linha?.terminate(); linha = null; }
  const mandar = (som) => linha.postMessage(som);

  return {
    /**
     * @param {Int16Array} som quadro de 32 ms @param {boolean} alto mais alto que o fundo
     * @returns {boolean|null} true quando chamaram; null se este aparelho não consegue reconhecer o nome
     */
    ouvir(som, alto) {
      if (!pronto) return null;
      if (alto) {
        if (faltam === 0) { for (const q of antes) mandar(q); antes = []; }
        faltam = DEPOIS;
      }
      if (faltam > 0) { mandar(som); faltam--; } else { antes.push(som); if (antes.length > ANTES) antes.shift(); }
      const r = chamou;
      chamou = false;
      return r;
    },
    /** Depois de uma conversa, o que ficou pela metade não vale mais. */
    zerar() { chamou = false; antes = []; faltam = 0; linha?.postMessage('zerar'); },
    pronto: () => pronto,
  };
}
