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
const CARA_MS = 2500;
const OLHAR_CARTAO = 0.6;
const CALADO_MS = 3000; // chamado pelo nome ou com resultado na mão, ele não pode ficar mudo
/** Como a transcrição costuma escrever o nome dele: Kolbi, Colby, Cobe, Corbi, Calpe, Kaubi, Qualb. */
export const NOME = /\b(?:[ck](?:o[lru]?|a[lru])[bp](?:i|y|e|ie|ey)|qualb[iey]?)\b/i;
const FALTAS = {
  'sem-internet': 'Estou sem internet.',
  'teto-do-dia': 'Já conversei demais hoje. Volto amanhã.',
  desconhecido: 'Este aparelho precisa ser aprovado.',
  esperando: 'Este aparelho precisa ser aprovado.',
  revogado: 'Este aparelho foi desligado.',
};
const SEM_FALA = new Set(['cara', 'mudar_voz', 'olhar']); // ferramentas que não pedem resposta falada na hora
const RECADOS = {
  chamou: (dito) => `(Seu dono falou com você: "${dito.trim().slice(0, 300)}". Responda agora.)`,
  resultado: '(Diga agora em voz alta, curto, o resultado que a ferramenta devolveu.)',
  toque: '(Seu dono tocou em você para chamar. Cumprimente em até quatro palavras e espere.)',
  talvez: '(Parece que disseram o seu nome. Se a última frase foi com você, responda agora. Se não foi, silêncio total.)',
  voz: '(Você acabou de trocar de voz a pedido do seu dono. Diga uma frase curta para ele ouvir a voz nova.)',
};

/**
 * @param {{servidor: {passe(): Promise<{passe: string, modelo: string}>, encherBolso(): Promise<unknown>},
 *   microfone: {ligar(): Promise<void>, desligar(): void, retomar(): Promise<void>, ligado(): boolean},
 *   altofalante: object, detector: object, abrirSessao: Function, montarSetup: (o: {modelo: string, retomar: string|null}) => object,
 *   executar: (nome: string, args: object) => Promise<object>, vigia: object, humor: object, motor: object, cartao: object, legenda: object,
 *   nome?: {ouvir(som: Int16Array, alto: boolean): boolean|null, zerar(): void}|null,
 *   corpo?: {atualizar(): void, olhar(): {x: number, y: number}|null, deFrente(): boolean, acompanhado(): boolean, noEscuro(): boolean}|null,
 *   aoMudar?: (estado: string) => void, agora?: () => number}} pecas
 *   `corpo`: os sentidos do celular; só existe no app.
 *   `nome`: reconhece a palavra Kolbi no aparelho. Com os dois, a linha abre pelo nome ou por quem fala olhando para ele;
 *   sem o nome, qualquer voz perto abre a linha e a IA decide se era com ele.
 */
export function criarVivo({
  servidor, microfone, altofalante, detector, abrirSessao, montarSetup, executar, vigia, humor, motor, cartao, legenda,
  nome = null, corpo = null, aoMudar = () => {}, agora = () => performance.now(),
}) {
  let estado = 'desligado';
  let sessao = null;
  let ciclo = 0; // acontecimento de linha velha é ignorado
  let anel = [];
  let espera = [];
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

  function encerrar(novo = 'atento') {
    ciclo++;
    naoCobrar();
    const velha = sessao;
    sessao = null;
    velha?.fechar();
    espera = [];
    anel = [];
    mudo = false; descartarSom = false; vezDele = false; fecharAoCalar = false; trocarDeLinha = false;
    pensandoAte = 0;
    peloNome = false;
    textoDono = ''; textoDele = ''; novaFrase = true;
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

  /** `guardados`: o que o microfone já pegou e ainda não foi para a IA. */
  async function abrir(motivo, guardados = []) {
    const meu = ++ciclo;
    naoCobrar();
    sessao?.fechar();
    sessao = null;
    mudarEstado('abrindo');
    abriuEm = agora();
    if (motivo !== 'retomar') respondeu = false;
    espera = [...guardados];
    anel = [];
    mudo = false; descartarSom = false; vezDele = false; fecharAoCalar = false; trocarDeLinha = false;
    textoDono = ''; textoDele = ''; novaFrase = true;
    let bilhete;
    try { bilhete = await servidor.passe(); } catch (e) { if (meu === ciclo) falhou(e?.message ?? ''); return; }
    if (meu !== ciclo) return;
    if (retomada && agora() - retomada.quando > RETOMAR_MS) retomada = null;
    const retomar = retomada?.valor ?? null;
    try {
      sessao = abrirSessao({ passe: bilhete.passe, setup: montarSetup({ modelo: bilhete.modelo, retomar }), ao: ouvintes(meu, motivo, retomar !== null) });
    } catch { falhou('sessao'); }
  }

  function ouvintes(meu, motivo, usouRetomada) {
    const se = (f) => (...a) => (meu === ciclo ? f(...a) : undefined);
    return {
      pronto: se(() => {
        falhas = 0;
        ultimaFalta = '';
        mudarEstado('conversa');
        for (const q of espera) sessao.som(q);
        espera = [];
        if (motivo === 'toque' && vozEm < abriuEm) sessao.texto(RECADOS.toque);
        if (motivo === 'voz-nova') sessao.texto(RECADOS.voz);
        servidor.encherBolso().catch(() => {});
      }),
      som: se((som, taxa) => {
        if (descartarSom) return;
        altofalante.tocar(som, taxa);
        naoCobrar();
        vezDele = true;
        peloNome = false;
        respondeu = true;
        respondeuEm = agora();
        pensandoAte = 0;
      }),
      voce: se((t) => {
        if (novaFrase) { textoDono = ''; novaFrase = false; }
        textoDono += t;
        vigia.permitir(textoDono);
        if (!altofalante.falando()) {
          if (NOME.test(textoDono)) cobrar(RECADOS.chamou(textoDono));
          else if (peloNome) cobrar(RECADOS.talvez);
        }
        if (!altofalante.falando()) legenda.mostrar(textoDono, { ms: 5000 });
      }),
      ele: se((t) => {
        textoDele += t;
        if (!descartarSom) legenda.mostrar(textoDele, { ms: 5000 });
      }),
      cortado: se(() => { altofalante.parar(); descartarSom = false; vezDele = false; textoDele = ''; novaFrase = true; }),
      fimDaVez: se(() => {
        descartarSom = false;
        vezDele = false;
        novaFrase = true;
        pensandoAte = 0;
        conferirNumeros(textoDele);
        textoDele = '';
      }),
      ferramentas: se(async (chamadas) => {
        const minha = sessao;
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
        if (estado === 'abrindo' && usouRetomada) { retomada = null; abrir(motivo, espera); return; } // a linha velha não volta: começa outra
        quedas = [...quedas.filter((q) => agora() - q < 60000), agora()];
        if (estado === 'conversa' && quedas.length > 3) { falhou(porque); return; } // cada volta gasta um passe
        if (estado === 'conversa' && respondeu && retomada) { abrir('retomar'); return; }
        if (estado === 'conversa') { encerrar(); return; }
        falhou(porque);
      }),
    };
  }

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
    const { fala, db, piso } = detector.ouvir(som);
    n++;
    if (fala) {
      vozEm = t;
      if (n - ultimaVoz > FRASE_NOVA) comecoDaFrase = n;
      ultimaVoz = n;
    }
    if (falaAgora && !fala && estado === 'conversa' && !comEco()) pensandoAte = t + PENSAR_MS;
    falaAgora = fala;
    if (estado === 'atento') {
      anel.push(som);
      if (anel.length > FRASE_MAXIMA) anel.shift();
      const peloNomeAgora = nome?.ouvir(som, db > Math.max(SILENCIO_DB, piso + ALTO_DB)) ?? null; // null: este aparelho não sabe
      const comEle = fala && t >= soPeloNomeAte && (peloNomeAgora === null || corpo?.deFrente());
      if (!(peloNomeAgora || comEle) || t < naoAbrirAntes) return;
      const frase = peloNomeAgora ? Math.max(PRE_ROLO, n - comecoDaFrase + 10) : PRE_ROLO;
      abrir('voz', anel.slice(-frase));
      peloNome = peloNomeAgora === true;
      return;
    }
    if (estado === 'abrindo') {
      espera.push(som);
      if (espera.length > ESPERA_MAXIMA) espera.shift();
      return;
    }
    // Enquanto ele fala, o microfone não vai para a IA: ele se ouviria e responderia a si mesmo.
    if (comEco()) { if (!mudo) { mudo = true; sessao.pausa(); } return; }
    mudo = false;
    sessao.som(som);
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
    /** Expressão passageira, pedida pela IA ou por um acontecimento. */
    reagir(expressao, ms = CARA_MS) { caraAte = agora() + ms; humor.mostrar(expressao, ms); },
    foto: (base64) => sessao?.foto(base64),
    dormir() { fecharAoCalar = true; },
    /** O que o dono disse por último, como foi entendido. */
    ouvido: () => textoDono,
    trocarVoz() { vozNova = true; },
    estado: () => estado,
    falta: () => ultimaFalta,
    ocioso: () => estado === 'atento' && agora() - Math.max(abriuEm, respondeuEm) > 60000,
  };
}
