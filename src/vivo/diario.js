// O que o dono e o Kolbi conversaram, guardado no aparelho: uma conversa nova começa sabendo da anterior.
import { semDadoDeCliente } from './memoria.js';

const CHAVE = 'kolbi.conversa';
const LINHAS = 160;
const LETRAS = 500; // por fala
const LEMBRAR_MS = 4 * 60 * 60 * 1000;

const hora = (t) => new Date(t).toTimeString().slice(0, 5);

/** @param {{guarda?: Storage, agora?: () => number}} [opcoes] */
export function criarDiario({ guarda = localStorage, agora = Date.now } = {}) {
  let { linhas, pensadoAte } = ler();

  function ler() {
    try {
      const lido = JSON.parse(guarda.getItem(CHAVE) ?? 'null');
      if (Array.isArray(lido?.linhas)) return { linhas: lido.linhas.filter((l) => l && l.t > 0 && typeof l.texto === 'string'), pensadoAte: Number(lido.pensadoAte) || 0 };
    } catch { /* guardado estragado: começa do zero */ }
    return { linhas: [], pensadoAte: 0 };
  }
  const salvar = () => guarda.setItem(CHAVE, JSON.stringify({ linhas, pensadoAte }));

  return {
    /** Uma vez da conversa: o que ele disse e o que o Kolbi respondeu. Qualquer um pode vir vazio. */
    registrar(dono, kolbi) {
      const t = Math.max(agora(), (linhas.at(-1)?.t ?? 0) + 1); // cada fala tem a sua hora, mesmo se o relógio voltar
      const novas = [['dono', dono], ['kolbi', kolbi]].map(([quem, texto], i) => ({ t: t + i, quem, texto: semDadoDeCliente(texto).trim().slice(0, LETRAS) })).filter((l) => l.texto);
      if (novas.length === 0) return;
      linhas = [...linhas, ...novas].slice(-LINHAS);
      salvar();
    },
    /** As últimas falas, para a próxima conversa continuar o assunto. @returns {string} vazio se faz tempo */
    recente(letras = 2200, desde = LEMBRAR_MS) {
      const falas = [];
      let total = 0;
      for (const l of linhas.filter((x) => agora() - x.t < desde).reverse()) {
        const fala = `${hora(l.t)} ${l.quem === 'dono' ? 'Ele' : 'Você'}: ${l.texto}`;
        total += fala.length;
        if (total > letras) break;
        falas.unshift(fala);
      }
      return falas.join('\n');
    },
    /** A conversa em que ele ainda não pensou, ou null. @returns {{texto: string, doDono: string, ate: number}|null} */
    porPensar() {
      const novas = linhas.filter((l) => l.t > pensadoAte);
      if (novas.length === 0) return null;
      return {
        texto: novas.map((l) => `${l.quem === 'dono' ? 'DONO' : 'KOLBI'}: ${l.texto}`).join('\n'),
        doDono: novas.filter((l) => l.quem === 'dono').map((l) => l.texto).join('. '),
        ate: novas.at(-1).t,
      };
    },
    pensado(ate) { pensadoAte = Math.max(pensadoAte, ate); salvar(); },
  };
}
