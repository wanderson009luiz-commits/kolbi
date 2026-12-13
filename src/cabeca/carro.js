// Entender o carro: modelo, ano, série (W206) e motor (M 254) a partir das palavras ouvidas.
// Na dúvida, devolve null: um carro errado é pior que perguntar de novo.

/** Como o Chrome escreve o nome de cada letra falada. */
const NOMES_DAS_LETRAS = {
  g: 'G', ge: 'G', je: 'G',
  l: 'L', ele: 'L',
  c: 'C', ce: 'C', se: 'C', ser: 'C', sei: 'C', si: 'C',
  a: 'A', ah: 'A', ha: 'A',
  b: 'B', be: 'B',
  e: 'E',
  s: 'S', esse: 'S',
};
/** Nomes que também são palavras comuns: sozinhos, só valem com um ano na frase. */
const NOMES_COMUNS = new Set(['a', 'e', 'se', 'ser', 'sei', 'si', 'ah', 'ha', 'esse', 'ele']);

/** Siglas de classe da Mercedes: só a parte de letras, sem número. */
const SIGLAS = new Set([
  'A', 'B', 'C', 'E', 'G', 'S', 'V',
  'GL', 'ML', 'SL', 'CLA', 'CLS', 'CLK', 'GLA', 'GLB', 'GLC', 'GLE', 'GLK', 'GLS', 'SLC', 'SLK', 'SLS',
  'EQA', 'EQB', 'EQC', 'EQE', 'EQS',
]);
const INICIOS = new Set([...SIGLAS].flatMap((s) => Array.from({ length: s.length }, (_, k) => s.slice(0, k + 1))));

/** Como se fala a letra de uma série. W, H, V e X servem para qualquer série com os mesmos dígitos ("W156" é a X156);
 * C só vale para a série exata, porque "C 180" é modelo. */
const LETRA_DA_SERIE = {
  w: 'W', dablio: 'W', dabliu: 'W', dublio: 'W', dabelio: 'W', dabelu: 'W',
  h: 'H', aga: 'H',
  v: 'V', ve: 'V',
  x: 'X', xis: 'X',
  c: 'C', ce: 'C', se: 'C', ser: 'C', sei: 'C', si: 'C',
};
const SERIE_EXATA = new Set(['C']);
const LETRAS_QUE_VIRAM_DESCONHECIDAS = new Set(['W', 'H']);
const MARCAS_DE_MOTOR = new Set(['m', 'eme']);
const ANO_MIN = 1990;
const ANO_MAX = 2035;

/** Dois dígitos que, depois de uma sigla, são versão AMG ("C 63"), não modelo da base nem ano. */
export const NUMEROS_AMG = new Set(['35', '43', '45', '53', '55', '63', '65']);
/** Palavras que podem vir junto do nome de carro sem tirar dele o ar de "só o nome" ("classe a 200", "é 300"). */
const SO_O_NOME = new Set(['classe', 'mercedes', 'amg', 'o', 'os', 'a', 'as', 'um', 'uma', 'e']);
const ANO_DE_DOIS_DIGITOS = /^(1\d|2\d|3[0-4])$/;

/** Número seguido de uma destas palavras é medida ("35 libras", "200 km"), nunca modelo. */
const UNIDADES_DE_MEDIDA = new Set(
  `libra libras psi bar kpa litro litros ml km quilometro quilometros grau graus nm newton newtons kgf quilo quilos mil reais minuto minutos
  hora horas dia dias volt volts cv cavalos mm milimetros polegadas`.split(/\s+/),
);
export const TEM_UNIDADE = (p, i) => UNIDADES_DE_MEDIDA.has(p[i + 1]) || (p[i + 1] === 'por' && ['hora', 'minuto'].includes(p[i + 2]));
/** Antes destas palavras, "a 200" ou "e 350" só pode ser nome de carro. */
const ANTES_DO_MODELO = new Set(['do', 'da', 'dos', 'das', 'no', 'na', 'um', 'uma', 'num', 'numa', 'pro', 'pra', 'classe', 'mercedes']);

const VANS = new Set('sprinter vito citan metris actros atego accelo axor arocs'.split(' '));
const OUTROS = new Set(
  `bmw audi volkswagen vw fiat ford chevrolet toyota honda hyundai renault nissan peugeot citroen jeep porsche volvo ferrari tesla byd
  gol fusca kombi palio celta onix corolla civic hb hilux saveiro opala
  ducato strada toro argo mobi cronos tracker cruze spin creta hb20 tucson virtus nivus amarok voyage kwid duster sandero logan
  compass renegade etios yaris corsa`.split(/\s+/),
);

/** Van, caminhão ou carro de outra marca citado na frase. Quem usa decide se um modelo da base manda mais. */
export function lerOutroCarro(p) {
  const van = p.find((t) => VANS.has(t));
  if (van) return { tipo: 'van', nome: van[0].toUpperCase() + van.slice(1) };
  return p.some((t) => OUTROS.has(t)) ? { tipo: 'marca' } : null;
}

const ehNumero3 = (t) => /^\d{3}$/.test(t ?? '');

/** Letras que a palavra `t` representa, ou null se não é letra nem sigla. */
function letrasDe(t) {
  if (t in NOMES_DAS_LETRAS) return NOMES_DAS_LETRAS[t];
  if (/^[a-z]{2,3}$/.test(t) && INICIOS.has(t.toUpperCase())) return t.toUpperCase();
  return null;
}

/**
 * Anda para trás a partir de `fim` (índice exclusivo) juntando letras até formar a maior sigla.
 * @returns {{sigla: string, inicio: number, comum: boolean, incerto: boolean}|null}
 */
function siglaAntes(p, fim) {
  let juntas = '';
  let melhor = null;
  for (let j = fim - 1; j >= 0; j--) {
    const letras = letrasDe(p[j]);
    if (letras === null) break;
    juntas = letras + juntas;
    if (juntas.length > 3) break;
    if (SIGLAS.has(juntas)) melhor = { sigla: juntas, inicio: j };
  }
  if (!melhor) return null;
  const tokens = p.slice(melhor.inicio, fim);
  const comum = tokens.every((t) => NOMES_COMUNS.has(t));
  // um "l" ou "ele" colado antes: pode ser parte de uma sigla que não entendi
  const colado = p[melhor.inicio - 1];
  const incerto = colado === 'l' || colado === 'ele';
  return { ...melhor, comum, incerto };
}

/** Depois de um número de 2 dígitos, estas palavras dizem que ele não é ano. */
const NAO_E_ANO = new Set(['valvulas', 'valvula', 'v', 'volts', 'volt', 'anos', 'cilindros', 'portas', 'litros', 'mil', 'km', 'cv', 'cavalos', 'polegadas', 'reais']);

/** Lê "ano 22", "21/22", "2022"... Devolve o ano-modelo ou null. */
function lerAnos(entrada, aceitaDoisDigitos) {
  // "20 22" é o ano dito em pedaços: o 20 vira 2022 e o 22 sai (as posições não mudam)
  const p = [...entrada];
  for (let i = 0; i < p.length - 1; i++) {
    if (p[i] === '20' && ANO_DE_DOIS_DIGITOS.test(p[i + 1]) && !NAO_E_ANO.has(p[i + 2])) { p[i] = `20${p[i + 1]}`; p[i + 1] = ''; i++; }
  }
  const itens = []; // {i, n, quatro, par}
  p.forEach((t, i) => {
    if (/^\d{4}$/.test(t)) {
      const n = Number(t);
      if (n >= ANO_MIN && n <= ANO_MAX) itens.push({ i, n, quatro: true });
    } else if (/^\d{2}$/.test(t) && Number(t) >= 10 && Number(t) <= 34 && !NAO_E_ANO.has(p[i + 1])) {
      const n = 2000 + Number(t);
      const anterior = itens[itens.length - 1];
      // par: colado no ano anterior, ou separado por "e" ou "barra" ("2021 e 22", "21 barra 22")
      const perto = anterior && (anterior.i === i - 1 || (anterior.i === i - 2 && ['e', 'barra'].includes(p[i - 1])));
      const par = perto && (n === anterior.n || n === anterior.n + 1);
      if (aceitaDoisDigitos(i) || par) itens.push({ i, n, quatro: false, par });
    }
  });
  // com um ano de quatro dígitos na frase, o de dois só vale no par "21/22"
  const temQuatro = itens.some((x) => x.quatro);
  const anos = itens
    .filter((x) => !temQuatro || x.quatro || x.par || itens.some((y) => !y.quatro && Math.abs(y.i - x.i) === 1))
    .map((x) => x.n);
  if (anos.length === 0) return null;
  const maior = Math.max(...anos);
  return maior - Math.min(...anos) <= 1 ? maior : null;
}

/**
 * Tira da frase os pares marca + 3 dígitos que são série ("W206", "xis 254", "cê 118").
 * @returns {{p: string[], achadas: string[], desconhecida: string|null}}
 */
function tirarSeries(p, series) {
  const achadas = [];
  let desconhecida = null;
  const resto = [];
  for (let i = 0; i < p.length; i++) {
    const letra = LETRA_DA_SERIE[p[i]];
    if (letra === undefined || !ehNumero3(p[i + 1])) { resto.push(p[i]); continue; }
    const numero = p[i + 1];
    const mesmoNumero = series.filter((s) => s.slice(1) === numero);
    const exatas = mesmoNumero.filter((s) => s[0] === letra);
    const servem = SERIE_EXATA.has(letra) || exatas.length > 0 ? exatas : mesmoNumero;
    if (servem.length === 0 && !LETRAS_QUE_VIRAM_DESCONHECIDAS.has(letra)) { resto.push(p[i]); continue; }
    for (const s of servem) if (!achadas.includes(s)) achadas.push(s);
    if (servem.length === 0) desconhecida ??= `${letra}${numero}`;
    i++; // o número também sai
  }
  return { p: resto, achadas, desconhecida };
}

/**
 * @param {string[]} entrada palavras já normalizadas por `palavras()`
 * @param {string[]} conhecidos modelos da base, como 'C 200' ou 'GLC 220 d'
 * @param {string[]} series séries da base, como 'W206'
 * @returns {{modelo: string|null, familia: string|null, desconhecido: string|null, ano: number|null, motor: string|null,
 *   series: string[], ambiguo: boolean, fraco: boolean}}
 */
export function lerCarro(entrada, conhecidos, series = []) {
  const { p, achadas: seriesDitas, desconhecida: serieDesconhecida } = tirarSeries(entrada, series);
  const base = conhecidos.map((nome) => {
    const [sigla, numero, ...resto] = nome.toLowerCase().split(/\s+/);
    return { nome, sigla: sigla.toUpperCase(), numero, sufixo: resto.join(' ') };
  });
  const siglasConhecidas = new Set(base.map((b) => b.sigla));
  const temAno = p.some((t) => /^(19|20)\d\d$/.test(t));

  let ambiguo = false;
  const firmes = []; // cada candidato: {chave, modelo, desconhecido}
  const comuns = [];
  let incerto = false;
  const apoiosDeAno = new Set(); // posições em que um ano de 2 dígitos é aceito

  for (let i = 1; i < p.length; i++) {
    const amg = NUMEROS_AMG.has(p[i]);
    if (!ehNumero3(p[i]) && !amg) continue;
    if (TEM_UNIDADE(p, i)) continue;
    const s = siglaAntes(p, i);
    if (!s) continue;
    if (s.incerto) { incerto = true; ambiguo = true; continue; }
    const numero = p[i];
    // nome comum no meio da frase: "calibra a 35", "roda a 120" são medida; só vira carro com sinal de que é carro
    if (s.comum && p[s.inicio - 1] !== 'classe' && ![...p.slice(0, s.inicio), ...p.slice(i + 1)].every((t) => SO_O_NOME.has(t))) {
      const apoio = ANTES_DO_MODELO.has(p[s.inicio - 1]);
      if (amg ? !(p.includes('amg') || temAno || apoio) : !(base.some((b) => b.numero === numero) || apoio)) continue;
    }
    const sufixos = amg ? [] : base.filter((b) => b.sigla === s.sigla && b.numero === numero);
    let candidato;
    let fimDoModelo = i;
    if (sufixos.length === 0) {
      candidato = { chave: `${s.sigla} ${numero}`, modelo: null, desconhecido: `${s.sigla} ${numero}` };
    } else {
      const dito = sufixos.find((b) => b.sufixo && (p[i + 1] === b.sufixo || (b.sufixo === 'd' && p[i + 1] === 'diesel')));
      // "300 d" ou "300 diesel" quando a base não tem esse diesel: é outro carro, não o 300 de gasolina
      const pedeDiesel = !dito && ['d', 'diesel', 'cdi'].includes(p[i + 1]);
      if (pedeDiesel) {
        candidato = { chave: `${s.sigla} ${numero} d`, modelo: null, desconhecido: `${s.sigla} ${numero} d` };
        fimDoModelo = i + 1;
      }
      const escolhido = dito ?? (sufixos.length === 1 ? sufixos[0] : null);
      if (dito) fimDoModelo = i + 1;
      candidato ??= escolhido
        ? { chave: escolhido.nome, modelo: escolhido.nome, desconhecido: null }
        : { chave: `${s.sigla} ${numero}`, modelo: null, desconhecido: null };
      if (!escolhido && !pedeDiesel) ambiguo = true; // dois modelos com o mesmo número e sufixo não dito
    }
    apoiosDeAno.add(fimDoModelo + 1);
    apoiosDeAno.add(i + 1);
    // um nome comum ("a", "se", "e") sozinho na frase, ou depois de "classe", é nome de carro
    const resto = [...p.slice(0, s.inicio), ...p.slice(fimDoModelo + 1)];
    const soONome = resto.every((t) => SO_O_NOME.has(t));
    const classe = s.comum && p[s.inicio - 1] !== 'classe' && !soONome && !(amg && ANTES_DO_MODELO.has(p[s.inicio - 1])) ? comuns : firmes;
    classe.push(candidato);
  }

  let modelo = null;
  let desconhecido = null;
  const escolhidos = firmes.length > 0 ? firmes : (temAno ? comuns : []);
  const distintos = new Set(escolhidos.map((c) => c.chave));
  if (distintos.size === 1 && !incerto) {
    modelo = escolhidos[0].modelo;
    desconhecido = escolhidos[0].desconhecido;
  }
  if (distintos.size > 1 || (escolhidos.length === 0 && comuns.length > 0)) ambiguo = true;
  const fraco = modelo !== null && firmes.length === 0;

  // sem número: "GLA 2021", "classe C"
  let familia = null;
  if (escolhidos.length === 0 && !incerto) {
    const achadas = new Set();
    for (let fim = 1; fim <= p.length; fim++) {
      const seguinte = p[fim];
      const anoCurto = ANO_DE_DOIS_DIGITOS.test(seguinte ?? '') && !NAO_E_ANO.has(p[fim + 1]);
      // a sigla inteira ("GLA", "GLC") vale em qualquer lugar: "a GLA leva quanto de óleo"
      const inteira = /^(gl[abcegks]|cl[ask]|sl[cks]|eq[abces])$/.test(p[fim - 1]);
      // "a classe A leva quanto de óleo": depois de "classe", a letra vale no meio da frase
      const daClasse = p[fim - 2] === 'classe' && /^[a-z]$/.test(p[fim - 1]);
      if (!(seguinte === undefined || /^(19|20)\d\d$/.test(seguinte) || anoCurto || inteira || daClasse)) continue;
      const s = siglaAntes(p, fim);
      if (!s || s.incerto) continue;
      const depoisDeClasse = p[s.inicio - 1] === 'classe';
      if ((s.comum || s.sigla.length === 1) && !depoisDeClasse) continue;
      achadas.add(s.sigla);
      if (anoCurto) apoiosDeAno.add(fim);
    }
    if (achadas.size > 1) ambiguo = true;
    if (achadas.size === 1) {
      const [sigla] = achadas;
      if (siglasConhecidas.has(sigla)) familia = sigla;
      else desconhecido = sigla;
    }
  }

  let motor = null;
  for (let i = 0; i < p.length - 1; i++) {
    if (MARCAS_DE_MOTOR.has(p[i]) && ehNumero3(p[i + 1]) && motor === null) motor = p[i + 1];
  }

  if (serieDesconhecida) {
    if (seriesDitas.length > 0) ambiguo = true;
    else if (modelo === null && familia === null && desconhecido === null) desconhecido = serieDesconhecida;
  }

  const ano = lerAnos(p, (i) => {
    const antes = p[i - 1];
    return apoiosDeAno.has(i) || antes === 'ano' || antes === 'modelo'
      || ((antes === 'de' || antes === 'do') && (p[i - 2] === 'ano' || p[i - 2] === 'modelo'));
  });

  return { modelo, familia, desconhecido, ano, motor, series: seriesDitas, ambiguo, fraco };
}

/** Resposta curta a "de que ano?": 2022, 22, "é de 2021"... */
export function lerAnoSolto(p) {
  return lerAnos(p, () => true);
}
