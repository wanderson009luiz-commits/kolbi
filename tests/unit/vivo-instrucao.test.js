import { it, expect } from 'vitest';
import { montarInstrucao } from '../../src/vivo/instrucao.js';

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
  const tipos = ['dado', 'caso', 'licao', 'pessoa', 'jeito', 'humor', 'diario', 'pesquisa', 'tarefa'];
  const memorias = Array.from({ length: 900 }, (_, i) => nota(tipos[i % 9], {
    id: `id${i}`, carro: 'GLC 300', ano: 2023, assunto: 'assunto comprido de verdade', texto: 'palavra '.repeat(180), dia: i % 2 ? '2026-12-14' : '2026-12-15',
  }));
  const t = montarInstrucao({ agora: MANHA, memorias, conversa: 'x'.repeat(2200), curiosidade: 'y'.repeat(200), noCelular: true });
  expect(t.length).toBeLessThan(22000);
});
