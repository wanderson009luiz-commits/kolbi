// Página do teste de voz: 20 frases, pelo reconhecimento do navegador ou gravando clipes para o PC.
import { FRASES } from './frases.js';
import { pontuarFrase, resumir } from './pontuar.js';
import { reconhecer } from './reconhecimento.js';
import { gravarClipe } from './gravacao.js';
import { codificarWav } from './wav.js';
import { salvarResultado, listarResultados, limparResultados, montarExport } from './banco.js';

const $ = (id) => document.getElementById(id);
const MICS = { a54: 'do A54', lapela: 'de lapela' };

/** Depois que uma gravação termina, um toque em "Gravar" não vale por este tempo: quem toca em "Parar"
 * bem no corte dos 6 s acerta o botão já como "Gravar", e a gravação nova apagaria a boa.
 * Repetir, Próxima e as trocas liberam na hora (limparTentativa). */
const PAUSA_DEPOIS_DE_GRAVAR_MS = 400;

const estado = { modo: 'navegador', mic: 'a54', indice: 0, ocupado: false, gravacao: null, fimDaGravacao: -Infinity };

const mostrarMensagem = (texto = '') => { $('mensagem').textContent = texto; };

/** Apaga os pontos, o que o celular entendeu e a mensagem da tentativa anterior, e libera o próximo "Gravar". */
function limparTentativa() {
  estado.fimDaGravacao = -Infinity;
  $('pontos').textContent = '';
  $('transcricao').textContent = '';
  mostrarMensagem();
}

function mostrarFrase() {
  const frase = FRASES[estado.indice];
  $('numero').textContent = `Frase ${estado.indice + 1} de ${FRASES.length}`;
  $('texto').textContent = frase.texto;
  limparTentativa();
}

function atualizarBotoes() {
  const gravacao = estado.modo === 'gravacao';
  $('modo-navegador').setAttribute('aria-pressed', String(!gravacao));
  $('modo-gravacao').setAttribute('aria-pressed', String(gravacao));
  $('mic-a54').setAttribute('aria-pressed', String(estado.mic === 'a54'));
  $('mic-lapela').setAttribute('aria-pressed', String(estado.mic === 'lapela'));
  $('lista-mics').hidden = !gravacao;
  $('falar').textContent = estado.gravacao ? 'Parar' : (gravacao ? 'Gravar' : (estado.ocupado ? 'Ouvindo...' : 'Falar'));
  $('falar').disabled = estado.ocupado && !estado.gravacao;
  $('repetir').disabled = estado.ocupado;
  $('proxima').disabled = estado.ocupado;
  for (const id of ['modo-navegador', 'modo-gravacao', 'mic-a54', 'mic-lapela', 'lista-mics']) $(id).disabled = estado.ocupado;
}

function micRotulo() {
  if (estado.modo !== 'gravacao') return 'Padrão';
  const lista = $('lista-mics');
  const opcao = lista.selectedOptions[0];
  return lista.value && opcao && opcao.textContent ? opcao.textContent : 'Padrão';
}

async function carregarMicrofones() {
  const lista = $('lista-mics');
  const escolhido = lista.value;
  let aparelhos = [];
  try {
    aparelhos = (await navigator.mediaDevices.enumerateDevices()).filter((a) => a.kind === 'audioinput' && a.deviceId);
  } catch { /* sem lista: fica só o padrão */ }
  lista.replaceChildren(new Option('Padrão', ''));
  aparelhos.forEach((a, i) => lista.add(new Option(a.label || `Microfone ${i + 1}`, a.deviceId)));
  if ([...lista.options].some((o) => o.value === escolhido)) lista.value = escolhido;
}

function voltarParaInicio() {
  estado.indice = 0;
  $('resumo').hidden = true;
  mostrarFrase();
  atualizarBotoes();
}

function trocarModo(modo) {
  if (modo === estado.modo) return;
  estado.modo = modo;
  if (modo === 'gravacao') carregarMicrofones();
  voltarParaInicio();
}

function trocarMic(mic) {
  if (mic === estado.mic) return;
  estado.mic = mic;
  voltarParaInicio();
}

function novoResultado(frase, extra) {
  return {
    id: frase.id, texto: frase.texto, termos: frase.termos,
    modo: estado.modo, mic: estado.mic, micRotulo: micRotulo(),
    transcricao: null, wav: null, quando: new Date().toISOString(),
    ...extra,
  };
}

async function falarNoNavegador() {
  const frase = FRASES[estado.indice];
  estado.ocupado = true;
  mostrarMensagem();
  atualizarBotoes();
  try {
    let semInternet = false;
    const transcricao = await reconhecer({ aoErro: (codigo) => { semInternet = codigo === 'network'; } });
    const p = pontuarFrase(transcricao, frase.termos);
    await salvarResultado(novoResultado(frase, { transcricao }));
    $('pontos').textContent = `${p.acertos} de ${p.total} termos` + (p.perdidos.length ? ` - faltou: ${p.perdidos.join(', ')}` : '');
    $('transcricao').textContent = transcricao ? `O celular entendeu: "${transcricao}"` : 'O celular não entendeu nada.';
    if (semInternet) mostrarMensagem('Sem internet: toque Repetir.');
  } catch (erro) {
    if (erro.message === 'microfone-bloqueado') mostrarMensagem('Microfone bloqueado. Libere o microfone nas configurações do Chrome.');
    else if (erro.message === 'sem-suporte') mostrarMensagem('Este navegador não tem reconhecimento de voz.');
    else mostrarMensagem('Não deu para ouvir. Tente de novo.');
  } finally {
    estado.ocupado = false;
    atualizarBotoes();
  }
}

async function gravar() {
  const frase = FRASES[estado.indice];
  if (estado.gravacao) { estado.gravacao.parar(); return; }
  if (performance.now() - estado.fimDaGravacao < PAUSA_DEPOIS_DE_GRAVAR_MS) return;
  estado.ocupado = true;
  mostrarMensagem();
  atualizarBotoes();
  try {
    const gravacao = await gravarClipe({ deviceId: $('lista-mics').value || undefined, maxMs: 6000 });
    estado.gravacao = gravacao;
    atualizarBotoes();
    const { amostras, taxa } = await gravacao.pronto;
    await salvarResultado(novoResultado(frase, { wav: codificarWav(amostras, taxa) }));
    $('pontos').textContent = `Gravado (${(amostras.length / taxa).toFixed(1)} s)`;
    carregarMicrofones(); // depois da permissão os nomes dos microfones aparecem
  } catch (erro) {
    if (erro && erro.name === 'NotAllowedError') mostrarMensagem('Microfone bloqueado. Libere o microfone nas configurações do Chrome.');
    else mostrarMensagem('Não deu para gravar. Tente de novo.');
  } finally {
    if (estado.gravacao) estado.fimDaGravacao = performance.now();
    estado.gravacao = null;
    estado.ocupado = false;
    atualizarBotoes();
  }
}

async function mostrarResumo() {
  const todos = await listarResultados();
  const linhas = [];
  for (const modo of ['navegador', 'gravacao']) {
    for (const mic of Object.keys(MICS)) {
      const grupo = todos.filter((r) => r.modo === modo && r.mic === mic);
      if (!grupo.length) continue;
      const nome = `${modo === 'navegador' ? 'Navegador' : 'Gravação'}, microfone ${MICS[mic]}`;
      if (modo === 'navegador') {
        const r = resumir(grupo);
        linhas.push(`${nome}: ${Math.round(r.taxaTermos * 100)}% dos termos certos, ${r.frasesPerfeitas} de ${r.totalFrases} frases perfeitas.`);
      } else {
        linhas.push(`${nome}: ${grupo.length} frases gravadas. A nota sai da avaliação no PC (npm run avaliar).`);
      }
    }
  }
  const resumo = $('resumo');
  resumo.replaceChildren(...(linhas.length ? linhas : ['Nenhum resultado ainda.']).map((t) => Object.assign(document.createElement('p'), { textContent: t })));
  resumo.hidden = false;
}

async function proxima() {
  if (estado.indice < FRASES.length - 1) {
    estado.indice += 1;
    mostrarFrase();
    return;
  }
  await mostrarResumo();
}

async function exportar() {
  const dados = montarExport(await listarResultados());
  const data = new Date();
  const dia = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
  const url = URL.createObjectURL(new Blob([JSON.stringify(dados)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `teste-voz-${dia}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function apagar() {
  if (!confirm('Apagar todos os resultados guardados neste aparelho? Não dá para desfazer.')) return;
  await limparResultados();
  voltarParaInicio();
  mostrarMensagem('Resultados apagados.');
}

$('modo-navegador').addEventListener('click', () => trocarModo('navegador'));
$('modo-gravacao').addEventListener('click', () => trocarModo('gravacao'));
$('mic-a54').addEventListener('click', () => trocarMic('a54'));
$('mic-lapela').addEventListener('click', () => trocarMic('lapela'));
$('lista-mics').addEventListener('change', voltarParaInicio);
$('falar').addEventListener('click', () => (estado.modo === 'gravacao' ? gravar() : falarNoNavegador()));
$('repetir').addEventListener('click', limparTentativa);
$('proxima').addEventListener('click', proxima);
$('exportar').addEventListener('click', exportar);
$('apagar').addEventListener('click', apagar);

mostrarFrase();
atualizarBotoes();
