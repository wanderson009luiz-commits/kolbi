// Junta as peças do Kolbi ao vivo: ouvido, voz, memória, ferramentas e a conversa com a IA.
import { criarConsulta } from '../base/consulta.js';
import { criarFichas } from '../base/fichas.js';
import { saberDeOficina } from '../base/oficina.js';
import { criarProtocolo } from '../cabeca/protocolo.js';
import { criarMostrador } from '../tela/mostrador.js';
import { criarAltoFalante } from './altofalante.js';
import { criarAparelho } from './aparelho.js';
import { criarAprendiz } from './aprendiz.js';
import { criarCabeca } from './cabeca.js';
import { tirarFoto } from './camera.js';
import { criarCorpo } from './corpo.js';
import { criarCronometro, porExtenso, somDeAlarme } from './cronometro.js';
import { criarDetector } from './detector.js';
import { criarDiario } from './diario.js';
import { criarFerramentas, declaracoes, VOZES } from './ferramentas.js';
import { criarEvolucao } from './evolucao.js';
import { instrucaoSemInternet, montarInstrucao, montarSetup, QUEM } from './instrucao.js';
import { abrirLocal, SEMPRE } from './local.js';
import { criarMemoria, diaDe } from './memoria.js';
import { criarMicrofone } from './microfone.js';
import { criarNome } from './nome.js';
import { acharCarro } from './nomes.js';
import { criarReflexo } from './reflexo.js';
import { criarReserva } from './reserva.js';
import { abrirSessao } from './sessao.js';
import { criarVigia } from './vigia.js';
import { criarVivo } from './vivo.js';

const DE_OFICINA = /motor|carro|[oó]leo|frei|c[aâ]mbio|corre(?:ia|nte)|turb|bateria|suspens|dire[cç]|pneu|roda|v[aá]lvula|sensor|m[oó]dulo|el[eé]tric|vaza|barulho|falha|pastilha|disco|bomba|bico|vela|[aá]gua|radiador|mercedes/i;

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
  const fichas = criarFichas();
  const consulta = criarConsulta();
  const protocolo = criarProtocolo();
  const vigia = criarVigia();
  const aparelho = criarAparelho();
  const altofalante = criarAltoFalante({ contexto: new AudioContext() });
  const diario = criarDiario();
  const evolucao = criarEvolucao({
    servidor, memoria, quem: QUEM,
    ferramentas: declaracoes({ comAparelho: aparelho !== null }).map((d) => `- ${d.name}: ${d.description.split('. ')[0]}`).join('\n'),
  });
  const aprendiz = criarAprendiz({
    servidor, memoria, diario, evolucao, temas: temasMeus,
    aoPensar(no_que) { vivo.reagir('pensando', 4000); legenda.mostrar(no_que, { ms: 6000 }); },
  });
  /** O que ele estuda por conta própria: os carros marcados na agenda, depois os defeitos dos que mais passam na oficina. */
  function temasMeus() {
    return [
      ...memoria.agenda().filter((m) => m.carro && !m.feito).map((m) => ({ tema: `${m.carro}: ${m.texto}`.slice(0, 200), emIngles: `Mercedes ${m.carro} ${m.texto}`.slice(0, 200) })),
      ...fichas.comuns().map(({ modelo, motor }) => ({ tema: `Defeitos comuns ${modelo} ${motor}`, emIngles: `Mercedes ${modelo} ${motor} engine common problems` })),
    ];
  }
  /** Sem internet, quem ouve, pensa e fala é o próprio celular. Fora do app, não tem. */
  const cabeca = criarCabeca({ frases: SEMPRE });
  const modelos = () => [...new Set([...fichas.nomes(), ...consulta.modelos()])];
  const reflexo = criarReflexo({ modelos, agenda: memoria.agenda, estudar: (tema) => aprendiz.querEstudar(tema) });
  let linhaLocal = null;
  const reserva = criarReserva({
    servidor, cabeca,
    aoCair() {
      if (!cabeca?.tem()) return;
      legenda.mostrar('Sem internet. Respondo com o que eu sei.', { ms: 5000 });
      vivo.trocarDeCabeca();
    },
    aoVoltar() { linhaLocal?.voltou(); sincronizar(); },
  });
  function conversarSemInternet({ ao }) {
    let contou = false;
    reflexo.esquecer();
    linhaLocal = abrirLocal({
      cabeca, reflexo, vigia, ao, deFrente: () => corpo?.deFrente() ?? false, aoNaoSaber: (dito) => aprendiz.querEstudar(dito),
      /** O que o dono ensinou sobre isto e, na primeira pergunta, a conversa que vinha vindo. */
      contexto(dito) {
        const notas = memoria.buscar({ texto: dito, carro: acharCarro(dito, modelos())?.modelo ?? '', maximo: 2, parte: 0.5 }).map((m) => [m.carro, m.texto].filter(Boolean).join(': ').slice(0, 240));
        const pronta = notas.length ? '' : saberDeOficina(dito);
        if (pronta) return { pronta };
        if (DE_OFICINA.test(dito)) aprendiz.querEstudar(dito); // responde com o que sabe e confere quando a internet voltar
        vigia.permitir(notas.join('. '));
        const antes = contou ? '' : diario.recente(600, 3 * 60 * 1000); // a internet caiu no meio do assunto
        contou = true;
        return { sistema: instrucaoSemInternet({ jeito: memoria.jeito(), mudancas: evolucao.mudancas() }), sabe: [...notas, antes && `Vocês conversavam:\n${antes}`].filter(Boolean).join('\n') };
      },
    });
    return linhaLocal;
  }
  let vivo = null;
  let sossegadoDesde = Date.now();

  const alarme = somDeAlarme(TAXA_ALARME);
  const cronometro = criarCronometro({
    mostrar: criarMostrador({ raiz: document.body }),
    tocar() { altofalante.tocar(alarme, TAXA_ALARME); altofalante.fimDaFrase(); },
    aoAcabar({ nome, segundos, atraso }) {
      vivo.reagir('susto', 1500);
      vivo.dizer(`(Acabou o tempo de "${nome}": ${porExtenso(segundos)}${atraso > 60000 ? `, há ${porExtenso(Math.round(atraso / 60000) * 60)}` : ''}. Avise seu dono agora, em voz alta, em uma frase curta, dizendo de que é.)`, `Acabou o tempo: ${nome}.`);
    },
  });

  /** Chegou alguém e faz três horas que ninguém conversa com ele: ele puxa assunto. */
  function chegou() {
    const ultima = Number(localStorage.getItem(SAUDACAO)) || 0;
    if (Date.now() - ultima < SUMIU_MS) return;
    localStorage.setItem(SAUDACAO, String(Date.now()));
    const primeira = diaDe(ultima) !== diaDe(Date.now());
    const faltam = memoria.agenda(diaDe(Date.now())).filter((m) => !m.feito).length;
    const hora = new Date().getHours();
    const oi = hora < 12 ? 'Bom dia!' : hora < 18 ? 'Boa tarde!' : 'Boa noite!';
    vivo.dizer(`(Alguém chegou na sua frente, deve ser seu dono. ${primeira ? 'É a primeira vez hoje. ' : ''}Cumprimente do jeito dele em uma frase. ${primeira ? 'Se tem agenda hoje, diga quantos carros faltam; se estudou algo sobre um deles, conte o principal. ' : ''}Depois espere: se ele não responder, silêncio.)`,
    `${oi} ${primeira && faltam ? `Hoje tem ${faltam === 1 ? 'um carro' : `${faltam} carros`} na agenda.` : 'Tô por aqui.'}`);
  }

  const corpo = globalThis.KolbiNativo ? criarCorpo({
    nativo: globalThis.KolbiNativo,
    reagir: (nome, ms) => vivo.reagir(nome, ms),
    avisar: (texto) => legenda.mostrar(texto, { ms: 8000 }),
    ocupado: () => ['abrindo', 'conversa'].includes(vivo.estado()),
    aoChegar: chegou,
  }) : null;
  /** O app chama esta função a cada fato. */
  if (corpo) globalThis.kolbiAparelho = (fato) => {
    if (fato?.tipo === 'rede') reserva.rede(fato.tem === true);
    else if (fato?.tipo === 'cabeca') {
      const tinha = cabeca?.tem();
      cabeca?.receber(fato);
      if (!tinha && cabeca?.tem()) reserva.chegou();
    } else corpo.receber(fato);
  };
  const nome = corpo && criarNome();

  const microfone = criarMicrofone({ aoQuadro: (som) => vivo.quadro(som), aoCair: religar, cancelarEco: !corpo });
  function religar() {
    setTimeout(() => { if (vivo.estado() !== 'desligado') microfone.ligar().catch(religar); }, RELIGAR_MS);
  }

  const voz = () => (VOZES[localStorage.getItem(VOZ)] ? localStorage.getItem(VOZ) : VOZ_PADRAO);
  const executar = criarFerramentas({
    consulta, fichas, memoria, protocolo, cartao, vigia, aparelho, cronometro, evolucao, pesquisar: servidor.pesquisar, abrir: servidor.abrir, tirarFoto: corpo ? corpo.comCameraLivre(tirarFoto) : tirarFoto,
    humor: { mostrar: (nome, ms) => vivo.reagir(nome, ms) },
    ouvido: () => vivo.ouvido(),
    acoes: {
      voz: (nome) => { localStorage.setItem(VOZ, nome); vivo.trocarVoz(); },
      dormir: () => vivo.dormir(),
      estudar: aprendiz.querEstudar,
    },
  });

  vivo = criarVivo({
    servidor: reserva, microfone, altofalante, detector: criarDetector(), executar,
    abrirSessao: (o) => (o.setup.local ? conversarSemInternet(o) : abrirSessao(o)),
    vigia, humor, motor, cartao, legenda,
    nome, corpo,
    aoMudar(estado) { sossegadoDesde = Date.now(); aoMudar?.(estado); },
    aoConversar(dono, kolbi) {
      diario.registrar(dono, kolbi);
      aprendiz.falou(kolbi);
      evolucao.falou(kolbi);
      if (!dono) return;
      cronometro.calar(); // ele respondeu: já ouviu o alarme
      localStorage.setItem(SAUDACAO, String(Date.now())); // já conversaram: não precisa cumprimentar
    },
    montarSetup({ modelo, retomar }) {
      if (modelo === 'local') return { local: true };
      const memorias = memoria.todos();
      vigia.permitir(memorias.map((m) => m.texto).join('. ')); // o que o dono ensinou ele pode dizer
      return montarSetup({
        modelo, voz: voz(), retomar,
        instrucao: montarInstrucao({
          agora: new Date(), memorias, passo: protocolo.onde(), noCelular: corpo !== null, curiosidade: aprendiz.curiosidade(), novidade: evolucao.novidade(),
          conversa: retomar ? '' : diario.recente(), // linha retomada já lembra
          cronometros: cronometro.todos().map((c) => `${c.nome}, ${c.falta === undefined ? `há ${porExtenso(c.passou)}` : `faltam ${porExtenso(c.falta)}`}`),
        }),
        declaracoes: declaracoes({ comAparelho: aparelho !== null }),
      });
    },
  });

  /** As fichas de fábrica: a mais nova vence, venha do cabo ou do servidor. Celular formatado recebe tudo de volta. */
  async function sincronizarFichas() {
    try {
      const r = await servidor.fichas({ tenho: fichas.versao() });
      if (r.pacote) fichas.receber(r.pacote);
      else if (r.mande) await servidor.fichas({ enviar: fichas.bruto() });
    } catch { /* sem internet: fica com as que tem */ }
  }
  function sincronizar() { memoria.sincronizar(); sincronizarFichas(); }
  const { rede } = corpo ? JSON.parse(globalThis.KolbiNativo.situacao()) : {};
  if (typeof rede === 'boolean') reserva.rede(rede);
  sincronizar();
  setInterval(sincronizar, SINCRONIZAR_MS);
  window.addEventListener('online', sincronizar);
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
        `Você me ensinou: ${conta('dado', 'caso', 'licao', 'pessoa')}`, fichas.tem() ? `Fichas de fábrica: ${fichas.resumo().modelos} modelos, lidas de ${fichas.resumo().carros} carros` : '', `Estudei na internet: ${conta('pesquisa')}`, `Mudei em mim: ${evolucao.mudancas().length}${evolucao.mudancas().map((m) => `\n- ${m.texto}`).join('')}`, `Agenda de hoje: ${memoria.agenda(diaDe(Date.now())).length}`,
        cabeca ? `Sem internet: ${cabeca.situacao().pensa ? 'respondo pelo celular' : cabeca.tem() ? 'só os pedidos de sempre' : 'ainda não respondo'}${cabeca.situacao().baixando === undefined ? '' : `, guardando ${cabeca.situacao().baixando}%`}` : '', humorDele ? `Seu humor: ${humorDele}` : '', memoria.jeito() ? `Seu jeito:\n${memoria.jeito()}` : '',
      ].filter(Boolean);
    },
    escutaNome: () => !!nome?.pronto(),
    /** O navegador só solta o som depois de um toque; no app, já nasce solto. */
    soltarSom: () => Promise.all([microfone.retomar(), altofalante.retomar()]),
    somSolto: () => microfone.ligado() && altofalante.pronto(),
  };
}
