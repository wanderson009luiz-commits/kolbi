export const coletarErros = (page) => {
  const erros = [];
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  page.on('pageerror', (e) => erros.push(e.message));
  return erros;
};

/**
 * Troca, antes do goto, o reconhecimento e a síntese de voz do Chromium por falsos que se comportam como o Chrome do Android:
 * `onstart`, `onresult` (parcial e final, o final pode vir mais de uma vez) e `onend`.
 * `semSintese`: o aparelho não tem `speechSynthesis`. `semReconhecimento`: sem `SpeechRecognition`.
 * `vozes`: idiomas das vozes que `getVoices()` devolve.
 * @param {import('@playwright/test').Page} page
 */
export const instalarVoz = (page, { semSintese = false, semReconhecimento = false, vozes = ['pt-BR'] } = {}) => page.addInitScript(({ semSintese, semReconhecimento, vozes }) => {
  const estado = { falas: [], pendentes: [], segurando: false, escutas: 0, escuta: null, canceladas: 0, falasNoToque: [] };
  window.__voz = estado;
  class Reconhecimento {
    constructor() { this.aberta = false; }
    start() {
      estado.escutas++;
      estado.escuta = this;
      queueMicrotask(() => { this.aberta = true; this.onstart?.(); });
    }
    abort() { this.aberta = false; if (estado.escuta === this) estado.escuta = null; }
    stop() { this.abort(); }
  }
  const Fala = class { constructor(texto) { this.text = texto; } };
  const sintese = {
    getVoices: () => vozes.map((lang) => ({ lang, name: `falsa ${lang}`, localService: true })),
    speak(u) {
      estado.falas.push(u.text);
      // Dentro do gesto, a pilha ainda tem o tratador do clique, em main.js; depois de um await ele já saiu da pilha.
      estado.falasNoToque.push(/src\/main\.js/.test(new Error().stack));
      if (estado.segurando) { estado.pendentes.push(u); return; }
      setTimeout(() => u.onend?.(), 20);
    },
    cancel() { estado.canceladas++; estado.pendentes = []; },
  };
  const definir = (nome, valor) => Object.defineProperty(window, nome, { value: valor, configurable: true, writable: true });
  definir('SpeechRecognition', semReconhecimento ? undefined : Reconhecimento);
  definir('webkitSpeechRecognition', semReconhecimento ? undefined : Reconhecimento);
  definir('SpeechSynthesisUtterance', semSintese ? undefined : Fala);
  Object.defineProperty(window, 'speechSynthesis', { value: semSintese ? undefined : sintese, configurable: true });
}, { semSintese, semReconhecimento, vozes });

/**
 * O mecânico fala: espera o microfone abrir e entrega o parcial, o final (duas vezes, como o Android) e o fim.
 * `texto` é uma frase ou a lista de alternativas do reconhecimento.
 */
export async function dizer(page, texto) {
  await page.waitForFunction(() => window.__voz.escuta?.aberta === true);
  await page.evaluate((alternativas) => {
    const rec = window.__voz.escuta;
    const resultado = (alts, final) => Object.assign(alts.map((transcript) => ({ transcript, confidence: 0.9 })), { isFinal: final });
    rec.onresult?.({ resultIndex: 0, results: [resultado([alternativas[0]], false)] });
    rec.onresult?.({ resultIndex: 0, results: [resultado(alternativas, true)] });
    rec.onresult?.({ resultIndex: 0, results: [resultado(alternativas, true)] });
    rec.onend?.();
    rec.aberta = false;
    window.__voz.escuta = null;
  }, [texto].flat());
}

/** Tudo que o Kolbi mandou falar, na ordem. */
export const falas = (page) => page.evaluate(() => [...window.__voz.falas]);

/** Escuta que termina com erro, como o Chrome: `onerror` e depois `onend`. */
export async function falharEscuta(page, codigo) {
  await page.waitForFunction(() => window.__voz.escuta?.aberta === true);
  await page.evaluate((codigo) => {
    const rec = window.__voz.escuta;
    rec.onerror?.({ error: codigo });
    rec.onend?.();
    rec.aberta = false;
    window.__voz.escuta = null;
  }, codigo);
}

/** A fala em andamento não termina até soltarFala. */
export const segurarFala = (page) => page.evaluate(() => { window.__voz.segurando = true; });
export const soltarFala = (page) => page.evaluate(() => {
  window.__voz.segurando = false;
  for (const u of window.__voz.pendentes.splice(0)) u.onend?.();
});
