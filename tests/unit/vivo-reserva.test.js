import { it, expect, vi, beforeEach } from 'vitest';
import { criarReserva } from '../../src/vivo/reserva.js';

let t; let servidor; let cabeca; let tem; let conectado; let aoCair; let aoVoltar; let prazos; let r;
beforeEach(() => {
  t = 1000; tem = true; conectado = true; prazos = [];
  servidor = { passe: vi.fn(async () => ({ passe: 'p', modelo: 'gemini' })), encherBolso: vi.fn(async () => ({})) };
  cabeca = { tem: () => tem, acordar: vi.fn(async () => {}), dormir: vi.fn() };
  aoCair = vi.fn(); aoVoltar = vi.fn();
  r = criarReserva({ servidor, cabeca, conectado: () => conectado, aoCair, aoVoltar, agora: () => t, relogio: { setTimeout: (f, ms) => prazos.push({ f, ms }), clearTimeout: (n) => { if (n) prazos[n - 1].f = () => {}; } } });
});

it('com internet, sempre a internet', async () => {
  expect(await r.passe()).toEqual({ passe: 'p', modelo: 'gemini' });
});

it('sem internet responde do celular, sem nem tentar o servidor', async () => {
  conectado = false;
  expect(await r.passe()).toMatchObject({ local: true });
  expect(servidor.encherBolso).not.toHaveBeenCalled();
});

it.each(['sem-internet', 'teto-do-dia', 'servidor'])('servidor falhou (%s): o celular responde, e um minuto depois tenta de novo', async (motivo) => {
  servidor.encherBolso.mockRejectedValueOnce(new Error(motivo));
  expect(await r.passe()).toMatchObject({ local: true });
  expect(await r.passe()).toMatchObject({ local: true });
  expect(servidor.encherBolso).toHaveBeenCalledTimes(1);
  t += 60001;
  expect(await r.passe()).toMatchObject({ modelo: 'gemini' });
});

it('servidor mudo: em seis segundos o celular assume', async () => {
  servidor.encherBolso.mockReturnValue(new Promise(() => {}));
  const passe = r.passe();
  expect(prazos.at(-1).ms).toBe(6000);
  prazos.at(-1).f();
  expect(await passe).toMatchObject({ local: true });
});

it('aparelho sem aprovação não ganha a cabeça de reserva', async () => {
  servidor.encherBolso.mockRejectedValue(new Error('revogado'));
  await expect(r.passe()).rejects.toThrow('revogado');
});

it('celular sem a cabeça: tudo como antes', async () => {
  tem = false;
  servidor.passe.mockRejectedValue(new Error('sem-internet'));
  await expect(r.passe()).rejects.toThrow('sem-internet');
  expect(r.caiu()).toBe(false);
});

it('a linha não abriu: uma vez só, passa para o celular', async () => {
  expect(r.caiu()).toBe(true);
  expect(await r.passe()).toMatchObject({ local: true });
  expect(r.caiu()).toBe(false); // já era a do celular
});

it('a rede cai e volta: acorda na hora, devolve na hora e descansa depois', async () => {
  r.rede(true);
  expect(aoVoltar).not.toHaveBeenCalled();
  r.rede(false);
  expect(cabeca.acordar).toHaveBeenCalledTimes(1);
  expect(aoCair).toHaveBeenCalledTimes(1);
  expect(await r.passe()).toMatchObject({ local: true });
  r.rede(false);
  expect(aoCair).toHaveBeenCalledTimes(1);
  r.rede(true);
  expect(aoVoltar).toHaveBeenCalledTimes(1);
  expect(await r.passe()).toMatchObject({ modelo: 'gemini' });
  expect(cabeca.dormir).not.toHaveBeenCalled();
  prazos.filter((p) => p.ms > 60000).at(-1).f();
  expect(cabeca.dormir).toHaveBeenCalledTimes(1);
});

it('ligado já sem internet: acorda assim que a cabeça fica pronta', () => {
  tem = false;
  r.rede(false);
  expect(cabeca.acordar).not.toHaveBeenCalled();
  tem = true;
  r.chegou();
  expect(cabeca.acordar).toHaveBeenCalledTimes(1);
});

it('servidor lento: o celular começa e, quando o passe chega, a internet assume', async () => {
  let chegar;
  servidor.encherBolso.mockReturnValueOnce(new Promise((ok) => { chegar = ok; }));
  const passe = r.passe();
  prazos.at(-1).f();
  expect(await passe).toMatchObject({ local: true });
  expect(aoVoltar).not.toHaveBeenCalled();
  chegar({});
  await Promise.resolve(); await Promise.resolve();
  expect(aoVoltar).toHaveBeenCalledTimes(1);
  expect(await r.passe()).toMatchObject({ modelo: 'gemini' });
});

it('servidor recusou: não fica indo e voltando', async () => {
  servidor.encherBolso.mockRejectedValueOnce(new Error('servidor'));
  await r.passe();
  await Promise.resolve(); await Promise.resolve();
  expect(aoVoltar).not.toHaveBeenCalled();
});
