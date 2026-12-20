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
