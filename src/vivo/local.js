// A conversa sem internet. Por fora é igual à linha do Gemini (src/vivo/sessao.js); por dentro, tudo acontece no celular:
// ouve a frase inteira, faz na hora o que é pedido claro e só pensa no que não é.
import { porExtensoTudo } from '../voz/extenso.js';
import { NOME } from './vivo.js';

const ANTES = 25; // quadros de 32 ms guardados: a voz começa um pouco antes de o detector perceber
const MAXIMO = 940; // 30 s de frase
const CONTINUA_MS = 12000; // falou logo depois da resposta: ainda é com ele
const CURTA = 24; // letras
const LONGA = 60; // falada, mais que isto leva segundos para virar voz
const PRIMEIRA = 12;
const CHAMADO = ['Opa!', 'Fala!', 'Diz aí.', 'Tô aqui.'];
const PENSANDO = ['Deixa eu ver.', 'Peraí.']; // pensar leva uns segundos: ele mostra que ouviu
const DE_NOVO_MS = 10000;
const ESPERAR_MS = 4000; // com barulho sem fim, ele não espera mais que isso para falar
/** As que ele diz toda hora. */
export const SEMPRE = [PENSANDO[0], ...CHAMADO, PENSANDO[1]];
const NAO_SEI = 'Essa eu não sei sem internet. Guardei para pesquisar quando ela voltar.';
const SEM_NUMERO = 'O número certo eu não tenho aqui: confere no WIS.';

const ENFEITE = /[*_#`~]|\p{Extended_Pictographic}/gu; // o pensamento às vezes escreve como quem digita

/** O ouvido do celular também escreve "Combi". No meio da frase, é a perua. */
const COMBI = /^(?:(?:ô|oi|ei|fala|e aí),?\s+)?[ck]omb[iy](?![\p{L}])/iu;
const chamou = (dito) => NOME.test(dito) || COMBI.test(dito);
const semNome = (dito) => dito.replace(COMBI, ' ').replace(new RegExp(NOME.source, 'gi'), ' ').replace(/\s+([,.!?])/g, '$1').replace(/^[\s,.!?;:]+|[\s,;:]+$/g, '').replace(/\s+/g, ' ');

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

/** Frase comprida sai em pedaços: ele começa a falar enquanto a voz do resto é feita. O primeiro é o mais curto. Número não se parte. */
export function pedacos(frase) {
  if (porExtensoTudo(frase).length <= LONGA) return [frase];
  const partes = [];
  for (const p of frase.split(/(?<=[,;:.])\s+/)) {
    const ultima = partes.at(-1);
    const cabe = ultima !== undefined && (ultima.length < PRIMEIRA || (partes.length > 1 && ultima.length + p.length < LONGA));
    if (cabe) partes[partes.length - 1] = `${ultima} ${p}`; else partes.push(p);
  }
  return partes;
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
  let pensando = null; // { dito, disse, largada }: ainda dá para juntar mais uma frase
  let esperando = []; // falas prontas que esperam o dono terminar a dele
  let ferramenta = null; // espera a resposta do laço
  let pedido = 0;
  let emendada = false; // frase comprida demais, cortada no meio
  let ocupado = 0; // frases ainda sem resposta
  let pediuTempo = -Infinity;
  let fila = Promise.resolve();

  const vale = () => !acabou;
  const naFila = (fazer) => { fila = fila.then(() => (vale() ? fazer() : undefined)).catch(() => {}); return fila; };

  /** Ninguém fala por cima do dono: com a boca dele mexendo, o microfone para e o resto da frase se perderia. */
  const calarAntes = () => (falando ? new Promise((ok) => { esperando.push({ ok, ate: agora() + ESPERAR_MS }); }) : Promise.resolve());
  function liberar() {
    const podem = esperando.filter(({ ate }) => !falando || acabou || agora() > ate);
    esperando = esperando.filter((e) => !podem.includes(e));
    podem.forEach(({ ok }) => ok());
  }

  function terminar(motivo) {
    if (acabou) return;
    acabou = true;
    liberar();
    cabeca.calar();
    ao.fechou(motivo);
  }

  async function falar(texto) {
    const { frases, resto } = cortar(texto.replace(ENFEITE, ''));
    for (const parte of [...frases, resto.trim()].filter(Boolean).flatMap(pedacos)) {
      await calarAntes();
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
    const minha = { dito, disse: false, largada: false };
    pensando = minha;
    let resto = '';
    let semFonte = false;
    let teveResposta = false;
    let falas = Promise.resolve();
    if (!falando && agora() - pediuTempo > DE_NOVO_MS) {
      pediuTempo = agora();
      falas = cabeca.falar(PENSANDO[sortear(PENSANDO.length)], (som, taxa) => { if (vale()) ao.som(som, taxa); }).catch(() => {});
    }
    const soltar = (parte) => {
      if (!parte.trim()) return;
      if (vigia.suspeitos(parte).length) { semFonte = true; return; } // número que não veio de lugar nenhum não sai da boca dele
      teveResposta = true;
      falas = falas.then(async () => {
        await calarAntes();
        if (!vale() || minha.largada) return;
        minha.disse = true;
        await falar(parte);
      });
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
    }
    if (semFonte) soltar(SEM_NUMERO);
    else if (!teveResposta) { aoNaoSaber(dito); soltar(NAO_SEI); }
    await falas;
    if (pensando === minha) pensando = null;
    return !minha.largada;
  }

  async function responder(dito, lido = null) {
    const limpo = semNome(dito);
    if (!limpo && falando) return; // chamou e já emendou o pedido: escuta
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
      pensando.largada = true;
      pensando = null;
      cabeca.calar();
      ao.voce(` ${dito}`);
      await naFila(() => responder(tudo));
      return;
    }
    const lido = eraComEle || chamou(dito) ? null : reflexo.ler(semNome(dito));
    if (!eraComEle && !chamou(dito) && !lido?.usar) return; // papo dos outros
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
        liberar();
        return;
      }
      antes.push(quadro);
      if (antes.length > ANTES) antes.shift();
    },
    /** Ele começou a falar: o microfone parou, e o que ficou pela metade não vale. */
    pausa() { calado = true; falando = false; frase = []; antes = []; liberar(); },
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
