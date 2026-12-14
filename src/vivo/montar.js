// Junta as peças do Kolbi ao vivo: ouvido, voz, memória, ferramentas e a conversa com a IA.
import { criarConsulta } from '../base/consulta.js';
import { criarProtocolo } from '../cabeca/protocolo.js';
import { criarAltoFalante } from './altofalante.js';
import { criarAparelho } from './aparelho.js';
import { tirarFoto } from './camera.js';
import { criarCorpo } from './corpo.js';
import { criarDetector } from './detector.js';
import { criarFerramentas, declaracoes, VOZES } from './ferramentas.js';
import { montarInstrucao, montarSetup } from './instrucao.js';
import { criarMemoria } from './memoria.js';
import { criarMicrofone } from './microfone.js';
import { criarNome } from './nome.js';
import { abrirSessao } from './sessao.js';
import { criarVigia } from './vigia.js';
import { criarVivo } from './vivo.js';

const VOZ = 'kolbi.voz';
const VOZ_PADRAO = 'Puck';
const RELIGAR_MS = 3000;
const SINCRONIZAR_MS = 10 * 60 * 1000;

/** @param {{servidor: object, humor: object, motor: object, cartao: object, legenda: object, aoMudar?: (e: string) => void}} pecas */
export function montarVivo({ servidor, humor, motor, cartao, legenda, aoMudar }) {
  const memoria = criarMemoria({ servidor });
  const protocolo = criarProtocolo();
  const vigia = criarVigia();
  const aparelho = criarAparelho();
  const altofalante = criarAltoFalante({ contexto: new AudioContext() });
  let vivo = null;
  const corpo = globalThis.KolbiNativo ? criarCorpo({
    nativo: globalThis.KolbiNativo,
    reagir: (nome, ms) => vivo.reagir(nome, ms),
    avisar: (texto) => legenda.mostrar(texto, { ms: 8000 }),
    ocupado: () => ['abrindo', 'conversa'].includes(vivo.estado()),
  }) : null;
  if (corpo) globalThis.kolbiAparelho = corpo.receber; // o app chama esta função a cada fato
  const nome = corpo && criarNome();

  const microfone = criarMicrofone({ aoQuadro: (som) => vivo.quadro(som), aoCair: religar, cancelarEco: !corpo });
  function religar() {
    setTimeout(() => { if (vivo.estado() !== 'desligado') microfone.ligar().catch(religar); }, RELIGAR_MS);
  }

  const voz = () => (VOZES[localStorage.getItem(VOZ)] ? localStorage.getItem(VOZ) : VOZ_PADRAO);
  const executar = criarFerramentas({
    consulta: criarConsulta(), memoria, protocolo, cartao, vigia, aparelho, tirarFoto: corpo ? corpo.comCameraLivre(tirarFoto) : tirarFoto,
    humor: { mostrar: (nome, ms) => vivo.reagir(nome, ms) },
    ouvido: () => vivo.ouvido(),
    acoes: {
      foto: (base64) => vivo.foto(base64),
      voz: (nome) => { localStorage.setItem(VOZ, nome); vivo.trocarVoz(); },
      dormir: () => vivo.dormir(),
    },
  });

  vivo = criarVivo({
    servidor, microfone, altofalante, detector: criarDetector(), abrirSessao, executar, vigia, humor, motor, cartao, legenda, aoMudar,
    nome, corpo,
    montarSetup({ modelo, retomar }) {
      const memorias = memoria.todos();
      vigia.permitir(memorias.map((m) => m.texto).join('. ')); // o que o dono ensinou ele pode dizer
      return montarSetup({
        modelo, voz: voz(), retomar,
        instrucao: montarInstrucao({ agora: new Date(), memorias, passo: protocolo.onde() }),
        declaracoes: declaracoes({ comAparelho: aparelho !== null }),
      });
    },
  });

  memoria.sincronizar();
  setInterval(() => memoria.sincronizar(), SINCRONIZAR_MS);
  window.addEventListener('online', () => memoria.sincronizar());

  return {
    ...vivo,
    memoria,
    escutaNome: () => !!nome?.pronto(),
    /** O navegador só solta o som depois de um toque; no app, já nasce solto. */
    soltarSom: () => Promise.all([microfone.retomar(), altofalante.retomar()]),
    somSolto: () => microfone.ligado() && altofalante.pronto(),
  };
}
