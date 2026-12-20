// Cronômetros: contam neste aparelho, sem internet, e continuam depois de recarregar a página.

const CHAVE = 'kolbi.cronometros';
const MAXIMO = 4; // cabem na tela
const MAIOR_S = 12 * 60 * 60;
const TOQUES = 3; // quem está debaixo do carro nem sempre ouve o primeiro
export const DE_NOVO_MS = 20 * 1000;
const SAIR_MS = 60 * 1000; // quanto o "acabou" fica na tela
const ATRASADO_MS = 10 * 60 * 1000; // acabou com a página fechada: ainda vale avisar

const dois = (n) => String(n).padStart(2, '0');

/** 272 vira "4:32"; 3725 vira "1:02:05". */
export function relogio(segundos) {
  const s = Math.max(0, Math.round(segundos));
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return h ? `${h}:${dois(m)}:${dois(s % 60)}` : `${m}:${dois(s % 60)}`;
}

/** 272 vira "4 minutos e 32 segundos". */
export function porExtenso(segundos) {
  const s = Math.max(0, Math.round(segundos));
  const partes = [[Math.floor(s / 3600), 'hora'], [Math.floor(s / 60) % 60, 'minuto'], [s % 60, 'segundo']]
    .filter(([n]) => n > 0).map(([n, nome]) => `${n} ${nome}${n > 1 ? 's' : ''}`);
  if (partes.length === 0) return '0 segundos';
  return partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}`;
}

/** A hora como se fala: "São 14 e 30", "É 1 hora". */
export function relogioFalado(d) {
  const [h, m] = [d.getHours(), d.getMinutes()];
  const hora = h === 0 ? 'meia-noite' : h === 12 ? 'meio-dia' : `${h} ${h === 1 ? 'hora' : 'horas'}`;
  return `${h === 1 || h === 0 || h === 12 ? 'É' : 'São'} ${hora}${m ? ` e ${m}` : ''}.`;
}

/** Três "bi-bip" altos, em 16 bits. Sai pelo mesmo alto-falante da voz: assim o Kolbi não escuta o próprio alarme. */
export function somDeAlarme(taxa = 16000) {
  const som = new Int16Array(Math.round(taxa * 1.5));
  const DURA = 0.14;
  for (const [comeco, nota] of [[0, 880], [0.17, 1175], [0.5, 880], [0.67, 1175], [1, 880], [1.17, 1175]]) {
    for (let i = 0; i < DURA * taxa; i++) {
      const t = i / taxa;
      const borda = Math.min(1, t / 0.01, (DURA - t) / 0.01); // sem estalo
      som[Math.round(comeco * taxa) + i] = 24000 * borda * (0.75 * Math.sin(2 * Math.PI * nota * t) + 0.25 * Math.sin(6 * Math.PI * nota * t));
    }
  }
  return som;
}

/**
 * @param {{tocar: () => void, aoAcabar: (c: {nome: string, segundos: number, atraso: number}) => void,
 *   mostrar: (itens: {nome: string, tempo: string, acabou: boolean}[]) => void, guarda?: Storage, agora?: () => number}} pecas
 *   `agora` é a hora do relógio: um cronômetro guarda a hora em que acaba, não quanto falta.
 */
export function criarCronometro({ tocar, aoAcabar, mostrar, guarda = localStorage, agora = Date.now }) {
  let lista = ler(); // { nome, segundos, inicio, toques }; segundos 0 conta para cima
  let naTela = '';

  function ler() {
    try {
      const lido = JSON.parse(guarda.getItem(CHAVE) ?? '[]');
      return Array.isArray(lido) ? lido.filter((c) => c && typeof c.nome === 'string' && c.segundos >= 0 && c.inicio > 0).slice(0, MAXIMO) : [];
    } catch { return []; }
  }
  const salvar = () => guarda.setItem(CHAVE, JSON.stringify(lista));
  const passou = (c) => (agora() - c.inicio) / 1000;
  const acabou = (c) => c.segundos > 0 && passou(c) >= c.segundos;
  const ver = (c) => ({ nome: c.nome, acabou: acabou(c), ...(c.segundos ? { falta: Math.max(0, c.segundos - passou(c)) } : { passou: passou(c) }) });
  const tirar = (c) => { lista = lista.filter((x) => x !== c); salvar(); };
  const mesmoNome = (nome) => lista.find((c) => c.nome.toLowerCase() === nome.toLowerCase());

  return {
    /** Sem `segundos`, conta para cima. Nome repetido recomeça. @returns o cronômetro, ou null se já tem muitos */
    comecar({ segundos = 0, nome = '' } = {}) {
      const s = Math.min(MAIOR_S, Math.max(0, Math.round(Number(segundos) || 0)));
      const dado = String(nome ?? '').trim().slice(0, 30);
      let como = dado || 'Cronômetro';
      for (let n = 2; !dado && mesmoNome(como); n++) como = `Cronômetro ${n}`;
      lista = lista.filter((c) => !acabou(c) && c !== mesmoNome(como));
      if (lista.length >= MAXIMO) return null;
      const novo = { nome: como, segundos: s, inicio: agora(), toques: 0 };
      lista.push(novo);
      salvar();
      return ver(novo);
    },
    /** Pelo nome; sem nome, o que está tocando ou o último. @returns como ele estava ao parar, ou null */
    parar(nome = '') {
      const c = (nome && mesmoNome(nome)) || lista.find(acabou) || lista.at(-1);
      if (!c) return null;
      const estava = ver(c);
      tirar(c);
      return estava;
    },
    todos: () => lista.map(ver),
    /** Ele ouviu: o que já acabou para de tocar e sai da tela. @returns {boolean} tinha algum tocando */
    calar() {
      const tocando = lista.filter(acabou);
      tocando.forEach(tirar);
      return tocando.length > 0;
    },
    atualizar() {
      for (const c of lista.filter(acabou)) {
        const atraso = agora() - c.inicio - c.segundos * 1000;
        if (c.toques === 0 && atraso > ATRASADO_MS) { tirar(c); continue; }
        c.tocouEm ??= -Infinity;
        if (c.toques < TOQUES && agora() - c.tocouEm >= DE_NOVO_MS) {
          tocar();
          c.tocouEm = agora();
          c.toques++;
          if (c.toques === 1) { salvar(); aoAcabar({ nome: c.nome, segundos: c.segundos, atraso }); }
        } else if (c.toques >= TOQUES && agora() - c.tocouEm > SAIR_MS) tirar(c);
      }
      const itens = lista.map(ver).map((c) => ({ nome: c.nome, tempo: c.acabou ? 'ACABOU' : relogio(c.falta === undefined ? Math.floor(c.passou) : Math.ceil(c.falta)), acabou: c.acabou }));
      const chave = JSON.stringify(itens);
      if (chave === naTela) return;
      naTela = chave;
      mostrar(itens);
    },
  };
}
