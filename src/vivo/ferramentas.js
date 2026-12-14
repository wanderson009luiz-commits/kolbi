// O que o Kolbi sabe fazer durante a conversa. A IA pede pelo nome; quem faz é este aparelho.
// Número técnico sai daqui (base do manual ou anotação do dono), nunca da cabeça da IA.
import { cartaoDoDado, cartaoDoCarro, faixasDeAnos, ROTULOS } from '../cabeca/falas.js';
import { palavras } from '../cabeca/texto.js';
import { NOMES_EXPRESSOES } from '../olhos/expressoes.js';
import { paraFala } from '../voz/falar.js';

export const VOZES = {
  Puck: 'animada', Achird: 'amigável', Sadachbia: 'viva', Fenrir: 'empolgada', Charon: 'grave e calma', Algenib: 'rouca',
  Leda: 'jovem, de mulher', Aoede: 'leve, de mulher', Kore: 'firme, de mulher',
};
const CAMPOS = Object.keys(ROTULOS);
const CARAS = NOMES_EXPRESSOES.filter((n) => !['neutro', 'ouvindo', 'pensando', 'falando'].includes(n));

const texto = (descricao, extra = {}) => ({ type: 'string', description: descricao, ...extra });
const inteiro = (descricao) => ({ type: 'integer', description: descricao });
const ferramenta = (name, description, properties = {}, required = []) => ({
  name, description, behavior: 'BLOCKING', parameters: { type: 'object', properties, required },
});

/** Declarações que vão para a IA. `comAparelho`: só no app do A54, que mexe no celular. */
export function declaracoes({ comAparelho = false } = {}) {
  return [
    ferramenta('consultar_carro', 'Procura dados do carro no manual e nas anotações do dono. Chame SEMPRE antes de dizer número técnico.', {
      modelo: texto('Modelo como no carro: "C 200", "GLA 200", "GLC 220 d", ou a série: "W205"'),
      ano: inteiro('Ano do carro, como ele disse: 2019. Use 0 só se ele não disse.'),
      assunto: texto(`Um destes: ${CAMPOS.join(', ')}. Outro assunto: em palavras, como "torque do bujão do cárter". Vazio: série e motor.`),
    }, ['modelo', 'ano']),
    ferramenta('anotar', 'Guarda para sempre o que o dono ensinou. Use as palavras dele.', {
      tipo: texto('dado: número ou dado de carro. caso: defeito, causa e solução. licao: jeito de fazer, dica. pessoa: algo sobre o próprio dono.', { enum: ['dado', 'caso', 'licao', 'pessoa'] }),
      carro: texto('Modelo, se for de um carro: "A 200"'),
      ano: inteiro('Ano, se ele disse'),
      assunto: texto('Do que se trata, curto: "óleo do motor", "barulho na suspensão"'),
      texto: texto('O que ele ensinou, completo, com os números e as unidades'),
    }, ['tipo', 'texto']),
    ferramenta('buscar_memoria', 'Procura nas anotações: casos antigos, dicas, dados ensinados.', {
      palavras: texto('O que procurar'), carro: texto('Modelo, se for de um carro'),
    }, ['palavras']),
    ferramenta('corrigir_memoria', 'Corrige ou apaga uma anotação. O id vem de buscar_memoria ou consultar_carro.', {
      id: texto('id da anotação'), texto: texto('Texto novo completo, se for corrigir'), apagar: { type: 'boolean', description: 'true para esquecer' },
    }, ['id']),
    ferramenta('protocolo', 'Passo a passo do atendimento de um carro na oficina, um passo por vez.', {
      acao: texto('comecar com um carro novo, feito quando ele terminar o passo, onde para saber em que passo está', { enum: ['comecar', 'feito', 'voltar', 'onde', 'cancelar'] }),
      carro: texto('Modelo e ano, para comecar'), trocar: { type: 'boolean', description: 'true se ele confirmou trocar de carro' },
    }, ['acao']),
    ferramenta('olhar', 'Abre a câmera e vê o que está na frente. Use quando ele disser "olha isso", "o que é isso" ou mostrar uma peça.', {
      lado: texto('frente: lado da tela. tras: atrás do celular', { enum: ['frente', 'tras'] }),
    }),
    ferramenta('mostrar', 'Escreve grande na tela uma palavra ou lembrete, como o nome da peça em alemão. Não serve para número técnico.', {
      titulo: texto('Linha pequena de cima, como "Torquímetro em alemão"'), palavra: texto('Texto grande, como "der Drehmomentschlüssel"'), detalhe: texto('Linha de baixo, opcional'),
    }, ['titulo', 'palavra']),
    ferramenta('cara', 'Muda a expressão dos seus olhos por um instante, para reagir.', { nome: texto('A expressão', { enum: CARAS }) }, ['nome']),
    ferramenta('calcular_etanol', 'Teor de etanol na gasolina pelo teste da proveta: 50 mL de gasolina com 50 mL de água com sal.', {
      volume: { type: 'number', description: 'Volume final da parte de baixo (água com etanol), em mL' },
    }, ['volume']),
    ferramenta('mudar_voz', `Troca a sua voz. Vozes: ${Object.entries(VOZES).map(([n, d]) => `${n} (${d})`).join(', ')}.`, {
      voz: texto('O nome da voz', { enum: Object.keys(VOZES) }),
    }, ['voz']),
    ferramenta('encerrar_conversa', 'Encerra a conversa. Chame quando ele se despedir, mandar dormir ou pedir silêncio; depois dê um tchau de duas palavras.'),
    ...(comAparelho ? [ferramenta('aparelho', 'Mexe no celular onde você mora.', {
      acao: texto('O que fazer', { enum: ['ligar_lanterna', 'desligar_lanterna', 'aumentar_volume', 'diminuir_volume', 'bateria'] }),
    }, ['acao'])] : []),
  ];
}

const enxuto = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
  .replace(/MERCEDES|BENZ|CLASSE|AVANTGARDE|EXCLUSIVE|SPORT|SEDAN|COUPE|HATCH|4MATIC|AMG LINE/g, '').replace(/[^A-Z0-9]/g, '');
const SINONIMOS = {
  oleo: 'oleo', oleodomotor: 'oleo', lubrificante: 'oleo', norma: 'norma', normadooleo: 'norma', especificacaodooleo: 'norma', viscosidade: 'norma',
  tanque: 'tanque', combustivel: 'tanque', roda: 'roda', torquedaroda: 'roda', parafusodaroda: 'roda', pneu: 'pneu', pneus: 'pneu', calibragem: 'pneu',
  pressaodospneus: 'pneu', freio: 'freio', fluidodefreio: 'freio', arrefecimento: 'arrefecimento', aditivo: 'arrefecimento', liquidodearrefecimento: 'arrefecimento',
};
const campoDe = (assunto) => SINONIMOS[enxuto(assunto).toLowerCase()] ?? null;
/** Como a voz deve dizer: sem sigla colada e com a vírgula falada. */
const falado = (t) => paraFala(t).replace(/(\d+),(\d+)/g, '$1 vírgula $2');
const dia = (iso) => iso.slice(0, 10).split('-').reverse().join('/');

/**
 * @param {{consulta: object, memoria: object, protocolo: object, cartao: object, humor: object, vigia: object,
 *   tirarFoto: Function, aparelho: object|null, acoes: {foto(b: string): void, voz(nome: string): void, dormir(): void},
 *   ouvido?: () => string, anoAtual?: number}} pecas   `ouvido`: a última frase do dono, como foi entendida
 * @returns {(nome: string, args: object) => Promise<object>}
 */
export function criarFerramentas({ consulta, memoria, protocolo, cartao, humor, vigia, tirarFoto, aparelho, acoes, ouvido = () => '', anoAtual = new Date().getFullYear() }) {
  const resumir = (m) => ({ id: m.id, tipo: m.tipo, carro: [m.carro, m.ano].filter(Boolean).join(' '), assunto: m.assunto, texto: m.texto, anotado_em: dia(m.criado_em) });

  let carroDeAgora = { modelo: '', ano: null }; // "o torque da roda dele": o ano vem daqui

  const anoValido = (ano) => Number.isInteger(ano) && ano >= 1950 && ano <= anoAtual + 1;
  /** A IA às vezes esquece de passar o ano que ele acabou de dizer. */
  const anoOuvido = () => Number(/\b(?:19|20)\d{2}\b/.exec(ouvido())?.[0]) || null;

  function lembrarCarro(modelo, ano) {
    if (enxuto(modelo) !== enxuto(carroDeAgora.modelo)) carroDeAgora = { modelo, ano: null };
    if (anoValido(ano)) carroDeAgora.ano = ano;
    return carroDeAgora.ano;
  }

  /** "Classe C", "GLA", "C": os modelos da base que podem ser. */
  function parecidos(modelo) {
    const letras = String(modelo ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/MERCEDES|BENZ|CLASSE|AMG/g, ' ').match(/[A-Z]+/)?.[0];
    return letras ? consulta.modelos().filter((n) => n.toUpperCase().match(/[A-Z]+/)?.[0] === letras) : [];
  }

  /** Versões da base para "C200", "c 200 sedan" ou "W205". */
  function versoes(modelo, ano) {
    const procurado = enxuto(modelo);
    if (!procurado) return [];
    const nomes = consulta.modelos();
    const nome = nomes.find((n) => enxuto(n) === procurado) ?? (nomes.filter((n) => enxuto(n).startsWith(procurado)).length === 1
      ? nomes.find((n) => enxuto(n).startsWith(procurado)) : undefined);
    if (nome) return consulta.versoesDe(nome, ano);
    return nomes.flatMap((n) => consulta.versoesDe(n, ano)).filter((v) => enxuto(v.serie) === procurado);
  }

  /** O que o dono ensinou sobre este carro: `sobre` trata do assunto pedido, `outras` não. */
  function doDono(modelo, assunto) {
    const doCarro = (m) => enxuto(m.carro) === enxuto(modelo) || (!m.carro && m.tipo !== 'pessoa');
    const pedidas = new Set(palavras(assunto).filter((p) => p.length > 3));
    const trata = (m) => palavras(`${m.assunto} ${m.texto}`).some((p) => pedidas.has(p));
    const achadas = memoria.buscar({ texto: assunto, carro: modelo, maximo: 12 }).filter((m) => m.tipo !== 'pessoa' && doCarro(m));
    return { sobre: assunto ? achadas.filter(trata) : [], outras: achadas.filter((m) => m.carro && !(assunto && trata(m))) };
  }
  const frase = (m) => ({ id: m.id, diga: falado(`Você me ensinou: ${m.texto}`), carro: [m.carro, m.ano].filter(Boolean).join(' '), anotado_em: dia(m.criado_em) });

  function mostrarAnotacao(m) {
    const curto = m.texto.length <= 26;
    cartao.mostrar({
      titulo: [m.carro, m.ano].filter(Boolean).join(' · ') || 'Anotação', rotulo: m.assunto || 'Você ensinou', valor: curto ? m.texto : 'Anotado',
      detalhe: curto ? '' : m.texto.slice(0, 160), fonte: `Anotado em ${dia(m.criado_em)}`, situacao: 'ensinado',
    });
  }

  function consultar({ modelo = '', ano: anoDito = null, assunto = '' }) {
    const ano = lembrarCarro(modelo, anoValido(anoDito) ? anoDito : anoOuvido());
    const campo = campoDe(assunto);
    const { sobre, outras } = doDono(modelo, campo ? ROTULOS[campo] : assunto);
    const comDono = (r) => ({
      ...r,
      ...(sobre.length ? { pode_dizer_do_dono: sobre.slice(0, 4).map(frase) } : {}),
      ...(outras.length ? { outras_anotacoes_deste_carro: outras.slice(0, 4).map(frase) } : {}),
    });
    const semDado = sobre.length ? 'Use o que o dono ensinou.' : 'Diga que não tem esse dado e peça para ele passar. Quando ele passar, anote.';
    const mostrarDoDono = () => { if (sobre.length) mostrarAnotacao(sobre[0]); };
    const todas = versoes(modelo, null);
    if (todas.length === 0) {
      mostrarDoDono();
      const opcoes = /\d/.test(modelo) ? [] : parecidos(modelo);
      return comDono(opcoes.length > 1 && !sobre.length
        ? { falta: 'modelo', responda: 'Pergunte só qual é o modelo.', tenho: opcoes }
        : { carro_na_base: false, responda: semDado });
    }
    const doAno = Number.isInteger(ano) ? versoes(modelo, ano) : todas;
    if (doAno.length === 0) {
      mostrarDoDono();
      return comDono({ carro_na_base: false, responda: sobre.length ? semDado : `Não tenho esse ano. Tenho ${faixasDeAnos(todas)}. Peça para ele passar o dado e anote.` });
    }
    if (assunto && !campo) { mostrarDoDono(); return comDono({ carro_na_base: true, responda: semDado }); } // a base só tem os assuntos de ROTULOS
    if (!Number.isInteger(ano) && doAno.length > 1) {
      return comDono({ falta: 'ano', responda: 'Pergunte só o ano.', tenho: doAno.map((v) => `${v.serie} de ${v.de} a ${v.ate ?? 'hoje'}`) });
    }
    const anoUsado = Number.isInteger(ano) ? ano : doAno[0].de;
    const achados = doAno.slice(0, 3).map((v) => {
      const dados = (campo ? [campo] : CAMPOS).map((c) => ({ c, d: consulta.dadoDe(v, anoUsado, c) }));
      return {
        v,
        carro: `${v.modelo} ${anoUsado}, série ${v.serie}, motor ${v.motor}, ${v.resumo}`,
        com: dados.filter(({ d }) => d),
        sem: dados.filter(({ d }) => !d).map(({ c }) => ROTULOS[c]),
      };
    });
    if (achados.length === 1) {
      const [{ v, com }] = achados;
      if (campo && com.length) cartao.mostrar({ ...cartaoDoDado(consulta, v, anoUsado, com[0].d), situacao: 'manual' });
      else if (!assunto) cartao.mostrar({ ...cartaoDoCarro(consulta, v, anoUsado), situacao: 'manual' });
      else mostrarDoDono();
    }
    const nadaDoManual = campo && achados.every((a) => a.com.length === 0);
    return comDono({
      carro_na_base: true,
      ...(nadaDoManual ? { responda: semDado } : achados.length > 1 ? { responda: 'Nesse ano tem mais de uma versão. Pergunte qual.' } : {}),
      versoes: achados.map((a) => ({
        carro: a.carro,
        pode_dizer_do_manual: a.com.map(({ c, d }) => ({ assunto: ROTULOS[c], diga: falado(d.fala), detalhe: d.detalhe, fonte: consulta.fonteDe(d.fontes[0]).titulo })),
        ...(a.sem.length && !sobre.length ? { nao_tenho: a.sem } : {}),
      })),
    });
  }

  const fazer = {
    consultar_carro: consultar,
    anotar({ tipo, carro = '', ano = null, assunto = '', texto: corpo }) {
      const item = memoria.anotar({ tipo, carro, ano, assunto, texto: corpo });
      if (!item) return { erro: 'Nada para anotar.' };
      memoria.sincronizar();
      if (tipo !== 'pessoa') mostrarAnotacao(item);
      humor.mostrar('entendi');
      return { anotado: true, confirme: falado(`Anotado: ${item.texto}`) };
    },
    buscar_memoria({ palavras: procura = '', carro = '' }) {
      const achados = memoria.buscar({ texto: procura, carro });
      return achados.length ? { achei: achados.map(resumir) } : { achei: [], responda: 'Diga que não tem isso anotado.' };
    },
    corrigir_memoria({ id, texto: corpo, apagar = false }) {
      const item = memoria.mudar(id, { texto: corpo, apagado: apagar === true });
      if (!item) return { erro: 'Não achei essa anotação. Procure de novo.' };
      memoria.sincronizar();
      if (!item.apagado) mostrarAnotacao(item);
      return item.apagado ? { apagado: true } : { corrigido: true, ...resumir(item) };
    },
    protocolo({ acao, carro = '', trocar = false }) {
      if (acao === 'comecar') {
        const ano = /\b(?:19|20)\d{2}\b/.exec(carro)?.[0];
        lembrarCarro(carro.replace(ano ?? '', '').trim(), ano ? Number(ano) : null);
      }
      const r = { comecar: () => protocolo.comecar(carro, trocar), feito: protocolo.feito, voltar: protocolo.voltar, onde: protocolo.onde, cancelar: protocolo.cancelar }[acao]?.();
      if (!r) return { erro: 'Ação desconhecida.' };
      if (r.aberto) cartao.mostrar({ titulo: r.carro || 'Carro', rotulo: `Passo ${r.passo} de ${r.de}`, valor: r.agora, detalhe: `Depois: ${r.depois}`, fonte: 'Protocolo da oficina', situacao: 'passo' });
      else cartao.esconder();
      return r;
    },
    async olhar({ lado = 'frente' }) {
      humor.mostrar('curioso');
      const foto = await tirarFoto({ lado });
      acoes.foto(foto);
      return { foto: 'enviada', responda: 'Diga o que está vendo. Sem número técnico. Não leia placa nem nome de cliente.' };
    },
    mostrar({ titulo = '', palavra = '', detalhe = '' }) {
      if (vigia.suspeitos(`${palavra}. ${detalhe}`).length) return { erro: 'Número sem fonte. Use consultar_carro.' };
      cartao.mostrar({ titulo: '', rotulo: titulo, valor: palavra, detalhe, fonte: '', situacao: 'licao' });
      return { na_tela: true };
    },
    cara({ nome }) {
      if (!CARAS.includes(nome)) return { erro: 'Expressão desconhecida.' };
      humor.mostrar(nome, 2500);
      return { feito: true };
    },
    calcular_etanol({ volume }) {
      if (!(volume >= 50 && volume <= 100)) return { erro: 'O volume da parte de baixo fica entre 50 e 100 mL. Peça para ele conferir.' };
      const teor = Math.round(((volume - 50) * 2 + 1) * 10) / 10;
      return { teor_de_etanol_por_cento: teor, conta: `(${volume} menos 50) vezes 2, mais 1`, responda: 'Diga o teor e lembre de comparar com o limite da ANP em vigor.' };
    },
    mudar_voz({ voz }) {
      if (!VOZES[voz]) return { erro: 'Não tenho essa voz.' };
      acoes.voz(voz);
      return { feito: true };
    },
    encerrar_conversa() { acoes.dormir(); return { feito: true, responda: 'Dê um tchau de duas palavras.' }; },
    aparelho({ acao }) {
      if (!aparelho) return { erro: 'Só funciona no celular do Kolbi.' };
      return aparelho.fazer(acao);
    },
  };

  return async (nome, args) => {
    let resultado;
    try { resultado = Object.hasOwn(fazer, nome) ? await fazer[nome](args ?? {}) : { erro: 'Ferramenta desconhecida.' }; }
    catch (e) { resultado = { erro: `Não deu certo: ${e?.name === 'NotAllowedError' ? 'sem permissão' : 'falha no aparelho'}.` }; }
    vigia.permitir(JSON.stringify(resultado));
    return resultado;
  };
}
