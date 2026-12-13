// Voz do Kolbi: fala com a síntese do aparelho, aguda e um pouco mais rápida. Nunca rejeita.

/** Letras isoladas e unidades como a oficina fala; o texto da tela não passa por aqui. */
export function paraFala(texto) {
  return String(texto)
    .replace(/\b(\d{1,2})W-(\d{2})\b/g, '$1 W $2') // 0W-20
    .replace(/\b(\d{3})\.(\d{1,2})\b/g, '$1 ponto $2') // 229.71, 229.5
    .replace(/(\d+(?:,\d+)?)\s?L\b/g, (_, n) => {
      const inteiro = n.replace(/,0+$/, '');
      return `${inteiro} ${inteiro === '1' ? 'litro' : 'litros'}`;
    })
    .replace(/(\d+(?:,\d+)?)\s?Nm\b/g, '$1 newton-metro')
    .replace(/(\d+(?:,\d+)?)\s?%/g, '$1 por cento')
    .replace(/(?<![\p{L}\d])([A-Z]{1,3})(?=\d)/gu, '$1 ') // W206, GLA200
    .replace(/(?<![\p{L}\d])[A-Z]{2,3}(?![\p{L}\d])/gu, (sigla) => [...sigla].join(' ')); // GLA, MB, OM, EQ
}

/** Nível da boca (0 a 1) enquanto fala: duas ondas somadas, só para a boca mexer. */
export function nivelDaFala(ms) {
  return 0.5 + 0.3 * Math.sin((2 * Math.PI * ms) / 310) + 0.15 * Math.sin((2 * Math.PI * ms) / 137);
}

/** Tempo máximo esperando o fim da fala; alguns aparelhos nunca avisam. Número sai por extenso: cada dígito vale 9 letras. */
export const limiteDaFala = (dito) => {
  const digitos = (dito.match(/\d/g) ?? []).length;
  return Math.min(30000, Math.max(2500, 110 * (dito.length + 8 * digitos)));
};

/** Prazo para a voz começar a falar (`onstart`): no Android ela só liga no primeiro uso. O prazo do fim conta depois disso. */
export const COMECAR_MS = 8000;

const EH_PORTUGUES = /^pt[-_]br$/i;

/**
 * @param {{sintese?: SpeechSynthesis|null, Fala?: typeof SpeechSynthesisUtterance, relogio?: {setTimeout: Function, clearTimeout: Function},
 *   lang?: string, tom?: number, velocidade?: number}} [opcoes]
 */
export function criarVoz({
  sintese = globalThis.speechSynthesis, Fala = globalThis.SpeechSynthesisUtterance,
  relogio = globalThis, lang = 'pt-BR', tom = 1.4, velocidade = 1.05,
} = {}) {
  let atual = null; // {encerrar(resultado)}
  try { sintese?.getVoices?.(); } catch { /* sem lista */ } // no Android a lista só carrega depois do primeiro pedido

  // No Chrome do Android a lista de vozes chega tarde: lê na hora de falar.
  function escolherVoz() {
    let vozes = [];
    try { vozes = [...(sintese.getVoices?.() ?? [])]; } catch { /* sem lista */ }
    const portuguesas = vozes.filter((v) => EH_PORTUGUES.test(v.lang ?? ''));
    return portuguesas.find((v) => v.localService) ?? portuguesas[0];
  }

  const disponivel = () => Boolean(sintese && Fala && typeof sintese.speak === 'function');
  const cancelar = () => { try { sintese.cancel(); } catch { /* nada falando */ } };

  function falar(texto) {
    atual?.encerrar('cortado');
    if (!disponivel()) return Promise.resolve('sem-voz');
    const original = String(texto ?? '');
    const dito = paraFala(original);
    if (!dito.trim()) return Promise.resolve('fim');

    return new Promise((resolver) => {
      let timer = null;
      let enunciado = null;
      const controle = {
        encerrar(resultado, cancelarSintese = true) {
          if (atual !== controle) return;
          atual = null;
          relogio.clearTimeout(timer);
          if (enunciado) enunciado.onend = enunciado.onerror = enunciado.onstart = null;
          if (cancelarSintese) cancelar();
          resolver(resultado);
        },
      };
      atual = controle;
      try {
        enunciado = new Fala(dito);
        enunciado.lang = lang;
        enunciado.pitch = tom;
        enunciado.rate = velocidade;
        const voz = escolherVoz();
        if (voz) enunciado.voice = voz;
        enunciado.onend = () => controle.encerrar('fim', false);
        enunciado.onerror = () => controle.encerrar('sem-voz', false);
        enunciado.onstart = () => {
          relogio.clearTimeout(timer);
          timer = relogio.setTimeout(() => controle.encerrar('fim'), limiteDaFala(dito));
        };
        timer = relogio.setTimeout(() => controle.encerrar('sem-voz'), COMECAR_MS);
        sintese.speak(enunciado);
      } catch {
        controle.encerrar('sem-voz');
      }
    });
  }

  return {
    falar,
    calar() { atual?.encerrar('cortado'); },
    falando: () => atual !== null,
    disponivel,
    /** Para o painel: o que o aparelho tem para falar. */
    situacao: () => (!disponivel() ? 'nenhuma' : escolherVoz() ? 'português' : 'sem português'),
  };
}
