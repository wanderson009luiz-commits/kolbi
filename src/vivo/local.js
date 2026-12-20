// A conversa sem internet. Por fora é igual à linha do Gemini (src/vivo/sessao.js); por dentro, tudo acontece no celular:
// ouve a frase inteira, faz na hora o que é pedido claro e só pensa no que não é.
import { porExtensoTudo } from '../voz/extenso.js';
import { NOME } from './vivo.js';

const ANTES = 25; // quadros de 32 ms guardados: a voz começa um pouco antes de o detector perceber
const MAXIMO = 940; // 30 s de frase
const CONTINUA_MS = 12000; // falou logo depois da resposta: ainda é com ele
const CURTA = 24; // letras
const CHAMADO = ['Opa!', 'Fala!', 'Diz aí.', 'Tô aqui.'];
const PENSANDO = ['Deixa eu ver.', 'Peraí.']; // pensar leva uns segundos: ele mostra que ouviu
const DE_NOVO_MS = 10000;
/** As que ele diz toda hora. */
export const SEMPRE = [PENSANDO[0], ...CHAMADO, PENSANDO[1]];
const NAO_SEI = 'Essa eu não sei sem internet. Guardei para pesquisar quando ela voltar.';
const SEM_NUMERO = 'O número certo eu não tenho aqui: confere no WIS.';

const ENFEITE = /[*_#`~]|\p{Extended_Pictographic}/gu; // o pensamento às vezes escreve como quem digita

const semNome = (dito) => dito.replace(new RegExp(NOME.source, 'gi'), ' ').replace(/\s+([,.!?])/g, '$1').replace(/^[\s,.!?;:]+|[\s,;:]+$/g, '').replace(/\s+/g, ' ');

/** Separa as frases que já acabaram do pedaço que ainda está chegando. @returns {{frases: string[], resto: string}} */
export function cortar(texto) {
  const frases = [];
  let de = 0;
  for (const m of texto.matchAll(/[.!?…]+\s+|\n+/g)) {
    const ate = m.index + m[0].length;
    if (ate - de < CURTA) continue; // curta demais: sai junto com a próxima
    frases.push(texto.slice(de, ate).trim());
    de = ate;
  }
  return { frases, resto: texto.slice(de) };
}

/**
 * @param {{cabeca: object, reflexo: {ler(dito: string): object|null, contar(nome: string, args: object, resposta: object): string},
 *   vigia: {suspeitos(texto: string): string[]}, contexto: (dito: string) => {pronta?: string, sistema?: string, sabe?: string}, aoNaoSaber?: (dito: string) => void,
 *   deFrente?: () => boolean, ao: Record<string, Function>, agora?: () => number, sortear?: (n: number) => number}} pecas
 *   `contexto`: a resposta pronta, se ele já sabe; ou quem ele é e o que tem anotado sobre a pergunta. `ao`: os mesmos acontecimentos da linha do Gemini
 */
export function abrirLocal({ cabeca, reflexo, vigia, contexto, aoNaoSaber = () => {}, deFrente = () => false, ao, agora = () => performance.now(), sortear = (n) => Math.floor(Math.random() * n) }) {
  let acabou = false;
  let pronta = false;
  let voltouInternet = false;
  let antes = [];
  let frase = [];
  let falando = false;
  let comEle = true; // a linha abriu porque falaram com ele: a primeira frase é dele
  let primeira = true;
  let calado = false; // o microfone parou enquanto ele falava
  let livreEm = -Infinity; // quando o microfone voltou
  let pensando = null; // { dito, disse }: ainda dá para juntar mais uma frase
  let ferramenta = null; // espera a resposta do laço
  let pedido = 0;
  let emendada = false; // frase comprida demais, cortada no meio
  let ocupado = 0; // frases ainda sem resposta
  let pediuTempo = -Infinity;
  let fila = Promise.resolve();

  const vale = () => !acabou;
  const naFila = (fazer) => { fila = fila.then(() => (vale() ? fazer() : undefined)).catch(() => {}); return fila; };

  function terminar(motivo) {
    if (acabou) return;
    acabou = true;
    cabeca.calar();
    ao.fechou(motivo);
  }

  async function falar(texto) {
    const { frases, resto } = cortar(texto.replace(ENFEITE, ''));
    for (const parte of [...frases, resto.trim()].filter(Boolean)) {
      if (!vale()) return;
      ao.ele(`${parte} `);
      await cabeca.falar(porExtensoTudo(parte), (som, taxa) => { if (vale()) ao.som(som, taxa); }).catch(() => {}); // sem voz, a legenda ainda mostra
    }
  }
  function fimDaVez() {
    if (!vale()) return;
    ao.fimDaVez();
    if (voltouInternet) ao.vaiFechar();
  }

  function usar(nome, args) {
    const id = `local-${++pedido}`;
    return new Promise((ok) => { ferramenta = { id, ok }; ao.ferramentas([{ id, name: nome, args }]); });
  }

  async function pensar(dito) {
    const { pronta, sistema, sabe } = contexto(dito);
    if (pronta) { await falar(pronta); return true; }
    const minha = { dito, disse: false };
    pensando = minha;
    let resto = '';
    let semFonte = false;
    let falas = Promise.resolve();
    if (agora() - pediuTempo > DE_NOVO_MS) {
      pediuTempo = agora();
      falas = cabeca.falar(PENSANDO[sortear(PENSANDO.length)], (som, taxa) => { if (vale()) ao.som(som, taxa); }).catch(() => {});
    }
    const soltar = (parte) => {
      if (!parte.trim()) return;
      if (vigia.suspeitos(parte).length) { semFonte = true; return; } // número que não veio de lugar nenhum não sai da boca dele
      minha.disse = true;
      falas = falas.then(() => (vale() ? falar(parte) : undefined));
    };
    try {
      await cabeca.pensar({ sistema, pergunta: sabe ? `(Você tem anotado: ${sabe})\n${dito}` : dito }, (pedaco) => {
        resto += pedaco;
        const corte = cortar(resto);
        resto = corte.resto;
        corte.frases.forEach(soltar);
      });
      soltar(resto);
    } catch (e) {
      if (e.message === 'calado') return false; // ele continuou a frase: começa de novo com tudo junto
    } finally { if (pensando === minha) pensando = null; }
    if (semFonte) falas = falas.then(() => falar(SEM_NUMERO));
    else if (!minha.disse) { aoNaoSaber(dito); falas = falas.then(() => falar(NAO_SEI)); }
    await falas;
    return true;
  }

  async function responder(dito, lido = null) {
    const limpo = semNome(dito);
    const r = lido ?? (limpo ? reflexo.ler(limpo) : { fala: CHAMADO[sortear(CHAMADO.length)] });
    if (r?.usar) await falar(reflexo.contar(r.usar, r.args, await usar(r.usar, r.args)));
    else if (r) await falar(r.fala);
    else if (!await pensar(limpo)) return;
    fimDaVez();
  }

  /** A frase acabou: vira texto e, se for com ele, resposta. */
  async function entender(som, eraComEle) {
    const dito = (await cabeca.ouvir(som)).trim();
    if (!dito || !vale()) return;
    if (pensando && !pensando.disse) { // ele só tinha parado para respirar
      const tudo = `${pensando.dito} ${dito}`;
      pensando = null;
      cabeca.calar();
      ao.voce(` ${dito}`);
      await naFila(() => responder(tudo));
      return;
    }
    const lido = eraComEle || NOME.test(dito) ? null : reflexo.ler(semNome(dito));
    if (!eraComEle && !NOME.test(dito) && !lido?.usar) return; // papo dos outros
    primeira = false;
    await naFila(() => { ao.voce(dito); return responder(dito, lido); });
  }

  function fecharFrase() {
    const som = new Int16Array(frase.reduce((s, q) => s + q.length, 0));
    let onde = 0;
    for (const q of frase) { som.set(q, onde); onde += q.length; }
    frase = [];
    antes = [];
    falando = false;
    ocupado++;
    entender(som, comEle).catch(() => {}).finally(() => { ocupado--; });
  }

  cabeca.acordar().then(() => { if (vale()) { pronta = true; ao.pronto(); } }, () => terminar('cabeca'));

  return {
    /** @param {Int16Array} quadro @param {boolean} [fala] o detector está ouvindo voz? Sem dizer, é o começo guardado da frase */
    som(quadro, fala = true) {
      if (!pronta || acabou) return;
      if (calado) { calado = false; livreEm = agora(); }
      if (fala && !falando) {
        falando = true;
        comEle = (emendada && comEle) || primeira || deFrente() || agora() - livreEm < CONTINUA_MS;
        emendada = false;
        frase = antes;
        antes = [];
      }
      if (falando) {
        frase.push(quadro);
        emendada = fala && frase.length >= MAXIMO;
        if (!fala || emendada) fecharFrase();
        return;
      }
      antes.push(quadro);
      if (antes.length > ANTES) antes.shift();
    },
    /** Ele começou a falar: o microfone parou, e o que ficou pela metade não vale. */
    pausa() { calado = true; falando = false; frase = []; antes = []; },
    /** Recado para a IA. Aqui só serve o que já vem com a fala pronta. */
    texto(recado, fala = '') { if (fala) naFila(async () => { await falar(fala); fimDaVez(); }); },
    responder(respostas) {
      const r = respostas.find((x) => x.id === ferramenta?.id);
      if (r) { const { ok } = ferramenta; ferramenta = null; ok(r.response); }
    },
    /** A internet voltou: responde o que tem para responder e passa a vez. */
    voltou() { voltouInternet = true; if (vale() && !primeira && !falando && ocupado === 0) ao.vaiFechar(); },
    fechar: () => terminar('fechei'),
  };
}
