// Dados de fábrica que o dono mandou o Kolbi aprender: uma ficha por modelo, tipo, motor e câmbio.
// Aqui só mora a procura. Os números ficam no aparelho e no servidor fechado do dono, nunca neste código, que é público.

const PACOTE = 'kolbi.fichas';
const FINAIS = 'kolbi.finais';
const CLASSES = 'CLA|CLC|CLS|EQA|EQB|EQC|EQE|EQS|GLA|GLB|GLC|GLE|GLK|GLS|SLC|SLK|SLS|GL|GT|ML|SL|A|B|C|E|G|R|S|V';
const MODELO = new RegExp(`\\b(${CLASSES})\\s*(\\d{2,3}(?:/\\d{2,3})*)(?!\\d)`, 'g');
const SEM_NUMERO = /\b(GT|SLS|SMART)\b/g;
const CORPOS = { coupe: /COUPE|CUPE/, cabrio: /CABRI|ROADSTER|CONVERSIVEL/, perua: /MODELO T\b|ESTATE|PERUA|STATION|TOURING/, sedan: /SEDAN?\b|LIMOUSINE/ };
/** Do mais específico para o mais geral: "óleo do compressor do ar" não é óleo do motor. */
const ASSUNTOS = [
  [/compressor/, ['compressor']],
  [/transferencia|transfer\b/, ['transferencia']],
  [/redutor|motor eletrico/, ['redutora']],
  [/diferencia|\beixo/, ['dianteiro', 'traseiro']],
  [/cambio|transmissao|\bcaixa\b|\batf\b|\bdct\b|\bcvt\b|\b[789] ?g\b/, ['cambio']],
  [/direcao|hidraulic/, ['direcao']],
  [/freio|\bdot\b/, ['freio']],
  [/radiador|aditivo|arrefecimento|anticongelante|\bagua\b/, ['radiador']],
  [/\bgas\b|ar.?condicionado|r ?134|r ?1234/, ['gas', 'compressor']],
  [/oleo|lubrificante|norma|viscosidade|carter/, ['motor']],
];
const TUDO = /^$|\btud[oa]\b|\btodos\b|ficha|fluidos|completa/;
const ORDEM = ['motor', 'cambio', 'dianteiro', 'traseiro', 'transferencia', 'redutora', 'freio', 'radiador', 'direcao', 'gas', 'compressor'];
const ROTULO = { 'com filtro': 'com filtro', completo: 'no enchimento completo', 'na troca': 'na troca', 'câmbio vazio': 'com o câmbio vazio (na troca entra menos)' };
const MAXIMO = 4; // respostas diferentes lidas de uma vez

/** Os dados lidos usam espaço que não quebra linha. */
const espacos = (t) => String(t ?? '').replace(/\u00a0/g, ' ').trim();
const limpo = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const semRepetir = (lista) => [...new Set(lista)];

/** "GLC 300 d coupé", "ML 320/350 CDI", "W205 com motor M 264": o que dá para saber do nome. */
export function lerModelo(dito) {
  const t = limpo(dito).toUpperCase().replace(/MERCEDES|BENZ|CLASSE|\bAMG\b/g, ' ').replace(/([A-Z])-(?=[A-Z])/g, '$1 ');
  const nomes = [...t.matchAll(MODELO)].flatMap(([, classe, numeros]) => numeros.split('/').map((n) => `${classe} ${n}`));
  if (nomes.length === 0) nomes.push(...[...t.matchAll(SEM_NUMERO)].map(([, n]) => n));
  return {
    nomes,
    diesel: /\d ?D\b|\bCDI\b|BLUETEC|DIESEL/.test(t),
    plugin: /\d ?E\b|HIBRIDO|PERFORMANCE|PLUG/.test(t),
    s: /\d ?S\b/.test(t),
    corpo: Object.keys(CORPOS).find((c) => CORPOS[c].test(t)) ?? null,
    serie: /\b[WXCVHRASZ] ?(\d{3})\b(?! ?(?:D|E|S|CDI)\b)/.exec(nomes.length ? t.replace(MODELO, ' ') : t)?.[1] ?? null,
    tipo: /\b(\d{3})\.?(\d{3})\b/.exec(t)?.slice(1, 3).join('.') ?? null,
    motor: /\b(?:MOTOR|OM|M)\s*(\d{3})\b/.exec(t)?.[1] ?? null,
  };
}

/** @returns {string[]|null} os tipos de linha da ficha; vazio: todos; null: assunto que a ficha não tem */
export function lerAssunto(dito) {
  const t = limpo(dito).toLowerCase().trim();
  if (/torque|apert|press[aã]o|espessura|folga|prazo|intervalo|quil[oô]metr/.test(t) && !/litro|quant|norma|viscos/.test(t)) return null; // a ficha só diz quanto leva e qual é
  const achado = ASSUNTOS.find(([r]) => r.test(t))?.[1];
  if (achado === undefined) return TUDO.test(t) ? [] : null;
  if (achado[0] !== 'dianteiro') return achado;
  return /dianteir|frente/.test(t) ? ['dianteiro'] : /traseir|tras\b/.test(t) ? ['traseiro'] : achado;
}

const litros = (n) => (Number(n.replace(',', '.')) < 2 ? 'litro' : 'litros');
/** "≈5,0 l" vira "cerca de 5 litros". */
export function quantidadeFalada(q) {
  return espacos(q).replace('≈', 'cerca de ').replace(/(\d+),0+(?!\d)/g, '$1').replace(/\(±(\d+)\)/, 'mais ou menos $1').replace(/\(\+(\d+)\/–(\d+)\)/, 'mais $1 ou menos $2')
    .replace(/(\d+(?:,\d+)?) l\b/g, (_, n) => `${n} ${litros(n)}`).replace(/ g\b/g, ' gramas').replace(/ cm³/g, ' mililitros');
}

function normaFalada(l) {
  const normas = l.l.filter(([n]) => /^\d/.test(n)).map(([n, obs]) => `${espacos(n).replace(' · ', ', ')}${obs ? ` (${obs})` : ''}`);
  return normas.length ? `norma ${normas.join(' ou ')}` : 'a norma não veio na lista, confere no WIS';
}

/** Uma linha da ficha em frase: "Óleo do motor: 5,1 litros com filtro, norma 229.71, 0W-20". */
export const linhaFalada = (l) => [`${l.n}: ${l.q ? quantidadeFalada(l.q) : 'a quantidade não veio na lista'}${l.r ? ` ${ROTULO[l.r] ?? l.r}` : ''}`, normaFalada(l)].join(', ');
const avisos = (l) => [l.i, ...(l.o ?? [])].filter(Boolean).map(espacos);
const codigo = (n) => n.split(' · ')[0];
/** Mesma quantidade em todas e alguma norma que serve em todas: não precisa perguntar nada. */
function juntar(linhas) {
  const [a] = linhas;
  if (!linhas.every((l) => l.q && l.q === a.q && l.r === a.r)) return null;
  const comuns = semRepetir(a.l.map(([n]) => codigo(n))).filter((c) => /^\d/.test(c) && linhas.every((l) => l.l.some(([n]) => codigo(n) === c)));
  if (comuns.length === 0) return null;
  const maisCompleta = (c) => linhas.flatMap((l) => l.l).filter(([n]) => codigo(n) === c).sort((x, y) => y[0].length - x[0].length)[0];
  return { ...a, l: comuns.map(maisCompleta), o: semRepetir(linhas.flatMap((l) => l.o ?? [])), i: linhas.every((l) => l.i === a.i) ? a.i : undefined };
}
const fonte = (l) => (l.w ? `WIS${l.d ? ` ${l.d}` : ''}` : 'XENTRY Parts');

/** @param {{guarda?: Storage}} [opcoes] */
export function criarFichas({ guarda = localStorage } = {}) {
  const ler = (chave) => { try { return JSON.parse(guarda.getItem(chave)); } catch { return null; } };
  const arrumar = (p) => (p?.fichas ? { ...p, fichas: p.fichas.map((f) => ({ ...f, lido: lerModelo(f.modelo), total: Object.values(f.anos).reduce((s, n) => s + n, 0) })) } : null);
  let pacote = arrumar(ler(PACOTE));
  const finais = ler(FINAIS);

  const anosDe = (fs) => semRepetir(fs.flatMap((f) => Object.keys(f.anos).map(Number))).sort((a, b) => a - b);
  const faixa = (fs) => { const a = anosDe(fs); return a[0] === a.at(-1) ? `${a[0]}` : `${a[0]} a ${a.at(-1)}`; };

  /** Fica só quem combina; se ninguém combina, o detalhe não ajudou e todos continuam. */
  const peneirar = (fs, combina) => { const sobra = fs.filter(combina); return sobra.length ? sobra : fs; };

  function doModelo(dito) {
    const m = lerModelo(dito);
    let fs = pacote.fichas;
    if (m.tipo) fs = fs.filter((f) => f.tipo === m.tipo);
    else if (m.nomes.length) fs = fs.filter((f) => m.nomes.some((n) => f.lido.nomes.includes(n)));
    else if (m.serie) fs = fs.filter((f) => f.tipo.startsWith(m.serie));
    else if (m.motor) fs = fs.filter((f) => f.motor.startsWith(m.motor));
    else return [];
    if (m.serie) fs = peneirar(fs, (f) => f.tipo.startsWith(m.serie));
    if (m.motor) fs = peneirar(fs, (f) => f.motor.startsWith(m.motor));
    if (m.corpo) fs = peneirar(fs, (f) => f.lido.corpo === m.corpo);
    if (m.diesel) fs = peneirar(fs, (f) => f.lido.diesel);
    if (m.plugin) fs = peneirar(fs, (f) => f.lido.plugin);
    return m.s ? peneirar(fs, (f) => f.lido.s) : fs;
  }

  /** Os carros daquele ano; sem nenhum, os dos anos em volta. */
  function doAno(fs, ano) {
    const exatos = fs.filter((f) => f.anos[ano]);
    if (exatos.length) return { fs: exatos, perto: false };
    const cobre = (folga) => fs.filter((f) => { const a = anosDe([f]); return a[0] - folga <= ano && ano <= a.at(-1) + folga; });
    const dentro = cobre(0);
    return dentro.length ? { fs: dentro, perto: false } : { fs: cobre(1), perto: true };
  }

  /** Quem usa cada linha: separa as respostas diferentes e diz o que muda de uma para a outra. */
  function respostas(fs, tipo) {
    const grupos = new Map();
    for (const f of fs) {
      for (const i of f.l.filter((k) => pacote.linhas[k].t === tipo)) {
        if (!grupos.has(i)) grupos.set(i, []);
        grupos.get(i).push(f);
      }
    }
    const lista = [...grupos].map(([i, quem]) => ({ linha: pacote.linhas[i], quem, total: quem.reduce((s, f) => s + f.total, 0) })).sort((a, b) => b.total - a.total);
    if (lista.length < 2) return lista;
    const junta = juntar(lista.map((g) => g.linha));
    if (junta) return [{ linha: junta, quem: fs, total: 0 }];
    const mudam = [['motor', (f) => f.motor.slice(0, 3)], ['câmbio', (f) => f.cambio.slice(0, 5)], ['tipo', (f) => f.tipo]]
      .filter(([, campo]) => new Set(lista.map((g) => semRepetir(g.quem.map(campo)).sort().join())).size > 1);
    return lista.map((g) => ({ ...g, quando: [...mudam.slice(0, 2).map(([nome, campo]) => `${nome} ${semRepetir(g.quem.map(campo)).slice(0, 4).join(' ou ')}`), faixa(g.quem)].join(', ') }));
  }

  /** "C 180 sedan / C 200 sedan": o nome que ele falou. Perguntou pela série ou pelo motor? Fica o que ele disse. */
  function nomeDe(f, dito = '') {
    const partes = f.modelo.split(/ \/ |, /);
    const { nomes } = lerModelo(dito);
    if (dito && nomes.length === 0) return dito.trim();
    return partes.find((p) => lerModelo(p).nomes.some((n) => nomes.includes(n))) ?? partes[0];
  }

  return {
    /** Todos os modelos, do que mais passa na oficina para o que menos passa: "GLA 200", "E 63". */
    nomes() {
      const quantos = new Map();
      for (const f of pacote?.fichas ?? []) for (const nome of f.lido.nomes) quantos.set(nome, (quantos.get(nome) ?? 0) + f.total);
      return [...quantos].sort((a, b) => b[1] - a[1]).map(([nome]) => nome);
    },
    tem: () => pacote !== null,
    versao: () => pacote?.versao ?? '',
    resumo: () => (pacote ? { modelos: new Set(pacote.fichas.map((f) => f.modelo)).size, carros: pacote.fichas.reduce((s, f) => s + f.total, 0), lido: pacote.lido } : null),
    bruto: () => ler(PACOTE),
    /** Os modelos que mais passam na oficina, com o motor: é deles que vale estudar os defeitos. */
    comuns() {
      const grupos = new Map();
      for (const f of pacote?.fichas ?? []) {
        const motor = `${f.lido.diesel ? 'OM' : 'M'} ${f.motor.slice(0, 3)}`;
        const chave = `${f.lido.nomes[0] ?? nomeDe(f)}|${motor}`;
        grupos.set(chave, (grupos.get(chave) ?? 0) + f.total);
      }
      return [...grupos].sort((a, b) => b[1] - a[1]).map(([chave]) => { const [modelo, motor] = chave.split('|'); return { modelo, motor }; });
    },

    /** Chegou ficha nova, pelo cabo ou do servidor. @returns {boolean} se entrou */
    receber(novo) {
      if (!Array.isArray(novo?.fichas) || !Array.isArray(novo?.linhas) || !novo.versao || novo.versao === pacote?.versao) return false;
      guarda.setItem(PACOTE, JSON.stringify(novo));
      pacote = arrumar(novo);
      return true;
    },

    /**
     * @param {{modelo?: string, ano?: number|null, assunto?: string, final?: string}} pergunta `final`: últimos números do chassi
     * @returns {null|{falta?: string, [k: string]: unknown}} null: não tem ficha para isso
     */
    responder({ modelo = '', ano = null, assunto = '', final = '' }) {
      const tipos = lerAssunto(assunto);
      if (!pacote || tipos === null) return null;
      const digitos = String(final).replace(/\D/g, '');
      let fs = null;
      let exato = false;
      if (digitos.length >= 4 && finais?.versao === pacote.versao) {
        const meus = Object.entries(finais.mapa).filter(([chave]) => chave.endsWith(digitos)).map(([, v]) => v);
        const do_ = semRepetir(meus.map(([i]) => i)).map((i) => pacote.fichas[i]);
        if (do_.length > 1 && !modelo) return { falta: 'modelo', responda: 'Tem mais de um carro com esse final. Pergunte só qual é o modelo.', tenho: do_.map((f) => `${nomeDe(f)}, ${faixa([f])}`).slice(0, MAXIMO) };
        fs = modelo ? peneirar(do_, (f) => doModelo(modelo).includes(f)) : do_;
        exato = fs.length === 1;
        if (exato && meus.length === 1) ano = Number(meus[0][1].slice(-4));
      }
      if (!fs?.length) fs = doModelo(modelo);
      if (fs.length === 0) return null;
      let perto = false;
      if (!exato && Number.isInteger(ano)) {
        const a = doAno(fs, ano);
        if (a.fs.length === 0) return { falta: 'ano', responda: `Desse modelo, as fichas são de ${faixa(fs)}. Diga isso e pergunte se o ano está certo.` };
        ({ fs, perto } = a);
      }
      const querTudo = tipos.length === 0;
      const achados = (querTudo ? ORDEM : tipos).map((t) => ({ tipo: t, grupos: respostas(fs, t) })).filter((a) => a.grupos.length);
      const carro = [nomeDe(fs[0], exato ? '' : modelo), Number.isInteger(ano) ? ano : faixa(fs)].join(' ');
      if (achados.length === 0) return { carro, itens: [], responda: 'Na ficha de fábrica desse carro isso não aparece: ou ele não tem essa peça, ou não veio na lista. Diga isso e "confere no WIS".' };
      const unica = fs.length === 1 ? fs[0] : null;
      const item = (g, comFonte) => {
        const a = avisos(g.linha);
        return { diga: linhaFalada(g.linha), ...(g.quando ? { quando: g.quando } : {}), ...(a.length ? { avise: a.join('. ') } : {}), ...(comFonte ? { fonte: fonte(g.linha) } : {}) };
      };
      const depende = achados.some((a) => a.grupos.length > 1);
      const { linha } = achados[0].grupos[0];
      const titulo = [carro, unica?.tipo].filter(Boolean).join(' · ');
      const valor = (l) => espacos(l.q) || 'ver WIS';
      return {
        carro, ...(unica ? { tipo: unica.tipo, motor: unica.motor, cambio: unica.cambio } : {}), ...(exato ? { deste_chassi: true } : {}),
        itens: achados.flatMap(({ grupos }) => grupos.slice(0, MAXIMO).map((g) => item(g, !querTudo))),
        responda: depende
          ? 'A resposta muda conforme o campo "quando". Pergunte só isso (motor, câmbio ou tipo, que está na plaqueta) ou os últimos números do chassi. Se ele não souber, diga as opções em uma frase.'
          : querTudo ? 'Diga só o que ele perguntou ou os três principais; o resto, se ele pedir.' : `Diga o campo "diga" e, se houver, o aviso que importa agora.${perto ? ' Diga que a ficha é do ano vizinho.' : ''}`,
        cartao: querTudo || depende || achados.length > 1 ? {
          titulo, rotulo: querTudo ? 'Ficha de fábrica' : linha.n, valor: '', detalhe: '', fonte: 'XENTRY Parts e WIS',
          linhas: achados.flatMap((a) => (querTudo ? [{ texto: `${a.grupos[0].linha.n}: ${a.grupos.length > 1 ? 'depende' : valor(a.grupos[0].linha)}` }]
            : a.grupos.slice(0, MAXIMO).map((g) => ({ texto: `${valor(g.linha)} · ${g.quando ?? g.linha.n}` })))),
        } : { titulo, rotulo: linha.n, valor: valor(linha), detalhe: [linha.r, ...linha.l.map(([n]) => espacos(n))].filter(Boolean).join(' · '), fonte: fonte(linha) },
      };
    },
  };
}
