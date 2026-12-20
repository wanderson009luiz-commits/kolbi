// A cabeça de reserva: ouvido, pensamento e voz que moram no celular e funcionam sem internet. Só existe no app.
// Os pedidos vão por KolbiNativo.cabeca(texto); as respostas voltam aos pedaços, como fatos {tipo: 'cabeca', id, ...}.
import { deBase64, paraBase64 } from './pcm.js';

/** Na primeira vez o celular prepara o pensamento por quase um minuto; depois, oito segundos. */
const PRAZO_MS = { acordar: 120000, ouvir: 15000, falar: 30000, pensar: 90000 };
const CURTA = 40; // letras: "Opa!" só é feita uma vez; depois sai da memória, na hora
const GUARDADAS = 40;

/** @param {{nativo?: object, frases?: string[], relogio?: {setTimeout: Function, clearTimeout: Function}}} [pecas] `frases`: as que ele diz toda hora, feitas assim que acorda */
export function criarCabeca({ nativo = globalThis.KolbiNativo, frases = [], relogio = globalThis } = {}) {
  if (typeof nativo?.cabeca !== 'function') return null;
  const pedidos = new Map();
  const prontas = new Map(); // frase curta -> o som dela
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

  function falar(texto, aoSom) {
    const guardada = prontas.get(texto);
    if (guardada) { guardada.forEach(([som, taxa]) => aoSom(som, taxa)); return Promise.resolve(''); }
    const feita = [];
    return pedir('falar', { texto }, ({ som, taxa }) => {
      if (!som) return;
      feita.push([deBase64(som), taxa]);
      aoSom(...feita.at(-1));
    }).then((r) => {
      if (texto.length > CURTA || feita.length === 0) return r;
      prontas.set(texto, feita);
      if (prontas.size > GUARDADAS) prontas.delete(prontas.keys().next().value);
      return r;
    });
  }
  async function aquecer() {
    for (const f of frases) {
      if (pedidos.size > 0) return; // estão falando com ele: a vez é da conversa
      if (!prontas.has(f)) await falar(f, () => {}).catch(() => {});
    }
  }

  mandar('situacao'); // a resposta vem como fato

  return {
    /** O ouvido e a voz já estão guardados neste celular? O pensamento, que é grande, chega por último. */
    tem: () => situacao.tem === true,
    situacao: () => ({ ...situacao }),
    /** Pronto para ouvir e falar; o pensamento termina de acordar logo depois. */
    acordar: () => pedir('acordar', {}).then((r) => { aquecer(); return r; }),
    dormir: () => mandar('dormir'),
    /** @param {Int16Array} som 16 kHz @returns {Promise<string>} */
    ouvir: (som) => pedir('ouvir', { som: paraBase64(som) }),
    /** @param {string} texto sem número em dígito @param {(som: Int16Array, taxa: number) => void} aoSom */
    falar,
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
