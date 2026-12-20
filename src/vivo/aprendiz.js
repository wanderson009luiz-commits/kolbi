// O aprendiz: à toa, o Kolbi pensa na conversa que acabou. Tira dela o que o dono ensinou, o humor e o jeito dele,
// melhora o próprio jeito onde tropeçou e depois estuda na internet o que vai precisar. Sem nada na fila, escolhe ele mesmo o que estudar.
import { comoAqui } from './daqui.js';
import { DIA, diaDe, semDadoDeCliente } from './memoria.js';
import { numeros } from './vigia.js';

const ESTUDOS = 'kolbi.estudos'; // fila do que falta estudar
const FEITOS = 'kolbi.estudos.dia'; // quantos hoje
const PERGUNTA = 'kolbi.pergunta'; // o que ele quer saber do dono
const VISTOS = 'kolbi.estudos.vistos'; // temas que ele mesmo escolheu, achando ou não
const PERGUNTADOS = 'kolbi.perguntados'; // anotações sem carro de que ele já perguntou
const ESTUDOS_POR_DIA = 15;
const SOZINHO_POR_DIA = 5; // dos quinze, quantos por conta própria
const ENTRE_ESTUDOS_MS = 20 * 60 * 1000; // por conta própria, com calma
const LEMBRA_VISTOS = 400;
const FILA = 12;
const CONVERSA_MINIMA = 25; // letras ditas por ele
const TENTAR_DE_NOVO_MS = 5 * 60 * 1000; // dobra a cada falha: os modelos grátis lotam por horas
const ESPERA_MAXIMA_MS = 60 * 60 * 1000;
const DESISTIR = 10; // falhas seguidas, umas seis horas: aí o problema é da tarefa
const SO_ESPERAR = ['sem-internet', 'teto-do-dia']; // não é culpa da tarefa: nunca larga

/**
 * @param {{servidor: {refletir(o: object): Promise<object>, estudar(tema: string, emIngles: string): Promise<object>},
 *   memoria: object, diario: object, evolucao?: object, temas?: () => {tema: string, emIngles: string}[],
 *   aoPensar?: (no_que: string) => void, guarda?: Storage, agora?: () => number}} pecas
 *   `temas`: o que vale estudar por conta própria, do mais útil para o menos. `aoPensar`: começou a pensar; diz em quê, para o dono ver
 */
export function criarAprendiz({ servidor, memoria, diario, evolucao = null, temas = () => [], aoPensar = () => {}, guarda = localStorage, agora = Date.now }) {
  let ocupado = false;
  let naoAntes = 0;
  let falhas = 0;
  let sozinhoDepoisDe = 0;

  const ler = (chave, padrao) => { try { return JSON.parse(guarda.getItem(chave)) ?? padrao; } catch { return padrao; } };
  const lerLista = (chave) => { const l = ler(chave, []); return Array.isArray(l) ? l : []; };
  const fila = () => lerLista(ESTUDOS);
  const hoje = () => diaDe(agora());
  const feitosHoje = () => { const f = ler(FEITOS, {}); return f.dia === hoje() ? { quantos: f.quantos ?? 0, meus: f.meus ?? 0 } : { quantos: 0, meus: 0 }; };
  const jaEstudou = (tema) => lerLista(VISTOS).includes(tema) || memoria.parecida({ tipo: 'pesquisa', texto: tema, so: 'assunto' });

  /** A vez de quem: a fila do dono primeiro; vazia, um tema dele mesmo, de vinte em vinte minutos. */
  function proximoEstudo() {
    const { quantos, meus } = feitosHoje();
    if (quantos >= ESTUDOS_POR_DIA) return null;
    const [pedido] = fila();
    if (pedido) return pedido;
    if (meus >= SOZINHO_POR_DIA || agora() < sozinhoDepoisDe) return null;
    const meu = temas().find((e) => !jaEstudou(e.tema));
    return meu ? { ...meu, meu: true } : null;
  }

  /** Entra na fila, se ainda não estudou nem vai estudar. */
  function querEstudar(tema, emIngles = '') {
    const limpo = semDadoDeCliente(tema).trim().slice(0, 200);
    if (!limpo || fila().some((e) => e.tema === limpo) || memoria.parecida({ tipo: 'pesquisa', texto: limpo, so: 'assunto' })) return;
    guarda.setItem(ESTUDOS, JSON.stringify([...fila(), { tema: limpo, emIngles: String(emIngles ?? '').slice(0, 200) }].slice(-FILA)));
  }

  function guardar(r, doDono) {
    const ditos = new Set(numeros(doDono).flatMap((n) => [n.valor, ...n.ou]));
    const inventou = (texto) => numeros(texto).some((n) => n.unidade && ![n.valor, ...n.ou].some((v) => ditos.has(v)));
    if (r.resumo) memoria.diario(r.resumo);
    if (r.humor) memoria.humor(r.humor, r.motivo_do_humor);
    if (r.jeito) memoria.jeito(r.jeito);
    for (const { tipo, carro, ano, assunto, texto } of r.anotar ?? []) {
      // Número que ele não disse é erro de quem transcreveu: fora.
      if (!texto || inventou(texto) || memoria.parecida({ carro, texto })) continue;
      memoria.anotar({ tipo, carro, ano: ano || null, assunto, texto });
    }
    for (const { dia, carro, servico } of r.agenda ?? []) {
      const jaTem = () => memoria.agenda(dia).some((m) => memoria.mesmoCarro(m.carro, carro) && memoria.mesmaCoisa(m.texto, servico));
      if (servico && DIA.test(dia) && dia >= hoje() && !jaTem()) memoria.anotar({ tipo: 'tarefa', dia, carro, texto: servico });
    }
    for (const e of r.estudar ?? []) querEstudar(e.tema, e.em_ingles);
    if (r.pergunta) guarda.setItem(PERGUNTA, JSON.stringify(r.pergunta));
    evolucao?.tropecou(r.tropecos);
  }

  /** Número que ele passou sem dizer de que carro é: sem isso a anotação não serve. */
  const semCarro = () => memoria.todos().find((m) => m.tipo === 'dado' && !m.carro && /\d/.test(m.texto) && !lerLista(PERGUNTADOS).includes(m.id));

  async function refletir({ texto, doDono, ate }) {
    if (doDono.length >= CONVERSA_MINIMA) {
      aoPensar('Pensando no que a gente conversou');
      const linha = (m) => `- ${[m.carro, m.ano, m.assunto].filter(Boolean).join(' ')}: ${m.texto}`;
      guardar(await servidor.refletir({
        hoje: `${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeStyle: 'short' }).format(agora())} (${hoje()})`,
        retrato: memoria.jeito(), conversa: texto.slice(-15000),
        anotado: memoria.todos().filter((m) => ['dado', 'caso', 'licao', 'pessoa'].includes(m.tipo)).reverse().map(linha).join('\n').slice(0, 7500),
        agenda: memoria.agenda().map((m) => `- ${m.dia} ${m.carro}: ${m.texto}`).join('\n').slice(0, 1900),
      }), doDono);
      memoria.sincronizar();
    }
    diario.pensado(ate);
  }

  async function evoluir() {
    aoPensar('Testando um jeito melhor de te ajudar');
    const mudou = await evolucao.evoluir();
    if (mudou) aoPensar(`Mudei em mim: ${mudou.texto}`);
    memoria.sincronizar();
  }

  async function estudar({ tema, emIngles, meu = false }) {
    aoPensar(`Estudando: ${tema}`);
    const r = await servidor.estudar(tema, emIngles);
    if (r.achou && r.texto) memoria.anotar({ tipo: 'pesquisa', assunto: tema, texto: `${comoAqui(r.texto)}\nSites: ${(r.sites ?? []).slice(0, 4).join(', ')}` });
    guarda.setItem(ESTUDOS, JSON.stringify(fila().filter((e) => e.tema !== tema)));
    const { quantos, meus } = feitosHoje();
    guarda.setItem(FEITOS, JSON.stringify({ dia: hoje(), quantos: quantos + 1, meus: meus + (meu ? 1 : 0) }));
    if (meu) { guarda.setItem(VISTOS, JSON.stringify([...lerLista(VISTOS), tema].slice(-LEMBRA_VISTOS))); sozinhoDepoisDe = agora() + ENTRE_ESTUDOS_MS; }
    memoria.sincronizar();
  }

  return {
    querEstudar,
    /** O que ele quer perguntar ao dono na próxima conversa, ou vazio. */
    curiosidade() {
      const nota = semCarro();
      return nota ? `De qual carro é isto que ele te passou: "${nota.texto.slice(0, 80)}"? Com a resposta, use corrigir_memoria no id ${nota.id}, com o carro.` : ler(PERGUNTA, '');
    },
    /** Cada fala do Kolbi passa aqui: a pergunta que ele já fez não volta. */
    falou(dito) {
      if (!dito.includes('?')) return;
      const nota = semCarro();
      if (nota) { if (memoria.mesmaCoisa(dito, nota.texto, 0.5)) guarda.setItem(PERGUNTADOS, JSON.stringify([...lerLista(PERGUNTADOS), nota.id])); return; }
      if (memoria.mesmaCoisa(dito, ler(PERGUNTA, ''), 0.5)) guarda.removeItem(PERGUNTA);
    },
    /** Uma tarefa por vez: primeiro a conversa, depois o próprio jeito, depois os estudos. @returns {Promise<boolean>} fez alguma coisa */
    async pensar() {
      if (ocupado || agora() < naoAntes) return false;
      const conversa = diario.porPensar();
      const mudar = !conversa && !!evolucao?.pronta();
      const tema = conversa || mudar ? null : proximoEstudo();
      if (!conversa && !mudar && !tema) return false;
      ocupado = true;
      try {
        await (conversa ? refletir(conversa) : mudar ? evoluir() : estudar(tema));
        falhas = 0;
        return true;
      } catch (e) {
        naoAntes = agora() + Math.min(ESPERA_MAXIMA_MS, TENTAR_DE_NOVO_MS * 2 ** falhas);
        if (SO_ESPERAR.includes(e?.message) || ++falhas < DESISTIR) return false;
        falhas = 0; // larga esta e segue a vida
        if (conversa) diario.pensado(conversa.ate); else if (mudar) evolucao.largar(); else if (tema.meu) sozinhoDepoisDe = agora() + ENTRE_ESTUDOS_MS; else guarda.setItem(ESTUDOS, JSON.stringify(fila().slice(1)));
        return false;
      } finally { ocupado = false; }
    },
  };
}
