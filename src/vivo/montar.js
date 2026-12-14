// Junta as peças do Kolbi ao vivo: ouvido, voz, memória, ferramentas e a conversa com a IA.
import { criarConsulta } from '../base/consulta.js';
import { criarProtocolo } from '../cabeca/protocolo.js';
import { criarMostrador } from '../tela/mostrador.js';
import { criarAltoFalante } from './altofalante.js';
import { criarAparelho } from './aparelho.js';
import { criarAprendiz } from './aprendiz.js';
import { tirarFoto } from './camera.js';
import { criarCorpo } from './corpo.js';
import { criarCronometro, porExtenso, somDeAlarme } from './cronometro.js';
import { criarDetector } from './detector.js';
import { criarDiario } from './diario.js';
import { criarFerramentas, declaracoes, VOZES } from './ferramentas.js';
import { montarInstrucao, montarSetup } from './instrucao.js';
import { criarMemoria, diaDe } from './memoria.js';
import { criarMicrofone } from './microfone.js';
import { criarNome } from './nome.js';
import { abrirSessao } from './sessao.js';
import { criarVigia } from './vigia.js';
import { criarVivo } from './vivo.js';

const VOZ = 'kolbi.voz';
const VOZ_PADRAO = 'Puck';
const RELIGAR_MS = 3000;
const SINCRONIZAR_MS = 10 * 60 * 1000;
const PENSAR_A_CADA_MS = 5000;
const SOSSEGO_MS = 8000; // calado há este tempo: pode pensar na conversa que acabou
const SAUDACAO = 'kolbi.saudacao';
const SUMIU_MS = 3 * 60 * 60 * 1000;
const TAXA_ALARME = 16000;

/** @param {{servidor: object, humor: object, motor: object, cartao: object, legenda: object, aoMudar?: (e: string) => void}} pecas */
export function montarVivo({ servidor, humor, motor, cartao, legenda, aoMudar }) {
  const memoria = criarMemoria({ servidor });
  const protocolo = criarProtocolo();
  const vigia = criarVigia();
  const aparelho = criarAparelho();
  const altofalante = criarAltoFalante({ contexto: new AudioContext() });
  const diario = criarDiario();
  const aprendiz = criarAprendiz({
    servidor, memoria, diario,
    aoPensar(no_que) { vivo.reagir('pensando', 4000); legenda.mostrar(no_que, { ms: 6000 }); },
  });
  let vivo = null;
  let sossegadoDesde = Date.now();

  const alarme = somDeAlarme(TAXA_ALARME);
  const cronometro = criarCronometro({
    mostrar: criarMostrador({ raiz: document.body }),
    tocar() { altofalante.tocar(alarme, TAXA_ALARME); altofalante.fimDaFrase(); },
    aoAcabar({ nome, segundos, atraso }) {
      vivo.reagir('susto', 1500);
      vivo.dizer(`(Acabou o tempo de "${nome}": ${porExtenso(segundos)}${atraso > 60000 ? `, há ${porExtenso(Math.round(atraso / 60000) * 60)}` : ''}. Avise seu dono agora, em voz alta, em uma frase curta, dizendo de que é.)`);
    },
  });

  /** Chegou alguém e faz três horas que ninguém conversa com ele: ele puxa assunto. */
  function chegou() {
    const ultima = Number(localStorage.getItem(SAUDACAO)) || 0;
    if (Date.now() - ultima < SUMIU_MS) return;
    localStorage.setItem(SAUDACAO, String(Date.now()));
    const primeira = diaDe(ultima) !== diaDe(Date.now());
    vivo.dizer(`(Alguém chegou na sua frente, deve ser seu dono. ${primeira ? 'É a primeira vez hoje. ' : ''}Cumprimente do jeito dele em uma frase. ${primeira ? 'Se tem agenda hoje, diga quantos carros faltam; se estudou algo sobre um deles, conte o principal. ' : ''}Depois espere: se ele não responder, silêncio.)`);
  }

  const corpo = globalThis.KolbiNativo ? criarCorpo({
    nativo: globalThis.KolbiNativo,
    reagir: (nome, ms) => vivo.reagir(nome, ms),
    avisar: (texto) => legenda.mostrar(texto, { ms: 8000 }),
    ocupado: () => ['abrindo', 'conversa'].includes(vivo.estado()),
    aoChegar: chegou,
  }) : null;
  if (corpo) globalThis.kolbiAparelho = corpo.receber; // o app chama esta função a cada fato
  const nome = corpo && criarNome();

  const microfone = criarMicrofone({ aoQuadro: (som) => vivo.quadro(som), aoCair: religar, cancelarEco: !corpo });
  function religar() {
    setTimeout(() => { if (vivo.estado() !== 'desligado') microfone.ligar().catch(religar); }, RELIGAR_MS);
  }

  const voz = () => (VOZES[localStorage.getItem(VOZ)] ? localStorage.getItem(VOZ) : VOZ_PADRAO);
  const executar = criarFerramentas({
    consulta: criarConsulta(), memoria, protocolo, cartao, vigia, aparelho, cronometro, pesquisar: servidor.pesquisar, tirarFoto: corpo ? corpo.comCameraLivre(tirarFoto) : tirarFoto,
    humor: { mostrar: (nome, ms) => vivo.reagir(nome, ms) },
    ouvido: () => vivo.ouvido(),
    acoes: {
      voz: (nome) => { localStorage.setItem(VOZ, nome); vivo.trocarVoz(); },
      dormir: () => vivo.dormir(),
      estudar: aprendiz.querEstudar,
    },
  });

  vivo = criarVivo({
    servidor, microfone, altofalante, detector: criarDetector(), abrirSessao, executar, vigia, humor, motor, cartao, legenda,
    nome, corpo,
    aoMudar(estado) { sossegadoDesde = Date.now(); aoMudar?.(estado); },
    aoConversar(dono, kolbi) {
      diario.registrar(dono, kolbi);
      aprendiz.falou(kolbi);
      if (!dono) return;
      cronometro.calar(); // ele respondeu: já ouviu o alarme
      localStorage.setItem(SAUDACAO, String(Date.now())); // já conversaram: não precisa cumprimentar
    },
    montarSetup({ modelo, retomar }) {
      const memorias = memoria.todos();
      vigia.permitir(memorias.map((m) => m.texto).join('. ')); // o que o dono ensinou ele pode dizer
      return montarSetup({
        modelo, voz: voz(), retomar,
        instrucao: montarInstrucao({
          agora: new Date(), memorias, passo: protocolo.onde(), noCelular: corpo !== null, curiosidade: aprendiz.curiosidade(),
          conversa: retomar ? '' : diario.recente(), // linha retomada já lembra
          cronometros: cronometro.todos().map((c) => `${c.nome}, ${c.falta === undefined ? `há ${porExtenso(c.passou)}` : `faltam ${porExtenso(c.falta)}`}`),
        }),
        declaracoes: declaracoes({ comAparelho: aparelho !== null }),
      });
    },
  });

  memoria.sincronizar();
  setInterval(() => memoria.sincronizar(), SINCRONIZAR_MS);
  window.addEventListener('online', () => memoria.sincronizar());
  setInterval(() => { if (vivo.estado() === 'atento' && Date.now() - sossegadoDesde > SOSSEGO_MS) aprendiz.pensar(); }, PENSAR_A_CADA_MS);

  return {
    ...vivo,
    atualizar() { vivo.atualizar(); cronometro.atualizar(); },
    /** Com alarme tocando, o toque só cala o alarme. */
    tocar() { if (cronometro.calar()) altofalante.parar(); else vivo.tocar(); },
    memoria,
    marcarTempo: (minutos) => cronometro.comecar({ segundos: minutos * 60 }),
    /** O que ele aprendeu, em frases curtas, para o dono conferir no painel. */
    aprendizado() {
      const todos = memoria.todos();
      const conta = (...tipos) => todos.filter((m) => tipos.includes(m.tipo)).length;
      const humorDele = todos.filter((m) => m.tipo === 'humor').at(-1)?.texto;
      return [
        `Você me ensinou: ${conta('dado', 'caso', 'licao', 'pessoa')}`, `Estudei na internet: ${conta('pesquisa')}`, `Agenda de hoje: ${memoria.agenda(diaDe(Date.now())).length}`,
        humorDele ? `Seu humor: ${humorDele}` : '', memoria.jeito() ? `Seu jeito:\n${memoria.jeito()}` : '',
      ].filter(Boolean);
    },
    escutaNome: () => !!nome?.pronto(),
    /** O navegador só solta o som depois de um toque; no app, já nasce solto. */
    soltarSom: () => Promise.all([microfone.retomar(), altofalante.retomar()]),
    somSolto: () => microfone.ligado() && altofalante.pronto(),
  };
}
