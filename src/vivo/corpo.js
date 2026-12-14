// O corpo do Kolbi no celular: olha para quem está na frente, sente sacudida, escuro, tomada, fome e calor.
// Só existe no app, que entrega o objeto KolbiNativo. Da câmera só chega a posição do rosto, nunca a imagem.

const SEM_ROSTO_MS = 1500;
const SUAVE_MS = 160; // os olhos escorregam até o rosto, não pulam
const ALCANCE = { x: 0.8, y: 0.45 };
export const SOZINHO_MS = 60 * 1000; // depois disso sem ver ninguém, quem chega ganha um sorriso
const SENTIR_MS = 2000;
const ESCURO_LUX = 4;
const CLARO_LUX = 12;
export const ESCURO_MS = 3 * 60 * 1000;
const BRILHO_NO_ESCURO = 0.03;
const FOME_POR_CENTO = 15;
const QUENTE_C = 44;
export const LEMBRAR_MS = 10 * 60 * 1000;
const SACUDIDA = 14; // m/s², sem a gravidade
const BALANCOS = 3; // dentro de 700 ms
const DE_NOVO_MS = 20 * 1000;
const CAMERA_LIVRE_MS = 350;

const limitar = (v, m) => Math.min(m, Math.max(-m, v));

/**
 * @param {{nativo: object, reagir: (expressao: string, ms?: number) => void, avisar: (texto: string) => void,
 *   ocupado: () => boolean, aoChegar?: () => void, janela?: EventTarget, agora?: () => number}} pecas
 *   `ocupado`: está conversando. `aoChegar`: apareceu alguém depois de um tempo sozinho
 */
export function criarCorpo({ nativo, reagir, avisar, ocupado, aoChegar = () => {}, janela = globalThis.window, agora = () => performance.now() }) {
  let alvo = { x: 0, y: 0 };
  let olho = { x: 0, y: 0 };
  let vistoEm = -Infinity;
  let quadroEm = agora();
  let sentiuEm = -Infinity;
  let escuroDesde = null;
  let apagado = false;
  let naTomada = null;
  let balancos = [];
  let sacudidoEm = -Infinity;
  const lembrou = { fome: -Infinity, calor: -Infinity };

  const receber = {
    rosto({ x, y, tamanho }) {
      if (!(tamanho > 0)) return;
      const t = agora();
      if (t - vistoEm > SOZINHO_MS && !ocupado()) { reagir('feliz', 1500); aoChegar(); }
      vistoEm = t;
      alvo = { x: limitar(x * ALCANCE.x, ALCANCE.x), y: limitar(y * ALCANCE.y, ALCANCE.y) };
    },
    atualizacao({ resultado }) { avisar(`App do celular: ${resultado}.`); },
  };

  function lembrar(qual, texto, t) {
    if (t - lembrou[qual] < LEMBRAR_MS) return;
    lembrou[qual] = t;
    avisar(texto);
  }

  function sentirLuz(t) {
    const lux = nativo.luz();
    if (lux < 0) return; // o sensor ainda não falou
    if (lux > CLARO_LUX || (lux >= ESCURO_LUX && !apagado)) escuroDesde = null;
    else escuroDesde ??= t;
    const apagar = escuroDesde !== null && t - escuroDesde >= ESCURO_MS && t - vistoEm >= SOZINHO_MS && !ocupado();
    if (apagar === apagado) return;
    apagado = apagar;
    nativo.brilho(apagado ? BRILHO_NO_ESCURO : -1);
  }

  function sentirEnergia(t) {
    const { por_cento: carga, carregando, temperatura_c: calor } = JSON.parse(nativo.bateria());
    if (naTomada !== null && carregando !== naTomada && !ocupado()) reagir(carregando ? 'feliz' : 'curioso');
    naTomada = carregando;
    if (!carregando && carga <= FOME_POR_CENTO) lembrar('fome', `Estou com fome: ${carga}% de bateria. Me põe na tomada?`, t);
    if (calor >= QUENTE_C) lembrar('calor', `Estou quente: ${Math.round(calor)} graus. Me tira do sol?`, t);
  }

  janela.addEventListener('devicemotion', (e) => {
    const a = e.acceleration;
    if (a?.x == null || Math.hypot(a.x, a.y, a.z) < SACUDIDA) return;
    const t = agora();
    balancos = [...balancos.filter((b) => t - b < 700), t];
    if (balancos.length < BALANCOS || t - sacudidoEm < 2500) return;
    reagir(t - sacudidoEm < DE_NOVO_MS ? 'parafusadeira' : 'susto', 2000); // de novo? aí ele se irrita
    nativo.vibrar(80);
    sacudidoEm = t;
    balancos = [];
  });

  nativo.rosto(true);

  return {
    /** Fato vindo do celular: {tipo, ...}. */
    receber(fato) { if (Object.hasOwn(receber, fato?.tipo)) receber[fato.tipo](fato); },
    atualizar() {
      const t = agora();
      if (t - sentiuEm < SENTIR_MS) return;
      sentiuEm = t;
      sentirLuz(t);
      sentirEnergia(t);
    },
    /** Para onde olhar, ou null para os olhos passearem sozinhos. */
    olhar() {
      const t = agora();
      const ve = t - vistoEm < SEM_ROSTO_MS;
      const puxa = 1 - Math.exp(-(t - quadroEm) / SUAVE_MS);
      quadroEm = t;
      const ate = ve ? alvo : { x: 0, y: 0 };
      olho = { x: olho.x + (ate.x - olho.x) * puxa, y: olho.y + (ate.y - olho.y) * puxa };
      return ve || Math.hypot(olho.x, olho.y) > 0.02 ? olho : null;
    },
    /** Tem alguém de cara para ele agora: falar assim já é falar com ele. */
    deFrente: () => agora() - vistoEm < SEM_ROSTO_MS,
    acompanhado: () => agora() - vistoEm < SOZINHO_MS,
    noEscuro: () => apagado,
    /** A câmera só atende um de cada vez: o seguidor de rosto sai para a foto e depois volta. */
    comCameraLivre: (tirar) => async (opcoes) => {
      nativo.rosto(false);
      await new Promise((ok) => { setTimeout(ok, CAMERA_LIVRE_MS); });
      try { return await tirar(opcoes); } finally { nativo.rosto(true); }
    },
  };
}
