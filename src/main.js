// Página do Kolbi: liga o motor dos olhos ao canvas.
import { criarMotor } from './olhos/motor.js';
import { NOMES_EXPRESSOES } from './olhos/expressoes.js';
import { desenharOlhos } from './olhos/desenho.js';
import { manterTelaLigada, acordar } from './tela/acordar.js';
import { criarHumor } from './cerebro/humor.js';
import { criarBipes } from './som/bipes.js';
import { criarPainel, medidorFps } from './tela/painel.js';
import { VERSAO } from './versao.js';

const busca = new URLSearchParams(location.search);
const motor = criarMotor({ parado: busca.get('parado') === '1' });

/** Criado no toque (som só funciona depois de um gesto); fica null sem Web Audio. */
let bipes = null;

// O humor é o dono de data-expressao: cada mudança passa por aqui.
const humor = criarHumor({
  motor,
  aoMudar: (nome) => {
    document.body.dataset.expressao = nome;
    if (bipes) bipes.tocar(nome);
  },
});

// O Kolbi aparece já na expressão inicial, sem transição: o motor recebe o nome com
// transicaoMs 0 e depois o humor o registra (o motor ignora o nome repetido).
// Nome fora da lista é ignorado (definirExpressao lançaria erro).
const pedida = busca.get('expressao');
const fixa = NOMES_EXPRESSOES.includes(pedida);
const inicial = fixa ? pedida : 'sono';
motor.definirExpressao(inicial, 0);
humor.mostrar(inicial, fixa ? Infinity : undefined);
document.body.dataset.expressao = humor.atual(); // cobre o neutro, que não é mudança

const canvas = document.querySelector('[data-teste="olhos"]');
const ctx = canvas.getContext('2d', { alpha: false });
let largura = 0;
let altura = 0;

/** Resolução interna = tamanho CSS × devicePixelRatio (no máximo 2). */
function ajustarTamanho() {
  const escala = Math.min(window.devicePixelRatio || 1, 2);
  const caixa = canvas.getBoundingClientRect();
  largura = caixa.width;
  altura = caixa.height;
  canvas.width = Math.round(largura * escala);
  canvas.height = Math.round(altura * escala);
  ctx.setTransform(escala, 0, 0, escala, 0, 0);
}

const medidor = medidorFps();

function laco(t) {
  requestAnimationFrame(laco); // pedido antes de desenhar: um erro inesperado não congela o Kolbi
  medidor.registrar(t);
  humor.atualizar();
  desenharOlhos(ctx, largura, altura, motor.quadro(), motor.expressaoAtual());
}

ajustarTamanho();
window.addEventListener('resize', ajustarTamanho);
requestAnimationFrame(laco);

// Tela ligada já ao abrir; o resto (tela cheia, paisagem, som) precisa de um toque.
const telaLigada = manterTelaLigada();
/** O que o último acordar() conseguiu; false até a resposta chegar. */
let orientacao = false;

const painel = criarPainel({
  raiz: document.body,
  humor,
  motor,
  obterBipes: () => bipes,
  status: () => ({ telaCheia: !!document.fullscreenElement, orientacao, telaLigada: telaLigada.ativo() }),
  fps: medidor.fps,
  versao: VERSAO,
});
if (busca.get('debug') === '1') painel.abrir();

const botao = document.querySelector('[data-teste="acordar"]');
botao.addEventListener('click', () => {
  // Tudo síncrono dentro do gesto: a ativação do usuário ainda vale para tela cheia e paisagem.
  try { bipes = criarBipes(new (window.AudioContext || window.webkitAudioContext)()); } catch { bipes = null; }
  acordar({ telaLigada }).then((r) => { orientacao = r.orientacao; }).catch(() => {});
  botao.hidden = true;
  document.body.dataset.acordado = '1';
  if (!fixa) humor.mostrar('feliz'); // com ?expressao a expressão não muda
}, { once: true });

// Ao voltar para a página (tela religada, outro app fechado), o áudio precisa ser retomado.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') bipes?.retomar();
});

// Guarda o app no aparelho para abrir sem internet. Falha no registro não é erro para o Kolbi.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
