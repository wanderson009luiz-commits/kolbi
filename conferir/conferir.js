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
 * @returns {{id: string, ids: string[], grupo: string, titulo: string, rotulo: string, valor: string, detalhe: string,
 *   fontes: import('../src/tipos.js').Fonte[], situacao: import('../src/tipos.js').Situacao}[]}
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

  // linhas iguais de roda, pneu, freio e arrefecimento em mais de uma série
  const chaveDe = (d) => JSON.stringify([d.campo, d.valor, d.detalhe, d.fala]);
  const porChave = new Map();
  for (const d of DADOS.filter((x) => JUNTAM.has(x.campo))) porChave.set(chaveDe(d), [...(porChave.get(chaveDe(d)) ?? []), d]);
  const juntas = new Map([...porChave].filter(([, linhas]) => linhas.length > 1));

  const itemDeVersao = (v) => ({
    id: v.id, ids: [v.id], grupo: grupoDa(v.serie), titulo: `${v.modelo} · ${anos(v.de, v.ate)}`, rotulo: 'Motor',
    valor: v.motor, detalhe: v.resumo, fontes: fontesDe([v]), situacao: v.situacao,
  });
  const itemDeDado = (d) => ({
    id: d.id, ids: [d.id], grupo: grupoDa(d.serie),
    titulo: `${d.modelos === null ? `Todos os modelos ${d.serie}` : d.modelos.join(', ')} · ${anos(d.de, d.ate)}`,
    rotulo: ROTULOS[d.campo], valor: d.valor, detalhe: d.detalhe, fontes: fontesDe([d]), situacao: d.situacao,
  });
  const itemJunto = (linhas) => {
    const [d] = linhas;
    const quem = linhas.map((l) => {
      const resto = [l.modelos === null ? null : l.modelos.join(', '), l.de === null && l.ate === null ? null : anos(l.de, l.ate)].filter(Boolean);
      return resto.length > 0 ? `${l.serie} (${resto.join(', ')})` : l.serie;
    });
    return {
      id: d.id, ids: linhas.map((l) => l.id), grupo: GRUPO_VARIAS, titulo: `Séries ${quem.join(', ')}`,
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

/** A resposta vale para o número que estava na tela: se o valor ou o detalhe mudou, ela não vale mais. */
const vale = (r, item) => r !== undefined && r.valor === item.valor && r.detalhe === item.detalhe;

/**
 * Como o item está agora. `estado` só existe quando todos os ids têm resposta válida e igual.
 * `mudou`: havia resposta, mas o número mudou desde então.
 * @returns {{estado: 'certo'|'errado'|null, texto: string, mudou: boolean}}
 */
export function situacaoDoItem(item, respostas) {
  const dele = item.ids.map((id) => respostas[id]);
  const validas = dele.filter((r) => vale(r, item));
  const mudou = dele.some((r) => r !== undefined && !vale(r, item));
  const todas = validas.length === item.ids.length && validas.every((r) => r.estado === validas[0].estado);
  return todas ? { estado: validas[0].estado, texto: validas[0].texto ?? '', mudou } : { estado: null, texto: '', mudou };
}

/** Guarda a resposta em todos os ids do item, com o valor e o detalhe que ele viu. */
export function responder(respostas, item, estado, texto = '') {
  const novas = { ...respostas };
  for (const id of item.ids) novas[id] = { estado, texto, valor: item.valor, detalhe: item.detalhe };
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

/** O texto que ele copia e manda: uma linha por id respondido, uma por falta preenchida e o total. */
export function resumo(lista, respostas, faltasPreenchidas = []) {
  const linhas = [`Kolbi ${VERSAO}, conferência`];
  for (const item of lista) {
    for (const id of item.ids) {
      const r = respostas[id];
      if (!vale(r, item)) continue;
      const texto = emUmaLinha(r.texto ?? '');
      linhas.push(r.estado === 'certo' ? `${id}: certo` : `${id}: errado${texto ? ` → ${texto}` : ''}`);
    }
  }
  for (const f of faltasPreenchidas) linhas.push(`falta ${f.versao} ${f.campo} → ${emUmaLinha(f.texto)}`);
  const { feitos, errados, total } = contar(lista, respostas);
  linhas.push(`Total: ${feitos} de ${total} conferidos, ${errados} errados, ${faltasPreenchidas.length} faltas preenchidas.`);
  return linhas.join('\n');
}

// ---------------------------------------------------------------- armazenamento

const ehObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** Lê o que ficou guardado. `guarda: false` = o aparelho não deixa guardar; a página funciona do mesmo jeito. */
export function lerArmazenado(storage) {
  const vazio = { respostas: {}, faltas: {}, guarda: true };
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
    return { respostas: ehObjeto(dado.respostas) ? dado.respostas : {}, faltas: ehObjeto(dado.faltas) ? dado.faltas : {}, guarda: true };
  } catch {
    return vazio; // texto estragado: recomeça do zero
  }
}

export function guardarArmazenado(storage, { respostas, faltas: textos }) {
  if (!storage) return false;
  try {
    storage.setItem(CHAVE, JSON.stringify({ respostas, faltas: textos }));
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

function iniciar() {
  const raiz = document.getElementById('conferir');
  const storage = abrirArmazenamento();
  const guardado = lerArmazenado(storage);
  let { respostas, faltas: textos } = guardado;
  let guarda = guardado.guarda;
  const lista = itens();
  const listaFaltas = faltas();

  const contador = document.getElementById('contador');
  const avisoArmazenamento = document.getElementById('aviso-armazenamento');
  const atualizarAviso = () => { avisoArmazenamento.hidden = guarda; };
  const persistir = () => { guarda = guardarArmazenado(storage, { respostas, faltas: textos }); atualizarAviso(); };
  const atualizarContador = () => {
    const { feitos, total } = contar(lista, respostas);
    contador.textContent = `${feitos} de ${total} conferidos`;
  };

  /** @type {Map<object, {cartao: HTMLElement, atualizar: () => void}>} */
  const cartoes = new Map();

  function proximoSemResposta(depoisDe) {
    const i = lista.indexOf(depoisDe);
    const seguintes = [...lista.slice(i + 1), ...lista.slice(0, i)];
    return seguintes.find((x) => situacaoDoItem(x, respostas).estado === null);
  }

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
      h('p', { class: 'carro' }, item.titulo),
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
      if (document.activeElement !== campo) campo.value = s.texto;
    };

    const tocar = (estado) => {
      const atual = situacaoDoItem(item, respostas).estado;
      respostas = atual === estado ? desfazer(respostas, item) : responder(respostas, item, estado);
      persistir();
      atualizar();
      atualizarContador();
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
    raiz.append(h('section', { class: 'grupo' }, h('h2', { texto: g.nome }), g.itens.map(criarCartao)));
  }

  // o que ainda não tem número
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
          return h('div', { class: 'campo-falta' }, h('label', { for: entrada.id, texto: rotuloDoCampo(campo) }), entrada);
        }))));
    raiz.append(secao);
  } else {
    raiz.append(h('div', { id: 'sem-numero' }));
  }

  // copiar
  const mensagem = h('p', { class: 'mensagem', role: 'status', 'data-teste': 'mensagem' });
  const caixaTexto = h('textarea', { class: 'resultado', readonly: true, rows: '8', hidden: true, 'data-teste': 'resultado', 'aria-label': 'Resultado para copiar' });
  const botaoCopiar = h('button', { type: 'button', class: 'botao copiar', 'data-teste': 'copiar', texto: 'Copiar resultado' });
  botaoCopiar.addEventListener('click', async () => {
    const texto = resumo(lista, respostas, preenchidas(listaFaltas, textos));
    if (await copiarTexto(texto)) {
      caixaTexto.hidden = true;
      mensagem.textContent = 'Copiado. Agora é só colar e mandar.';
      return;
    }
    caixaTexto.value = texto;
    caixaTexto.hidden = false;
    caixaTexto.focus();
    caixaTexto.select();
    mensagem.textContent = 'Não deu para copiar sozinho. O texto está selecionado: copie daqui.';
  });
  raiz.append(h('section', { class: 'grupo fim' }, botaoCopiar, mensagem, caixaTexto, h('p', { class: 'versao', texto: `Kolbi ${VERSAO}` })));

  atualizarAviso();
  atualizarContador();
}

if (typeof document !== 'undefined' && document.getElementById('conferir')) iniciar();
