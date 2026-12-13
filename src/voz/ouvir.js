// Ouvido do Kolbi: uma escuta por vez pelo reconhecimento de voz do Chrome. Sempre responde, nunca rejeita.

export const MAXIMO_MS = 12000; // sem nenhum resultado depois que o microfone abriu
export const ASSENTAR_MS = 1500; // depois do último resultado, se o navegador não encerrar sozinho
export const SILENCIO_MS = 4000; // depois de um resultado parcial, se nada mais chegar nem o onend
export const TOTAL_MS = 25000; // teto da escuta inteira, mesmo com parciais chegando (rádio ligado)
export const REPETIR_MS = 300; // audio-capture antes do onstart: tenta mais uma vez depois deste prazo
export const PERMISSAO_MS = 60000; // sem o onstart: o pedido de permissão não pode travar para sempre

// O Firefox tem o objeto de reconhecimento, mas não devolve texto: lá o Kolbi manda abrir no Chrome.
const SEM_RECONHECIMENTO = /Firefox|FxiOS/;

const MOTIVOS = {
  network: 'sem-internet',
  'not-allowed': 'bloqueado',
  'service-not-allowed': 'bloqueado',
  'audio-capture': 'sem-microfone',
  'no-speech': 'vazio',
  aborted: 'vazio',
};

/** @param {SpeechRecognitionResult} resultado */
function alternativasDe(resultado) {
  const vistas = [];
  for (let i = 0; i < resultado.length; i++) {
    const texto = String(resultado[i]?.transcript ?? '').trim();
    if (texto && !vistas.includes(texto)) vistas.push(texto);
  }
  return vistas;
}

/**
 * @param {{Construtor?: (new () => any)|null, relogio?: {setTimeout: Function, clearTimeout: Function}, lang?: string, userAgent?: string}} [opcoes]
 *   `Construtor: null` = sem suporte; ausente = o do navegador.
 * @returns {{ouvir(ganchos?: {aoComecar?: () => void, aoParcial?: (texto: string) => void}): Promise<import('../tipos.js').Escuta>,
 *   cancelar(): void, ouvindo(): boolean}}
 */
export function criarOuvido({ Construtor, relogio = globalThis, lang = 'pt-BR', userAgent = globalThis.navigator?.userAgent ?? '' } = {}) {
  let atual = null; // {encerrar(resposta)} da escuta aberta

  const construtor = () => (Construtor !== undefined ? Construtor
    : (globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition ?? null));

  function ouvir({ aoComecar, aoParcial } = {}) {
    atual?.encerrar({ ok: false, motivo: 'cancelado' });
    const Reconhecedor = SEM_RECONHECIMENTO.test(userAgent) ? null : construtor();
    if (!Reconhecedor) return Promise.resolve({ ok: false, motivo: 'sem-suporte' });

    return new Promise((resolver) => {
      let reconhecedor;
      let ultimo = null; // alternativas do último resultado
      let terminou = false;
      let comecou = false;
      let tentativa = 0;
      let tPermissao = null;
      let tMaximo = null;
      let tAssentar = null;
      let tTotal = null;
      let tRepetir = null;

      const parar = () => {
        for (const t of [tPermissao, tMaximo, tAssentar, tTotal, tRepetir]) relogio.clearTimeout(t);
      };
      const soltar = (r) => { if (r) r.onstart = r.onresult = r.onerror = r.onend = null; };
      const abortar = () => { try { reconhecedor?.abort(); } catch { /* já parou */ } };

      function encerrar(resposta, jaParou = false) {
        if (terminou) return;
        terminou = true;
        parar();
        if (atual === controle) atual = null;
        if (reconhecedor) {
          soltar(reconhecedor);
          if (!jaParou) abortar();
        }
        resolver(resposta);
      }
      const controle = { encerrar };
      const comResultado = (motivo) => (ultimo ? { ok: true, alternativas: ultimo } : { ok: false, motivo });

      function abrir() {
        reconhecedor = new Reconhecedor();
        reconhecedor.lang = lang;
        reconhecedor.continuous = false;
        reconhecedor.interimResults = true;
        reconhecedor.maxAlternatives = 5;
        reconhecedor.onstart = () => {
          comecou = true;
          relogio.clearTimeout(tPermissao);
          relogio.clearTimeout(tMaximo);
          tMaximo = relogio.setTimeout(() => encerrar(comResultado('vazio')), MAXIMO_MS);
          tTotal = relogio.setTimeout(() => encerrar(comResultado('vazio')), TOTAL_MS);
          aoComecar?.();
        };
        reconhecedor.onresult = (evento) => {
          const resultados = evento.results;
          const ultimoResultado = resultados[resultados.length - 1];
          if (!ultimoResultado) return;
          const alternativas = alternativasDe(ultimoResultado);
          if (!alternativas.length) return;
          ultimo = alternativas;
          relogio.clearTimeout(tMaximo);
          relogio.clearTimeout(tAssentar);
          // Depois de qualquer resultado sempre resta um prazo: no Android o "final" chega várias vezes
          // e o onend pode nunca vir. Parcial espera mais, para pausa no meio da frase.
          tAssentar = relogio.setTimeout(() => encerrar(comResultado('vazio')), ultimoResultado.isFinal ? ASSENTAR_MS : SILENCIO_MS);
          aoParcial?.(alternativas[0]);
        };
        reconhecedor.onerror = (evento) => {
          if (evento?.error === 'audio-capture' && !comecou && tentativa === 0) { repetir(); return; }
          encerrar(comResultado(MOTIVOS[evento?.error] ?? 'erro'), true);
        };
        reconhecedor.onend = () => encerrar(comResultado('vazio'), true);
        reconhecedor.start();
      }

      /** O microfone falhou antes de abrir: uma segunda tentativa, na mesma promessa. */
      function repetir() {
        tentativa++;
        soltar(reconhecedor);
        tRepetir = relogio.setTimeout(() => {
          if (terminou) return;
          try { abrir(); } catch { encerrar({ ok: false, motivo: 'erro' }); }
        }, REPETIR_MS);
      }

      try {
        atual = controle;
        tPermissao = relogio.setTimeout(() => encerrar({ ok: false, motivo: 'erro' }), PERMISSAO_MS);
        abrir();
      } catch {
        encerrar({ ok: false, motivo: 'erro' });
      }
    });
  }

  return {
    ouvir,
    cancelar() { atual?.encerrar({ ok: false, motivo: 'cancelado' }); },
    ouvindo: () => atual !== null,
  };
}
