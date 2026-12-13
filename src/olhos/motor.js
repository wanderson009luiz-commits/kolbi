// Motor de animação dos olhos. Tudo depende do tempo decorrido (ms), nunca de contagem de quadros.
// Tipos (NomeExpressao, Parametros, Quadro): ver o contexto global do projeto.
import { EXPRESSOES } from './expressoes.js';
import { interpolar, suavizar } from './forma.js';

export const PISCAR = { minMs: 2500, maxMs: 6000, duracaoMs: 150 };
export const OLHADELA = {
  minMs: 6000, maxMs: 14000, duracaoMinMs: 800, duracaoMaxMs: 2000, alcanceX: 0.7, alcanceY: 0.4,
};
export const DERIVA = { ampX: 12, ampY: 8, periodoXMs: 97000, periodoYMs: 131000 };
export const TRANSICAO_MS = 220;

const PISCADA_FECHA_MS = 60;
const PISCADA_ABRE_MS = 90;
const OLHADELA_RAMPA_MS = 150;

const limitar = (v, min, max) => Math.min(max, Math.max(min, v));

/**
 * @param {{agora?: () => number, aleatorio?: () => number, parado?: boolean}} opcoes
 */
export function criarMotor({
  agora = () => performance.now(),
  aleatorio = Math.random,
  parado = false,
} = {}) {
  const criacao = agora();
  const intervalo = (min, max) => min + aleatorio() * (max - min);

  let nome = 'neutro';
  let de = EXPRESSOES.neutro;
  let inicioTransicao = criacao;
  let duracaoTransicao = 0;
  let entrada = criacao; // quando entrou na expressão atual (para o clarão)
  let nivel = 0;

  let proximaPiscada = criacao + intervalo(PISCAR.minMs, PISCAR.maxMs);
  let inicioPiscada = -Infinity;

  let proximaOlhadela = criacao + intervalo(OLHADELA.minMs, OLHADELA.maxMs);
  let olhadela = null; // { x, y, inicio, fim }
  let olharManual = null; // { x, y }

  function params(t) {
    const para = EXPRESSOES[nome];
    const p = duracaoTransicao > 0 ? limitar((t - inicioTransicao) / duracaoTransicao, 0, 1) : 1;
    return interpolar(de, para, suavizar(p));
  }

  function piscada(t) {
    if (parado || !EXPRESSOES[nome].pisca) return 0;
    if (t >= proximaPiscada && t - inicioPiscada >= PISCAR.duracaoMs) {
      inicioPiscada = t;
      proximaPiscada = t + intervalo(PISCAR.minMs, PISCAR.maxMs);
    }
    const dt = t - inicioPiscada;
    if (dt < 0 || dt >= PISCAR.duracaoMs) return 0;
    return dt < PISCADA_FECHA_MS ? dt / PISCADA_FECHA_MS : 1 - (dt - PISCADA_FECHA_MS) / PISCADA_ABRE_MS;
  }

  function olhar(t) {
    if (olharManual) { olhadela = null; return olharManual; }
    if (parado || nome !== 'neutro') { olhadela = null; return { x: 0, y: 0 }; }
    if (!olhadela && t >= proximaOlhadela) {
      olhadela = {
        x: (aleatorio() * 2 - 1) * OLHADELA.alcanceX,
        y: (aleatorio() * 2 - 1) * OLHADELA.alcanceY,
        inicio: t,
        fim: t + intervalo(OLHADELA.duracaoMinMs, OLHADELA.duracaoMaxMs),
      };
    }
    if (!olhadela) return { x: 0, y: 0 };
    if (t >= olhadela.fim) {
      proximaOlhadela = t + intervalo(OLHADELA.minMs, OLHADELA.maxMs);
      olhadela = null;
      return { x: 0, y: 0 };
    }
    const entra = limitar((t - olhadela.inicio) / OLHADELA_RAMPA_MS, 0, 1);
    const sai = limitar((olhadela.fim - t) / OLHADELA_RAMPA_MS, 0, 1);
    const f = suavizar(Math.min(entra, sai));
    return { x: olhadela.x * f, y: olhadela.y * f };
  }

  return {
    definirExpressao(novo, transicaoMs = TRANSICAO_MS) {
      if (!Object.hasOwn(EXPRESSOES, novo)) throw new Error(`Expressão desconhecida: ${novo}`);
      if (novo === nome) return;
      const t = agora();
      de = params(t);
      nome = novo;
      inicioTransicao = t;
      duracaoTransicao = parado ? 0 : transicaoMs;
      entrada = t;
    },
    definirNivel(n) {
      nivel = n > 0 ? Math.min(1, n) : 0;
    },
    definirOlhar(x, y) {
      olharManual = x === 0 && y === 0 ? null : { x, y };
    },
    expressaoAtual() {
      return nome;
    },
    quadro() {
      const t = agora();
      const p = params(t);
      const o = olhar(t);
      const ms = t - criacao;
      const flash = EXPRESSOES[nome].flash;
      return {
        params: p,
        piscada: piscada(t),
        olharX: o.x,
        olharY: o.y,
        deriva: parado
          ? { x: 0, y: 0 }
          : {
            x: DERIVA.ampX * Math.sin((2 * Math.PI * ms) / DERIVA.periodoXMs),
            y: DERIVA.ampY * Math.sin((2 * Math.PI * ms) / DERIVA.periodoYMs),
          },
        nivel,
        flashAtivo: flash !== null && t - entrada < flash.ms,
      };
    },
  };
}
