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
