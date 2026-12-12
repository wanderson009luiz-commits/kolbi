// Guarda os resultados do teste no IndexedDB do aparelho. O banco só abre quando uma função é chamada.
import { paraBase64 } from './wav.js';

const NOME_BANCO = 'kolbi-teste-voz';
const LOJA = 'resultados';

function abrir() {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open(NOME_BANCO, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(LOJA);
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

async function usar(modoLoja, fazer) {
  const banco = await abrir();
  try {
    return await new Promise((resolve, reject) => {
      const tx = banco.transaction(LOJA, modoLoja);
      const pedido = fazer(tx.objectStore(LOJA));
      tx.oncomplete = () => resolve(pedido.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    banco.close();
  }
}

/** Repetir a frase (mesmo modo, microfone e id) sobrescreve.
 * @param {object} r Resultado @returns {Promise<void>} */
export async function salvarResultado(r) {
  await usar('readwrite', (loja) => loja.put(r, `${r.modo}|${r.mic}|${r.id}`));
}

/** @returns {Promise<object[]>} */
export function listarResultados() {
  return usar('readonly', (loja) => loja.getAll());
}

/** @returns {Promise<void>} */
export async function limparResultados() {
  await usar('readwrite', (loja) => loja.clear());
}

/** @param {object[]} resultados
 * @returns {{versao: 1, criadoEm: string, resultados: object[]}} */
export function montarExport(resultados) {
  return {
    versao: 1,
    criadoEm: new Date().toISOString(),
    resultados: resultados.map(({ id, texto, termos, modo, mic, micRotulo, transcricao, wav, quando }) => ({
      id, texto, termos, modo, mic, micRotulo, transcricao,
      wavBase64: wav ? paraBase64(wav) : null,
      quando,
    })),
  };
}
