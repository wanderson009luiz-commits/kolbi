import { it, expect, vi, beforeEach } from 'vitest';
import { criarAprendiz } from '../../src/vivo/aprendiz.js';
import { criarDiario } from '../../src/vivo/diario.js';
import { criarMemoria } from '../../src/vivo/memoria.js';
import { guardaFalsa } from './vivo-ajuda.js';

const HOJE = '2026-12-14';
const NADA = { resumo: '', humor: '', motivo_do_humor: '', jeito: '', anotar: [], agenda: [], estudar: [], pergunta: '' };
let t; let guarda; let servidor; let memoria; let diario; let aprendiz; let pensou;
beforeEach(() => {
  t = new Date(2026, 11, 14, 9, 0).getTime();
  guarda = guardaFalsa();
  let n = 0;
  const agora = () => t;
  servidor = { refletir: vi.fn(async () => NADA), estudar: vi.fn(async () => ({ achou: true, texto: 'Olhar o conector primeiro.', sites: ['a.com', 'b.com'] })), sincronizar: async () => ({ memoria: [] }) };
  memoria = criarMemoria({ guarda, servidor, agora, novoId: () => `id-${++n}` });
  diario = criarDiario({ guarda, agora });
  pensou = vi.fn();
  aprendiz = criarAprendiz({ servidor, memoria, diario, aoPensar: pensou, guarda, agora });
});
const conversa = (dono = 'A GLC 300 2023 tá com falha de bomba de alta, o teste é o da proveta', kolbi = 'Beleza, anotei.') => diario.registrar(dono, kolbi);
const ver = (tipo) => memoria.todos().filter((m) => m.tipo === tipo);

it('pensa na conversa uma vez e guarda resumo, humor, jeito, lição, agenda e estudo', async () => {
  conversa();
  servidor.refletir.mockResolvedValueOnce({
    resumo: 'Falaram da falha na GLC.', humor: 'cansado', motivo_do_humor: 'dormiu pouco', jeito: 'Fala "massa" quando aprova.',
    anotar: [{ tipo: 'licao', carro: 'GLC 300', ano: 2023, assunto: 'bomba de alta', texto: 'Teste da proveta antes de condenar a bomba.' }],
    agenda: [{ dia: '2026-12-15', carro: 'CLA', servico: 'alinhamento' }, { dia: '2026-12-01', carro: 'GLA', servico: 'dia que já passou' }],
    estudar: [{ tema: 'falha bomba de alta M 254', em_ingles: 'M254 high pressure pump failure' }], pergunta: 'Como você faz o teste da proveta?',
  });
  expect(await aprendiz.pensar()).toBe(true);
  expect(pensou).toHaveBeenLastCalledWith('Pensando no que a gente conversou');
  const [enviado] = servidor.refletir.mock.calls[0];
  expect(enviado.conversa).toContain('DONO: A GLC 300 2023');
  expect(enviado.hoje).toContain(`(${HOJE})`);
  expect(enviado.hoje.length).toBeLessThanOrEqual(80);
  expect(ver('diario')[0]).toMatchObject({ dia: HOJE, texto: '09:00 Falaram da falha na GLC.' });
  expect(ver('humor')[0]).toMatchObject({ assunto: 'cansado', texto: 'cansado: dormiu pouco' });
  expect(memoria.jeito()).toBe('Fala "massa" quando aprova.');
  expect(ver('licao')[0]).toMatchObject({ carro: 'GLC 300', ano: 2023 });
  expect(ver('tarefa').map((m) => m.dia)).toEqual(['2026-12-15']);
  expect(aprendiz.curiosidade()).toBe('Como você faz o teste da proveta?');
  expect(await aprendiz.pensar()).toBe(true); // agora estuda
  expect(servidor.estudar).toHaveBeenCalledWith('falha bomba de alta M 254', 'M254 high pressure pump failure');
  expect(pensou).toHaveBeenLastCalledWith('Estudando: falha bomba de alta M 254');
  expect(ver('pesquisa')[0]).toMatchObject({ assunto: 'falha bomba de alta M 254', texto: 'Olhar o conector primeiro.\nSites: a.com, b.com' });
  expect(await aprendiz.pensar()).toBe(false);
  expect(servidor.refletir).toHaveBeenCalledTimes(1);
});

it('número que o dono não disse não entra; repetido também não', async () => {
  memoria.anotar({ tipo: 'dado', carro: 'A 200', texto: 'Leva 5,8 litros de óleo' });
  conversa('O A 200 leva cinco vírgula oito litros de óleo e o bujão é 30 newton metro');
  servidor.refletir.mockResolvedValueOnce({ ...NADA, anotar: [
    { tipo: 'dado', carro: 'A 200', ano: 0, assunto: 'óleo', texto: 'A 200 leva 5,8 litros de óleo' },
    { tipo: 'dado', carro: 'A 200', ano: 0, assunto: 'bujão', texto: 'Bujão do cárter com 30 Nm' },
    { tipo: 'dado', carro: 'A 200', ano: 0, assunto: 'roda', texto: 'Parafuso de roda com 130 Nm' },
  ] });
  await aprendiz.pensar();
  expect(ver('dado').map((m) => m.texto)).toEqual(['Leva 5,8 litros de óleo', 'Bujão do cárter com 30 Nm']);
});

it('agenda que já está marcada não duplica, mesmo com o carro escrito de outro jeito', async () => {
  memoria.anotar({ tipo: 'tarefa', dia: HOJE, carro: 'GLC', texto: 'Câmera de ré não funciona' });
  conversa();
  servidor.refletir.mockResolvedValueOnce({ ...NADA, agenda: [{ dia: HOJE, carro: 'GLC 300 2023', servico: 'câmera de ré não funciona' }, { dia: HOJE, carro: 'GLC', servico: 'ruído no ar' }] });
  await aprendiz.pensar();
  expect(memoria.agenda(HOJE).map((m) => m.texto)).toEqual(['Câmera de ré não funciona', 'ruído no ar']);
});

it('só um oi não gasta a cabeça', async () => {
  conversa('Oi Kolbi', 'Opa!');
  expect(await aprendiz.pensar()).toBe(true);
  expect(servidor.refletir).not.toHaveBeenCalled();
  expect(pensou).not.toHaveBeenCalled();
  expect(diario.porPensar()).toBeNull();
});

it('modelos lotados: insiste por horas, cada vez mais espaçado, antes de largar a conversa', async () => {
  conversa();
  servidor.refletir.mockRejectedValue(new Error('refletir'));
  const esperas = [5, 10, 20, 40, 60, 60, 60, 60, 60];
  for (const [i, minutos] of esperas.entries()) {
    expect(await aprendiz.pensar()).toBe(false);
    t += minutos * 60000 - 1000;
    expect(await aprendiz.pensar()).toBe(false); // ainda não deu o tempo
    expect(servidor.refletir).toHaveBeenCalledTimes(i + 1);
    expect(diario.porPensar()).not.toBeNull();
    t += 1000;
  }
  await aprendiz.pensar();
  expect(diario.porPensar()).toBeNull();
});

it('sem internet o fim de semana todo: a conversa continua guardada e vira anotação na volta', async () => {
  conversa();
  servidor.refletir.mockRejectedValue(new Error('sem-internet'));
  for (let i = 0; i < 600; i++) { await aprendiz.pensar(); t += 5 * 60000; }
  expect(servidor.refletir).toHaveBeenCalledTimes(600);
  servidor.refletir.mockResolvedValueOnce({ ...NADA, resumo: 'Falaram da proveta.' });
  expect(await aprendiz.pensar()).toBe(true);
  expect(ver('diario')[0].texto).toContain('Falaram da proveta.');
});

it('uma tarefa por vez', async () => {
  conversa();
  let soltar;
  servidor.refletir.mockReturnValueOnce(new Promise((ok) => { soltar = ok; }));
  const primeira = aprendiz.pensar();
  expect(await aprendiz.pensar()).toBe(false);
  soltar(NADA);
  expect(await primeira).toBe(true);
  expect(servidor.refletir).toHaveBeenCalledTimes(1);
});

it('fila de estudo: sem repetir, com teto por dia, e o que não achou não vira anotação', async () => {
  aprendiz.querEstudar('correia do OM 651', 'OM651 chain');
  aprendiz.querEstudar('correia do OM 651');
  aprendiz.querEstudar(' ');
  servidor.estudar.mockResolvedValueOnce({ achou: false, texto: '', sites: [] });
  expect(await aprendiz.pensar()).toBe(true);
  expect(ver('pesquisa')).toEqual([]);
  expect(await aprendiz.pensar()).toBe(false);
  for (let i = 0; i < 20; i++) { aprendiz.querEstudar(`assunto${i} peca${i}`); await aprendiz.pensar(); }
  expect(servidor.estudar).toHaveBeenCalledTimes(15);
  t += 24 * 60 * 60000;
  expect(await aprendiz.pensar()).toBe(true);
});

it('pergunta uma vez só: feita a pergunta, ela não volta', async () => {
  conversa();
  servidor.refletir.mockResolvedValueOnce({ ...NADA, pergunta: 'Esse separador de óleo costuma rachar ou só entope?' });
  await aprendiz.pensar();
  aprendiz.falou('O separador de óleo é aquela peça do respiro.');
  expect(aprendiz.curiosidade()).not.toBe('');
  aprendiz.falou('Ô, me diz uma coisa: esse separador de óleo racha ou entope?');
  expect(aprendiz.curiosidade()).toBe('');
});

it('número anotado sem o carro: ele pergunta de qual é, uma vez', () => {
  memoria.anotar({ tipo: 'dado', texto: '9 litros de arrefecimento' });
  expect(aprendiz.curiosidade()).toContain('"9 litros de arrefecimento"');
  expect(aprendiz.curiosidade()).toContain('id-1');
  aprendiz.falou('Aqueles 9 litros de arrefecimento são de qual carro?');
  expect(aprendiz.curiosidade()).toBe('');
});

it('os tropeços da conversa viram uma volta de melhoria, antes dos estudos', async () => {
  const evolucao = { tropecou: vi.fn(), pronta: vi.fn(() => true), evoluir: vi.fn(async () => ({ texto: 'Já diga os litros.' })), largar: vi.fn() };
  aprendiz = criarAprendiz({ servidor, memoria, diario, evolucao, aoPensar: pensou, guarda, agora: () => t });
  aprendiz.querEstudar('bomba de alta');
  conversa();
  const tropecos = [{ pedido: 'a', fez: 'b', queria: 'c' }];
  servidor.refletir.mockResolvedValueOnce({ ...NADA, tropecos });
  await aprendiz.pensar();
  expect(evolucao.tropecou).toHaveBeenCalledWith(tropecos);
  expect(evolucao.evoluir).not.toHaveBeenCalled();
  await aprendiz.pensar();
  expect(evolucao.evoluir).toHaveBeenCalledTimes(1);
  expect(pensou).toHaveBeenLastCalledWith('Mudei em mim: Já diga os litros.');
  expect(servidor.estudar).not.toHaveBeenCalled();
  evolucao.pronta.mockReturnValue(false);
  await aprendiz.pensar();
  expect(servidor.estudar).toHaveBeenCalledTimes(1);
});

it('sem fila, estuda por conta própria: um a cada vinte minutos, cinco por dia, sem repetir o que não achou', async () => {
  const temas = () => Array.from({ length: 9 }, (_, i) => ({ tema: `Defeitos comuns modelo${i} motor${i}`, emIngles: 'x' }));
  aprendiz = criarAprendiz({ servidor, memoria, diario, temas, aoPensar: pensou, guarda, agora: () => t });
  servidor.estudar.mockResolvedValue({ achou: false });
  const estudados = () => servidor.estudar.mock.calls.map(([tema]) => /\d/.exec(tema)?.[0] ?? '-').join('');
  expect(await aprendiz.pensar()).toBe(true);
  expect(await aprendiz.pensar()).toBe(false);
  for (let i = 0; i < 20; i++) { t += 20 * 60 * 1000; await aprendiz.pensar(); }
  expect(estudados()).toBe('01234');
  aprendiz.querEstudar('pedido do dono vale mesmo assim');
  expect(await aprendiz.pensar()).toBe(true);
  t += 24 * 3600 * 1000;
  await aprendiz.pensar();
  expect(estudados()).toBe('01234-5');
});

it('placa não vai para a fila de estudo', async () => {
  aprendiz.querEstudar('Por que o carro de placa ABC1D23 treme na marcha lenta?');
  servidor.estudar.mockResolvedValueOnce({ achou: false, texto: '', sites: [] });
  await aprendiz.pensar();
  expect(servidor.estudar.mock.calls[0][0]).toContain('treme na marcha lenta');
  expect(servidor.estudar.mock.calls[0][0]).not.toContain('ABC1D23');
});
