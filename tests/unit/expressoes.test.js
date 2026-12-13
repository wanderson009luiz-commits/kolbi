import { it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { EXPRESSOES, NOMES_EXPRESSOES, CORES } from '../../src/olhos/expressoes.js';

it('tem exatamente as 11 expressões aprovadas', () => {
  expect(NOMES_EXPRESSOES).toEqual(['neutro', 'curioso', 'feliz', 'susto', 'parafusadeira', 'entendi', 'sono', 'conta-giros', 'ouvindo', 'pensando', 'falando']);
  expect(Object.keys(EXPRESSOES).sort()).toEqual([...NOMES_EXPRESSOES].sort());
});
it('nenhuma cor usa o azul; só o susto tem clarão', () => {
  for (const n of NOMES_EXPRESSOES) expect(EXPRESSOES[n].cor.slice(5, 7).toUpperCase()).toBe('00');
  expect(EXPRESSOES.susto.flash).toEqual({ cor: CORES.clarao, ms: 120 });
  for (const n of NOMES_EXPRESSOES.filter((n) => n !== 'susto')) expect(EXPRESSOES[n].flash).toBe(null);
});
it('olhos cabem na tela e o neutro ocupa 60% da altura', () => {
  for (const n of NOMES_EXPRESSOES) for (const lado of ['esquerdo', 'direito']) expect(EXPRESSOES[n][lado].altura).toBeLessThanOrEqual(0.75);
  expect(EXPRESSOES.neutro.esquerdo.altura).toBe(0.6);
});
it('o motor de olhos só importa da própria pasta', () => {
  for (const f of readdirSync('src/olhos')) {
    const codigo = readFileSync(`src/olhos/${f}`, 'utf8');
    for (const m of codigo.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) expect(m[1].startsWith('./')).toBe(true);
  }
});
it('ouvindo mostra o microfone', () => { expect(EXPRESSOES.ouvindo.icone).toBe('microfone'); });
