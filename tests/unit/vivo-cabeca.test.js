import { it, expect, vi, beforeEach } from 'vitest';
import { criarCabeca } from '../../src/vivo/cabeca.js';
import { paraBase64 } from '../../src/vivo/pcm.js';

let mandados; let cabeca; let prazos;
beforeEach(() => {
  mandados = [];
  prazos = [];
  cabeca = criarCabeca({
    nativo: { cabeca: (t) => { mandados.push(JSON.parse(t)); } },
    relogio: { setTimeout: (f) => prazos.push(f), clearTimeout: (n) => { prazos[n - 1] = null; } },
  });
});
const ultimo = () => mandados.at(-1);

it('fora do app, ou no app antigo, não existe', () => {
  expect(criarCabeca({ nativo: undefined })).toBeNull();
  expect(criarCabeca({ nativo: { lanterna() {} } })).toBeNull();
});

it('só diz que tem depois que o celular confirma', () => {
  expect(ultimo()).toEqual({ fazer: 'situacao' });
  expect(cabeca.tem()).toBe(false);
  cabeca.receber({ situacao: { tem: false, baixando: 40 } });
  expect(cabeca.tem()).toBe(false);
  expect(cabeca.situacao()).toEqual({ tem: false, baixando: 40 });
  cabeca.receber({ situacao: { tem: true } });
  expect(cabeca.tem()).toBe(true);
});

it('ouve, pensa aos pedaços e fala aos pedaços', async () => {
  const ouvindo = cabeca.ouvir(Int16Array.of(1, -2, 3));
  expect(ultimo()).toEqual({ fazer: 'ouvir', id: 1, som: paraBase64(Int16Array.of(1, -2, 3)) });
  cabeca.receber({ id: 1, fim: true, texto: 'oi' });
  expect(await ouvindo).toBe('oi');

  const pedacos = [];
  const pensando = cabeca.pensar({ sistema: 's', pergunta: 'p' }, (t) => pedacos.push(t));
  expect(ultimo()).toMatchObject({ fazer: 'pensar', sistema: 's', pergunta: 'p' });
  cabeca.receber({ id: 2, pedaco: 'Opa' });
  cabeca.receber({ id: 2, pedaco: ', tudo' });
  cabeca.receber({ id: 2, fim: true });
  await pensando;
  expect(pedacos).toEqual(['Opa', ', tudo']);

  const sons = [];
  const falando = cabeca.falar('oi', (som, taxa) => sons.push([...som, taxa]));
  cabeca.receber({ id: 3, som: paraBase64(Int16Array.of(7, 8)), taxa: 24000 });
  cabeca.receber({ id: 3, fim: true });
  await falando;
  expect(sons).toEqual([[7, 8, 24000]]);
});

it('erro e demora não deixam ninguém esperando', async () => {
  const a = cabeca.ouvir(new Int16Array(1));
  cabeca.receber({ id: 1, erro: 'caiu' });
  await expect(a).rejects.toThrow('caiu');
  const b = cabeca.acordar();
  prazos.at(-1)();
  await expect(b).rejects.toThrow('demorou');
  expect(() => cabeca.receber({ id: 2, fim: true })).not.toThrow(); // chegou tarde
});

it('a cabeça caiu: larga tudo na hora, e volta quando ela voltar', async () => {
  cabeca.receber({ situacao: { tem: true } });
  const ouvindo = cabeca.ouvir(new Int16Array(1));
  cabeca.receber({ caiu: true, situacao: { tem: false } });
  await expect(ouvindo).rejects.toThrow('caiu');
  expect(cabeca.tem()).toBe(false);
  cabeca.receber({ situacao: { tem: true } });
  expect(cabeca.tem()).toBe(true);
});

it('calar larga o pensamento e a fala, não o que ele está ouvindo', async () => {
  const ouvindo = cabeca.ouvir(new Int16Array(1));
  const pensando = cabeca.pensar({ sistema: '', pergunta: '' }, vi.fn());
  const falando = cabeca.falar('a', vi.fn());
  cabeca.calar();
  expect(ultimo()).toEqual({ fazer: 'calar' });
  await expect(pensando).rejects.toThrow('calado');
  await expect(falando).rejects.toThrow('calado');
  cabeca.receber({ id: 1, fim: true, texto: 'continua' });
  expect(await ouvindo).toBe('continua');
});

it('frase curta é feita uma vez só: a segunda sai da memória; comprida é feita sempre', async () => {
  const som = paraBase64(Int16Array.of(5, 6));
  const dizer = async (texto) => { const ouviu = []; const antes = mandados.length; const r = cabeca.falar(texto, (s, taxa) => ouviu.push([...s], taxa)); if (mandados.length > antes) { cabeca.receber({ id: ultimo().id, som, taxa: 44100 }); cabeca.receber({ id: ultimo().id, fim: true }); } await r; return [ouviu, mandados.length - antes]; };
  expect(await dizer('Opa!')).toEqual([[[5, 6], 44100], 1]);
  expect(await dizer('Opa!')).toEqual([[[5, 6], 44100], 0]);
  const comprida = 'Barulho seco em buraco costuma ser bieleta ou bucha.';
  expect([(await dizer(comprida))[1], (await dizer(comprida))[1]]).toEqual([1, 1]);
});

it('acordou à toa: já faz as frases de sempre; falaram com ele no meio: para', async () => {
  cabeca = criarCabeca({ nativo: { cabeca: (t) => { mandados.push(JSON.parse(t)); } }, frases: ['Opa!', 'Fala!', 'Peraí.'], relogio: { setTimeout: () => 0, clearTimeout: () => {} } });
  const respirar = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
  const acordando = cabeca.acordar();
  cabeca.receber({ id: ultimo().id, fim: true });
  await acordando; await respirar();
  expect(ultimo()).toMatchObject({ fazer: 'falar', texto: 'Opa!' });
  const primeira = ultimo().id;
  cabeca.receber({ id: primeira, fim: true }); await respirar();
  expect(ultimo()).toMatchObject({ fazer: 'falar', texto: 'Fala!' });
  const segunda = ultimo().id;
  cabeca.ouvir(Int16Array.of(1));
  cabeca.receber({ id: segunda, fim: true }); await respirar();
  expect(mandados.filter((m) => m.texto === 'Peraí.')).toEqual([]);
});
