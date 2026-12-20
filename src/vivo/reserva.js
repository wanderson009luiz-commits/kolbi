// Internet primeiro, sempre. Caiu, ou o servidor não respondeu? A cabeça que mora no celular assume a conversa
// e devolve a vez assim que a linha volta.

const ESPERAR_MS = 6000; // o servidor não respondeu até aqui: responde do celular
const RUIM_MS = 60 * 1000; // linha que falhou: um minuto sem insistir
const DESCANSAR_MS = 10 * 60 * 1000; // internet firme: a cabeça do celular solta a memória
const SEM_APROVACAO = ['desconhecido', 'esperando', 'revogado'];
const LOCAL = { local: true, modelo: 'local' };

/**
 * @param {{servidor: {passe(): Promise<object>, encherBolso(): Promise<object>}, cabeca: object|null, conectado?: () => boolean,
 *   aoCair?: () => void, aoVoltar?: () => void, agora?: () => number, relogio?: {setTimeout: Function, clearTimeout: Function}}} pecas
 */
export function criarReserva({ servidor, cabeca, conectado = () => navigator.onLine, aoCair = () => {}, aoVoltar = () => {}, agora = Date.now, relogio = globalThis }) {
  let temRede = null; // o que o celular contou; null: ainda não contou
  let ruimAte = 0;
  let descanso = null;
  const boa = () => (temRede ?? conectado()) && agora() >= ruimAte;
  const pode = () => cabeca?.tem() === true;
  const acordar = () => { relogio.clearTimeout(descanso); descanso = null; if (pode()) cabeca.acordar().catch(() => {}); };
  const marcarRuim = () => { ruimAte = agora() + RUIM_MS; };
  const noPrazo = (promessa) => {
    let prazo;
    return Promise.race([promessa, new Promise((_, erro) => { prazo = relogio.setTimeout(() => erro(new Error('demorou')), ESPERAR_MS); })])
      .finally(() => relogio.clearTimeout(prazo));
  };

  return {
    /** O passe da linha, ou `{local: true}` quando quem vai responder é o celular. */
    async passe() {
      if (!pode()) return servidor.passe();
      if (!boa()) return LOCAL;
      const pedido = servidor.encherBolso();
      try {
        await noPrazo(pedido);
        return await servidor.passe();
      } catch (e) {
        if (SEM_APROVACAO.includes(e?.message)) throw e;
        marcarRuim();
        // Só estava lento: quando o passe chega, a conversa volta para a internet.
        if (e?.message === 'demorou') pedido.then(() => { if (temRede !== false) { ruimAte = 0; aoVoltar(); } }, () => {});
        return LOCAL;
      }
    },
    encherBolso: () => (boa() ? servidor.encherBolso() : Promise.resolve(null)),
    /** A linha da internet não abriu. @returns {boolean} true: pode abrir de novo, que agora responde daqui */
    caiu() {
      if (!pode() || !boa()) return false;
      marcarRuim();
      return true;
    },
    /** O celular ganhou ou perdeu a internet. */
    rede(tem) {
      if (tem === temRede) return;
      const antes = temRede ?? true;
      temRede = tem;
      if (!tem) { acordar(); if (antes) aoCair(); return; }
      ruimAte = 0;
      relogio.clearTimeout(descanso);
      descanso = relogio.setTimeout(() => cabeca?.dormir(), DESCANSAR_MS);
      if (!antes) aoVoltar();
    },
    /** A cabeça do celular acabou de ficar pronta para uso. */
    chegou() { if (!boa()) acordar(); },
    boa,
  };
}
