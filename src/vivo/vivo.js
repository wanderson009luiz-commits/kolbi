// O Kolbi ao vivo: ouve sempre, abre a conversa quando alguém fala com ele, responde com a voz dele
// e fecha a linha quando o assunto acaba. Fora da conversa, o som não sai do aparelho.

export const PRE_ROLO = 47; // quadros de 32 ms: guarda 1,5 s, para não perder o começo da frase
const FRASE_MAXIMA = 250; // chamado no fim ("quanto leva de óleo, Kolbi?"), ele recebe a frase inteira: até 8 s
const FRASE_NOVA = 25; // 0,8 s calado separa uma frase da outra
const ALTO_DB = 6; // acima do fundo: vale a pena procurar o nome
const SILENCIO_DB = -55;
const ESPERA_MAXIMA = 900; // quadros guardados enquanto a linha abre
export const QUIETO_MS = 45000; // depois da última resposta dele
export const SEM_RESPOSTA_MS = 20000; // abriu e não era com ele
const RETOMAR_MS = 10 * 60 * 1000;
const SONO_MS = 5 * 60 * 1000;
const ECO_MS = 300; // resto da voz dele na sala
const BURACO_MS = 3000; // a internet engasga no meio da fala dele: a vez continua sendo dele
const PENSAR_MS = 6000;
const RESPIRO_MS = 1000; // depois da própria voz, antes de puxar outro assunto: dá tempo de ouvir se o dono vai falar
export const VEZ_MS = 6000; // com rádio ou gente falando sem parar, ele não espera mais que isso para avisar
const CARA_MS = 2500;
const OLHAR_CARTAO = 0.6;
const EMPURRAR_MS = 2500; // a frase dele acabou e o servidor nem piscou
const ENGASGO_MS = 2500; // o som se acumula no aparelho: a internet não anda
const CALADO_MS = 3000; // chamado pelo nome ou com resultado na mão, ele não pode ficar mudo
const LETRAS_POR_SEGUNDO = 25; // ninguém fala mais rápido que isso
/** Como a transcrição costuma escrever o nome dele: Kolbi, Colby, Cobe, Corbi, Calpe, Kaubi, Qualb. */
export const NOME = /\b(?:[ck](?:o[lru]?|a[lru])[bp](?:i|y|e|ie|ey)|qualb[iey]?)\b/i;
const FALTAS = {
  'sem-internet': 'Estou sem internet.',
  'teto-do-dia': 'Já conversei demais hoje. Volto amanhã.',
  desconhecido: 'Este aparelho precisa ser aprovado.',
  esperando: 'Este aparelho precisa ser aprovado.',
  revogado: 'Este aparelho foi desligado.',
};
const DA_MEMORIA = new Set(['anotar', 'agenda', 'corrigir_memoria', 'buscar_memoria', 'consultar_carro']); // depois destas, "anotado" é verdade
const DE_PESQUISA = new Set(['pesquisar_internet', 'abrir_site']);
const SEM_FALA = new Set(['cara', 'mudar_voz', 'olhar', 'sentir_humor']); // ferramentas que não pedem resposta falada na hora
const RECADOS = {
  chamou: (dito) => `(Seu dono falou com você: "${dito.trim().slice(0, 300)}". Responda agora.)`,
  resultado: '(Diga agora em voz alta, curto, o resultado que a ferramenta devolveu.)',
  toque: '(Seu dono tocou em você para chamar. Cumprimente em até quatro palavras e espere.)',
  talvez: '(Parece que disseram o seu nome. Se a última frase foi com você, responda agora. Se não foi, silêncio total.)',
  anotar: (dito) => `(Você disse que anotou, mas não chamou anotar: nada foi guardado. Chame anotar agora (ou agenda, se for carro do dia) com o que seu dono ensinou: "${dito.trim().slice(0, 400)}". Depois diga só "Anotado".)`,
  pesquisar: (dito) => `(Você disse que vai pesquisar, mas não chamou pesquisar_internet: nada está sendo procurado. Chame agora, para responder a isto: "${dito.trim().slice(0, 300)}". Depois diga o resultado com o nome do site.)`,
  voz: '(Você acabou de trocar de voz a pedido do seu dono. Diga uma frase curta para ele ouvir a voz nova.)',
};

/** Ele disse que anotou? Pergunta, negação e "já tenho anotado" não contam. */
export const prometeuAnotar = (dito) => (dito.match(/[^.!?]+[.!?]*/g) ?? []).some((f) => (
  /\b(?:vou (?:anotar|guardar|gravar|registrar)|anotei|guardei|gravei|registrei)\b|\banotad[oa](?: aqui)?\s*(?:[.!,:]|$)/i.test(f)
  && !/\b(?:não|nada|nunca|quer|tenho|tinha|já)\b|\?\s*$/i.test(f)));
/** Ele disse que está pesquisando? Pergunta não conta. */
export const prometeuPesquisar = (dito) => (dito.match(/[^.!?]+[.!?]*/g) ?? []).some((f) => (
  /\b(?:vou|estou|tô|deixa eu|já)\s+(?:já\s+|te\s+)?(?:pesquis(?:ar|ando|o)|procur(?:ar|ando|o)|busc(?:ar|ando|o)|dar uma (?:olhada|pesquisada|busca))(?![\p{L}])/iu.test(f)
  && !/\b(?:não|nada|depois|mais tarde|quando)\b|\?\s*$/i.test(f)));
const soLetras = (t) => t.normalize('NFD').replace(/[^a-z0-9]/gi, '').toLowerCase();

/**
 * @param {{servidor: {passe(): Promise<{passe: string, modelo: string}>, encherBolso(): Promise<unknown>},
 *   microfone: {ligar(): Promise<void>, desligar(): void, retomar(): Promise<void>, ligado(): boolean},
 *   altofalante: object, detector: object, abrirSessao: Function, montarSetup: (o: {modelo: string, retomar: string|null}) => object,
 *   executar: (nome: string, args: object) => Promise<object>, vigia: object, humor: object, motor: object, cartao: object, legenda: object,
 *   nome?: {ouvir(som: Int16Array, alto: boolean): boolean|null, zerar(): void}|null,
 *   corpo?: {atualizar(): void, olhar(): {x: number, y: number}|null, deFrente(): boolean, acompanhado(): boolean, noEscuro(): boolean}|null,
 *   aoMudar?: (estado: string) => void, aoConversar?: (dono: string, kolbi: string) => void, agora?: () => number}} pecas
 *   `servidor.passe` pode devolver `{local: true}`: quem responde é a cabeça do celular. `servidor.caiu`: a linha não abriu; dá para abrir de outro jeito?
 *   `aoConversar`: cada vez da conversa, para o diário. O que o dono disse vem uma vez só.
 *   `corpo`: os sentidos do celular; só existe no app.
 *   `nome`: reconhece a palavra Kolbi no aparelho. Com os dois, a linha abre pelo nome ou por quem fala olhando para ele;
 *   sem o nome, qualquer voz perto abre a linha e a IA decide se era com ele.
 */
export function criarVivo({
  servidor, microfone, altofalante, detector, abrirSessao, montarSetup, executar, vigia, humor, motor, cartao, legenda,
  nome = null, corpo = null, aoMudar = () => {}, aoConversar = () => {}, agora = () => performance.now(),
}) {
  let estado = 'desligado';
  let sessao = null;
  let ciclo = 0; // acontecimento de linha velha é ignorado
  let anel = [];
  let espera = []; // pares [quadro, tem voz?]
  let abertura = {}; // por que esta linha abriu e o que ele deve dizer
  let retomada = null; // { valor, quando }
  let abriuEm = 0;
  let respondeuEm = 0;
  let vozEm = -Infinity;
  let falaAgora = false;
  let falouEm = -Infinity;
  let respondeu = false;
  let aToa = 0;
  let falhas = 0;
  let quedas = []; // horas em que a linha caiu no meio da conversa
  let naoAbrirAntes = 0;
  let soPeloNomeAte = 0; // depois do tchau, só volta se for chamado
  let mudo = false;
  let descartarSom = false;
  let vezDele = false; // do primeiro som até ele acabar a frase
  let fecharAoCalar = false;
  let trocarDeLinha = false;
  let vozNova = false;
  let pensandoAte = 0;
  let caraAte = 0;
  let bocaMexendo = false;
  let textoDono = '';
  let textoDele = '';
  let fraseAnterior = ''; // do dono
  let ouvindoDesde = 0; // quando o microfone voltou a ir para a IA
  let fantasma = false; // a IA "ouviu" de novo a frase anterior, sem ninguém ter falado
  let usouMemoria = false; // nesta vez dele
  let usouFerramenta = false;
  let pesquisou = false;
  let pesquisaCobrada = false; // uma cobrança por frase do dono
  let semSinalDesde = Infinity; // o dono acabou a frase e o servidor ainda não deu sinal
  let soltaEm = 0; // a última vez que o som estava saindo
  let naoOuvidos = []; // pares [quadro, tem voz?] que talvez não tenham chegado ao servidor
  let donoGuardado = true; // a frase dele já está no diário
  let aDizer = []; // avisos que esperam a vez de falar
  let aDizerDesde = 0;
  let notaPendente = ''; // ele disse que anotou e não anotou
  let novaFrase = true;
  let ultimaFalta = '';
  let cobrarEm = Infinity; // hora de cutucar a IA que ficou muda
  let cobranca = '';
  let n = 0; // quadros ouvidos
  let comecoDaFrase = 0;
  let ultimaVoz = -Infinity;
  let peloNome = false; // a linha abriu porque disseram Kolbi, e ele ainda não respondeu

  const cobrar = (texto) => { cobranca = texto; cobrarEm = agora() + CALADO_MS; };
  const naoCobrar = () => { cobrarEm = Infinity; };

  function mudarEstado(novo) { if (novo !== estado) { estado = novo; aoMudar(novo); } }

  function novaConversa() {
    textoDono = ''; textoDele = ''; fraseAnterior = ''; novaFrase = true;
    fantasma = false; usouMemoria = false; usouFerramenta = false; donoGuardado = true;
    pesquisou = false; pesquisaCobrada = false;
    semSinalDesde = Infinity; soltaEm = agora(); naoOuvidos = [];
    anotarPendente();
  }

  /** Prometeu, foi cobrado e nada: a frase do dono entra como foi ouvida. O que ele ensina nunca se perde. */
  function anotarPendente() {
    const dito = notaPendente;
    notaPendente = '';
    if (dito.length >= 25) executar('anotar', { tipo: 'licao', texto: dito });
  }

  /** Para o diário vai só o que foi com ele: papo dos outros, que ele deixou passar calado, fica de fora. */
  function guardarVez(dito) {
    if (!fantasma && (dito.trim() || usouFerramenta)) {
      aoConversar(donoGuardado ? '' : textoDono.trim(), dito.trim());
      donoGuardado = true;
    }
    usouFerramenta = false;
  }

  function encerrar(novo = 'atento') {
    ciclo++;
    naoCobrar();
    const velha = sessao;
    sessao = null;
    velha?.fechar();
    espera = [];
    anel = [];
    descartarSom = false; vezDele = false; fecharAoCalar = false; trocarDeLinha = false;
    pensandoAte = 0;
    peloNome = false;
    novaConversa();
    nome?.zerar();
    mudarEstado(novo);
  }

  function falhou(motivo) {
    encerrar();
    falhas++;
    ultimaFalta = motivo;
    naoAbrirAntes = agora() + Math.min(60000, 1500 * 2 ** falhas);
    legenda.mostrar(FALTAS[motivo] ?? 'Minha cabeça não respondeu. Tenta de novo.', { ms: 6000 });
  }

  /** `guardados`: o que o microfone já pegou e ainda não foi para a IA. `recado`: o que ele deve dizer assim que abrir. */
  async function abrir(motivo, { guardados = [], recado = '', dizer = '' } = {}) {
    const meu = ++ciclo;
    abertura = { motivo, recado, dizer };
    naoCobrar();
    sessao?.fechar();
    sessao = null;
    mudarEstado('abrindo');
    abriuEm = agora();
    if (motivo !== 'retomar') respondeu = false;
    espera = [...guardados];
    anel = [];
    descartarSom = false; vezDele = false; fecharAoCalar = false; trocarDeLinha = false;
    novaConversa();
    let bilhete;
    try { bilhete = await servidor.passe(); } catch (e) { if (meu === ciclo) falhou(e?.message ?? ''); return; }
    if (meu !== ciclo) return;
    if (bilhete.local) retomada = null; // o que for dito agora a linha velha não viu: depois começa outra, com o diário
    if (retomada && agora() - retomada.quando > RETOMAR_MS) retomada = null;
    const retomar = retomada?.valor ?? null;
    try {
      sessao = abrirSessao({ passe: bilhete.passe, setup: montarSetup({ modelo: bilhete.modelo, retomar }), ao: ouvintes(meu, { motivo, recado, dizer, usouRetomada: retomar !== null }) });
    } catch { falhou('sessao'); }
  }

  function ouvintes(meu, { motivo, recado, dizer, usouRetomada }) {
    const se = (f) => (...a) => (meu === ciclo ? f(...a) : undefined);
    const sinal = (f) => se((...a) => { semSinalDesde = Infinity; naoOuvidos = []; return f(...a); });
    return {
      pronto: se(() => {
        falhas = 0;
        ultimaFalta = '';
        mudarEstado('conversa');
        for (const [q, temVoz] of espera) sessao.som(q, temVoz);
        if (!falaAgora && espera.some(([, temVoz]) => temVoz)) semSinalDesde = agora();
        naoOuvidos = espera;
        espera = [];
        if (recado) sessao.texto(recado, dizer);
        else if (motivo === 'toque' && vozEm < abriuEm) sessao.texto(RECADOS.toque, 'Opa! Fala aí.');
        else if (motivo === 'voz-nova') sessao.texto(RECADOS.voz);
        servidor.encherBolso().catch(() => {});
      }),
      som: sinal((som, taxa) => {
        if (descartarSom) return;
        altofalante.tocar(som, taxa);
        naoCobrar();
        vezDele = true;
        peloNome = false;
        respondeu = true;
        respondeuEm = agora();
        pensandoAte = 0;
      }),
      voce: sinal((t) => {
        if (novaFrase) { fraseAnterior = textoDono; textoDono = ''; novaFrase = false; donoGuardado = false; pesquisaCobrada = false; }
        textoDono += t;
        fantasma = repetida(textoDono);
        if (fantasma) { altofalante.parar(); descartarSom = true; vezDele = false; return; }
        vigia.permitir(textoDono);
        if (!altofalante.falando()) {
          if (NOME.test(textoDono)) cobrar(RECADOS.chamou(textoDono));
          else if (peloNome) cobrar(RECADOS.talvez);
        }
        if (!altofalante.falando()) legenda.mostrar(textoDono, { ms: 5000 });
      }),
      ele: sinal((t) => {
        textoDele += t;
        if (!descartarSom) legenda.mostrar(textoDele, { ms: 5000 });
      }),
      cortado: sinal(() => { altofalante.parar(); descartarSom = false; vezDele = false; guardarVez(textoDele); textoDele = ''; novaFrase = true; }),
      fimDaVez: sinal(() => {
        descartarSom = false;
        vezDele = false;
        novaFrase = true;
        pensandoAte = 0;
        altofalante.fimDaFrase();
        const dito = fantasma ? '' : textoDele;
        guardarVez(dito);
        fantasma = false;
        textoDele = '';
        conferirNumeros(dito);
        if (notaPendente) anotarPendente();
        else if (!usouMemoria && textoDono && prometeuAnotar(dito)) { notaPendente = textoDono; sessao?.texto(RECADOS.anotar(textoDono)); }
        else if (!pesquisou && !pesquisaCobrada && textoDono && prometeuPesquisar(dito)) { pesquisaCobrada = true; pensandoAte = agora() + PENSAR_MS; sessao?.texto(RECADOS.pesquisar(textoDono)); }
        usouMemoria = false;
        pesquisou = false;
      }),
      ferramentas: sinal(async (chamadas) => {
        const minha = sessao;
        usouFerramenta = true;
        if (chamadas.some((c) => DA_MEMORIA.has(c.name))) usouMemoria = true;
        if (chamadas.some((c) => DE_PESQUISA.has(c.name))) pesquisou = true;
        if (chamadas.some((c) => ['anotar', 'agenda', 'corrigir_memoria'].includes(c.name))) notaPendente = '';
        pensandoAte = agora() + PENSAR_MS;
        respondeu = true;
        respondeuEm = agora();
        const respostas = [];
        for (const { id, name, args } of chamadas) respostas.push({ id, name, response: await executar(name, args) });
        if (meu !== ciclo) return;
        minha.responder(respostas);
        naoCobrar();
        if (chamadas.some((c) => !SEM_FALA.has(c.name))) cobrar(RECADOS.resultado);
        if (vozNova) { vozNova = false; retomada = null; abrir('voz-nova'); }
      }),
      retomada: se((valor) => { retomada = { valor, quando: agora() }; }),
      vaiFechar: se(() => { trocarDeLinha = true; }),
      fechou: se((porque) => {
        sessao = null;
        if (estado === 'abrindo' && (usouRetomada || servidor.caiu?.())) { retomada = null; abrir(motivo, { guardados: espera, recado, dizer }); return; } // a linha velha não volta: começa outra
        quedas = [...quedas.filter((q) => agora() - q < 60000), agora()];
        if (estado === 'conversa' && quedas.length > 3) { falhou(porque); return; } // cada volta gasta um passe
        if (estado === 'conversa' && respondeu && retomada) { abrir('retomar', { guardados: naoOuvidos }); return; }
        if (estado === 'conversa') { encerrar(); return; }
        falhou(porque);
      }),
    };
  }

  /** A mesma frase de novo, mais depressa do que alguém consegue falar. */
  const repetida = (t) => t.length > 20 && soLetras(t) === soLetras(fraseAnterior) && t.length / LETRAS_POR_SEGUNDO > (agora() - ouvindoDesde) / 1000;

  /** Número técnico que não veio da base nem do dono: a tela avisa e ele mesmo se corrige. */
  function conferirNumeros(dito) {
    const soltos = vigia.suspeitos(dito);
    if (soltos.length === 0) return;
    vigia.permitir(soltos.join(' e '));
    const lista = soltos.join(' · ').replaceAll('.', ',');
    cartao.mostrar({ titulo: 'Cuidado', rotulo: 'Número sem fonte', valor: lista, detalhe: 'Não veio da base nem de você. Confere no WIS.', fonte: '', situacao: 'aviso' });
    sessao?.texto(`(Aviso: você disse ${lista} sem consultar. Diga em uma frase curta que esse número não está confirmado. Se souber o carro, chame consultar_carro.)`);
  }

  const comEco = () => altofalante.falando() || agora() - falouEm < ECO_MS || (vezDele && agora() - respondeuEm < BURACO_MS);

  /** Cada 32 ms de microfone passam por aqui. */
  function quadro(som) {
    if (estado === 'desligado') return;
    const t = agora();
    // Enquanto ele fala, o microfone não vai para a IA nem para o detector: ele se ouviria e responderia a si mesmo.
    if (comEco()) { if (!mudo) { mudo = true; falaAgora = false; sessao?.pausa(); } return; }
    if (mudo) { mudo = false; ouvindoDesde = t; detector.esquecer(); }
    const { fala, db, piso } = detector.ouvir(som);
    n++;
    if (fala) {
      vozEm = t;
      if (n - ultimaVoz > FRASE_NOVA) comecoDaFrase = n;
      ultimaVoz = n;
    }
    if (falaAgora && !fala && estado === 'conversa') { pensandoAte = t + PENSAR_MS; semSinalDesde = t; }
    falaAgora = fala;
    if (estado === 'atento') {
      anel.push(som);
      if (anel.length > FRASE_MAXIMA) anel.shift();
      const peloNomeAgora = nome?.ouvir(som, db > Math.max(SILENCIO_DB, piso + ALTO_DB)) ?? null; // null: este aparelho não sabe
      const comEle = fala && t >= soPeloNomeAte && (peloNomeAgora === null || corpo?.deFrente());
      if (!(peloNomeAgora || comEle) || t < naoAbrirAntes) return;
      const frase = peloNomeAgora ? Math.max(PRE_ROLO, n - comecoDaFrase + 10) : PRE_ROLO;
      abrir('voz', { guardados: anel.slice(-frase).map((q) => [q, true]) });
      peloNome = peloNomeAgora === true;
      return;
    }
    if (estado === 'abrindo') {
      espera.push([som, fala]);
      if (espera.length > ESPERA_MAXIMA) espera.shift();
      return;
    }
    sessao.som(som, fala);
    naoOuvidos.push([som, fala]);
    if (naoOuvidos.length > FRASE_MAXIMA) naoOuvidos.shift();
  }

  function atualizar() {
    const t = agora();
    const falando = altofalante.falando();
    if (falando) { falouEm = t; bocaMexendo = true; motor.definirNivel(altofalante.nivel()); }
    else if (bocaMexendo) { bocaMexendo = false; motor.definirNivel(0); }
    corpo?.atualizar();
    const rosto = corpo?.olhar() ?? null;
    if (cartao.visivel()) motor.definirOlhar(OLHAR_CARTAO, 0); else motor.definirOlhar(rosto?.x ?? 0, rosto?.y ?? 0);
    if (estado === 'desligado') return;

    if (t >= cobrarEm && estado === 'conversa') {
      if (falaAgora) cobrarEm = t + CALADO_MS; // ele ainda está falando: espera acabar
      else { naoCobrar(); sessao?.texto(cobranca); pensandoAte = t + PENSAR_MS; }
    }
    if (estado === 'conversa' && !falaAgora && t - semSinalDesde > EMPURRAR_MS) { semSinalDesde = Infinity; sessao?.empurrar?.(); }
    if (estado !== 'conversa' || !sessao?.presa?.()) soltaEm = t;
    else if (t - soltaEm > ENGASGO_MS && servidor.caiu?.()) { abrir('retomar', { guardados: naoOuvidos }); return; }
    if (aDizer.length && !falando) {
      const recado = aDizer.map((a) => a.recado).join(' ');
      const dizer = aDizer.map((a) => a.fala).filter(Boolean).join(' ');
      if (estado === 'atento' && t >= naoAbrirAntes) { aDizer = []; abrir('aviso', { recado, dizer }); }
      else if (estado === 'conversa' && !vezDele && t - falouEm > RESPIRO_MS && (!falaAgora || t - aDizerDesde > VEZ_MS)) { aDizer = []; sessao.texto(recado, dizer); pensandoAte = t + PENSAR_MS; }
    }
    const ultimo = Math.max(abriuEm, respondeuEm, falouEm);
    if (estado === 'conversa' && !falando) {
      const parado = t - ultimo;
      const limite = respondeu ? QUIETO_MS : SEM_RESPOSTA_MS;
      const ouvindoAinda = falaAgora && parado < limite + 15000;
      if (fecharAoCalar && t - falouEm > 800 && t - respondeuEm > 2500) { encerrar(); soPeloNomeAte = t + 8000; respondeuEm = -Infinity; abriuEm = -Infinity; falouEm = -Infinity; }
      else if (parado > limite && !ouvindoAinda) {
        aToa = respondeu ? 0 : aToa + 1;
        detector.exigir(Math.min(6, aToa * 2));
        if (!respondeu) retomada = null; // só ouviu papo dos outros: retomado assim, ele seguiria calado
        encerrar();
      } else if (trocarDeLinha && !falaAgora && parado > 500) abrir('retomar');
    }
    if (t < caraAte) return;
    let cara = 'neutro';
    if (falando) cara = 'falando';
    else if (estado === 'abrindo') cara = 'ouvindo';
    else if (estado === 'conversa') cara = t < pensandoAte ? 'pensando' : 'ouvindo';
    else if (corpo?.noEscuro() || (t - Math.max(abriuEm, respondeuEm, falouEm) > SONO_MS && !corpo?.acompanhado())) cara = 'sono';
    if (humor.atual() !== cara) humor.mostrar(cara, Infinity);
  }

  return {
    quadro,
    atualizar,
    /** Liga o microfone e fica atento. Recusa do microfone sobe para quem chamou. */
    async ligar() {
      if (estado !== 'desligado') return;
      await microfone.ligar();
      abriuEm = agora();
      mudarEstado('atento');
      servidor.encherBolso().catch(() => {});
    },
    desligar() {
      aDizer = [];
      encerrar('desligado');
      altofalante.parar();
      microfone.desligar();
      motor.definirNivel(0);
    },
    /** Toque na tela: corta a fala, chama ou encerra. */
    tocar() {
      if (altofalante.falando()) { altofalante.parar(); descartarSom = true; vezDele = false; falouEm = -Infinity; return; }
      if (estado === 'atento') { naoAbrirAntes = 0; abrir('toque'); return; }
      if (estado === 'conversa' || estado === 'abrindo') encerrar();
    },
    /** Assunto que parte dele: um cronômetro que acabou, alguém que chegou. Abre a conversa se for preciso.
     * `recado`: o que pedir para a IA. `fala`: o mesmo aviso pronto, para quando ele está sem internet. */
    dizer(recado, fala = '') {
      if (estado === 'desligado') return;
      if (aDizer.length === 0) aDizerDesde = agora();
      aDizer.push({ recado, fala });
    },
    /** Expressão passageira, pedida pela IA ou por um acontecimento. */
    reagir(expressao, ms = CARA_MS) { caraAte = agora() + ms; humor.mostrar(expressao, ms); },
    dormir() { fecharAoCalar = true; },
    /** A internet caiu no meio da conversa: continua pelo celular, sem perder o que já foi dito. */
    trocarDeCabeca() {
      if (estado === 'conversa') abrir('retomar', { guardados: naoOuvidos });
      else if (estado === 'abrindo') abrir(abertura.motivo, { ...abertura, guardados: espera });
    },
    /** O que o dono disse por último, como foi entendido. */
    ouvido: () => textoDono,
    trocarVoz() { vozNova = true; },
    estado: () => estado,
    falta: () => ultimaFalta,
    ocioso: () => estado === 'atento' && agora() - Math.max(abriuEm, respondeuEm) > 60000,
  };
}
