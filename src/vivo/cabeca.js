// A cabeça de reserva: ouvido, pensamento e voz que moram no celular e funcionam sem internet. Só existe no app.
// Os pedidos vão por KolbiNativo.cabeca(texto); as respostas voltam aos pedaços, como fatos {tipo: 'cabeca', id, ...}.
import { deBase64, paraBase64 } from './pcm.js';

/** Na primeira vez o celular prepara o pensamento por quase um minuto; depois, oito segundos. */
const PRAZO_MS = { acordar: 120000, ouvir: 15000, falar: 30000, pensar: 90000 };

/** @param {{nativo?: object, relogio?: {setTimeout: Function, clearTimeout: Function}}} [pecas] */
export function criarCabeca({ nativo = globalThis.KolbiNativo, relogio = globalThis } = {}) {
  if (typeof nativo?.cabeca !== 'function') return null;
  const pedidos = new Map();
  let n = 0;
  let situacao = {}; // { tem: ouve e fala, pensa, acordada, baixando: por cento }
  const mandar = (fazer, dados = {}) => nativo.cabeca(JSON.stringify({ fazer, ...dados }));

  function acabar(id, como, com) {
    const p = pedidos.get(id);
    if (!p) return;
    pedidos.delete(id);
    relogio.clearTimeout(p.prazo);
    p[como](com);
  }

  function pedir(fazer, dados, aoPedaco = () => {}) {
    const id = ++n;
    return new Promise((ok, erro) => {
      pedidos.set(id, { fazer, ok, erro, aoPedaco, prazo: relogio.setTimeout(() => acabar(id, 'erro', new Error('demorou')), PRAZO_MS[fazer]) });
      mandar(fazer, { id, ...dados });
    });
  }

  mandar('situacao'); // a resposta vem como fato

  return {
    /** O ouvido e a voz já estão guardados neste celular? O pensamento, que é grande, chega por último. */
    tem: () => situacao.tem === true,
    situacao: () => ({ ...situacao }),
    /** Pronto para ouvir e falar; o pensamento termina de acordar logo depois. */
    acordar: () => pedir('acordar', {}),
    dormir: () => mandar('dormir'),
    /** @param {Int16Array} som 16 kHz @returns {Promise<string>} */
    ouvir: (som) => pedir('ouvir', { som: paraBase64(som) }),
    /** @param {string} texto sem número em dígito @param {(som: Int16Array, taxa: number) => void} aoSom */
    falar: (texto, aoSom) => pedir('falar', { texto }, ({ som, taxa }) => { if (som) aoSom(deBase64(som), taxa); }),
    /** O pensamento lembra das perguntas anteriores enquanto `sistema` for o mesmo. @param {(pedaco: string) => void} aoPedaco */
    pensar: ({ sistema, pergunta }, aoPedaco) => pedir('pensar', { sistema, pergunta }, ({ pedaco }) => { if (pedaco) aoPedaco(pedaco); }),
    /** Larga o que estava pensando e dizendo; o que está ouvindo continua. */
    calar() {
      for (const [id, p] of [...pedidos]) if (['pensar', 'falar'].includes(p.fazer)) acabar(id, 'erro', new Error('calado'));
      mandar('calar');
    },
    /** Fato vindo do celular. */
    receber(fato) {
      if (fato.situacao) situacao = fato.situacao;
      if (fato.caiu) { for (const id of [...pedidos.keys()]) acabar(id, 'erro', new Error('caiu')); return; }
      if (fato.erro) acabar(fato.id, 'erro', new Error(fato.erro));
      else if (fato.fim) acabar(fato.id, 'ok', fato.texto ?? '');
      else pedidos.get(fato.id)?.aoPedaco(fato);
    },
  };
}
