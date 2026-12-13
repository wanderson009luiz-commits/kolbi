// A conversa: junta o carro, a pergunta e o papo com a base. Funções puras sobre um estado pequeno;
// só `entender` guarda o estado novo. Nenhum número técnico nasce aqui: quem fala é o dado da base.
import { palavras } from './texto.js';
import { lerCarro, lerAnoSolto } from './carro.js';
import { lerPergunta } from './perguntas.js';
import { lerPapo, temOfensa } from './papo.js';
import { criarConsulta } from '../base/consulta.js';
import {
  FALAS, listaCom, rotuloDaClasse, foraDaBase, foraDosAnos, duasVersoes, falaDoCarro, falaDoDado, cartaoDoDado, cartaoDoCarro,
  perguntaDoAno, perguntaSemModelo, perguntaDaVersao, perguntaDoModelo,
} from './falas.js';

/**
 * Estado: o carro ativo, a pendência (a pergunta que o Kolbi fez), a pergunta guardada do mecânico,
 * quantas vezes seguidas não entendeu e a última resposta.
 * Pendência: `ano` (candidatas do mesmo escopo), `modelo` (opcoes entre as candidatas; `null` = qualquer modelo, só o ano dito)
 * ou `versao` (opcoes = duas versões do mesmo modelo e ano).
 */
const ESTADO_INICIAL = { ativo: null, pendencia: null, guardada: null, falhas: 0, ultima: null };

const IMEDIATAS = new Set(['torque-motor', 'protocolo', 'sem-dado']);
// Letras faladas que, antes de "a", fazem o "a" ser parte de uma sigla ("gê ele a 200") e não o artigo.
const LETRAS_FALADAS = new Set(['g', 'l', 'c', 'b', 's', 'ge', 'je', 'ele', 'ce', 'se', 'ser', 'sei', 'si', 'be', 'esse', 'gl', 'cl', 'ml', 'sl', 'eq']);

const ehNumero3 = (t) => /^\d{3}$/.test(t ?? '');
const sigla = (modelo) => modelo.split(' ')[0];
const numeroDo = (modelo) => modelo.split(' ')[1] ?? '';
const distintos = (lista) => [...new Set(lista)];
const rotulo = (escopo) => (escopo.tipo === 'modelo' ? escopo.nome : escopo.tipo === 'familia' ? rotuloDaClasse(escopo.sigla) : listaCom(escopo.series));

/** "a 200" no meio de uma pendência é só o número; "gê ele a 200" continua sendo GLA. */
const semArtigo = (p) => p.filter((t, i) => !(t === 'a' && ehNumero3(p[i + 1]) && p[i - 1] !== 'classe' && !LETRAS_FALADAS.has(p[i - 1])));

function criarContexto({ base, anoAtual }) {
  const consulta = criarConsulta({ base, anoAtual });
  const modelos = consulta.modelos();
  return { consulta, modelos, series: consulta.series(), todas: modelos.flatMap((m) => consulta.versoesDe(m, null)) };
}

// ---------------------------------------------------------------- do carro dito ao carro certo

/** As versões que ainda valem no ano, dentro de `candidatas`. */
const valemNoAno = (ctx, candidatas, ano) => candidatas.filter((v) => ctx.consulta.versoesDe(v.modelo, ano).some((x) => x.id === v.id));

/** O que o mecânico citou: família, série(s), modelo, algo fora da base ou nada que se entenda. */
function mencaoDe(ctx, c) {
  if (c.ambiguo) return { tipo: 'ambiguo' };
  const dasSeries = (versoes) => (c.series.length === 0 ? versoes : versoes.filter((v) => c.series.includes(v.serie)));
  let escopo = null;
  let candidatas = [];
  if (c.modelo) {
    escopo = { tipo: 'modelo', nome: c.modelo };
    candidatas = dasSeries(ctx.consulta.versoesDe(c.modelo, null));
  } else if (c.familia) {
    escopo = { tipo: 'familia', sigla: c.familia };
    candidatas = dasSeries(ctx.todas.filter((v) => sigla(v.modelo) === c.familia));
  } else if (c.series.length > 0) {
    escopo = { tipo: 'serie', series: c.series };
    candidatas = dasSeries(ctx.todas);
  } else if (c.desconhecido) {
    return { tipo: 'fora', nome: c.desconhecido };
  } else {
    return null;
  }
  // modelo e série que não combinam: não sei de qual carro ele fala
  if (candidatas.length === 0) return { tipo: 'ambiguo' };
  return { tipo: escopo.tipo, escopo, candidatas };
}

/** Modelos de uma família saem em ordem de número; os de série, na ordem da base. */
function ordenar(modelos, escopo) {
  if (escopo.tipo !== 'familia') return modelos;
  return [...modelos].sort((a, b) => Number.parseInt(numeroDo(a), 10) - Number.parseInt(numeroDo(b), 10) || a.localeCompare(b));
}

/**
 * Do que se sabe (candidatas e, se houver, o ano) até o próximo passo: carro completo, ou a pergunta que falta.
 * @returns {{tipo: 'completo', versao: object, ano: number}|{tipo: 'pergunta'|'fora', fala: string, pendencia: object}}
 */
function resolver(ctx, escopo, candidatas, ano) {
  const nome = rotulo(escopo);
  const vigentes = ano === null ? candidatas : valemNoAno(ctx, candidatas, ano);
  if (vigentes.length === 0) {
    const pergunta = perguntaDoAno(nome);
    return { tipo: 'fora', fala: foraDosAnos(nome, ano, candidatas), pendencia: { tipo: 'ano', escopo, candidatas, pergunta, curta: pergunta } };
  }
  const modelos = distintos(vigentes.map((v) => v.modelo));
  if (modelos.length > 1) {
    const opcoes = ordenar(modelos, escopo);
    const pergunta = perguntaDoModelo(escopo, opcoes);
    return { tipo: 'pergunta', fala: pergunta, pendencia: { tipo: 'modelo', escopo, opcoes, candidatas: vigentes, ano, pergunta, curta: pergunta } };
  }
  if (ano === null) {
    const pergunta = perguntaDoAno(modelos[0]);
    return {
      tipo: 'pergunta', fala: pergunta,
      pendencia: { tipo: 'ano', escopo: { tipo: 'modelo', nome: modelos[0] }, candidatas: vigentes, pergunta, curta: pergunta },
    };
  }
  if (vigentes.length === 1) return { tipo: 'completo', versao: vigentes[0], ano };
  const pergunta = duasVersoes(ano, vigentes);
  return { tipo: 'pergunta', fala: pergunta, pendencia: { tipo: 'versao', opcoes: vigentes, ano, pergunta, curta: perguntaDaVersao(vigentes) } };
}

// ---------------------------------------------------------------- responder à pendência

/** Escolhe uma entre as versões que o Kolbi ofereceu: pela série, pelos dígitos, pela ordem ou pela idade. */
function escolherVersao(opcoes, c, p) {
  const so = (lista) => (lista.length === 1 ? lista[0] : null);
  if (c.series.length > 0) return so(opcoes.filter((v) => c.series.includes(v.serie)));
  const digitos = p.filter(ehNumero3);
  if (digitos.length > 0) {
    const batem = opcoes.filter((v) => digitos.some((d) => d === v.serie.slice(1) || d === v.motor.replace(/\D/g, '')));
    if (batem.length > 0) return so(batem);
  }
  if (p.includes('primeira')) return opcoes[0];
  if (p.includes('segunda')) return opcoes[1] ?? null;
  const porIdade = (maior) => {
    const alvo = (maior ? Math.max : Math.min)(...opcoes.map((v) => v.de));
    return so(opcoes.filter((v) => v.de === alvo));
  };
  if (p.some((t) => ['nova', 'novo'].includes(t))) return porIdade(true);
  if (p.some((t) => ['antiga', 'antigo', 'velha', 'velho'].includes(t))) return porIdade(false);
  return null;
}

/** @returns o próximo passo como `resolver`, ou null se a frase não responde à pendência. */
function pelaPendencia(ctx, pend, p, c) {
  if (pend.tipo === 'versao') {
    const modelo = pend.opcoes[0].modelo;
    if (c.ambiguo || c.desconhecido || c.familia || (c.modelo && !c.fraco && c.modelo !== modelo)) return null;
    const escolhida = escolherVersao(pend.opcoes, c, p);
    return escolhida ? { tipo: 'completo', versao: escolhida, ano: pend.ano } : null;
  }

  if (pend.tipo === 'modelo') {
    if (pend.opcoes === null) return null;
    const lido = lerCarro(semArtigo(p), ctx.modelos, ctx.series);
    if (lido.ambiguo || lido.desconhecido || lido.familia) return null;
    let modelo = null;
    if (lido.modelo) {
      if (!pend.opcoes.includes(lido.modelo)) return null;
      modelo = lido.modelo;
    } else {
      const numeros = p.filter(ehNumero3);
      const so = pend.opcoes.filter((m) => numeros.includes(numeroDo(m)));
      if (so.length === 1) modelo = so[0];
    }
    if (!modelo) return null;
    const ano = lerAnoSolto(p) ?? pend.ano;
    return resolver(ctx, { tipo: 'modelo', nome: modelo }, pend.candidatas.filter((v) => v.modelo === modelo), ano);
  }

  // ano
  const modelos = distintos(pend.candidatas.map((v) => v.modelo));
  if (c.ambiguo || c.desconhecido) return null;
  if (c.modelo && !c.fraco && !modelos.includes(c.modelo)) return null;
  if (c.familia && !modelos.every((m) => sigla(m) === c.familia)) return null;
  if (c.series.length > 0 && !pend.candidatas.some((v) => c.series.includes(v.serie))) return null;
  const ano = lerAnoSolto(p);
  if (ano === null) return null;
  const candidatas = pend.candidatas.filter((v) => (!c.modelo || c.fraco || v.modelo === c.modelo)
    && (c.series.length === 0 || c.series.includes(v.serie)));
  const escopo = c.modelo && !c.fraco ? { tipo: 'modelo', nome: c.modelo } : pend.escopo;
  return resolver(ctx, escopo, candidatas, ano);
}

// ---------------------------------------------------------------- o carro de uma alternativa

/**
 * O que a frase faz com o carro. `nota` é a parte do carro na nota da alternativa; `agora` diz que o carro foi dito ou completado agora.
 * @returns {{tipo: string, nota: number, agora: boolean}|null} null = a frase não fala de carro
 */
function lerDoCarro(ctx, estado, p, c) {
  const { pendencia, ativo } = estado;

  if (pendencia) {
    const r = pelaPendencia(ctx, pendencia, p, c);
    if (r) return { ...r, nota: 4, agora: true };
  }

  const m = mencaoDe(ctx, c);
  if (m?.tipo === 'ambiguo') return { tipo: 'ambiguo', nota: 0, agora: false };
  if (m?.tipo === 'fora') return { tipo: 'fora', fala: foraDaBase(m.nome), pendencia: null, esquece: true, nota: 1, agora: true };
  if (m) {
    const ano = c.ano ?? (pendencia?.tipo === 'modelo' && pendencia.opcoes === null ? pendencia.ano : null);
    const nota = m.tipo === 'modelo' ? (ano === null ? 3 : 4) : 1;
    // o mesmo modelo, família ou série do ativo, sem ano: o carro continua
    if (ano === null && ativo && m.candidatas.some((v) => v.id === ativo.versao.id)) {
      return { tipo: 'completo', versao: ativo.versao, ano: ativo.ano, nota, agora: true };
    }
    return { ...resolver(ctx, m.escopo, m.candidatas, ano), nota, agora: true };
  }

  // só o ano ("e 2020?")
  const ano = c.ano ?? (p.length <= 3 ? lerAnoSolto(p) : null);
  if (ano === null) return null;
  if (ativo) {
    const modelo = ativo.versao.modelo;
    return { ...resolver(ctx, { tipo: 'modelo', nome: modelo }, ctx.consulta.versoesDe(modelo, null), ano), nota: 1, agora: true };
  }
  const pergunta = perguntaSemModelo(ano);
  return {
    tipo: 'pergunta', fala: pergunta, nota: 1, agora: true,
    pendencia: { tipo: 'modelo', escopo: null, opcoes: null, candidatas: null, ano, pergunta, curta: pergunta },
  };
}

// ---------------------------------------------------------------- montar a resposta

const resposta = (fala, cartao, perguntar, expressao) => ({ fala, cartao, perguntar, expressao });

/** A fala e o cartão de um carro completo: a pergunta (`campo`, `motor`) ou, sem pergunta, o próprio carro. */
function responderDoCarro(ctx, { versao, ano }, pergunta, agora) {
  const expressao = agora ? 'entendi' : 'neutro';
  if (pergunta === 'motor') return resposta(falaDoCarro(versao, ano), cartaoDoCarro(ctx.consulta, versao, ano), false, expressao);
  if (pergunta) {
    const dado = ctx.consulta.dadoDe(versao, ano, pergunta);
    if (!dado) return resposta(FALAS.semDado, null, false, expressao);
    const quem = agora ? `${versao.modelo} ${ano}. ` : '';
    return resposta(`${quem}${falaDoDado(dado)}`, cartaoDoDado(ctx.consulta, versao, ano, dado), false, expressao);
  }
  return resposta(`${falaDoCarro(versao, ano)} ${FALAS.quer}`, cartaoDoCarro(ctx.consulta, versao, ano), true, 'entendi');
}

const FALAS_IMEDIATAS = { 'torque-motor': FALAS.torqueMotor, protocolo: FALAS.protocolo, 'sem-dado': FALAS.semDado };

/** O estado depois de aplicar o que a frase disse do carro. */
function aplicarCarro(estado, carro) {
  if (carro.tipo === 'completo') return { ...estado, ativo: { versao: carro.versao, ano: carro.ano }, pendencia: null };
  return { ...estado, ativo: null, pendencia: carro.pendencia ?? null };
}

/**
 * Lê uma alternativa sem mexer em nada: devolve a nota, a resposta e o estado que resultaria dela.
 * @returns {{nota: number, resposta?: object, estado?: object}}
 */
function interpretar(ctx, estado, texto) {
  const p = palavras(texto);
  if (p.length === 0) return { nota: 0 };
  const c = lerCarro(p, ctx.modelos, ctx.series);
  const lidoPapo = lerPapo(p);
  const lidaPergunta = lerPergunta(p);
  const assunto = (lidaPergunta !== null || lidoPapo !== null) ? 2 : 0;
  const carro = lerDoCarro(ctx, estado, p, c);
  const nota = (carro?.nota ?? 0) + assunto;
  if (nota === 0) return { nota: 0 };

  // dentro da alternativa: carro vence papo; pergunta vence papo; papo vence sem-dado
  let pergunta = lidaPergunta;
  let papo = lidoPapo?.tipo === 'ofensa' ? null : lidoPapo;
  if (pergunta !== null && pergunta !== 'sem-dado') papo = null;
  else if (papo) { pergunta = null; if (carro && carro.tipo !== 'ambiguo') papo = null; }
  const temCarro = carro !== null && carro.tipo !== 'ambiguo';
  const novo = { ...estado, falhas: 0 };

  if (papo) return { nota, ...doPapo(estado, papo, novo) };

  if (pergunta !== null && IMEDIATAS.has(pergunta)) {
    const depois = temCarro ? aplicarCarro(novo, carro) : novo;
    const r = resposta(FALAS_IMEDIATAS[pergunta], null, false, 'neutro');
    return { nota, resposta: r, estado: { ...depois, guardada: temCarro && carro.tipo === 'completo' ? null : depois.guardada, ultima: r } };
  }

  if (!carro) {
    if (pergunta === null) return { nota: 0 };
    if (estado.ativo) {
      const r = responderDoCarro(ctx, estado.ativo, pergunta, false);
      return { nota, resposta: r, estado: { ...novo, ultima: r } };
    }
    const fala = estado.pendencia ? estado.pendencia.pergunta : FALAS.semCarro;
    const r = resposta(fala, null, true, 'curioso');
    return { nota, resposta: r, estado: { ...novo, guardada: pergunta, ultima: r } };
  }

  if (carro.tipo === 'ambiguo') {
    if (pergunta === null) return { nota: 0 };
    const r = resposta(FALAS.semCarro, null, true, 'curioso');
    return { nota, resposta: r, estado: { ...novo, ativo: null, pendencia: null, guardada: pergunta, ultima: r } };
  }

  const depois = aplicarCarro(novo, carro);
  if (carro.tipo === 'completo') {
    const r = responderDoCarro(ctx, carro, pergunta ?? estado.guardada, carro.agora);
    return { nota, resposta: r, estado: { ...depois, guardada: null, ultima: r } };
  }
  // pergunta (o Kolbi quer saber mais) ou fora (a base não tem): a pergunta do mecânico espera
  const perguntar = carro.tipo === 'pergunta';
  const r = resposta(carro.fala, null, perguntar, perguntar ? 'curioso' : 'neutro');
  const guardada = carro.esquece ? null : (pergunta ?? estado.guardada);
  return { nota, resposta: r, estado: { ...depois, guardada, ultima: r } };
}

function doPapo(estado, papo, novo) {
  if (papo.tipo === 'repetir') {
    const r = estado.ultima ?? resposta(FALAS.semUltima, null, true, 'curioso');
    return { resposta: r, estado: novo };
  }
  if (papo.tipo === 'parar' || papo.tipo === 'tchau') {
    const r = resposta(papo.tipo === 'parar' ? FALAS.parar : papo.fala, null, false, papo.expressao);
    return { resposta: r, estado: { ...novo, pendencia: null, guardada: null, ultima: r } };
  }
  const r = resposta(papo.fala, null, papo.tipo === 'oi', papo.expressao);
  return { resposta: r, estado: { ...novo, ultima: r } };
}

function naoEntendi(estado) {
  let fala = FALAS.naoPeguei;
  let perguntar = false;
  if (estado.falhas === 0) {
    perguntar = true;
    if (estado.pendencia) fala = `Não entendi. ${estado.pendencia.curta}`;
    else fala = estado.ativo ? FALAS.naoEntendiComCarro : FALAS.naoEntendiSemCarro;
  }
  return { entendeu: false, ouvi: '', fala, cartao: null, perguntar, expressao: 'curioso' };
}

/**
 * @param {{base?: import('../tipos.js').Base, anoAtual?: number}} [opcoes]
 */
export function criarConversa({ base, anoAtual = new Date().getFullYear() } = {}) {
  const ctx = criarContexto({ base, anoAtual });
  let estado = ESTADO_INICIAL;

  return {
    /**
     * @param {string[]} alternativas
     * @returns {import('../tipos.js').Resposta}
     */
    entender(alternativas) {
      const lista = Array.isArray(alternativas) ? alternativas.map((a) => (typeof a === 'string' ? a : '')) : [];

      if (lista.length > 0 && temOfensa(palavras(lista[0]))) {
        const papo = lerPapo(palavras(lista[0]));
        const r = resposta(papo.fala, null, false, papo.expressao);
        estado = { ...estado, falhas: 0, ultima: r };
        return { entendeu: true, ouvi: lista[0], ...r };
      }

      let melhor = null;
      let ouvi = '';
      for (const texto of lista) {
        const lido = interpretar(ctx, estado, texto);
        if (lido.nota > (melhor?.nota ?? 0)) { melhor = lido; ouvi = texto; }
      }
      if (!melhor) {
        const r = naoEntendi(estado);
        estado = { ...estado, falhas: estado.falhas + 1 };
        return r;
      }
      estado = melhor.estado;
      return { entendeu: true, ouvi, ...melhor.resposta };
    },

    carro: () => (estado.ativo ? { versao: estado.ativo.versao, ano: estado.ativo.ano } : null),
  };
}
