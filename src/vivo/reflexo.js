// Reflexo: o que o Kolbi faz sem pensar quando a internet cai. Pedido claro vira ação na hora, pelas mesmas ferramentas da conversa.
// Só lê a frase e monta a resposta. O que não está aqui vai para o pensamento do celular, que é menor e não sabe usar ferramenta.
import { lerAnoSolto } from '../cabeca/carro.js';
import { palavras } from '../cabeca/texto.js';
import { relogioFalado } from './cronometro.js';
import { diaDe } from './memoria.js';
import { acharCarro } from './nomes.js';

const DEFEITO = /\b(?:vaza\w*|barulho|ruido|estal\w*|cheiro|fumaca|acend\w*|aces[oa]|falh\w*|erro|defeito|quebr\w*|fur\w*|gast\w*|consum\w*|esquent\w*|superaquec\w*|suj[oa]|escur\w*|pret[oa]|por ?que|serve|funciona|significa|diferenca entre)\b/;
const QUER_DADO = /\b(?:quant[oa]s?|litros?|capacidade|volume|qual|quais|norma|leva|usa|usar|vai|coloc\w+|torque|apert\w+|pressao|calibra\w*|especificacao|viscosidade|tipo|ficha|dados)\b/;
const VAI_MEXER = /\b(?:cheg\w+|vou|vamos|pega\w*|peguei|trocar|troca|fazer|fazendo|comec\w+|revisao|entrou)\b/;
const ASSUNTOS = [
  [/compressor/, 'compressor do ar-condicionado'], [/transferencia/, 'caixa de transferência'], [/diferencia\w*.*tras|tras\w*.*diferencia|eixo tras/, 'diferencial traseiro'],
  [/diferencia\w*.*diant|diant\w*.*diferencia|eixo diant/, 'diferencial dianteiro'], [/diferencia/, 'diferencial'], [/cambio|transmissao|\bcaixa\b|\batf\b|\b[789] ?g\b/, 'câmbio'],
  [/direcao|hidraulic/, 'direção'], [/freio|\bdot\b/, 'freio'], [/radiador|aditivo|arrefecimento|anticongelante/, 'arrefecimento'], [/\bgas\b|ar condicionado/, 'gás do ar-condicionado'],
  [/pneu|calibra|libras|\bpsi\b/, 'pneu'], [/(?:torque|apert|parafuso).*roda|roda.*(?:torque|apert|parafuso)/, 'torque da roda'], [/tanque|combustivel/, 'tanque'],
  [/oleo|lubrificante|norma|viscosidade|carter/, 'óleo do motor'], [/ficha|tudo|completa/, ''],
];
const MANDA_ANOTAR = /^\W*(?:e\s+)?(?:(?:por favor|aí|ai|então)\W+)?(?:anot[ae]|grav[ae]|guard[ae]|registr[ae]|memoriz[ae]|aprend[ae]|lembr[ae](?=\s+que))\w*(?:[\s,:.]+(?:aí|ai|isso|isto|pra mim|para mim|por favor|que|e|é)(?![\p{L}]))*[\s,:.]*/iu;
const SEMANA = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const DIA_MS = 24 * 60 * 60 * 1000;
const APARELHO = [
  [/\b(?:desliga\w*|apaga\w*|apague|desligue)\b.*\b(?:lanterna|luz)\b/, 'desligar_lanterna'], [/\b(?:liga\w*|ligue|acend\w+)\b.*\b(?:lanterna|luz)\b/, 'ligar_lanterna'],
  [/\b(?:aumenta|aumente|sobe|suba)\b.*\b(?:volume|voz|som)\b|\bmais alto\b/, 'aumentar_volume'], [/\b(?:diminui|diminua|abaixa|abaixe|baixa)\b.*\b(?:volume|voz|som)\b|\bmais baixo\b/, 'diminuir_volume'],
  [/\b(?:sua|tua|celular|quanto\w* (?:de |tem de )?)\s*bateria\b|\bbateria (?:sua|tua|do celular)\b|\bcomo (?:ta|esta) (?:a |de )?bateria$/, 'bateria'],
];
const primeiras = (lista, n = 3) => lista.slice(0, n).join('; ');
const semRotulo = (diga) => diga.replace(/^[^:]{3,40}: /, '');
const ponto = (t) => (/[.!?]$/.test(t.trim()) ? t.trim() : `${t.trim()}.`);

/**
 * @param {{modelos: () => string[], agenda: (dia: string) => {carro: string, texto: string, feito: boolean}[], estudar: (tema: string) => void,
 *   agora?: () => number, sortear?: (n: number) => number}} pecas `modelos`: os que ele conhece, do mais comum para o menos
 */
export function criarReflexo({ modelos, agenda, estudar, agora = Date.now, sortear = (n) => Math.floor(Math.random() * n) }) {
  let falta = null; // ele perguntou e espera só isso: { nome, args, espera: 'modelo' | 'ano' | 'carro' | 'texto' }
  let ultimo = null; // { modelo, ano, assunto }: "e o câmbio?", "e da GLB?"
  const uma = (...falas) => falas[sortear(falas.length)];
  const fala = (dito, mais = {}) => ({ fala: dito, ...mais });
  const usar = (nome, args = {}) => ({ usar: nome, args });
  const diaDito = (t) => {
    if (/\bdepois de amanha\b/.test(t)) return diaDe(agora() + 2 * DIA_MS);
    if (/\bamanha\b/.test(t)) return diaDe(agora() + DIA_MS);
    const qual = SEMANA.findIndex((s) => new RegExp(`\\b${s}\\b`).test(t));
    if (qual < 0) return diaDe(agora());
    return diaDe(agora() + (((qual - new Date(agora()).getDay() + 7) % 7) || 7) * DIA_MS);
  };
  const acharNaAgenda = (carro, dia) => {
    const lista = agenda(dia);
    const bate = lista.map((m, i) => ({ m, i })).filter(({ m }) => !m.feito && (!carro || m.carro.replace(/\W/g, '').toUpperCase().startsWith(carro.modelo.split(' ')[0])));
    return bate.length === 1 || (carro && bate.length) ? bate[0].i + 1 : 0;
  };

  function tempo(t) {
    if (/\b(?:quanto|quantos)\b.*\b(?:falta\w*|passou|deu)\b|\bfalta\w* quanto/.test(t)) return usar('cronometro', { acao: 'ver' });
    if (/\b(?:para|pare|cancela|cancele|zera|zere|tira|desmarca|parar)\b.*\b(?:cronometro|tempo|contagem|alarme|timer)\b/.test(t)) return usar('cronometro', { acao: 'parar' });
    const m = /\b(?:(\d{1,3}|uma?) (minutos?|segundos?|horas?)|(meia) hora)( e mei[ao])?\b(?: e (\d{1,2}) segundos)?(?: (?:pr[oa]s?|para|d[oae]s?) (?:o |a |os |as )?(.+))?/.exec(t);
    const mandou = /\b(?:marca|marque|conta|conte|cronometr\w*|avisa|avise|timer|bota|coloca|poe|comeca)\b/.test(t);
    if (!m) return /\bcronometr\w*|\btimer\b/.test(t) && mandou ? usar('cronometro', { acao: 'comecar' }) : null;
    if (!mandou && t.split(' ').length > 5) return null;
    const vale = { m: 60, s: 1, h: 3600 }[(m[2] ?? 'minuto')[0]];
    const segundos = (m[3] ? 1800 : (Number(m[1]) || 1) * vale + (m[4] ? vale / 2 : 0)) + Number(m[5] ?? 0);
    const nome = (m[6] ?? '').replace(/\b(?:escorrer|ai|por favor|kolbi)\b/g, (w) => (w === 'escorrer' ? 'escorrendo' : '')).trim().split(' ').slice(0, 3).join(' ');
    return usar('cronometro', { acao: 'comecar', segundos, nome });
  }

  function anotar(dito, t) {
    const corpo = dito.replace(MANDA_ANOTAR, '').trim();
    if (corpo === dito.trim()) return null;
    if (palavras(corpo).length < 3) { falta = { nome: 'anotar', args: {}, espera: 'texto' }; return fala(uma('Pode falar.', 'Manda.')); }
    return guardar(corpo, t);
  }
  function guardar(corpo, t = palavras(corpo).join(' ')) {
    const carro = acharCarro(corpo, modelos());
    if (/\b(?:agenda|(?:pra|para) (?:hoje|amanha|segunda|terca|quarta|quinta|sexta|sabado))\b/.test(t) && carro) {
      return usar('agenda', { acao: 'anotar', dia: diaDito(t), itens: [{ carro: carro.modelo, servico: corpo.replace(/^.*?(?<!\p{L})(?:agenda|hoje|amanhã|segunda|terça|quarta|quinta|sexta|sábado)(?!\p{L})[\s,:.]*/iu, '') || corpo }] });
    }
    const temNumero = /\d/.test(t) && /\b(?:litros?|newton|bar|libras|minutos|norma|torque|mm|milimetros|graus)\b/.test(t);
    return usar('anotar', { tipo: temNumero && carro ? 'dado' : 'licao', carro: carro?.modelo ?? '', ano: carro?.ano ?? null, texto: corpo });
  }

  function daAgenda(dito, t) {
    if (/^(?:ja )?(?:terminei|acabei|finalizei|entreguei|conclui|fechei)\b|\b(?:ta|esta|ficou) pront[oa]\b/.test(t)) {
      const hoje = diaDe(agora());
      const numero = acharNaAgenda(acharCarro(dito, modelos()), hoje);
      return numero ? usar('agenda', { acao: 'feito', dia: hoje, numero }) : null;
    }
    const pergunta = /\b(?:agenda|agendamentos?)\b|\b(?:que|quais|quantos|qual)\b.*\b(?:pra|para|de) (?:hoje|amanha)\b|\btem\b.*\b(?:pra|para) (?:hoje|amanha)\b|\bproximo carro\b/;
    return pergunta.test(t) ? usar('agenda', { acao: 'ver', dia: diaDito(t) }) : null;
  }

  function doCarro(dito, t) {
    const carro = acharCarro(dito, modelos());
    const assunto = ASSUNTOS.find(([r]) => r.test(t))?.[1];
    if (DEFEITO.test(t)) { if (carro) ultimo = { ...carro, assunto: ultimo?.assunto ?? '' }; return null; }
    const curta = t.split(' ').length <= 6;
    if (carro && assunto === undefined && !(curta && ultimo && /^e\b/.test(t)) && !VAI_MEXER.test(t) && !QUER_DADO.test(t)) return null;
    if (!carro && !(ultimo && assunto !== undefined && (QUER_DADO.test(t) || (curta && /^(?:e|o|a|do|da)\b/.test(t))))) {
      if (assunto === undefined || assunto === '' || !(QUER_DADO.test(t) || (curta && /^e\b/.test(t)))) return null;
      falta = { nome: 'consultar_carro', args: { assunto }, espera: 'modelo' };
      return fala(uma('De qual carro?', 'Qual modelo?'));
    }
    const qual = { modelo: carro?.modelo ?? ultimo.modelo, ano: carro ? carro.ano : lerAnoSolto(palavras(dito)) ?? ultimo.ano };
    ultimo = { ...qual, assunto: assunto ?? (carro && ultimo && curta ? ultimo.assunto : 'óleo do motor') };
    return usar('consultar_carro', { ...ultimo });
  }

  /** A frase completa o que faltava? */
  function completar(dito) {
    const f = falta;
    falta = null;
    if (f.espera === 'texto') return guardar(dito);
    const carro = acharCarro(dito, modelos());
    const ano = carro?.ano ?? lerAnoSolto(palavras(dito));
    if (f.espera === 'ano' ? ano === null : !carro) return null;
    const args = { ...f.args, ...(carro ? { [f.nome === 'anotar' ? 'carro' : 'modelo']: carro.modelo } : {}), ...(ano === null ? {} : { ano }) };
    if (f.nome === 'consultar_carro') ultimo = { modelo: args.modelo, ano: args.ano ?? null, assunto: args.assunto };
    return usar(f.nome, args);
  }

  const contas = {
    consultar_carro(args, r) {
      const doDono = r.pode_dizer_do_dono?.[0]?.diga;
      const ficha = r.ficha_de_fabrica;
      if (r.falta) {
        falta = { nome: 'consultar_carro', args, espera: r.falta === 'ano' ? 'ano' : 'modelo' };
        return r.falta === 'ano' ? `${args.modelo} de que ano?` : r.tenho?.length ? `Qual deles? ${primeiras(r.tenho)}?` : 'Qual modelo?';
      }
      const carro = ficha?.carro ?? [args.modelo, args.ano].filter(Boolean).join(' ');
      const itens = ficha?.itens ?? r.versoes?.flatMap((v) => v.pode_dizer_do_manual).slice(0, 3) ?? [];
      if (itens.length === 0) return doDono ?? `${carro}: esse dado eu não tenho. Me passa que eu anoto.`;
      const [primeiro] = itens;
      const depende = ficha && itens.length > 1 && itens.some((i) => i.quando);
      const dito = depende ? `${carro}, depende. ${primeiras(itens.map((i) => `${i.quando}: ${semRotulo(i.diga)}`))}`
        : args.assunto ? `${carro}. ${primeiro.diga}` : `${carro}. ${primeiras(itens.map((i) => i.diga), 2)}`;
      const aviso = !depende && primeiro.avise && primeiro.avise.length < 140 ? ` ${ponto(primeiro.avise)}` : '';
      return `${ponto(dito)}${aviso}${doDono ? ` ${ponto(doDono)}` : ''}`;
    },
    cronometro(args, r) {
      if (r.erro) return r.erro.split('. ')[0];
      if (args.acao === 'ver') return r.contando.length ? primeiras(r.contando.map((c) => (c.faltam ? `Faltam ${c.faltam}` : c.acabou ? `${c.nome}: acabou` : `Já foram ${c.passaram}`))) : 'Não tem tempo marcado.';
      if (args.acao === 'parar') return 'Parei.';
      return r.marcado ? uma(`Marcado: ${r.marcado}.`, `${r.marcado}, contando.`) : 'Contando.';
    },
    anotar(args, r) {
      if (r.falta === 'carro') { falta = { nome: 'anotar', args, espera: 'carro' }; return 'De qual carro é?'; }
      if (r.falta) { falta = { nome: 'anotar', args, espera: 'texto' }; return 'Pode falar.'; }
      return r.anotado ? r.confirme.replace(/ Não releia o resto\.$/, '') : 'Não consegui anotar. Repete?';
    },
    agenda(args, r) {
      if (r.erro) return 'Esse carro não está na agenda.';
      if (args.acao === 'anotar') return `Anotado: ${args.itens[0].carro}.`;
      const quando = args.dia === diaDe(agora()) ? 'Hoje' : args.dia === diaDe(agora() + DIA_MS) ? 'Amanhã' : 'Nesse dia';
      const faltam = r.lista.filter((l) => !l.endsWith('(feito)')).map((l) => l.replace(/^\d+\. /, ''));
      if (args.acao === 'feito') return faltam.length ? `${uma('Boa!', 'Show!')} Agora ${faltam[0]}.` : `${uma('Boa!', 'Show!')} Acabou a lista.`;
      if (!r.lista.length) return `${quando} não tem nada marcado.`;
      return faltam.length ? `${quando} ${faltam.length === 1 ? 'falta um' : `faltam ${faltam.length}`}. ${primeiras(faltam)}.` : `${quando} já está tudo feito.`;
    },
    aparelho(args, r) {
      if (r.erro) return r.erro;
      if (args.acao === 'bateria') return `Tô com ${r.por_cento ?? r.bateria_por_cento ?? '?'}%${r.carregando ? ', carregando' : ''}.`;
      return uma('Pronto.', 'Feito.');
    },
    protocolo: (args, r) => (r.erro ? r.erro : r.aberto ? `Passo ${r.passo}: ${r.agora}` : 'Não tem protocolo aberto.'),
    calcular_etanol: (args, r) => (r.erro ? r.erro.split('. ')[0] : `Deu ${String(r.teor_de_etanol_por_cento).replace('.', ',')}% de etanol. Compara com o limite da ANP.`),
    encerrar_conversa: () => uma('Falou!', 'Tô por aqui.', 'Até já.'),
  };

  return {
    /**
     * @param {string} dito a frase, sem o nome dele
     * @returns {{usar: string, args: object}|{fala: string}|null} null: não é pedido claro, precisa pensar
     */
    ler(dito) {
      const t = palavras(dito).join(' ').replace(/^(?:(?:e ai|ei|oi|opa|fala|bora|entao|rapaz|cara|por favor|ai)\s+)+(?=\S+ \S+)/, '');
      if (!t) return null;
      const achado = falta ? completar(dito) : null;
      if (achado) return achado;
      if (/\bque horas?\b|\bhoras sao\b/.test(t)) return fala(relogioFalado(new Date(agora())));
      if (/\bque dia\b.*\b(?:e|hoje)\b|\bdata de hoje\b|\bdia da semana\b/.test(t)) { const d = new Date(agora()); return fala(`Hoje é ${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}.`); }
      const noCelular = APARELHO.find(([r]) => r.test(t))?.[1];
      if (noCelular) return usar('aparelho', { acao: noCelular });
      if (t.split(' ').length <= 6 && /^(?:tchau|ate (?:mais|amanha|logo|ja)|pode (?:dormir|descansar|desligar)|vai dormir|fica quieto|silencio|cala a boca|encerra|desliga)\b/.test(t)) return usar('encerrar_conversa');
      if (/\b(?:sem internet|internet caiu|offline|caiu a internet)\b/.test(t)) return fala('Tô sem internet. O que eu já sei, eu respondo daqui; o resto eu guardo para pesquisar quando ela voltar.');
      if (/\b(?:pesquis\w+|procur[ae]|busqu?[ae])\b.*\b(?:internet|google|site)\b|^(?:pesquis\w+|procur[ae]|busqu?[ae])\b/.test(t)) {
        estudar(dito.replace(/^\W*(?:pesquis|procur|busc|busqu)\w*\s*/i, '').replace(/\b(?:na|pela) internet\b|\bno google\b/gi, '').trim() || dito);
        return fala(uma('Sem internet agora. Guardei: pesquiso assim que ela voltar.', 'Tô sem internet. Anotei para pesquisar quando voltar.'));
      }
      const proveta = /\b(?:etanol|proveta|alcool)\b.*?\b(\d{2})\b|\b(\d{2})\b.*\b(?:proveta|etanol)\b/.exec(t);
      if (proveta) return usar('calcular_etanol', { volume: Number(proveta[1] ?? proveta[2]) });
      if (/\bproximo passo\b|\bpasso (?:feito|pronto)\b|\bfiz (?:o|esse) passo\b/.test(t)) return usar('protocolo', { acao: 'feito' });
      if (/\b(?:onde|que passo|qual passo)\b.*\b(?:parei|paramos|estou|estamos|to)\b/.test(t)) return usar('protocolo', { acao: 'onde' });
      const pedido = anotar(dito, t) ?? tempo(t) ?? daAgenda(dito, t) ?? doCarro(dito, t);
      if (pedido) return pedido;
      if (t.split(' ').length <= 3 && /^(?:e ai|oi|opa|fala|bom dia|boa tarde|boa noite|beleza|tudo bem|ta ai|ta me ouvindo)\b/.test(t)) return fala(uma('Fala, chefe!', 'Opa, tô aqui.', 'Diz aí.'));
      return null;
    },
    /** O que dizer com a resposta da ferramenta. */
    contar: (nome, args, r) => (Object.hasOwn(contas, nome) ? contas[nome](args, r ?? {}) : 'Feito.'),
    esquecer() { falta = null; },
  };
}
