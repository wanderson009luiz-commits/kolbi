import { it, expect } from 'vitest';
import { avaliar } from '../../teste-voz/avaliar.js';
import { codificarWav, paraBase64 } from '../../teste-voz/wav.js';

const wav = paraBase64(codificarWav(new Float32Array(160), 16000));
const exportado = { versao: 1, resultados: [
  { id: 'f13', termos: [['feito']], modo: 'navegador', mic: 'a54', transcricao: 'feito', wavBase64: null },
  { id: 'f12', termos: [['próximo'], ['passo']], modo: 'navegador', mic: 'a54', transcricao: 'próximo', wavBase64: null },
  { id: 'f13', termos: [['feito']], modo: 'gravacao', mic: 'a54', transcricao: null, wavBase64: wav },
] };

it('resume navegador e Whisper por microfone e decide', async () => {
  const r = await avaliar(exportado, async () => 'feito');
  expect(r.porMic.a54.navegador).toEqual({ taxaTermos: 2 / 3, frasesPerfeitas: 1, totalFrases: 2 });
  expect(r.porMic.a54.whisper).toEqual({ taxaTermos: 1, frasesPerfeitas: 1, totalFrases: 1 });
  expect(r.porMic.lapela).toEqual({ navegador: null, whisper: null });
  expect(r.decisao).toBe('a54-nuvem');
});

it('devolve o que foi entendido em cada frase, com os pontos', async () => {
  const r = await avaliar(exportado, async () => 'efeito');
  expect(r.frases).toEqual([
    { mic: 'a54', modo: 'navegador', id: 'f13', transcricao: 'feito', acertos: 1, total: 1, perdidos: [] },
    { mic: 'a54', modo: 'navegador', id: 'f12', transcricao: 'próximo', acertos: 1, total: 2, perdidos: ['passo'] },
    { mic: 'a54', modo: 'whisper', id: 'f13', transcricao: 'efeito', acertos: 0, total: 1, perdidos: ['feito'] },
  ]);
});
