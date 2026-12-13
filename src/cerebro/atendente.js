// Atendente do Kolbi: liga ouvir, entender, responder, cartão, legenda e olhos.
// Cada escuta ou fala nasce num ciclo numerado; tudo que volta de um ciclo velho (um toque cortou no meio) é ignorado.
import { limpar } from '../cabeca/papo.js';
import { limiteDaFala, nivelDaFala } from '../voz/falar.js';

export const PAUSA_MS = 200; // entre o fim de uma fala e o microfone: ele não pode ouvir o fim de frase
export const PENSAR_MS = 400;
const LEGENDA_AVISO_MS = 6000;
const LEGENDA_CAMINHO_MS = 15000;
const LEGENDA_MAXIMA_MS = 20000;
const OLHAR_CARTAO = 0.6;

const TEXTOS = {
  saudacao: 'Oi! Eu sou o Kolbi. Qual é o carro?',
  naoOuvi: 'Não ouvi. Toque em mim e fale mais perto.',
  toquePraFalar: 'Toque em mim para falar.',
  ouvindo: 'Pode falar…',
  caminho: 'Chrome → ⋮ → Configurações → Configurações do site → Microfone → liberar o Kolbi',
};
const FALAS_DE_ERRO = {
  'sem-internet': 'Estou sem internet. Sem ela eu não escuto.',
  'sem-suporte': 'Esse navegador não escuta. Me abre no Chrome.',
  'sem-microfone': 'Não achei o microfone.',
  erro: 'Deu um erro aqui. Tenta de novo.',
  bloqueado: 'Preciso do microfone. Libera ele pra mim.',
};

/**
 * @param {{ouvido: {ouvir: Function, cancelar(): void}, voz: {falar(t: string): Promise<string>, calar(): void, falando(): boolean},
 *   conversa: {entender(a: string[]): import('../tipos.js').Resposta}, humor: {mostrar(n: string, ms?: number): void},
 *   motor: {definirNivel(n: number): void, definirOlhar(x: number, y: number): void},
 *   cartao: {mostrar(c: object): void, esconder(): void, renovar(): void, visivel(): boolean},
 *   legenda: {mostrar(t: string, o?: {ms?: number}): void, esconder(): void},
 *   agora?: () => number, relogio?: {setTimeout: Function, clearTimeout: Function}}} pecas
 * @returns {{acordar(): Promise<void>, tocar(): void, parar(): void, atualizar(): void,
 *   estado(): 'parado'|'ouvindo'|'pensando'|'falando', ultimo(): {ouvi: string, motivo: string}}}
 */
export function criarAtendente({ ouvido, voz, conversa, humor, motor, cartao, legenda, agora = () => performance.now(), relogio = globalThis }) {
  let estado = 'parado';
  let ciclo = 0;
  let ultimo = { ouvi: '', motivo: '' };
  let inicioFala = 0;
  let bocaMexendo = false;
  const esperas = new Set();

  /** Espera `ms`; resolve true se o ciclo `meu` ainda é o atual, false se foi cortado. */
  function esperar(ms, meu) {
    return new Promise((resolver) => {
      const sair = (ok) => { relogio.clearTimeout(timer); esperas.delete(sair); resolver(ok); };
      const timer = relogio.setTimeout(() => sair(meu === ciclo), ms);
      esperas.add(sair);
    });
  }

  /** Corta tudo o que está em andamento; o que voltar de ciclos antigos vai ser ignorado. */
  function cortar() {
    ciclo++;
    for (const sair of [...esperas]) sair(false);
    ouvido.cancelar();
    voz.calar();
  }

  /** Erro inesperado: se o ciclo ainda é o atual, volta a parado e aos olhos neutros (nunca presos em pensando). */
  function falhou(meu) {
    if (meu !== ciclo) return;
    estado = 'parado';
    try { humor.mostrar('neutro'); } catch { /* o humor também falhou: nada mais a fazer */ }
  }

  /** Roda a promessa sem esperar; o ciclo é o que estava valendo quando ela nasceu. */
  const solto = (promessa) => { const meu = ciclo; promessa.catch(() => falhou(meu)); };

  /** A primeira chamada a voz.falar acontece já aqui, sem await antes: o Chrome só libera a voz dentro de um gesto. */
  async function dizer(texto, meu, { manterLegenda = false } = {}) {
    estado = 'falando';
    inicioFala = agora();
    const resultado = await voz.falar(texto).catch(() => 'sem-voz');
    if (meu !== ciclo) return false;
    if (resultado === 'sem-voz') {
      const ms = Math.min(LEGENDA_MAXIMA_MS, limiteDaFala(texto));
      if (!manterLegenda) legenda.mostrar(texto, { ms });
      return esperar(ms, meu); // dá o tempo de ler antes de seguir
    }
    return true;
  }

  async function escutar(peloKolbi, comPausa) {
    const meu = ++ciclo;
    estado = 'ouvindo';
    humor.mostrar('ouvindo', Infinity);
    if (comPausa && !(await esperar(PAUSA_MS, meu))) return;
    const escuta = await ouvido.ouvir({
      aoComecar: () => { if (meu === ciclo) legenda.mostrar(TEXTOS.ouvindo, { ms: Infinity }); },
      aoParcial: (texto) => { if (meu === ciclo) legenda.mostrar(limpar(texto), { ms: Infinity }); },
    }).catch(() => ({ ok: false, motivo: 'erro' }));
    if (meu !== ciclo) return;
    if (escuta.ok) await responder(escuta.alternativas, meu);
    else await semEscuta(escuta.motivo, meu, peloKolbi);
  }

  async function responder(alternativas, meu) {
    estado = 'pensando';
    humor.mostrar('pensando', Infinity);
    let resposta;
    try { resposta = conversa.entender(alternativas); } catch { return semEscuta('erro', meu, false); }
    const ouvi = limpar(resposta.ouvi || alternativas[0] || '');
    ultimo = { ouvi, motivo: 'ok' };
    legenda.mostrar(ouvi);
    if (!(await esperar(PENSAR_MS, meu))) return;
    if (resposta.cartao) {
      cartao.mostrar(resposta.cartao);
      legenda.esconder();
    } else {
      cartao.esconder();
      legenda.mostrar(resposta.fala, { ms: Math.min(LEGENDA_MAXIMA_MS, limiteDaFala(resposta.fala)) });
    }
    humor.mostrar('falando', Infinity);
    if (!(await dizer(resposta.fala, meu))) return;
    cartao.renovar(); // os 20 s do cartão contam do fim da fala
    if (resposta.perguntar) { solto(escutar(true, true)); return; } // a expressão da resposta tocaria bipe com o microfone aberto
    estado = 'parado';
    humor.mostrar(resposta.expressao);
    legenda.mostrar(TEXTOS.toquePraFalar, { ms: LEGENDA_AVISO_MS }); // o microfone fechou: o mecânico precisa saber que é pelo toque
  }

  async function semEscuta(motivo, meu, peloKolbi) {
    ultimo = { ouvi: '', motivo };
    if (motivo === 'cancelado') { estado = 'parado'; humor.mostrar('neutro'); legenda.esconder(); return; }
    if (motivo === 'vazio') {
      estado = 'parado';
      if (peloKolbi) { humor.mostrar('neutro'); legenda.mostrar(TEXTOS.toquePraFalar, { ms: LEGENDA_AVISO_MS }); }
      else { humor.mostrar('curioso'); legenda.mostrar(TEXTOS.naoOuvi, { ms: LEGENDA_AVISO_MS }); }
      return;
    }
    cartao.esconder(); // o cartão velho não responde a uma pergunta que não chegou
    const fala = FALAS_DE_ERRO[motivo] ?? FALAS_DE_ERRO.erro;
    const bloqueado = motivo === 'bloqueado';
    humor.mostrar('falando', Infinity);
    if (bloqueado) legenda.mostrar(TEXTOS.caminho, { ms: LEGENDA_CAMINHO_MS });
    else legenda.mostrar(fala, { ms: Math.min(LEGENDA_MAXIMA_MS, limiteDaFala(fala)) });
    if (!(await dizer(fala, meu, { manterLegenda: bloqueado }))) return;
    estado = 'parado';
    humor.mostrar('neutro');
  }

  return {
    /** Chamado dentro do toque: nada de await antes da primeira fala. */
    async acordar() {
      if (estado !== 'parado') return;
      const meu = ++ciclo;
      try {
        humor.mostrar('feliz', Infinity);
        if (!(await dizer(TEXTOS.saudacao, meu))) return;
        solto(escutar(true, true));
      } catch { falhou(meu); } // quem chama acordar() não precisa tratar rejeição
    },

    tocar() {
      if (estado === 'pensando') return;
      if (estado === 'ouvindo') {
        cortar();
        legenda.esconder();
        estado = 'parado';
        humor.mostrar('neutro');
        return;
      }
      if (estado === 'falando') {
        cortar();
        legenda.esconder();
        solto(escutar(false, true));
        return;
      }
      solto(escutar(false, false));
    },

    parar() {
      const estava = estado;
      cortar();
      motor.definirNivel(0);
      bocaMexendo = false;
      estado = 'parado';
      if (estava !== 'parado') { legenda.esconder(); humor.mostrar('neutro'); }
    },

    /** A cada quadro, antes de desenhar. */
    atualizar() {
      if (voz.falando()) {
        motor.definirNivel(nivelDaFala(agora() - inicioFala));
        bocaMexendo = true;
      } else if (bocaMexendo) {
        motor.definirNivel(0);
        bocaMexendo = false;
      }
      if (cartao.visivel()) motor.definirOlhar(OLHAR_CARTAO, 0);
      else motor.definirOlhar(0, 0);
    },

    estado: () => estado,
    ultimo: () => ({ ...ultimo }),
  };
}
