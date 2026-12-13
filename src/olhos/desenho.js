// Desenho dos olhos no canvas 2D: recebe um quadro do motor e pinta a tela inteira.
// Medidas em u = Math.min(altura, largura / 2). Tipos (Quadro, NomeExpressao): ver o contexto global do projeto.
// Nada aqui pode lançar erro: o desenho roda a cada quadro, e um erro pararia a animação.
import { CORES, ESPACAMENTO } from './expressoes.js';

const FUNDO = '#000000';
const OLHAR = 0.08; // deslocamento do olhar no alcance máximo, em u
const TRACO_ARCO = 0.10; // espessura da faixa em ∩, em u
const TRACO_SETA = 0.09; // espessura do ">" e do "<", em u
const TRACO_MEDIDOR = 0.05; // espessura do aro, em u (ponteiro e marcas são frações dela)
const PULSO_FALANDO = 0.08; // em falando, altura × (1 + PULSO_FALANDO × nível)
const PONTEIRO = { min: -135, max: 135 }; // graus a partir de "para cima", nível 0 e nível 1
const ICONE = { tamanho: 0.16, folga: 0.05 }; // em u

/**
 * Pinta um quadro. `largura` e `altura` em px CSS; `ctx` já escalado para a resolução da tela.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} largura
 * @param {number} altura
 * @param {Quadro} q
 * @param {NomeExpressao} [nome] expressão atual; em 'falando' a altura dos olhos pulsa com o nível
 */
export function desenharOlhos(ctx, largura, altura, q, nome) {
  ctx.fillStyle = FUNDO;
  ctx.fillRect(0, 0, largura, altura);

  const u = Math.min(altura, largura / 2);
  const p = q.params;
  const cor = corDoQuadro(q);
  const pulso = nome === 'falando' ? 1 + PULSO_FALANDO * q.nivel : 1;

  ctx.save();
  ctx.fillStyle = cor;
  ctx.strokeStyle = cor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [olho, lado] of [[p.esquerdo, -1], [p.direito, 1]]) {
    const x = largura / 2 + lado * ESPACAMENTO * u + olho.dx * u + q.deriva.x + q.olharX * OLHAR * u;
    const y = altura / 2 + olho.dy * u + q.deriva.y + q.olharY * OLHAR * u;
    const w = olho.largura * u;
    const h = olho.altura * u * pulso;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((olho.inclinacao * Math.PI) / 180);
    desenharForma(ctx, p.forma, w, h, olho.raio * w, u, q, lado);
    ctx.restore();
    // ícone acima do olho direito, preso à altura sem a piscada (não pula quando o olho pisca)
    if (lado === 1 && p.icone) {
      const s = ICONE.tamanho * u;
      desenharIcone(ctx, p.icone, x + w / 2, y - h / 2 - ICONE.folga * u - s / 2, s);
    }
  }
  ctx.restore();
}

/** Cor do quadro. O clarão pode começar antes de params.flash mudar (no meio de uma transição). */
function corDoQuadro(q) {
  if (!q.flashAtivo) return q.params.cor;
  return q.params.flash ? q.params.flash.cor : CORES.clarao;
}

/** Desenha um olho centrado na origem. `lado`: -1 esquerdo, 1 direito. */
function desenharForma(ctx, forma, w, h, raio, u, q, lado) {
  switch (forma) {
    case 'caixa': caixa(ctx, w, h * (1 - q.piscada), raio); break;
    case 'linha': caixa(ctx, w, h, raio); break; // retângulo fino: os cantos viram meia-lua
    case 'arco': arco(ctx, w, h, TRACO_ARCO * u); break;
    case 'seta': seta(ctx, w, h, TRACO_SETA * u, lado); break;
    case 'medidor': medidor(ctx, w, h, TRACO_MEDIDOR * u, q.nivel); break;
    default: break;
  }
}

function caixa(ctx, w, h, raio) {
  if (!(w > 0 && h > 0)) return;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, Math.max(0, Math.min(raio, w / 2, h / 2)));
  ctx.fill();
}

// Nas formas de traço, a espessura nunca passa da altura: o olho fecha inteiro nas transições.
// Espessura 0 não é desenhada (o canvas ignoraria lineWidth = 0 e usaria a anterior).

/** Faixa em ∩: meia elipse pelo meio do traço; a caixa w × h contém o traço com as pontas. */
function arco(ctx, w, h, traco) {
  const e = Math.min(traco, h);
  if (!(e > 0)) return;
  ctx.lineWidth = e;
  ctx.beginPath();
  ctx.ellipse(0, (h - e) / 2, Math.max(0, (w - e) / 2), h - e, 0, Math.PI, 2 * Math.PI);
  ctx.stroke();
}

/** ">" no olho esquerdo, "<" no direito: as pontas apontam para o meio do rosto. */
function seta(ctx, w, h, traco, lado) {
  const e = Math.min(traco, w, h);
  if (!(e > 0)) return;
  const ax = (w - e) / 2;
  const ay = (h - e) / 2;
  ctx.lineWidth = e;
  ctx.beginPath();
  ctx.moveTo(lado * ax, -ay);
  ctx.lineTo(-lado * ax, 0);
  ctx.lineTo(lado * ax, ay);
  ctx.stroke();
}

/** Conta-giros: aro vazado, marcas da escala e ponteiro de -135° (nível 0) a +135° (nível 1). */
function medidor(ctx, w, h, traco, nivel) {
  const e = Math.min(traco, w, h);
  if (!(e > 0)) return;
  const rx = (w - e) / 2;
  const ry = (h - e) / 2;
  // ponto a `k` do raio, na posição `f` da escala (0 = -135°, 1 = +135°; 0° para cima)
  const ponto = (f, k) => {
    const a = ((PONTEIRO.min + (PONTEIRO.max - PONTEIRO.min) * f) * Math.PI) / 180;
    return [Math.sin(a) * rx * k, -Math.cos(a) * ry * k];
  };
  const segmento = (largura, [x1, y1], [x2, y2]) => {
    ctx.lineWidth = largura;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  ctx.lineWidth = e;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, 2 * Math.PI);
  ctx.stroke();
  for (let i = 0; i <= 6; i++) segmento(0.45 * e, ponto(i / 6, 0.66), ponto(i / 6, 0.8)); // 7 marcas, de 45° em 45°
  segmento(0.7 * e, [0, 0], ponto(nivel, 0.72));
  circulo(ctx, 0, 0, Math.min(0.8 * e, h / 2));
}

function circulo(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}

/** Ícone centrado em (x, y), com `s` de altura. */
function desenharIcone(ctx, icone, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  switch (icone) {
    case '?': interrogacao(ctx, s); break;
    case 'lampada': lampada(ctx, s); break;
    case 'zzz': zzz(ctx, s); break;
    case 'brilho': brilho(ctx, s); break;
    case 'gota': gota(ctx, s); break;
    case 'microfone': microfone(ctx, s); break;
    default: break;
  }
  ctx.restore();
}

function interrogacao(ctx, s) {
  ctx.lineWidth = 0.13 * s;
  ctx.beginPath();
  ctx.arc(0, -0.17 * s, 0.2 * s, Math.PI * 0.95, Math.PI * 2.33);
  ctx.quadraticCurveTo(0, 0.05 * s, 0, 0.15 * s);
  ctx.stroke();
  circulo(ctx, 0, 0.38 * s, 0.085 * s);
}

function lampada(ctx, s) {
  ctx.lineWidth = 0.09 * s;
  ctx.beginPath();
  ctx.arc(0, -0.1 * s, 0.24 * s, Math.PI * 0.72, Math.PI * 2.28);
  ctx.lineTo(0.1 * s, 0.24 * s);
  ctx.lineTo(-0.1 * s, 0.24 * s);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-0.09 * s, 0.37 * s);
  ctx.lineTo(0.09 * s, 0.37 * s);
  ctx.stroke();
  ctx.lineWidth = 0.07 * s;
  for (const graus of [-145, -90, -35]) {
    const a = (graus * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 0.36 * s, -0.1 * s + Math.sin(a) * 0.36 * s);
    ctx.lineTo(Math.cos(a) * 0.46 * s, -0.1 * s + Math.sin(a) * 0.46 * s);
    ctx.stroke();
  }
}

/** Três Z subindo para a direita, do maior para o menor. */
function zzz(ctx, s) {
  for (const [x, y, t] of [[-0.3, 0.22, 0.4], [0.12, -0.1, 0.3], [0.44, -0.38, 0.22]]) {
    const m = (t * s) / 2;
    ctx.lineWidth = 0.22 * t * s;
    ctx.beginPath();
    ctx.moveTo(x * s - m, y * s - m);
    ctx.lineTo(x * s + m, y * s - m);
    ctx.lineTo(x * s - m, y * s + m);
    ctx.lineTo(x * s + m, y * s + m);
    ctx.stroke();
  }
}

/** Estrela de quatro pontas (✦) e uma menor ao lado. */
function brilho(ctx, s) {
  estrela(ctx, -0.06 * s, 0.06 * s, 0.34 * s);
  estrela(ctx, 0.32 * s, -0.3 * s, 0.15 * s);
}

function estrela(ctx, x, y, r) {
  const k = 0.22 * r;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + k, y - k, x + r, y);
  ctx.quadraticCurveTo(x + k, y + k, x, y + r);
  ctx.quadraticCurveTo(x - k, y + k, x - r, y);
  ctx.quadraticCurveTo(x - k, y - k, x, y - r);
  ctx.fill();
}

/** Gota de suor: ponta em cima, redonda embaixo; um pouco para fora, longe da ponta do "<". */
function gota(ctx, s) {
  const x = 0.55 * s;
  const r = 0.3 * s;
  const centro = 0.2 * s;
  const ponta = -0.48 * s;
  const a = Math.acos(r / (centro - ponta)); // ângulo entre "para cima" e o ponto de tangência
  ctx.beginPath();
  ctx.moveTo(x, ponta);
  ctx.arc(x, centro, r, -Math.PI / 2 + a, (3 * Math.PI) / 2 - a);
  ctx.closePath();
  ctx.fill();
}

/** Microfone: cápsula arredondada, arco em "U" por baixo, haste curta e base. */
function microfone(ctx, s) {
  const larg = 0.3 * s;
  ctx.lineWidth = 0.09 * s;
  ctx.beginPath();
  ctx.roundRect(-larg / 2, -0.48 * s, larg, 0.54 * s, larg / 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0.04 * s, 0.25 * s, 0, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0.29 * s);
  ctx.lineTo(0, 0.44 * s);
  ctx.moveTo(-0.14 * s, 0.44 * s);
  ctx.lineTo(0.14 * s, 0.44 * s);
  ctx.stroke();
}
