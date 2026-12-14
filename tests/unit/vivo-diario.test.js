import { it, expect, beforeEach } from 'vitest';
import { criarDiario } from '../../src/vivo/diario.js';
import { guardaFalsa } from './vivo-ajuda.js';

const HORA = 60 * 60 * 1000;
let t; let guarda; let d;
const novo = () => criarDiario({ guarda, agora: () => t });
beforeEach(() => { t = new Date(2026, 11, 14, 9, 5).getTime(); guarda = guardaFalsa(); d = novo(); });

it('a conversa nova sabe da anterior, mesmo depois de recarregar', () => {
  d.registrar('Cheguei na GLC', 'Opa, qual o defeito?');
  t += 60000;
  d.registrar('', 'Acabou o tempo do óleo.');
  d = novo();
  expect(d.recente()).toBe('09:05 Ele: Cheguei na GLC\n09:05 Você: Opa, qual o defeito?\n09:06 Você: Acabou o tempo do óleo.');
});

it('só as últimas horas, e só o que cabe', () => {
  d.registrar('coisa velha', '');
  t += 5 * HORA;
  expect(d.recente()).toBe('');
  for (let i = 0; i < 100; i++) { t += 1000; d.registrar(`frase número ${i}`, ''); }
  expect(d.recente(100).length).toBeLessThanOrEqual(110);
  expect(d.recente(100)).toContain('frase número 99');
  expect(d.recente(100)).not.toContain('frase número 1\n');
});

it('pensa em cada conversa uma vez só', () => {
  expect(d.porPensar()).toBeNull();
  d.registrar('A bomba de alta deu falha', 'E a proveta?');
  d.registrar('Deu 60', '');
  const p = d.porPensar();
  expect(p.texto).toBe('DONO: A bomba de alta deu falha\nKOLBI: E a proveta?\nDONO: Deu 60');
  expect(p.doDono).toBe('A bomba de alta deu falha. Deu 60');
  d.registrar('Mais uma coisa', ''); // falou enquanto ele pensava
  d.pensado(p.ate);
  expect(d.porPensar().texto).toBe('DONO: Mais uma coisa');
  expect(novo().porPensar().texto).toBe('DONO: Mais uma coisa');
});

it('vazio não entra, o relógio pode voltar e guardado estragado não derruba', () => {
  d.registrar('', ' ');
  expect(d.porPensar()).toBeNull();
  d.registrar('um', '');
  const { ate } = d.porPensar();
  d.pensado(ate);
  t -= HORA;
  d.registrar('dois', '');
  expect(d.porPensar().texto).toBe('DONO: dois');
  for (const v of ['{', 'null', '{"linhas":7}', '{"linhas":[null,{"t":1}]}']) { guarda.setItem('kolbi.conversa', v); expect(novo().porPensar(), v).toBeNull(); }
});

it('não cresce sem fim', () => {
  for (let i = 0; i < 500; i++) d.registrar(`x${i} ${'y'.repeat(900)}`, '');
  expect(JSON.parse(guarda.getItem('kolbi.conversa')).linhas).toHaveLength(160);
  expect(d.porPensar().texto.length).toBeLessThan(160 * 520);
});
