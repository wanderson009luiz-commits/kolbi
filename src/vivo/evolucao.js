// O Kolbi mudando o próprio jeito. Guarda onde tropeçou, manda testar mudanças e adota só a que ganhou do jeito atual.
// O dono manda mudar e manda desfazer: a palavra dele vale mais que o teste.
import { diaDe } from './memoria.js';

const TROPECOS = 'kolbi.tropecos';
const FEITAS = 'kolbi.evolucoes'; // quantas voltas hoje
const NOVIDADE = 'kolbi.novidade'; // o que mudou e ele ainda não contou ao dono
const ULTIMA = 'kolbi.evolucao.ultima'; // para desfazer
const POR_DIA = 3;
const GUARDAR = 12; // tropeços esperando
const CABEM = 12; // mudanças valendo ao mesmo tempo
const LICOES = 14;
const DELE = 'pedido do dono';
const CONTOU = /\b(?:mudei|aprendi|testei|adotei|parei)\b/i; // a instrução pede para contar assim

/**
 * @param {{servidor: {evoluir(o: object): Promise<object>}, memoria: object, quem: string, ferramentas: string, guarda?: Storage, agora?: () => number}} pecas
 *   `quem`: quem ele é, por escrito. `ferramentas`: o que ele sabe fazer. É com isto que as mudanças são testadas
 */
export function criarEvolucao({ servidor, memoria, quem, ferramentas, guarda = localStorage, agora = Date.now }) {
  const ler = (chave, padrao) => { try { return JSON.parse(guarda.getItem(chave)) ?? padrao; } catch { return padrao; } };
  const escrever = (chave, valor) => guarda.setItem(chave, JSON.stringify(valor));
  const tropecos = () => { const l = ler(TROPECOS, []); return Array.isArray(l) ? l : []; };
  const feitasHoje = () => { const f = ler(FEITAS, {}); return f.dia === diaDe(agora()) ? f.quantas : 0; };
  const mudancas = () => memoria.todos().filter((m) => ['regra', 'habilidade'].includes(m.tipo));
  const registrar = (assunto, texto) => memoria.anotar({ tipo: 'evolucao', assunto, texto });

  /** Troca a antiga pela nova e lembra como voltar atrás. @returns {object|null} a mudança que ficou valendo */
  function aplicar({ acao, id, tipo, assunto, texto }) {
    const velha = mudancas().find((m) => m.id === id);
    if (acao === 'criar' && mudancas().length >= CABEM) return null;
    if (velha) memoria.mudar(velha.id, { apagado: true });
    const nova = texto ? memoria.anotar({ tipo, assunto, texto }) : null;
    if (!nova && !velha) return null;
    escrever(ULTIMA, { nova: nova?.id ?? null, velha: velha ? { tipo: velha.tipo, assunto: velha.assunto, texto: velha.texto } : null });
    return nova ?? velha;
  }

  return {
    mudancas,
    /** Onde ele falhou com o dono, tirado da conversa que acabou. */
    tropecou(novos) {
      const bons = (novos ?? []).filter((n) => n?.pedido && n?.queria).map(({ pedido, fez, queria }) => ({ pedido, fez: fez ?? '', queria }));
      if (bons.length) escrever(TROPECOS, [...tropecos(), ...bons].slice(-GUARDAR));
    },
    pronta: () => tropecos().length > 0 && feitasHoje() < POR_DIA,
    /** Uma volta: propõe, prova e compara no servidor. Falhou no caminho? Os tropeços continuam na fila. @returns {Promise<object|null>} a mudança adotada */
    async evoluir() {
      const agoraTem = tropecos();
      const r = await servidor.evoluir({
        quem, ferramentas, tropecos: agoraTem, retrato: memoria.jeito(), regras: mudancas().map(({ id, tipo, assunto, texto }) => ({ id, tipo, assunto, texto })),
        licoes: memoria.todos().filter((m) => m.tipo === 'evolucao').slice(-LICOES).map((m) => `- ${m.assunto}: ${m.texto}`).join('\n'),
      });
      escrever(TROPECOS, tropecos().filter((p) => !agoraTem.some((q) => q.pedido === p.pedido && q.fez === p.fez)));
      escrever(FEITAS, { dia: diaDe(agora()), quantas: feitasHoje() + 1 });
      const mudou = r.adotou ? aplicar(r.adotou) : null;
      const placar = r.testadas ? ` Nota ${r.antes} antes, ${r.depois} com a melhor das ${r.testadas} testadas.` : '';
      registrar(mudou ? 'adotei' : 'descartei', `${mudou ? `${r.adotou.texto || `tirei: ${mudou.texto}`} ` : ''}${r.licao}${placar}`);
      if (mudou) escrever(NOVIDADE, r.adotou.texto ? `${mudou.assunto}: ${mudou.texto}` : `parei de: ${mudou.texto}`);
      return mudou;
    },
    /** Depois de muitas falhas seguidas: larga estes tropeços e segue. */
    largar: () => guarda.removeItem(TROPECOS),

    novidade: () => ler(NOVIDADE, ''),
    /** Cada fala do Kolbi passa aqui: novidade contada não volta. */
    falou(dito) { if (CONTOU.test(dito)) guarda.removeItem(NOVIDADE); },

    /** "A partir de agora, faz assim": vale na hora, sem teste. */
    mandou(texto) {
      const igual = mudancas().find((m) => memoria.mesmaCoisa(m.texto, texto));
      const mudou = aplicar({ acao: igual ? 'trocar' : 'criar', id: igual?.id, tipo: 'regra', assunto: DELE, texto });
      if (mudou) registrar('o dono mandou', mudou.texto);
      return mudou;
    },
    /** Sem dizer qual, desfaz a última. @returns {object|null} o que deixou de valer (ou o que voltou) */
    desfazer(qual = '') {
      const ultima = ler(ULTIMA, null);
      const alvo = qual ? mudancas().find((m) => memoria.mesmaCoisa(`${m.assunto} ${m.texto}`, qual, 0.5)) : mudancas().find((m) => m.id === ultima?.nova) ?? (ultima?.velha ? null : mudancas().at(-1));
      const volta = ultima && (!alvo || alvo.id === ultima.nova) ? ultima.velha : null;
      if (!alvo && !volta) return null;
      if (alvo) memoria.mudar(alvo.id, { apagado: true });
      if (volta) memoria.anotar(volta);
      if (!alvo || alvo.id === ultima?.nova) guarda.removeItem(ULTIMA);
      guarda.removeItem(NOVIDADE);
      registrar('o dono mandou desfazer', (alvo ?? volta).texto);
      return alvo ?? volta;
    },
  };
}
