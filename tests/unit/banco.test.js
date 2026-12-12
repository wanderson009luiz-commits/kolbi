import { it, expect } from 'vitest';
import { montarExport } from '../../teste-voz/banco.js';
import { codificarWav } from '../../teste-voz/wav.js';

it('troca o wav por base64 e marca a versão', () => {
  const e = montarExport([{ id: 'f13', texto: 'Feito', termos: [['feito']], modo: 'gravacao', mic: 'a54', micRotulo: 'Padrão',
    transcricao: null, wav: codificarWav(new Float32Array(16), 16000), quando: '2026-12-13T10:00:00.000Z' }]);
  expect(e.versao).toBe(1);
  expect(e.resultados[0]).not.toHaveProperty('wav');
  expect(typeof e.resultados[0].wavBase64).toBe('string');
  expect(e.resultados[0].id).toBe('f13');
});
