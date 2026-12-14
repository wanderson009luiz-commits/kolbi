// Painel de testes escondido: aberto com 3 toques no canto (ou ?debug=1), mostra quadros por
// segundo, status da tela e botões para testar cada expressão. O modo gravação deixa só os olhos.
import { NOMES_EXPRESSOES } from '../olhos/expressoes.js';

const INTERVALO_ATUALIZAR_MS = 500;
const CONFIRMAR_MS = 4000;
const TEMPOS = [3, 5, 10, 20]; // minutos: os mais comuns em procedimento

/**
 * Detector de 3 toques seguidos no canto superior esquerdo.
 * Um toque fora do canto zera a contagem; ao abrir, também zera.
 * @param {{janelaMs?: number, tamanho?: number}} [opcoes] janela entre o 1º e o 3º toque; lado do canto em px
 * @returns {(x: number, y: number, t: number) => boolean}
 */
export function detectorTriploToque({ janelaMs = 600, tamanho = 80 } = {}) {
  const TOQUES = 3;
  let tempos = [];
  return (x, y, t) => {
    if (!(x >= 0 && x <= tamanho && y >= 0 && y <= tamanho)) { tempos = []; return false; }
    tempos.push(t);
    if (tempos.length > TOQUES) tempos.shift();
    if (tempos.length === TOQUES && t - tempos[0] <= janelaMs) { tempos = []; return true; }
    return false;
  };
}

/**
 * Conta os quadros do último segundo.
 * @returns {{registrar(t: number): void, fps(): number}}
 */
export function medidorFps() {
  let tempos = [];
  return {
    registrar(t) {
      tempos.push(t);
      let i = 0;
      while (t - tempos[i] >= 1000) i++;
      if (i > 0) tempos = tempos.slice(i);
    },
    fps: () => tempos.length,
  };
}

const simNao = (v) => (v ? 'sim' : 'não');

/**
 * @param {{raiz: HTMLElement, humor: {mostrar(nome: string): void, atual(): string},
 *   motor: {definirNivel(n: number): void}, obterBipes: () => ({ligar(sim: boolean): void, ligado(): boolean}|null),
 *   status: () => {telaCheia: boolean, orientacao: boolean, telaLigada: boolean},
 *   fps: () => number, versao: string, escuta?: () => {ouvi: string, motivo: string}, voz?: () => string}} opcoes
 *   `escuta` e `voz` alimentam as linhas Ouvi, Escuta e Voz. `aoVivo` diz como está a conversa ao vivo; `ligarAoVivo` pede a aprovação do aparelho.
 *   `aprendizado`: frases com o que ele aprendeu do dono. `marcarTempo`: cronômetro sem voz, em minutos.
 *   `celular`: o objeto KolbiNativo, só no app; abre os botões do aparelho. `escutaNome`: já reconhece a palavra Kolbi sozinho?
 * @returns {{abrir(): void, fechar(): void, aberto(): boolean, gravando(): boolean}}
 */
export function criarPainel({ raiz, humor, motor, obterBipes, status, fps, versao, escuta = () => ({ ouvi: '', motivo: '' }), voz = () => 'nenhuma', aoVivo = () => '', ligarAoVivo = () => {}, aprendizado = () => [], marcarTempo = () => {}, celular = null, escutaNome = () => false }) {
  const doc = raiz.ownerDocument;
  const janela = doc.defaultView;
  const detector = detectorTriploToque();
  let aberto = false;
  let gravando = false;
  let timer = null;
  let soltarGuarda = null;

  const el = (tag, props = {}, ...filhos) => {
    const e = doc.createElement(tag);
    Object.assign(e, props);
    e.append(...filhos);
    return e;
  };
  const botao = (texto, teste, aoClicar) => {
    const b = el('button', { type: 'button', textContent: texto });
    if (teste) b.dataset.teste = teste;
    b.addEventListener('click', aoClicar);
    return b;
  };
  /** Para o que tira o Kolbi da tela: só vale com dois toques. */
  const botaoDuplo = (texto, teste, acao) => {
    let volta = null;
    const b = botao(texto, teste, () => {
      if (volta === null) {
        b.textContent = `Toque de novo: ${texto.toLowerCase()}`;
        volta = janela.setTimeout(() => { volta = null; b.textContent = texto; }, CONFIRMAR_MS);
        return;
      }
      janela.clearTimeout(volta);
      volta = null;
      b.textContent = texto;
      acao();
    });
    return b;
  };
  const linha = (teste) => {
    const p = el('p', { className: 'linha' });
    p.dataset.teste = teste;
    return p;
  };

  const painel = el('section', { className: 'painel', hidden: true });
  painel.dataset.teste = 'painel';

  const linhaFps = linha('fps');
  const linhaExpressao = linha('expressao');
  const botoesExpressao = NOMES_EXPRESSOES.map((nome) => {
    const b = botao(nome, `exp-${nome}`, () => { humor.mostrar(nome); atualizar(); });
    return [nome, b];
  });
  const grade = el('div', { className: 'grade' }, ...botoesExpressao.map(([, b]) => b));

  const entradaNivel = el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: '0' });
  entradaNivel.dataset.teste = 'nivel';
  const rotuloNivel = el('span', { textContent: 'Nível: 0.00' });
  entradaNivel.addEventListener('input', () => {
    const n = Number(entradaNivel.value);
    motor.definirNivel(n);
    rotuloNivel.textContent = `Nível: ${n.toFixed(2)}`;
  });
  const blocoNivel = el('label', { className: 'linha nivel' }, rotuloNivel, entradaNivel);

  const botaoBipes = botao('', 'bipes', () => {
    const b = obterBipes();
    if (b) b.ligar(!b.ligado());
    atualizar();
  });

  const linhaCheia = linha('tela-cheia');
  const linhaPaisagem = linha('paisagem');
  const linhaLigada = linha('tela-ligada');
  const linhaTamanho = linha('tamanho');
  const linhaOuvi = linha('ouvi');
  const linhaEscuta = linha('escuta');
  const linhaVoz = linha('voz');
  const linhaAoVivo = linha('ao-vivo');
  const linhaAprendizado = linha('aprendizado');
  const tempos = el('div', { className: 'grade tempos' }, ...TEMPOS.map((min) => botao(`${min} min`, `tempo-${min}`, () => { marcarTempo(min); fechar(); })));
  const botaoAoVivo = botao('Ligar conversa ao vivo', 'ligar-ao-vivo', () => { ligarAoVivo(); atualizar(); });
  const linhaCelular = linha('celular');
  const linhaNome = linha('nome');
  const blocoCelular = celular ? [
    linhaCelular, linhaNome,
    el('div', { className: 'grade' },
      botao('Wi-Fi', 'wifi', () => celular.wifi()),
      botao('Ajustes do celular', 'ajustes', () => celular.ajustes()),
      botao('Procurar versão nova do app', 'atualizar-app', () => { fechar(); celular.atualizar(); }),
      botaoDuplo('Soltar o celular', 'soltar', () => celular.sair()),
      botaoDuplo('Deixar de ser dono do celular', 'devolver', () => celular.devolver())),
  ] : [];
  const linhaVersao = linha('versao');
  linhaVersao.textContent = `Versão: ${versao}`;

  painel.append(
    el('h1', { textContent: 'Painel de testes' }),
    linhaFps, linhaExpressao, grade, blocoNivel, botaoBipes,
    botao('Modo gravação', 'gravacao', () => entrarGravacao()),
    linhaCheia, linhaPaisagem, linhaLigada, linhaTamanho, linhaOuvi, linhaEscuta, linhaVoz, linhaAoVivo, linhaAprendizado, tempos, botaoAoVivo, ...blocoCelular, linhaVersao,
    botao('Fechar', 'fechar', () => fechar()),
  );
  raiz.append(painel);

  function texto(no, valor) {
    if (no.textContent !== valor) no.textContent = valor;
  }

  function atualizar() {
    const atual = humor.atual();
    const s = status();
    const b = obterBipes();
    texto(linhaFps, `Quadros por segundo: ${Math.round(fps())}`);
    texto(linhaExpressao, `Expressão: ${atual}`);
    for (const [nome, bt] of botoesExpressao) bt.setAttribute('aria-pressed', String(nome === atual));
    texto(botaoBipes, b ? `Bipes: ${b.ligado() ? 'ligados' : 'desligados'}` : 'Bipes: sem som antes de acordar');
    botaoBipes.disabled = !b;
    texto(linhaCheia, `Tela cheia: ${simNao(s.telaCheia)}`);
    texto(linhaPaisagem, `Paisagem: ${simNao(s.orientacao)}`);
    texto(linhaLigada, `Tela ligada: ${simNao(s.telaLigada)}`);
    const e = escuta();
    texto(linhaOuvi, `Ouvi: ${e.ouvi || '—'}`);
    texto(linhaEscuta, `Escuta: ${e.motivo || '—'}`);
    texto(linhaVoz, `Voz: ${voz()}`);
    texto(linhaAoVivo, `Ao vivo: ${aoVivo() || 'desligado'}`);
    botaoAoVivo.hidden = aoVivo() !== '';
    const aprendeu = aprendizado();
    texto(linhaAprendizado, aprendeu.join('\n'));
    linhaAprendizado.hidden = tempos.hidden = aprendeu.length === 0;
    if (celular) {
      const c = JSON.parse(celular.situacao());
      texto(linhaCelular, `App do celular: ${c.versao}, ${c.no_comando ? 'dono do aparelho' : 'sem ser dono do aparelho'}, ${c.trancado ? 'trancado' : 'solto'}`);
      texto(linhaNome, `Reconhece o nome Kolbi: ${simNao(escutaNome())}`);
    }
    texto(linhaTamanho, `Tela: ${janela.innerWidth} × ${janela.innerHeight} px (DPR ${janela.devicePixelRatio})`);
  }

  /** O clique que fecha o mesmo toque que abriu o painel não pode apertar o que apareceu sob o dedo. */
  function engolirProximoClique() {
    desarmarGuarda();
    const engolir = (e) => { e.stopPropagation(); e.preventDefault(); desarmarGuarda(); };
    doc.addEventListener('click', engolir, true);
    soltarGuarda = () => doc.removeEventListener('click', engolir, true);
  }
  function desarmarGuarda() {
    if (soltarGuarda) { soltarGuarda(); soltarGuarda = null; }
  }

  function abrir() {
    if (gravando) { gravando = false; delete raiz.dataset.gravando; }
    aberto = true;
    painel.hidden = false;
    atualizar();
    if (timer === null) timer = janela.setInterval(atualizar, INTERVALO_ATUALIZAR_MS);
  }

  function fechar() {
    aberto = false;
    painel.hidden = true;
    desarmarGuarda();
    if (timer !== null) { janela.clearInterval(timer); timer = null; }
  }

  function entrarGravacao() {
    fechar();
    gravando = true;
    raiz.dataset.gravando = '1';
  }

  doc.addEventListener('pointerdown', (e) => {
    desarmarGuarda(); // um novo toque começou: o clique pendente, se havia, já passou
    if (aberto) return;
    if (detector(e.clientX, e.clientY, e.timeStamp)) {
      abrir();
      engolirProximoClique();
    }
  });

  return { abrir, fechar, aberto: () => aberto, gravando: () => gravando };
}
