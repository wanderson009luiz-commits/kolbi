// A conversa: junta o carro, a pergunta e o papo com a base. Funções puras sobre um estado pequeno;
// só `entender` guarda o estado novo. Nenhum número técnico nasce aqui: quem fala é o dado da base.
import { palavras } from './texto.js';
import { lerCarro, lerAnoSolto, lerOutroCarro, TEM_UNIDADE, NUMEROS_AMG } from './carro.js';
import { lerPergunta, VOCABULARIO, PALAVRAS_DE_APERTO, PALAVRAS_DE_PRESSAO, viscosidadeEm } from './perguntas.js';
import { lerPapo, temOfensa } from './papo.js';
import { criarConsulta } from '../base/consulta.js';
import {
  FALAS, listaCom, rotuloDaClasse, foraDaBase, foraDosAnos, duasVersoes, falaDoCarro, falaDoDado, cartaoDoDado, cartaoDoCarro,
  perguntaDoAno, perguntaSemModelo, perguntaDaVersao, perguntaDoModelo,
} from './falas.js';

/**
 * Estado: o carro ativo, a pendência (a pergunta que o Kolbi fez), a pergunta guardada do mecânico,
 * quantas vezes seguidas não entendeu e a última resposta. `lembrar`: a última frase não foi entendida, então a próxima
 * resposta sobre um dado do carro leva o nome do carro ativo (papo e torque do motor não gastam o aviso).
 * Pendência: `ano` (candidatas do mesmo escopo), `modelo` (opcoes entre as candidatas; `null` = qualquer modelo, só o ano dito)
 * ou `versao` (opcoes = duas versões do mesmo modelo e ano).
 */
const ESTADO_INICIAL = { ativo: null, pendencia: null, guardada: null, falhas: 0, ultima: null, ultimoEm: null, velho: false, lembrar: false };

/** Sem frase entendida por este tempo, o Kolbi já não confia no carro ativo: a resposta seguinte diz de qual carro é. */
export const LEMBRAR_MS = 300000;

const IMEDIATAS = new Set(['torque-motor', 'protocolo', 'sem-dado']);

const lista = (texto) => new Set(texto.split(/\s+/));
/** Palavras que não dizem nada de carro e podem cercar um ano: "e 2020", "não, é 2020", "quis dizer 2020". */
const LIGACAO = lista('e o a os as um uma do da de no na em pra para ano modelo agora se for foi nao quis dizer errei desculpa troca trocar muda mudar corrige entao na verdade sim eh sao ah hum acho que tipo ele ela esse essa este esta carro aqui');
/** Fala de oficina que acompanha uma pergunta sem ser dado de carro: "qual óleo eu uso nele", "me fala o óleo". */
const FALA_COMUM = lista('vai ai eu uso nele me fala falar quero saber kolbi kolby colbi colby kolb colb kobi cobi kobe ei pressao w zero ele ela dele dela isso esse essa tem que carro');
const OUTRO_CARRO = /^(kolbi )?(outro carro|proximo carro|novo carro|trocar de carro|mudar de carro)$/;
const AMBIGUO = Symbol('ambiguo');
const INICIOS_SOLTOS = new Set(['e', 'a', 'o', 'um', 'uma']);
const conhecida = (t) => /^\d+$/.test(t) || LIGACAO.has(t) || FALA_COMUM.has(t) || VOCABULARIO.has(t);
const ehNumero3 = (t) => /^\d{3}$/.test(t ?? '');
const sigla = (modelo) => modelo.split(' ')[0];
const numeroDo = (modelo) => modelo.split(' ')[1] ?? '';
const distintos = (lista) => [...new Set(lista)];
const rotulo = (escopo) => (escopo.tipo === 'modelo' ? escopo.nome : escopo.tipo === 'familia' ? rotuloDaClasse(escopo.sigla) : listaCom(escopo.series));

/** Respondendo a uma pergunta do Kolbi, "é a 300" e "a 200" são só o número: tira o "e", "a" e "o" do começo. */
function semInicio(p) {
  let i = 0;
  while (i < p.length && INICIOS_SOLTOS.has(p[i])) i++;
  return p.slice(i);
}

function criarContexto({ base, anoAtual }) {
  const consulta = criarConsulta({ base, anoAtual });
  const modelos = consulta.modelos();
  return { consulta, modelos, series: consulta.series(), todas: modelos.flatMap((m) => consulta.versoesDe(m, null)) };
}

// ---------------------------------------------------------------- do carro dito ao carro certo

/** As versões que ainda valem no ano, dentro de `candidatas`. */
const valemNoAno = (ctx, candidatas, ano) => candidatas.filter((v) => ctx.consulta.versoesDe(v.modelo, ano).some((x) => x.id === v.id));

/** O que o mecânico citou: família, série(s), modelo, algo fora da base ou nada que se entenda. */
function mencaoDe(ctx, c, p) {
  if (!c.modelo && !c.familia && c.series.length === 0) {
    const outro = lerOutroCarro(p);
    if (outro) return { tipo: 'fora', fala: outro.tipo === 'van' ? foraDaBase(outro.nome) : FALAS.outraMarca, esquece: true };
  }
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
    return { tipo: 'fora', fala: foraDaBase(c.desconhecido), esquece: true };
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
    return { tipo: 'pergunta', fala: pergunta, pendencia: { tipo: 'modelo', escopo, opcoes, candidatas: vigentes, todas: candidatas, ano, pergunta, curta: pergunta } };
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
    const q = semInicio(p);
    const lido = lerCarro(q, ctx.modelos, ctx.series);
    if (lido.ambiguo || lido.desconhecido || lido.familia) return null;
    let modelo = null;
    if (lido.modelo) {
      if (!pend.opcoes.includes(lido.modelo)) return null;
      modelo = lido.modelo;
    } else {
      const numeros = q.filter((t, i) => ehNumero3(t) && !TEM_UNIDADE(q, i));
      const pelaNumero = pend.opcoes.filter((m) => numeros.includes(numeroDo(m)));
      const diesel = (m) => m.endsWith(' d');
      if (pelaNumero.length === 1) modelo = pelaNumero[0];
      else if (numeros.length === 0 && q.includes('diesel') && pend.opcoes.filter(diesel).length === 1) modelo = pend.opcoes.find(diesel);
      else if (numeros.length === 0 && q.includes('gasolina') && pend.opcoes.filter((m) => !diesel(m)).length === 1) modelo = pend.opcoes.find((m) => !diesel(m));
    }
    if (!modelo) {
      // só o ano: a família ou a série não se esquecem
      const soAno = lerAnoDaFrase(q, lido);
      return typeof soAno === 'number' ? resolver(ctx, pend.escopo, pend.todas, soAno) : null;
    }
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
 * Ano solto, numa frase sem modelo, família nem série. Dois dígitos só valem com palavras de ligação em volta
 * ("e 20", "troca pra 2020"); quatro dígitos aceitam também as palavras de pergunta ("quanto de óleo no 2019").
 * Com palavra desconhecida junto, o ano de quatro dígitos deixa a frase ambígua e o de dois é ignorado.
 * @returns {number|typeof AMBIGUO|null}
 */
function lerAnoDaFrase(p, c) {
  const soltas = p.filter((t) => !/^\d+$/.test(t));
  if (c.ano !== null) return soltas.every((t) => LIGACAO.has(t) || VOCABULARIO.has(t)) ? c.ano : AMBIGUO;
  const doisDigitos = lerAnoSolto(p);
  if (doisDigitos === null || soltas.every((t) => LIGACAO.has(t))) return doisDigitos;
  // "óleo do 19", "o 19 leva quanto de óleo": com uma pergunta em volta, o ano curto vale depois de "do", "no" ou "o"
  const ok = explicados(p);
  const junto = p.some((t, i) => /^\d{2}$/.test(t) && !ok.has(i) && (DE_CARRO.has(p[i - 1]) || ['no', 'na', 'o', 'a'].includes(p[i - 1])));
  const daPergunta = CAMPOS_SEM_MEDIDA.has(lerPergunta(p)) && !falaDeMedida(p);
  return junto && daPergunta && soltas.every((t) => LIGACAO.has(t) || VOCABULARIO.has(t)) ? doisDigitos : null;
}

// Com um carro ativo, a frase pode citar outro sem dizer o nome: "a 250 leva quanto", "óleo da 45", "o diesel".
// Número que a frase não explica nunca passa calado: ou é outro carro, e o Kolbi pergunta, ou a resposta leva o nome do ativo.
const DE_CARRO = lista('do da dos das desse dessa deste desta daquele daquela');
const EM_CARRO = lista('no na nos nas num numa nesse nessa neste nesta naquele naquela pro pra motor m');
const ARTIGO_DE_CARRO = lista('o a os as um uma esse essa este esta outro outra');
const FRASE_CORTADA = lista('do da dos das no na nos nas num numa pro pra');
const NORMAS_MB = lista('226 228 229 231 235 236 239 325 326 331 340 345');
/** Campos em que um número de 3 dígitos, em qualquer lugar da frase, só pode ser carro (no pneu e na roda pode ser medida). */
const CAMPOS_SEM_MEDIDA = lista('oleo norma tanque freio arrefecimento motor');
const CAMPOS_DO_COMBUSTIVEL = lista('oleo norma freio arrefecimento pneu roda sem-dado');
const DIESEL_DITO = lista('d diesel cdi');
const curto = (t) => /^\d{1,2}$/.test(t ?? '');
const numerosDe = (v) => [numeroDo(v.modelo), v.serie.slice(1), v.motor.replace(/\D/g, '')];
const ehDaBase = (ctx, numero) => ctx.todas.some((v) => numerosDe(v).includes(numero));
const ehDiesel = (versao) => versao.modelo.endsWith(' d');
const combustivelContrario = (versao) => (ehDiesel(versao) ? 'gasolina' : 'diesel');
const fala = (p, palavrasDe) => p.some((t) => palavrasDe.has(t));
const falaDeMedida = (p) => fala(p, PALAVRAS_DE_APERTO) || fala(p, PALAVRAS_DE_PRESSAO);

/** Posições de medida com unidade ("5,5 litros"), norma ("229.51"), viscosidade ("5w30"), pneu ("205 55 r 16") e DOT. */
function explicados(p) {
  const ok = new Set();
  p.forEach((t, i) => {
    if (TEM_UNIDADE(p, i)) { ok.add(i); if (curto(p[i - 1])) ok.add(i - 1); }
    if (NORMAS_MB.has(t)) { const k = p[i + 1] === 'ponto' ? i + 2 : i + 1; if (curto(p[k])) ok.add(i).add(k); }
    if (/^[1-3]\d5$/.test(t) && /^[3-8][05]$/.test(p[i + 1] ?? '')) ok.add(i).add(i + 1).add(p[i + 2] === 'r' ? i + 3 : i + 2);
    if (t === 'dot' || (t === 'e' && ['litro', 'litros'].includes(p[i - 1]))) ok.add(i + 1); // "6 litros e 300"
    for (const k of viscosidadeEm(p, i)) ok.add(k);
  });
  return ok;
}

/** Posições dos números que a frase não explica e não são do carro ativo. */
function numerosSoltos(ctx, { versao, ano }, p) {
  const meus = new Set([...numerosDe(versao), String(ano).slice(2)]);
  const ok = explicados(p);
  const aperto = fala(p, PALAVRAS_DE_APERTO);
  const medida = falaDeMedida(p);
  return [...p.keys()].filter((i) => {
    const t = p[i];
    if (!/^\d{1,3}$/.test(t) || ok.has(i)) return false;
    if (meus.has(t)) return DIESEL_DITO.has(p[i + 1]) && !ehDiesel(versao); // "da 200 d", com o C 200 a gasolina
    const deCarro = DE_CARRO.has(p[i - 1]);
    if (ehNumero3(t)) return !(aperto && !deCarro && !ehDaBase(ctx, t) && Number(t) <= 200); // "aperta a roda no 150"
    return deCarro || !medida; // "calibra no 35", "as 4 rodas"
  });
}

function deOutroCarro(ctx, ativo, p) {
  const pergunta = lerPergunta(p);
  const { versao } = ativo;
  if (FRASE_CORTADA.has(p.at(-1)) && pergunta !== null) return true;
  const juntoDeCarro = (i) => DE_CARRO.has(p[i - 1]) || EM_CARRO.has(p[i - 1]);
  const contrario = combustivelContrario(versao);
  if (p.some((t, i) => t === contrario && (juntoDeCarro(i) || CAMPOS_DO_COMBUSTIVEL.has(pergunta)))) return true;
  if (!p.some(ehNumero3) && p.some((t, i) => t === 'amg' && juntoDeCarro(i)) && !/amg/i.test(versao.modelo)) return true;
  return numerosSoltos(ctx, ativo, p).some((i) => {
    const t = p[i];
    if (!ehNumero3(t) && !(NUMEROS_AMG.has(t) && !/^\d+$/.test(p[i - 1] ?? ''))) return false; // número pequeno: só leva o nome na frente
    if (juntoDeCarro(i)) return true;
    if (ARTIGO_DE_CARRO.has(p[i - 1])) return !falaDeMedida(p);
    if (!ehNumero3(t)) return false;
    if (pergunta !== null) return CAMPOS_SEM_MEDIDA.has(pergunta);
    return ehDaBase(ctx, t) || p.every((x) => /^\d+$/.test(x) || LIGACAO.has(x)); // "seu 200 22", "agora é o 350"
  });
}

/** "a 200 leva quanto de óleo", com o A 200 ativo: o "a" deixa o nome fraco, mas é o mesmo carro. Só com esse número na frase. */
function citaOAtivo({ versao }, p, c) {
  const [letra, numero] = versao.modelo.toLowerCase().split(' ');
  const numeros = [...p.keys()].filter((i) => /^\d+$/.test(p[i]));
  const i = numeros[0];
  return letra === 'a' && numeros.length === 1 && p[i] === numero && p[i - 1] === 'a' && !['l', 'ele'].includes(p[i - 2])
    && !DIESEL_DITO.has(p[i + 1]) && !p.includes(combustivelContrario(versao)) && !c.familia && c.series.length === 0;
}

/** A frase tem algo que não entendo: o nome do carro vai na frente, para o mecânico conferir de qual carro é o número. */
const temDuvida = (ctx, ativo, p) => p.some((t) => !conhecida(t) || t === combustivelContrario(ativo.versao)) || numerosSoltos(ctx, ativo, p).length > 0;

/**
 * O que a frase faz com o carro. `nota` é a parte do carro na nota da alternativa; `agora` diz que o carro foi dito ou completado agora.
 * @returns {{tipo: string, nota: number, agora: boolean}|null} null = a frase não fala de carro
 */
function lerDoCarro(ctx, estado, p, c) {
  const { pendencia, ativo } = estado;

  if (pendencia) {
    const r = pelaPendencia(ctx, pendencia, p, c);
    // a pendência dá "fora" e a frase traz modelo e ano: vale a frase nova ("GLA 2019" e depois "GLA 200 2021")
    if (r && !(r.tipo === 'fora' && c.modelo && c.ano !== null)) return { ...r, nota: 4, agora: true };
  }

  const m = mencaoDe(ctx, c, p);
  if (m?.tipo === 'ambiguo') {
    if (ativo && citaOAtivo(ativo, p, c)) return { tipo: 'completo', versao: ativo.versao, ano: ativo.ano, nota: 3, agora: true };
    return { tipo: 'ambiguo', nota: 0, agora: false };
  }
  if (m?.tipo === 'fora') return { tipo: 'fora', fala: m.fala, pendencia: null, esquece: true, nota: 1, agora: true };
  if (m) {
    const ano = c.ano ?? (pendencia?.tipo === 'modelo' && pendencia.opcoes === null ? pendencia.ano : null);
    const nota = m.tipo === 'modelo' ? (ano === null ? 3 : 4) : 1;
    // o mesmo modelo, família ou série do ativo, sem ano: o carro continua
    if (ano === null && ativo && m.candidatas.some((v) => v.id === ativo.versao.id)) {
      return { tipo: 'completo', versao: ativo.versao, ano: ativo.ano, nota, agora: true };
    }
    return { ...resolver(ctx, m.escopo, m.candidatas, ano), nota, agora: true };
  }

  if (ativo && deOutroCarro(ctx, ativo, p)) return { tipo: 'ambiguo', nota: 0, agora: false };

  // só o ano ("e 2020?")
  const solto = lerAnoDaFrase(p, c);
  if (solto === null) return null;
  if (solto === AMBIGUO) return { tipo: 'ambiguo', nota: 0, agora: false };
  const ano = solto;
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
function responderDoCarro(ctx, { versao, ano }, pergunta, agora, prefixar = agora) {
  const expressao = agora ? 'entendi' : 'neutro';
  if (pergunta === 'motor') return resposta(falaDoCarro(versao, ano), cartaoDoCarro(ctx.consulta, versao, ano), false, expressao);
  if (pergunta) {
    const dado = ctx.consulta.dadoDe(versao, ano, pergunta);
    // sem número a fala não pode parecer de outro carro: se o carro acabou de ser dito, o nome vai junto
    if (!dado) return resposta(prefixar ? `${versao.modelo} ${ano}. ${FALAS.semDado}` : FALAS.semDado, null, false, expressao);
    const quem = prefixar ? `${versao.modelo} ${ano}. ` : '';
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
  if (OUTRO_CARRO.test(p.join(' '))) {
    const r = resposta(FALAS.semCarro, null, true, 'curioso');
    return { nota: 2, resposta: r, estado: { ...estado, ativo: null, pendencia: null, guardada: null, falhas: 0, ultima: r } };
  }
  const c = lerCarro(p, ctx.modelos, ctx.series);
  const lidoPapo = lerPapo(p);
  const lidaPergunta = lerPergunta(p);
  const assunto = (lidaPergunta !== null || lidoPapo !== null) ? 2 : 0;
  const carro = lerDoCarro(ctx, estado, p, c);
  const nota = (carro?.nota ?? 0) + assunto;
  // frase ambígua, sem pendência aberta: o carro ativo não vale mais
  const ambigua = carro?.tipo === 'ambiguo' && !estado.pendencia;
  if (nota === 0) return ambigua ? { nota: 0, ...descartar(estado, null) } : { nota: 0 };

  // dentro da alternativa: carro vence papo; pergunta vence papo; papo vence sem-dado
  let pergunta = lidaPergunta;
  let papo = lidoPapo?.tipo === 'ofensa' ? null : lidoPapo;
  if (pergunta !== null && pergunta !== 'sem-dado') papo = null;
  else if (papo) { pergunta = null; if (carro && carro.tipo !== 'ambiguo') papo = null; }
  const temCarro = carro !== null && carro.tipo !== 'ambiguo';
  const novo = { ...estado, falhas: 0 };

  // `neutra`: a resposta não fala do carro, então não gasta o aviso de dizer o nome
  if (papo) return { nota, neutra: true, ...doPapo(estado, papo, novo) };

  if (pergunta !== null && IMEDIATAS.has(pergunta)) {
    const depois = temCarro ? aplicarCarro(novo, carro) : (ambigua ? { ...novo, ativo: null } : novo);
    const fala = carro?.tipo === 'fora' ? carro.fala : FALAS_IMEDIATAS[pergunta];
    const r = resposta(fala, null, false, 'neutro');
    return { nota, neutra: !temCarro, resposta: r, estado: { ...depois, guardada: temCarro && carro.tipo === 'completo' ? null : depois.guardada, ultima: r } };
  }

  if (!carro) {
    if (pergunta === null) return { nota: 0 };
    if (estado.ativo) {
      const r = responderDoCarro(ctx, estado.ativo, pergunta, false, estado.velho || temDuvida(ctx, estado.ativo, p));
      return { nota, resposta: r, estado: { ...novo, ultima: r } };
    }
    const fala = estado.pendencia ? estado.pendencia.pergunta : FALAS.semCarro;
    const r = resposta(fala, null, true, 'curioso');
    return { nota, resposta: r, estado: { ...novo, guardada: pergunta, ultima: r } };
  }

  if (carro.tipo === 'ambiguo') {
    if (pergunta === null) return { nota: 0 };
    if (ambigua) return { nota, ...descartar(estado, pergunta) };
    const r = resposta(FALAS.semCarro, null, true, 'curioso');
    return { nota, resposta: r, estado: { ...novo, ativo: null, pendencia: null, guardada: pergunta, ultima: r } };
  }

  const depois = aplicarCarro(novo, carro);
  if (carro.tipo === 'completo') {
    const r = responderDoCarro(ctx, carro, pergunta ?? estado.guardada, carro.agora, carro.agora || estado.velho);
    return { nota, resposta: r, estado: { ...depois, guardada: null, ultima: r } };
  }
  // pergunta (o Kolbi quer saber mais) ou fora (a base não tem): a pergunta do mecânico espera
  const perguntar = carro.tipo === 'pergunta';
  const r = resposta(carro.fala, null, perguntar, perguntar ? 'curioso' : 'neutro');
  const guardada = carro.esquece ? null : (pergunta ?? estado.guardada);
  return { nota, resposta: r, estado: { ...depois, guardada, ultima: r } };
}

/** Não sei de qual carro ele fala: apaga o ativo e pergunta; conta como não entendi. */
function descartar(estado, pergunta) {
  const primeira = estado.falhas === 0;
  const r = resposta(primeira ? FALAS.semCarro : FALAS.naoPeguei, null, primeira, 'curioso');
  return {
    resposta: r, naoEntendeu: true,
    estado: { ...estado, ativo: null, guardada: pergunta ?? estado.guardada, falhas: estado.falhas + 1, ultima: r },
  };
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
export function criarConversa({ base, anoAtual = new Date().getFullYear(), agora = () => Date.now() } = {}) {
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
        estado = { ...estado, falhas: 0, ultima: r, ultimoEm: agora() };
        return { entendeu: true, ouvi: lista[0], ...r };
      }

      // passou muito tempo sem frase entendida: o carro ativo vai na frente da resposta e as falhas recomeçam
      const demorou = estado.ultimoEm !== null && agora() - estado.ultimoEm >= LEMBRAR_MS;
      if (demorou) estado = { ...estado, falhas: 0 };
      const antes = { ...estado, velho: demorou || estado.lembrar };
      const guardar = (novo, neutra) => { estado = { ...novo, velho: false, lembrar: antes.velho && neutra && novo.ativo !== null, ultimoEm: agora() }; };

      let melhor = null;
      let ouvi = '';
      let ambigua = null;
      // A primeira alternativa que diz um modelo (da base ou não) fixa o carro; as de baixo só completam o mesmo modelo.
      // Se a de cima é ambígua, as de baixo só valem se disserem o modelo. (Família sem modelo em cima não fixa nada:
      // o teste "carro completo vence modelo sem ano, que vence família" manda a de baixo valer.)
      let nomeado = null;
      let duvidosa = false;
      for (const [i, texto] of lista.entries()) {
        const p = palavras(texto);
        const dito = lerCarro(p, ctx.modelos, ctx.series);
        const nome = dito.modelo ?? (dito.familia ? null : dito.desconhecido);
        if (nome && nomeado && nome !== nomeado) continue;
        if (!nome && duvidosa) continue;
        if (i === 0 && lerDoCarro(ctx, antes, p, dito)?.tipo === 'ambiguo') duvidosa = true;
        nomeado ??= nome;
        const lido = interpretar(ctx, antes, texto);
        if (lido.nota > (melhor?.nota ?? 0)) { melhor = lido; ouvi = texto; }
        else if (lido.nota === 0 && lido.naoEntendeu) ambigua ??= lido;
      }
      melhor ??= ambigua;
      if (melhor?.naoEntendeu) {
        estado = { ...melhor.estado, velho: false, lembrar: false };
        return { entendeu: false, ouvi: '', ...melhor.resposta };
      }
      if (!melhor) {
        const r = naoEntendi(estado);
        estado = { ...estado, falhas: estado.falhas + 1, lembrar: estado.ativo !== null };
        return r;
      }
      guardar(melhor.estado, melhor.neutra === true);
      return { entendeu: true, ouvi, ...melhor.resposta };
    },

    carro: () => (estado.ativo ? { versao: estado.ativo.versao, ano: estado.ativo.ano } : null),
  };
}
