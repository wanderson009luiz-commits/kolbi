// Reconhecimento de voz do navegador, uma frase por vez.

const VAZIOS = new Set(['network', 'no-speech', 'aborted', 'audio-capture']);
const BLOQUEADOS = new Set(['not-allowed', 'service-not-allowed']);

/**
 * @param {{lang?: string, Construtor?: Function|null, aoErro?: (codigo: string) => void}} [opcoes]
 *   aoErro recebe o código do erro quando ele vira vazio (ex.: 'network', sem internet)
 * @returns {Promise<string>} a primeira alternativa, ou '' quando não deu para ouvir
 */
export function reconhecer({ lang = 'pt-BR', Construtor, aoErro } = {}) {
  const Reconhecedor = Construtor === undefined
    ? (globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition)
    : Construtor;
  if (!Reconhecedor) return Promise.reject(new Error('sem-suporte'));

  return new Promise((resolve, reject) => {
    const r = new Reconhecedor();
    r.lang = lang;
    r.interimResults = false;
    r.maxAlternatives = 1;
    let acabou = false;
    const fim = (acao, valor, codigo) => {
      if (acabou) return;
      acabou = true;
      if (codigo) aoErro?.(codigo);
      acao(valor);
    };
    r.onresult = (e) => fim(resolve, e.results?.[0]?.[0]?.transcript ?? '');
    r.onerror = (e) => {
      if (BLOQUEADOS.has(e.error)) fim(reject, new Error('microfone-bloqueado'));
      else if (VAZIOS.has(e.error)) fim(resolve, '', e.error);
      else fim(reject, new Error(e.error));
    };
    r.onend = () => fim(resolve, '');
    r.start();
  });
}
