import { it, expect, vi, beforeEach } from 'vitest';
import { criarEvolucao } from '../../src/vivo/evolucao.js';
import { criarMemoria } from '../../src/vivo/memoria.js';
import { guardaFalsa } from './vivo-ajuda.js';

let t; let guarda; let servidor; let memoria; let evolucao;
const TROPECO = { pedido: 'Vou trocar o óleo da GLA', fez: 'Boa sorte', queria: 'litros e norma na hora' };
const ADOTA = { adotou: { acao: 'criar', id: '', tipo: 'habilidade', assunto: 'ele vai mexer num carro', texto: 'Consulte a ficha e já diga o que precisa.' }, licao: 'Agir ganhou.', antes: 4.7, depois: 8.7, testadas: 2, casos: 3 };
beforeEach(() => {
  t = new Date(2026, 11, 20, 9).getTime();
  guarda = guardaFalsa();
  let n = 0;
  servidor = { evoluir: vi.fn(async () => ADOTA), sincronizar: async () => ({ memoria: [] }) };
  memoria = criarMemoria({ guarda, servidor, agora: () => t++, novoId: () => `id-${++n}` });
  evolucao = criarEvolucao({ servidor, memoria, quem: 'Kolbi', ferramentas: '- x', guarda, agora: () => t });
});
const textos = () => evolucao.mudancas().map((m) => m.texto);
const historia = () => memoria.todos().filter((m) => m.tipo === 'evolucao').map((m) => `${m.assunto}: ${m.texto}`);

it('sem tropeço não gasta nada; com tropeço testa, adota, escreve a lição e tem novidade para contar', async () => {
  expect(evolucao.pronta()).toBe(false);
  evolucao.tropecou([TROPECO, { pedido: '', queria: 'x' }, null]);
  expect(evolucao.pronta()).toBe(true);
  expect(await evolucao.evoluir()).toMatchObject({ tipo: 'habilidade' });
  expect(servidor.evoluir).toHaveBeenCalledWith(expect.objectContaining({ tropecos: [TROPECO], regras: [], licoes: '', quem: 'Kolbi' }));
  expect(textos()).toEqual([ADOTA.adotou.texto]);
  expect(historia()).toEqual(['adotei: Consulte a ficha e já diga o que precisa. Agir ganhou. Nota 4.7 antes, 8.7 com a melhor das 2 testadas.']);
  expect(evolucao.pronta()).toBe(false);
  expect(evolucao.novidade()).toContain('já diga o que precisa');
  evolucao.falou('Bom dia!');
  expect(evolucao.novidade()).not.toBe('');
  evolucao.falou('Ah, aprendi uma: agora consulto a ficha e já digo o que você precisa.');
  expect(evolucao.novidade()).toBe('');
});

it('a lição da volta passada vai para a próxima; são três voltas por dia', async () => {
  servidor.evoluir.mockResolvedValue({ adotou: null, licao: 'Empatou.', antes: 5, depois: 5, testadas: 2, casos: 3 });
  for (let i = 0; i < 3; i++) { evolucao.tropecou([{ ...TROPECO, pedido: `pedido ${i}` }]); await evolucao.evoluir(); }
  expect(servidor.evoluir.mock.lastCall[0].licoes).toContain('- descartei: Empatou.');
  expect(textos()).toEqual([]);
  evolucao.tropecou([TROPECO]);
  expect(evolucao.pronta()).toBe(false);
  t += 24 * 3600 * 1000;
  expect(evolucao.pronta()).toBe(true);
});

it('servidor fora: o tropeço fica na fila; o que chegou no meio também', async () => {
  evolucao.tropecou([TROPECO]);
  servidor.evoluir.mockRejectedValueOnce(new Error('sem-internet'));
  await expect(evolucao.evoluir()).rejects.toThrow('sem-internet');
  expect(evolucao.pronta()).toBe(true);
  servidor.evoluir.mockImplementationOnce(async () => { evolucao.tropecou([{ ...TROPECO, pedido: 'outro' }]); return ADOTA; });
  await evolucao.evoluir();
  expect(evolucao.pronta()).toBe(true);
  evolucao.largar();
  expect(evolucao.pronta()).toBe(false);
});

it('troca a antiga pela nova, e desfazer traz a antiga de volta', async () => {
  const antiga = memoria.anotar({ tipo: 'regra', assunto: 'x', texto: 'Espere ele pedir.' });
  evolucao.tropecou([TROPECO]);
  servidor.evoluir.mockResolvedValueOnce({ ...ADOTA, adotou: { ...ADOTA.adotou, acao: 'trocar', id: antiga.id } });
  await evolucao.evoluir();
  expect(textos()).toEqual([ADOTA.adotou.texto]);
  expect(evolucao.desfazer()).toMatchObject({ texto: ADOTA.adotou.texto });
  expect(textos()).toEqual(['Espere ele pedir.']);
  expect(historia().at(-1)).toContain('o dono mandou desfazer');
  expect(evolucao.novidade()).toBe('');
});

it('tirar uma regra também se desfaz', async () => {
  const antiga = memoria.anotar({ tipo: 'regra', assunto: 'x', texto: 'Conte uma piada por dia.' });
  evolucao.tropecou([TROPECO]);
  servidor.evoluir.mockResolvedValueOnce({ ...ADOTA, adotou: { acao: 'tirar', id: antiga.id, tipo: 'regra', assunto: 'x', texto: '' } });
  await evolucao.evoluir();
  expect(textos()).toEqual([]);
  expect(evolucao.novidade()).toContain('parei de');
  expect(evolucao.desfazer()).toMatchObject({ texto: 'Conte uma piada por dia.' });
  expect(textos()).toEqual(['Conte uma piada por dia.']);
});

it('o dono manda: vale na hora; repetiu, não duplica; desfaz pelo assunto', () => {
  expect(evolucao.mandou('Não fazer piada de manhã')).toMatchObject({ tipo: 'regra', assunto: 'pedido do dono' });
  evolucao.mandou('Não faça nenhuma piada de manhã');
  expect(textos()).toHaveLength(1);
  evolucao.mandou('Falar o torque devagar');
  expect(evolucao.desfazer('piada de manhã')).toMatchObject({ texto: expect.stringContaining('piada') });
  expect(textos()).toEqual(['Falar o torque devagar']);
  expect(evolucao.desfazer('cor do carro')).toBe(null);
  expect(evolucao.desfazer()).toMatchObject({ texto: 'Falar o torque devagar' });
  expect(evolucao.desfazer()).toBe(null);
});
