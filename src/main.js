// Página do Kolbi: liga o motor dos olhos ao canvas.
import { criarMotor } from './olhos/motor.js';
import { NOMES_EXPRESSOES } from './olhos/expressoes.js';
import { desenharOlhos } from './olhos/desenho.js';
import { manterTelaLigada, acordar } from './tela/acordar.js';
import { criarHumor } from './cerebro/humor.js';
import { criarBipes } from './som/bipes.js';
import { criarPainel, medidorFps } from './tela/painel.js';
import { criarCartao } from './tela/cartao.js';
import { criarLegenda } from './tela/legenda.js';
import { criarOuvido } from './voz/ouvir.js';
import { criarVoz } from './voz/falar.js';
import { criarConversa } from './cabeca/conversa.js';
import { criarAtendente } from './cerebro/atendente.js';
import { VERSAO } from './versao.js';
import { recarregarAoAtualizar } from './atualizar.js';
import { criarServidor } from './vivo/servidor.js';
import { montarVivo } from './vivo/montar.js';

const busca = new URLSearchParams(location.search);
const motor = criarMotor({ parado: busca.get('parado') === '1' });

/** Criado no toque (som só funciona depois de um gesto); fica null sem Web Audio. */
let bipes = null;
/** Conversa ao vivo: só em aparelho aprovado pelo dono. Nos outros, vale o Kolbi de toque. */
let vivo = null;

// O humor é o dono de data-expressao: cada mudança passa por aqui.
const humor = criarHumor({
  motor,
  aoMudar: (nome) => {
    document.body.dataset.expressao = nome;
    if (bipes && !vivo) bipes.tocar(nome); // ao vivo, o bipe entraria no microfone aberto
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

const cartao = criarCartao({ raiz: document.body });
const legenda = criarLegenda({ raiz: document.body });
const voz = criarVoz();
const atendente = criarAtendente({ ouvido: criarOuvido(), voz, conversa: criarConversa(), humor, motor, cartao, legenda });

function laco(t) {
  requestAnimationFrame(laco); // pedido antes de desenhar: um erro inesperado não congela o Kolbi
  medidor.registrar(t);
  humor.atualizar();
  if (vivo) vivo.atualizar(); else atendente.atualizar();
  // Os olhos encolhem para o lado esquerdo quando o cartão abre; o resto da tela fica preto.
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, largura, altura);
  desenharOlhos(ctx, largura * cartao.fator(), altura, motor.quadro(), motor.expressaoAtual());
}

ajustarTamanho();
window.addEventListener('resize', ajustarTamanho);
requestAnimationFrame(laco);

// Tela ligada já ao abrir; o resto (tela cheia, paisagem, som) precisa de um toque.
const telaLigada = manterTelaLigada();
/** O que o último acordar() conseguiu; false até a resposta chegar. */
let orientacao = false;

const servidor = criarServidor();
let pedido = ''; // andamento do pedido de aprovação, para o painel

const painel = criarPainel({
  raiz: document.body,
  humor,
  motor,
  obterBipes: () => bipes,
  status: () => ({ telaCheia: !!document.fullscreenElement, orientacao, telaLigada: telaLigada.ativo() }),
  fps: medidor.fps,
  versao: VERSAO,
  escuta: atendente.ultimo,
  voz: voz.situacao,
  aoVivo: () => (vivo ? [vivo.estado(), vivo.falta(), `${vivo.memoria.todos().length} anotações`].filter(Boolean).join(', ') : pedido),
  ligarAoVivo: pedirAprovacao,
  aprendizado: () => vivo?.aprendizado() ?? [],
  marcarTempo: (minutos) => vivo?.marcarTempo(minutos),
  celular: window.KolbiNativo ?? null,
  escutaNome: () => vivo?.escutaNome() ?? false,
});
if (busca.get('debug') === '1') painel.abrir();

const falar = document.querySelector('[data-teste="falar"]');
const CANTO_DO_PAINEL_PX = 80;
const botao = document.querySelector('[data-teste="acordar"]');

function mostrarAcordado() {
  botao.hidden = true;
  document.body.dataset.acordado = '1';
  if (!fixa) falar.hidden = false; // com ?expressao a expressão não muda e a conversa fica desligada
}

const CURTO_MS = 400;
const AVISOS = { NotAllowedError: 'Preciso do microfone. Libera ele pra mim.', NotFoundError: 'Não achei o microfone.' };

/** Liga o microfone e fica atento. Devolve true quando já está ouvindo e pode falar, sem precisar de toque. */
async function comecarAoVivo() {
  vivo ??= montarVivo({ servidor, humor, motor, cartao, legenda, aoMudar: (estado) => { document.body.dataset.vivo = estado; } });
  try { await vivo.ligar(); } catch (e) {
    legenda.mostrar(AVISOS[e?.name] ?? 'Não consegui abrir o microfone.', { ms: 8000 });
    return false;
  }
  // Sem toque, o navegador deixa esta promessa esperando para sempre: por isso o prazo.
  await Promise.race([vivo.soltarSom(), new Promise((ok) => { setTimeout(ok, CURTO_MS); })]).catch(() => {});
  return vivo.somSolto();
}

botao.addEventListener('click', () => {
  // Tudo síncrono dentro do gesto: a ativação do usuário ainda vale para tela cheia e paisagem.
  try { bipes ??= criarBipes(new (window.AudioContext || window.webkitAudioContext)()); } catch { bipes = null; }
  acordar({ telaLigada }).then((r) => { orientacao = r.orientacao; }).catch(() => {});
  if (!fixa && servidor.aprovado()) {
    comecarAoVivo().then((ouvindo) => { if (ouvindo) mostrarAcordado(); });
    return;
  }
  mostrarAcordado();
  if (!fixa) atendente.acordar();
});

falar.addEventListener('click', (e) => {
  bipes?.retomar(); // o Android suspende o áudio
  // O toque no canto é do painel (3 toques); o teclado (detail 0) sempre vale.
  if (e.detail !== 0 && e.clientX <= CANTO_DO_PAINEL_PX && e.clientY <= CANTO_DO_PAINEL_PX) return;
  if (vivo) vivo.tocar(); else atendente.tocar();
});

// Ao voltar para a página (tela religada, outro app fechado), o áudio precisa ser retomado.
// Escondido, ele não escuta: o microfone fecha.
document.addEventListener('visibilitychange', () => {
  const visivel = document.visibilityState === 'visible';
  if (visivel) bipes?.retomar();
  if (!document.body.dataset.acordado) return;
  if (vivo) { if (visivel) comecarAoVivo(); else vivo.desligar(); }
  else if (!visivel) atendente.parar();
});

/** Pede a aprovação deste aparelho e espera: o código aparece no painel. */
async function pedirAprovacao() {
  if (!pedido) pedido = 'pedindo…';
  const r = await servidor.parear({ nome: navigator.userAgent.slice(0, 60) }).catch((e) => ({ estado: e.message }));
  if (r.estado === 'aprovado') { location.reload(); return; }
  pedido = r.estado === 'esperando' ? `esperando aprovação, código ${r.codigo}` : `não deu (${r.estado})`;
  setTimeout(pedirAprovacao, 5000);
}

/** Convite no endereço aprova este aparelho uma vez e some da barra. Aprovado e com o microfone liberado, começa sozinho. */
async function comecarSozinho() {
  const convite = new URLSearchParams(location.hash.slice(1)).get('convite');
  if (convite) {
    history.replaceState(null, '', location.pathname + location.search);
    await servidor.parear({ convite, nome: navigator.userAgent.slice(0, 60) }).catch(() => {});
  }
  if (fixa || !servidor.aprovado()) return;
  const permissao = await navigator.permissions?.query({ name: 'microphone' }).catch(() => null);
  if (!window.KolbiNativo && permissao?.state !== 'granted') return; // o pedido de permissão vem no toque
  if (await comecarAoVivo()) mostrarAcordado();
}
comecarSozinho();

// Versão nova assume sozinha e a página recarrega com ele dormindo ou, ao vivo, quando ele fica à toa.
recarregarAoAtualizar({
  podeRecarregar: () => (vivo ? vivo.ocioso() : document.body.dataset.acordado !== '1'),
  recarregar: () => location.reload(),
  insistirMs: servidor.aprovado() ? 30000 : 0,
});
// Guarda o app no aparelho para abrir sem internet. Falha no registro não é erro para o Kolbi.
// Ligado o dia todo, ele mesmo procura versão nova de meia em meia hora.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .then((registro) => setInterval(() => registro.update().catch(() => {}), 30 * 60 * 1000))
    .catch(() => {});
}
