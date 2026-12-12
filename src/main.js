// Página do Kolbi: liga o motor dos olhos ao canvas.
import { criarMotor } from './olhos/motor.js';
import { NOMES_EXPRESSOES } from './olhos/expressoes.js';
import { desenharOlhos } from './olhos/desenho.js';
import { manterTelaLigada, acordar } from './tela/acordar.js';

const busca = new URLSearchParams(location.search);
const motor = criarMotor({ parado: busca.get('parado') === '1' });

// O motor nasce em neutro; o Kolbi aparece já na expressão inicial, sem transição.
// Nome fora da lista é ignorado (definirExpressao lançaria erro).
const pedida = busca.get('expressao');
motor.definirExpressao(NOMES_EXPRESSOES.includes(pedida) ? pedida : 'sono', 0);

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

function mostrarExpressao() {
  const nome = motor.expressaoAtual();
  if (document.body.dataset.expressao !== nome) document.body.dataset.expressao = nome;
}

function laco() {
  requestAnimationFrame(laco); // pedido antes de desenhar: um erro inesperado não congela o Kolbi
  desenharOlhos(ctx, largura, altura, motor.quadro(), motor.expressaoAtual());
  mostrarExpressao();
}

ajustarTamanho();
window.addEventListener('resize', ajustarTamanho);
mostrarExpressao();
requestAnimationFrame(laco);

// Tela ligada já ao abrir; o resto (tela cheia, paisagem, som) precisa de um toque.
const telaLigada = manterTelaLigada();
/** Criado no toque (som só funciona depois de um gesto); a Tarefa 11 usa. */
let audio = null;

const botao = document.querySelector('[data-teste="acordar"]');
botao.addEventListener('click', () => {
  // Tudo síncrono dentro do gesto: a ativação do usuário ainda vale para tela cheia e paisagem.
  try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
  acordar({ telaLigada }).catch(() => {});
  botao.hidden = true;
  document.body.dataset.acordado = '1';
  motor.definirExpressao('neutro'); // a Tarefa 11 troca por humor.mostrar('feliz')
}, { once: true });
