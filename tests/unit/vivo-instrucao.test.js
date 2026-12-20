import { it, expect } from 'vitest';
import { instrucaoSemInternet, montarInstrucao } from '../../src/vivo/instrucao.js';

const MANHA = new Date(2026, 11, 14, 9, 0);
const nota = (tipo, extra) => ({
  id: 'x', tipo, carro: '', ano: null, assunto: '', texto: '', dia: null, feito: false, criado_em: '2026-12-14T08:00:00Z', mudou_em: '2026-12-14T08:00:00Z', ...extra,
});

it('leva o jeito, o humor, a agenda numerada, os estudos, os últimos dias e a conversa de há pouco', () => {
  const t = montarInstrucao({
    agora: MANHA, conversa: '08:50 Ele: cheguei', curiosidade: 'Como faz a proveta?', cronometros: ['óleo, faltam 4 minutos'],
    memorias: [
      nota('jeito', { texto: 'Fala "massa".' }), nota('humor', { dia: '2026-12-14', texto: 'cansado: dormiu pouco' }),
      nota('tarefa', { dia: '2026-12-14', carro: 'GLC', texto: 'câmera de ré' }),
      nota('tarefa', { dia: '2026-12-14', carro: 'CLA', texto: 'alinhamento', feito: true, criado_em: '2026-12-14T09:00:00Z' }),
      nota('tarefa', { dia: '2026-12-15', carro: 'GLA', texto: 'revisão B' }), nota('tarefa', { dia: '2026-12-01', carro: 'VELHO', texto: 'já passou' }),
      nota('tarefa', { dia: '2026-12-11', carro: 'C 200', texto: 'freio' }), nota('tarefa', { dia: '2026-12-11', carro: 'PRONTO', texto: 'óleo', feito: true }),
      nota('pesquisa', { assunto: 'câmera 360', texto: 'Conector primeiro.' }), nota('diario', { dia: '2026-12-13', texto: 'Falaram da proveta.' }),
    ],
  });
  for (const parte of [
    '(2026-12-14)', 'Contando tempo: óleo, faltam 4 minutos.', 'RETRATO DELE (fale assim)\nFala "massa".', 'HUMOR DELE\n- Hoje: cansado: dormiu pouco',
    'AGENDA DE HOJE\n1. GLC: câmera de ré\n2. CLA: alinhamento (feito)', 'AGENDA DOS PRÓXIMOS DIAS\n- 2026-12-15: GLA: revisão B\n\nFICOU SEM BAIXA NOS OUTROS DIAS (pergunte uma vez se terminou; marque pelo dia em agenda)\n- 2026-12-11: C 200: freio\n\n', '- câmera 360: Conector primeiro.',
    'ÚLTIMOS DIAS\n- 2026-12-13: Falaram da proveta.', 'Como faz a proveta?', '08:50 Ele: cheguei',
  ]) expect(t, parte).toContain(parte);
  expect(t).not.toMatch(/VELHO|PRONTO/);
});

it('sem nada guardado, não sobra título vazio', () => {
  expect(montarInstrucao({ agora: MANHA, memorias: [] })).not.toMatch(/AGENDA DE HOJE|RETRATO DELE \(|ÚLTIMOS DIAS|SUA CURIOSIDADE|undefined|null/);
});

it('cheia até a tampa, ainda cabe no limite por minuto do plano grátis', () => {
  const tipos = ['dado', 'caso', 'licao', 'pessoa', 'jeito', 'humor', 'diario', 'pesquisa', 'tarefa', 'regra', 'habilidade', 'evolucao'];
  const memorias = Array.from({ length: 900 }, (_, i) => nota(tipos[i % 12], {
    id: `id${i}`, carro: 'GLC 300', ano: 2023, assunto: 'assunto comprido de verdade', texto: 'palavra '.repeat(180), dia: i % 2 ? '2026-12-14' : '2026-12-15',
  }));
  const t = montarInstrucao({ agora: MANHA, memorias, conversa: 'x'.repeat(2200), curiosidade: 'y'.repeat(200), novidade: 'z'.repeat(260), noCelular: true });
  expect(t.length).toBeLessThan(22000);
  expect(t.split('COMO VOCÊ DECIDIU SER')[1].split('\n\n')[0].match(/^- /gm)).toHaveLength(12); // encolhe o resto, não o que ele é
});

it('o que ele mudou em si mesmo e o que falta contar vão na conversa; as tentativas não', () => {
  const t = montarInstrucao({ agora: MANHA, novidade: 'vai mexer num carro: já diga os litros', memorias: [
    nota('habilidade', { assunto: 'vai mexer num carro', texto: 'Já diga os litros.' }), nota('regra', { id: 'r', assunto: 'pedido do dono', texto: 'Sem piada cedo.' }), nota('evolucao', { id: 'e', assunto: 'descartei', texto: 'SEGREDO DA TENTATIVA' }),
  ] });
  expect(t).toContain('- vai mexer num carro: Já diga os litros.');
  expect(t).toContain('- Sem piada cedo.');
  expect(t).toContain('NOVIDADE SUA (conte uma vez');
  expect(t).not.toContain('SEGREDO DA TENTATIVA');
});

it('sem internet a instrução é curta, com o jeito do dono e o combinado', () => {
  const texto = instrucaoSemInternet({ jeito: 'fala rápido', mudancas: [{ texto: 'Responder mais curto.' }] });
  expect(texto).toMatch(/sem internet[\s\S]*Jeito do seu dono: fala rápido\nVocê combinou: Responder mais curto\./);
  expect(instrucaoSemInternet({ jeito: 'x'.repeat(5000) }).length).toBeLessThan(1400); // o celular lê devagar
  expect(instrucaoSemInternet()).not.toMatch(/Jeito|combinou|undefined/);
});
