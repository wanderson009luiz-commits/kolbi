// A memória no correr dos dias: agenda, humor, retrato do dono e diário.
import { it, expect, beforeEach } from 'vitest';
import { criarMemoria, diaDe } from '../../src/vivo/memoria.js';
import { guardaFalsa } from './vivo-ajuda.js';

const as = (hora, min = 0, dia = 14) => new Date(2026, 11, dia, hora, min).getTime();
const HOJE = '2026-12-14';
let t; let m;
const nova = (guarda = guardaFalsa()) => {
  let n = 0;
  return criarMemoria({ guarda, servidor: { sincronizar: async () => ({ memoria: [] }) }, agora: () => t, novoId: () => `id-${++n}` });
};
const ver = (tipo) => m.todos().filter((x) => x.tipo === tipo);
beforeEach(() => { t = as(9); m = nova(); });

it('o dia é o do aparelho, não o de Londres', () => {
  expect(diaDe(as(23, 59))).toBe(HOJE);
  expect(diaDe(as(0, 1))).toBe(HOJE);
});

it('agenda: na ordem em que ele ditou, hoje em diante, e o feito continua na lista', () => {
  const ids = ['GLB', 'CLA', 'GLC', 'GLC'].map((carro) => m.anotar({ tipo: 'tarefa', dia: HOJE, carro, texto: 'revisão', repetir: true }).id);
  m.anotar({ tipo: 'tarefa', dia: '2026-12-13', carro: 'ontem', texto: 'x' });
  m.anotar({ tipo: 'tarefa', dia: '2026-12-15', carro: 'amanhã', texto: 'x' });
  m.mudar(ids[0], { feito: true });
  expect(m.agenda(HOJE).map((x) => [x.carro, x.feito])).toEqual([['GLB', true], ['CLA', false], ['GLC', false], ['GLC', false]]);
  expect(m.agenda().map((x) => x.carro)).toEqual(['GLB', 'CLA', 'GLC', 'GLC', 'amanhã']);
  expect(m.anotar({ tipo: 'tarefa', dia: 'amanhã cedo', carro: 'GLA', texto: 'y' }).dia).toBeNull();
});

it('humor: um por mudança; igual no mesmo dia só troca o motivo', () => {
  m.humor('cansado', 'dormiu pouco');
  m.humor('cansado', 'dormiu quatro horas');
  m.humor('animado', 'dormiu quatro horas');
  m.humor('animado');
  expect(ver('humor').map((x) => x.texto)).toEqual(['cansado: dormiu quatro horas', 'animado: dormiu quatro horas']);
  t = as(8, 0, 15);
  m.humor('animado');
  expect(ver('humor')).toHaveLength(3);
  expect(ver('humor')[2]).toMatchObject({ dia: '2026-12-15', assunto: 'animado' });
});

it('jeito: um retrato só, que vai mudando', () => {
  expect(m.jeito()).toBe('');
  m.jeito('Fala "massa".');
  m.jeito('Fala "massa" e "oxe".');
  expect(m.jeito()).toBe('Fala "massa" e "oxe".');
  expect(ver('jeito')).toHaveLength(1);
});

it('diário: a folha do dia cresce; cheia, abre outra', () => {
  m.diario('Falaram da GLC.');
  t = as(14, 30);
  m.diario('Voltaram na GLC.');
  expect(ver('diario').map((x) => x.texto)).toEqual(['09:00 Falaram da GLC.\n14:30 Voltaram na GLC.']);
  for (let i = 0; i < 10; i++) m.diario('x'.repeat(300));
  expect(ver('diario').length).toBeGreaterThan(2);
  for (const folha of ver('diario')) expect(folha.texto.length).toBeLessThanOrEqual(1500);
});

it('a busca acha por dia e deixa de fora o retrato e o humor', () => {
  m.jeito('GLC GLC GLC');
  m.humor('cansado', 'GLC');
  m.anotar({ tipo: 'caso', carro: 'GLC', texto: 'Era o conector.' });
  t = as(9, 0, 15);
  m.anotar({ tipo: 'caso', carro: 'CLA', texto: 'Era a bieleta.' });
  expect(m.buscar({ texto: 'GLC' }).map((x) => x.texto)).toEqual(['Era o conector.']);
  expect(m.buscar({ dia: HOJE }).map((x) => x.texto)).toEqual(['Era o conector.']);
  expect(m.buscar({ texto: 'bieleta', dia: HOJE })).toHaveLength(1); // a palavra não bateu: mostra o que tem do dia
  expect(m.buscar({ tipos: ['caso'] })).toHaveLength(2);
});

it('reconhece a mesma coisa dita de outro jeito', () => {
  expect(m.mesmaCoisa('Câmera de ré não funciona', 'a câmera de ré não funciona mais')).toBe(true);
  expect(m.mesmaCoisa('revisão', 'ruído no ar')).toBe(false);
  expect(m.mesmaCoisa('', 'x')).toBe(false);
  expect(m.mesmoCarro('GLC', 'GLC 300 2023')).toBe(true);
  expect(m.mesmoCarro('', 'GLC')).toBe(true);
  expect(m.mesmoCarro('GLC', 'GLA')).toBe(false);
});

it('anotação guardada antes da agenda continua valendo', () => {
  const velha = { id: 'a', tipo: 'dado', carro: 'GLC', ano: null, assunto: '', texto: 'Leva 7 litros.', criado_em: new Date(as(8)).toISOString(), mudou_em: new Date(as(8)).toISOString(), apagado: false, enviado: true };
  m = nova(guardaFalsa({ 'kolbi.memoria': JSON.stringify([velha]) }));
  expect(m.buscar({ dia: HOJE })).toHaveLength(1);
  expect(m.agenda()).toEqual([]);
  expect(m.anotar({ tipo: 'dado', carro: 'GLC', texto: 'leva 7 litros' }).id).toBe('a');
});
