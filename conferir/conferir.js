// Página para conferir os números da base, um por vez, no celular ou no PC da oficina.
// Importa de src/ só o que a 0.2.0 já exporta: no aparelho com o Kolbi instalado, o service worker entrega o src/ guardado
// (talvez o da versão anterior) junto com esta página.
import * as BASE_REAL from '../src/base/carros.js';
import { VERSAO } from '../src/versao.js';

export const CHAVE = 'kolbi.conferencia.v1';
const GRUPO_VARIAS = 'Vale para várias séries';
/** Estes campos têm a mesma linha em várias séries: linhas iguais viram um item só. */
const JUNTAM = new Set(['roda', 'pneu', 'freio', 'arrefecimento']);

const ROTULOS = {
  oleo: 'Óleo do motor',
  norma: 'Norma do óleo',
  tanque: 'Tanque de combustível',
  roda: 'Parafuso da roda',
  pneu: 'Pressão dos pneus',
  freio: 'Fluido de freio',
  arrefecimento: 'Arrefecimento',
};

const semRepetir = (lista) => [...new Set(lista)];

/**
 * A linha inteira da base como texto, sem `fontes` e `situacao`: qualquer outra mudança (número, detalhe, fala, série,
 * modelo, anos) faz a resposta antiga deixar de valer.
 */
export const assinar = (linha) => JSON.stringify(Object.keys(linha).filter((k) => k !== 'fontes' && k !== 'situacao').sort().map((k) => [k, linha[k]]));
const sigla = (modelo) => modelo.split(' ')[0];
const familia = (s) => (s.length === 1 ? `Classe ${s}` : s);

/** "2015 a 2017", "2022 em diante", "todos os anos". */
function anos(de, ate) {
  if (de === null && ate === null) return 'todos os anos';
  if (ate === null) return `${de} em diante`;
  if (de === null) return `até ${ate}`;
  return de === ate ? String(de) : `${de} a ${ate}`;
}

const situacaoJunta = (linhas) => (linhas.every((l) => l.situacao === 'confirmado') ? 'confirmado' : 'a_conferir');

/**
 * Os números da base como a página os mostra: um item por versão, um por dado, e as linhas iguais de
 * roda, pneu, freio e arrefecimento juntas num item só (`ids` guarda todas).
 * @param {import('../src/tipos.js').Base} [base]
 * `assinaturas`: a assinatura da linha da base de cada id. `linhas`: só nos itens juntados, uma por série.
 * @returns {{id: string, ids: string[], assinaturas: Record<string, string>, grupo: string, titulo: string, linhas?: string[],
 *   rotulo: string, valor: string, detalhe: string, fontes: import('../src/tipos.js').Fonte[], situacao: import('../src/tipos.js').Situacao}[]}
 */
export function itens(base = BASE_REAL) {
  const { FONTES, VERSOES, DADOS } = base;
  const fontesDe = (linhas) => {
    const vistas = new Set();
    return linhas.flatMap((l) => l.fontes).map((k) => FONTES[k]).filter((f) => f && !vistas.has(f.url) && vistas.add(f.url));
  };
  const series = semRepetir([...VERSOES.map((v) => v.serie), ...DADOS.map((d) => d.serie)]);
  const grupoDa = (serie) => {
    const siglas = semRepetir(VERSOES.filter((v) => v.serie === serie).map((v) => sigla(v.modelo)));
    return `${siglas.length > 0 ? siglas.map(familia).join(' / ') : 'Outros'} · ${serie}`;
  };

  // a resposta vale para a linha e para o grupo que aparece na tela: se a família da série mudar, o certo cai
  const assinarNaTela = (l) => JSON.stringify([assinar(l), grupoDa(l.serie)]);

  // linhas iguais de roda, pneu, freio e arrefecimento em mais de uma série
  const chaveDe = (d) => JSON.stringify([d.campo, d.valor, d.detalhe, d.fala]);
  const porChave = new Map();
  for (const d of DADOS.filter((x) => JUNTAM.has(x.campo))) porChave.set(chaveDe(d), [...(porChave.get(chaveDe(d)) ?? []), d]);
  const juntas = new Map([...porChave].filter(([, linhas]) => linhas.length > 1));

  const itemDeVersao = (v) => ({
    id: v.id, ids: [v.id], assinaturas: { [v.id]: assinarNaTela(v) }, grupo: grupoDa(v.serie), titulo: `${v.modelo} · ${anos(v.de, v.ate)}`, rotulo: 'Motor',
    valor: v.motor, detalhe: v.resumo, fontes: fontesDe([v]), situacao: v.situacao,
  });
  const itemDeDado = (d) => ({
    id: d.id, ids: [d.id], assinaturas: { [d.id]: assinarNaTela(d) }, grupo: grupoDa(d.serie),
    titulo: `${d.modelos === null ? `Todos os modelos ${d.serie}` : d.modelos.join(', ')} · ${anos(d.de, d.ate)}`,
    rotulo: ROTULOS[d.campo], valor: d.valor, detalhe: d.detalhe, fontes: fontesDe([d]), situacao: d.situacao,
  });
  const itemJunto = (linhas) => {
    const [d] = linhas;
    const quem = linhas.map((l) => [grupoDa(l.serie), l.modelos === null ? null : l.modelos.join(', '), anos(l.de, l.ate)].filter(Boolean).join(' · '));
    return {
      id: d.id, ids: linhas.map((l) => l.id), assinaturas: Object.fromEntries(linhas.map((l) => [l.id, assinarNaTela(l)])),
      grupo: GRUPO_VARIAS, titulo: `Vale para ${linhas.length} séries`, linhas: quem,
      rotulo: ROTULOS[d.campo], valor: d.valor, detalhe: d.detalhe, fontes: fontesDe(linhas), situacao: situacaoJunta(linhas),
    };
  };

  const dosGrupos = series.flatMap((serie) => [
    ...VERSOES.filter((v) => v.serie === serie).map(itemDeVersao),
    ...DADOS.filter((d) => d.serie === serie && !juntas.has(chaveDe(d))).map(itemDeDado),
  ]);
  return [...dosGrupos, ...[...juntas.values()].map(itemJunto)];
}

/**
 * O que ainda não tem número: uma linha por versão e motivo.
 * @returns {{versao: import('../src/tipos.js').Versao, campos: import('../src/tipos.js').Campo[], motivo: string}[]}
 */
export function faltas(base = BASE_REAL) {
  const { VERSOES, FALTAS = [] } = base;
  const linhas = [];
  for (const f of FALTAS) {
    const versao = VERSOES.find((v) => v.id === f.versao);
    if (!versao) continue;
    const dela = linhas.find((l) => l.versao.id === versao.id && l.motivo === f.motivo);
    if (dela) dela.campos.push(f.campo);
    else linhas.push({ versao, campos: [f.campo], motivo: f.motivo });
  }
  return linhas;
}

/** Os rótulos dos campos, para a parte "Ainda sem número". */
export const rotuloDoCampo = (campo) => ROTULOS[campo] ?? campo;

/** Título de uma versão com falta: "C 200 · 2015 a 2017". */
export const tituloDaVersao = (v) => `${v.modelo} · ${anos(v.de, v.ate)}`;

// ---------------------------------------------------------------- respostas

/** A resposta vale só para a linha da base que estava na tela: se qualquer coisa dela mudou, a resposta não vale mais. */
const vale = (r, item, id) => r !== undefined && r.assinatura === item.assinaturas[id];

/**
 * Como o item está agora. `estado` só existe quando todos os ids têm resposta válida e igual.
 * `mudou`: havia resposta, mas a linha da base mudou desde então.
 * @returns {{estado: 'certo'|'errado'|null, texto: string, mudou: boolean}}
 */
export function situacaoDoItem(item, respostas) {
  const dele = item.ids.map((id) => respostas[id]);
  const validas = dele.filter((r, i) => vale(r, item, item.ids[i]));
  const mudou = dele.some((r, i) => r !== undefined && !vale(r, item, item.ids[i]));
  const todas = validas.length === item.ids.length && validas.every((r) => r.estado === validas[0].estado);
  return todas ? { estado: validas[0].estado, texto: validas[0].texto, mudou } : { estado: null, texto: '', mudou };
}

/** Guarda a resposta em todos os ids do item, com a assinatura da linha que ele viu. */
export function responder(respostas, item, estado, texto = '') {
  const novas = { ...respostas };
  for (const id of item.ids) novas[id] = { estado, texto, assinatura: item.assinaturas[id] };
  return novas;
}

export function desfazer(respostas, item) {
  const novas = { ...respostas };
  for (const id of item.ids) delete novas[id];
  return novas;
}

/** `feitos`: itens conferidos (certo ou errado); `errados`: quantos deles estão errados. */
export function contar(lista, respostas) {
  const estados = lista.map((i) => situacaoDoItem(i, respostas).estado);
  return { feitos: estados.filter(Boolean).length, errados: estados.filter((e) => e === 'errado').length, total: lista.length };
}

/** As faltas que ele preencheu, na ordem da base. `textos` é `{ 'id-da-versao campo': 'texto' }`. */
export function preenchidas(lista, textos) {
  return lista.flatMap((f) => f.campos.map((campo) => ({ versao: f.versao.id, campo, texto: (textos[`${f.versao.id} ${campo}`] ?? '').trim() })))
    .filter((x) => x.texto !== '');
}

const emUmaLinha = (texto) => texto.replace(/\s+/g, ' ').trim();

/** O texto que ele copia e manda: uma linha por id respondido, com o número que ele viu, uma por falta preenchida e o total. */
export function resumo(lista, respostas, faltasPreenchidas = []) {
  const linhas = [`Kolbi ${VERSAO}, conferência`];
  for (const item of lista) {
    for (const id of item.ids) {
      const r = respostas[id];
      if (!vale(r, item, id)) continue;
      const texto = emUmaLinha(r.texto);
      linhas.push(r.estado === 'certo' ? `${id} (${item.valor}): certo` : `${id} (${item.valor}): errado${texto ? ` → ${texto}` : ''}`);
    }
  }
  for (const f of faltasPreenchidas) linhas.push(`falta ${f.versao} ${f.campo} → ${emUmaLinha(f.texto)}`);
  const { feitos, errados, total } = contar(lista, respostas);
  linhas.push(`Total: ${feitos} de ${total} conferidos, ${errados} errados, ${faltasPreenchidas.length} faltas preenchidas.`);
  return linhas.join('\n');
}

// ---------------------------------------------------------------- armazenamento

const ehObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const ehTexto = (x) => typeof x === 'string';
const soBem = (dado, serve) => (ehObjeto(dado) ? Object.fromEntries(Object.entries(dado).filter(([, v]) => serve(v))) : {});

const respostaBemFormada = (r) => ehObjeto(r) && (r.estado === 'certo' || r.estado === 'errado') && ehTexto(r.texto) && ehTexto(r.assinatura);
const digitadoBemFormado = (d) => ehObjeto(d) && ehTexto(d.texto) && ehTexto(d.assinatura);

/**
 * Lê o que ficou guardado; só fica o que está bem formado, o resto some e o item volta a ficar sem resposta.
 * `digitados`: o que ele escreveu em "Qual é o certo?", por item, para não se perder ao desfazer o Errado.
 * `guarda: false` = o aparelho não deixa guardar; a página funciona do mesmo jeito.
 */
export function lerArmazenado(storage) {
  const vazio = { respostas: {}, faltas: {}, digitados: {}, guarda: true };
  if (!storage) return { ...vazio, guarda: false };
  let bruto;
  try {
    bruto = storage.getItem(CHAVE);
  } catch {
    return { ...vazio, guarda: false };
  }
  try {
    const dado = JSON.parse(bruto);
    if (!ehObjeto(dado)) return vazio;
    return {
      respostas: soBem(dado.respostas, respostaBemFormada), faltas: soBem(dado.faltas, ehTexto), digitados: soBem(dado.digitados, digitadoBemFormado), guarda: true,
    };
  } catch {
    return vazio; // texto estragado: recomeça do zero
  }
}

export function guardarArmazenado(storage, { respostas, faltas: textos, digitados = {} }) {
  if (!storage) return false;
  try {
    storage.setItem(CHAVE, JSON.stringify({ respostas, faltas: textos, digitados }));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- a página

function h(tag, atributos = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos)) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') el.className = v;
    else if (k === 'texto') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...filhos.flat().filter((f) => f !== null && f !== false));
  return el;
}

function abrirArmazenamento() {
  try { return window.localStorage; } catch { return null; }
}

async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

const AVISO_WIS = 'Use o manual do carro ou o BeVo. Não copie do WIS.';

/** Depois de um toque que move a página ou muda o que está debaixo do dedo, nenhum Certo ou Errado responde por este tempo: o toque duplo não marca o que ele não leu. */
export const PAUSA_DEPOIS_DE_ANDAR_MS = 700;

function iniciar() {
  const raiz = document.getElementById('conferir');
  const storage = abrirArmazenamento();
  const guardado = lerArmazenado(storage);
  let { respostas, faltas: textos, digitados } = guardado;
  let guarda = guardado.guarda;
  const lista = itens();
  const listaFaltas = faltas();

  const barra = document.getElementById('barra');
  const contador = document.getElementById('contador');
  const avisoArmazenamento = document.getElementById('aviso-armazenamento');
  const atualizarAviso = () => { avisoArmazenamento.hidden = guarda; };
  const persistir = () => { guarda = guardarArmazenado(storage, { respostas, faltas: textos, digitados }); atualizarAviso(); };

  const numeros = h('span', { 'data-teste': 'contador-numeros' });
  const palavra = h('span', { class: 'palavra', texto: 'conferidos' });
  contador.append(numeros, ' ', palavra);
  const atualizarContador = () => {
    const { feitos, total } = contar(lista, respostas);
    numeros.textContent = `${feitos} de ${total}`;
  };

  // a barra fixa cobre o alto da tela: o que a página rola para o alto precisa parar abaixo dela
  const medirBarra = () => document.documentElement.style.setProperty('--barra', `${barra.offsetHeight}px`);
  medirBarra();
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(medirBarra).observe(barra);

  /** @type {Map<object, {cartao: HTMLElement, atualizar: () => void}>} */
  const cartoes = new Map();
  let pausadoAte = 0;
  const pausar = () => { pausadoAte = performance.now() + PAUSA_DEPOIS_DE_ANDAR_MS; };

  function proximoSemResposta(depoisDe) {
    const i = lista.indexOf(depoisDe);
    const seguintes = [...lista.slice(i + 1), ...lista.slice(0, i)];
    return seguintes.find((x) => situacaoDoItem(x, respostas).estado === null);
  }

  const textoDigitado = (item) => {
    const d = digitados[item.id];
    return d && d.assinatura === item.assinaturas[item.id] ? d.texto : '';
  };

  function criarCartao(item) {
    const botaoCerto = h('button', { type: 'button', class: 'botao certo', 'aria-pressed': 'false', 'data-teste': 'certo', texto: 'Certo' });
    const botaoErrado = h('button', { type: 'button', class: 'botao errado', 'aria-pressed': 'false', 'data-teste': 'errado', texto: 'Errado' });
    const campo = h('textarea', { rows: '2', autocomplete: 'off', 'data-teste': 'qual-e-o-certo' });
    const idCampo = `campo-${item.id}`;
    campo.id = idCampo;
    const caixa = h('div', { class: 'qual', hidden: true },
      h('label', { for: idCampo, texto: 'Qual é o certo?' }),
      h('p', { class: 'aviso-wis', texto: AVISO_WIS }),
      campo);
    const mudou = h('p', { class: 'mudou', hidden: true, texto: 'Este número mudou desde a última vez. Confira de novo.' });
    const selo = h('span', { class: 'selo', texto: item.situacao === 'confirmado' ? 'Confirmado' : 'A conferir' });
    const cartao = h('article', { class: 'item', 'data-teste': 'item', 'data-ids': item.ids.join(' ') },
      h('p', { class: 'carro', texto: item.titulo }),
      item.linhas ? h('ul', { class: 'series', 'data-teste': 'series' }, item.linhas.map((l) => h('li', { texto: l }))) : null,
      h('p', { class: 'rotulo' }, item.rotulo, ' ', selo),
      h('p', { class: 'valor', 'data-teste': 'valor', texto: item.valor }),
      item.detalhe ? h('p', { class: 'detalhe', texto: item.detalhe }) : null,
      h('ul', { class: 'fontes' }, item.fontes.map((f) => h('li', {}, h('a', { href: f.url, target: '_blank', rel: 'noopener', texto: f.titulo })))),
      mudou,
      h('div', { class: 'botoes' }, botaoCerto, botaoErrado),
      caixa);

    const atualizar = () => {
      const s = situacaoDoItem(item, respostas);
      botaoCerto.setAttribute('aria-pressed', String(s.estado === 'certo'));
      botaoErrado.setAttribute('aria-pressed', String(s.estado === 'errado'));
      caixa.hidden = s.estado !== 'errado';
      mudou.hidden = !s.mudou || s.estado !== null;
      cartao.dataset.estado = s.estado ?? 'nada';
      if (document.activeElement !== campo) campo.value = textoDigitado(item);
    };

    const tocar = (estado) => {
      if (performance.now() < pausadoAte) return;
      pausar();
      const atual = situacaoDoItem(item, respostas).estado;
      if (atual === estado) respostas = desfazer(respostas, item);
      else respostas = responder(respostas, item, estado, estado === 'errado' ? textoDigitado(item) : '');
      persistir();
      atualizarTudo();
      if (estado === 'errado' && atual !== 'errado') {
        // o teclado vai para a resposta: no PC, o espaço digitado ali não pode ser lido como um toque no botão
        campo.focus();
      }
      if (estado === 'certo' && atual !== 'certo') {
        // a mão está suja: o próximo número sobe sozinho para a tela
        const proximo = proximoSemResposta(item);
        const destino = proximo ? cartoes.get(proximo).cartao : document.getElementById('sem-numero');
        destino.scrollIntoView({ block: 'start' });
      }
    };
    botaoCerto.addEventListener('click', () => tocar('certo'));
    botaoErrado.addEventListener('click', () => tocar('errado'));
    campo.addEventListener('input', () => {
      digitados = { ...digitados, [item.id]: { texto: campo.value, assinatura: item.assinaturas[item.id] } };
      respostas = responder(respostas, item, 'errado', campo.value);
      persistir();
    });

    cartoes.set(item, { cartao, atualizar });
    atualizar();
    return cartao;
  }

  // itens, um grupo por série
  const grupos = [];
  for (const item of lista) {
    let g = grupos.find((x) => x.nome === item.grupo);
    if (!g) { g = { nome: item.grupo, itens: [] }; grupos.push(g); }
    g.itens.push(item);
  }
  for (const g of grupos) {
    g.secao = h('section', { class: 'grupo', 'data-teste': 'grupo' }, h('h2', { texto: g.nome }), g.itens.map(criarCartao));
    raiz.append(g.secao);
  }

  // o que ainda não tem número
  const entradasFalta = new Map();
  if (listaFaltas.length > 0) {
    const secao = h('section', { class: 'grupo', id: 'sem-numero', 'data-teste': 'sem-numero' },
      h('h2', { texto: 'Ainda sem número' }),
      h('p', { class: 'aviso-wis', texto: AVISO_WIS }),
      listaFaltas.map((f) => h('article', { class: 'item falta', 'data-teste': 'falta' },
        h('p', { class: 'carro', texto: tituloDaVersao(f.versao) }),
        h('p', { class: 'detalhe', texto: f.motivo }),
        f.campos.map((campo) => {
          const chave = `${f.versao.id} ${campo}`;
          const entrada = h('input', { type: 'text', autocomplete: 'off', 'data-teste': 'falta-campo' });
          entrada.id = `falta-${chave.replace(/\W+/g, '-')}`;
          entrada.value = textos[chave] ?? '';
          entrada.addEventListener('input', () => { textos = { ...textos, [chave]: entrada.value }; persistir(); });
          entradasFalta.set(chave, entrada);
          return h('div', { class: 'campo-falta' }, h('label', { for: entrada.id, texto: rotuloDoCampo(campo) }), entrada);
        }))));
    raiz.append(secao);
  } else {
    raiz.append(h('div', { id: 'sem-numero' }));
  }
  raiz.append(h('section', { class: 'fim' }, h('p', { class: 'versao', texto: `Kolbi ${VERSAO}` })));

  // o índice: um botão por série, com quantos já foram conferidos
  const indice = document.getElementById('indice');
  const botoesIndice = grupos.map((g) => {
    const feitos = h('span', { class: 'serie-feitos' });
    const botao = h('button', { type: 'button', class: 'serie', 'data-teste': 'serie' }, h('span', { class: 'serie-nome', texto: g.nome }), feitos);
    botao.addEventListener('click', () => { pausar(); g.secao.scrollIntoView({ block: 'start' }); });
    indice.append(botao);
    return { g, botao, feitos };
  });
  if (listaFaltas.length > 0) {
    const botao = h('button', { type: 'button', class: 'serie', 'data-teste': 'serie' }, h('span', { class: 'serie-nome', texto: 'Ainda sem número' }));
    botao.addEventListener('click', () => { pausar(); document.getElementById('sem-numero').scrollIntoView({ block: 'start' }); });
    indice.append(botao);
  }
  const atualizarIndice = () => {
    for (const { g, botao, feitos } of botoesIndice) {
      const { feitos: n, total } = contar(g.itens, respostas);
      feitos.textContent = `${n} de ${total}`;
      botao.dataset.completo = String(n === total);
    }
  };

  const atualizarTudo = () => {
    for (const { atualizar } of cartoes.values()) atualizar();
    atualizarIndice();
    atualizarContador();
  };

  document.getElementById('ir-series').addEventListener('click', () => { pausar(); document.getElementById('indice-bloco').scrollIntoView({ block: 'start' }); });

  // copiar: a mensagem e a caixa moram na barra, para aparecer de qualquer ponto da página
  const mensagem = document.getElementById('mensagem');
  const caixaCopia = document.getElementById('caixa-copia');
  const caixaTexto = document.getElementById('resultado');
  let apagaMensagem = null;
  const dizer = (texto) => { mensagem.textContent = texto; clearTimeout(apagaMensagem); };
  document.getElementById('fechar').addEventListener('click', () => { pausar(); caixaCopia.hidden = true; dizer(''); });
  document.getElementById('copiar').addEventListener('click', async () => {
    const texto = resumo(lista, respostas, preenchidas(listaFaltas, textos));
    if (await copiarTexto(texto)) {
      caixaCopia.hidden = true;
      dizer('Copiado. Cole na conversa do projeto.');
      apagaMensagem = setTimeout(() => { mensagem.textContent = ''; }, 8000);
      return;
    }
    caixaTexto.value = texto;
    caixaCopia.hidden = false;
    caixaTexto.focus();
    caixaTexto.select();
    dizer('Não deu para copiar sozinho. O texto está selecionado: copie daqui.');
  });

  // outra aba mudou as respostas: esta página lê de novo
  window.addEventListener('storage', (e) => {
    if (e.key !== null && e.key !== CHAVE) return;
    const novo = lerArmazenado(storage);
    ({ respostas, faltas: textos, digitados } = novo);
    for (const [chave, entrada] of entradasFalta) if (document.activeElement !== entrada) entrada.value = textos[chave] ?? '';
    atualizarTudo();
  });

  atualizarAviso();
  atualizarTudo();
}

if (typeof document !== 'undefined' && document.getElementById('conferir')) iniciar();
