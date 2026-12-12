import { describe, it, expect } from 'vitest';
import { reamostrar, codificarWav, decodificarWav, paraBase64, deBase64 } from '../../teste-voz/wav.js';

describe('wav', () => {
  it('reamostra 48 kHz para 16 kHz', () => {
    const r = reamostrar(new Float32Array(480).fill(0.5), 48000, 16000);
    expect(r.length).toBe(160);
    expect(r.every((v) => Math.abs(v - 0.5) < 1e-6)).toBe(true);
  });
  it('codifica WAV PCM 16 bits mono', () => {
    const buf = codificarWav(new Float32Array([0, 1, -1, 2]), 16000);
    const v = new DataView(buf);
    const txt = (o) => String.fromCharCode(...new Uint8Array(buf, o, 4));
    expect(buf.byteLength).toBe(52);
    expect(txt(0)).toBe('RIFF');
    expect(txt(8)).toBe('WAVE');
    expect(v.getUint16(20, true)).toBe(1);
    expect(v.getUint16(22, true)).toBe(1);
    expect(v.getUint32(24, true)).toBe(16000);
    expect(v.getUint16(34, true)).toBe(16);
    expect(txt(36)).toBe('data');
    expect(v.getUint32(40, true)).toBe(8);
    expect([44, 46, 48, 50].map((o) => v.getInt16(o, true))).toEqual([0, 32767, -32767, 32767]);
  });
  it('ida e volta por WAV e base64, mesmo com 6 s de áudio', () => {
    const longo = new Float32Array(16000 * 6).map((_, i) => Math.sin(i / 10) * 0.5);
    const { taxa, amostras } = decodificarWav(deBase64(paraBase64(codificarWav(longo, 16000))));
    expect(taxa).toBe(16000);
    expect(amostras.length).toBe(longo.length);
    expect(Math.abs(amostras[1234] - longo[1234])).toBeLessThan(1e-3);
  });
});

describe('reamostrar sem dobrar o que passa de 8 kHz', () => {
  const tom = (freq, taxa, segundos, amplitude) =>
    Float32Array.from({ length: Math.round(taxa * segundos) }, (_, i) => amplitude * Math.sin((2 * Math.PI * freq * i) / taxa));
  // Longe das pontas: ali o filtro repete a primeira e a última amostra.
  const meio = (a) => a.subarray(Math.floor(a.length * 0.1), Math.floor(a.length * 0.9));
  const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);

  for (const taxa of [48000, 44100]) {
    it(`um tom de 10 kHz a ${taxa} Hz some na saída de 16 kHz`, () => {
      expect(rms(meio(reamostrar(tom(10000, taxa, 0.5, 1), taxa, 16000)))).toBeLessThan(0.01);
    });
    it(`um tom de 1 kHz a ${taxa} Hz continua igual na saída de 16 kHz`, () => {
      const saida = meio(reamostrar(tom(1000, taxa, 0.5, 0.5), taxa, 16000));
      const esperado = meio(tom(1000, 16000, 0.5, 0.5));
      expect(saida.length).toBe(esperado.length);
      expect(Math.max(...saida.map((v, i) => Math.abs(v - esperado[i])))).toBeLessThan(0.01);
    });
  }
  it('áudio que já está em 16 kHz passa sem mudar', () => {
    const entrada = tom(1000, 16000, 0.1, 0.5);
    expect(reamostrar(entrada, 16000, 16000)).toEqual(entrada);
  });
});
