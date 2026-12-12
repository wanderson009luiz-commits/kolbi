import { it, expect } from 'vitest';
import { manterTelaLigada, acordar } from '../../src/tela/acordar.js';

const esperar = () => new Promise((r) => setTimeout(r, 0));
const docFalso = () => {
  const ouvintes = {};
  return {
    visibilityState: 'visible', fullscreenElement: null,
    addEventListener: (n, f) => { ouvintes[n] = f; },
    disparar: (n) => ouvintes[n](),
    documentElement: { requestFullscreen: async () => {} },
  };
};
const navFalso = () => {
  const n = { pedidos: 0, soltar: null };
  n.wakeLock = { request: async () => {
    n.pedidos++;
    return { released: false, addEventListener: (ev, f) => { if (ev === 'release') n.soltar = f; } };
  } };
  return n;
};

it('pede ao criar e pede de novo quando volta a ficar visível', async () => {
  const nav = navFalso(); const doc = docFalso();
  const t = manterTelaLigada({ doc, nav });
  await esperar();
  expect(nav.pedidos).toBe(1);
  expect(t.ativo()).toBe(true);
  nav.soltar();
  expect(t.ativo()).toBe(false);
  doc.disparar('visibilitychange');
  await esperar();
  expect(nav.pedidos).toBe(2);
  expect(t.ativo()).toBe(true);
});

it('negado ou sem suporte não quebra', async () => {
  const negado = manterTelaLigada({ doc: docFalso(), nav: { wakeLock: { request: async () => { throw new Error('NotAllowedError'); } } } });
  expect(await negado.pedir()).toBe(false);
  expect(negado.ativo()).toBe(false);
  expect(await manterTelaLigada({ doc: docFalso(), nav: {} }).pedir()).toBe(false);
});

it('acordar diz o que conseguiu', async () => {
  const tela = { orientation: { lock: async () => { throw new Error('não suportado'); } } };
  const telaLigada = { ativo: () => true, pedir: async () => true };
  expect(await acordar({ doc: docFalso(), tela, telaLigada })).toEqual({ telaCheia: true, orientacao: false, telaLigada: true });
});

it('acordar: tela cheia recusada, paisagem ok, tela ligada pedida de novo', async () => {
  const doc = docFalso();
  doc.documentElement.requestFullscreen = async () => { throw new Error('recusado'); };
  const tela = { orientation: { lock: async () => {} } };
  let pedidos = 0;
  const telaLigada = { ativo: () => false, pedir: async () => { pedidos++; return true; } };
  expect(await acordar({ doc, tela, telaLigada })).toEqual({ telaCheia: false, orientacao: true, telaLigada: true });
  expect(pedidos).toBe(1);
});

it('acordar: já em tela cheia não pede de novo; sem orientation não quebra', async () => {
  const doc = docFalso();
  doc.fullscreenElement = {};
  doc.documentElement.requestFullscreen = async () => { throw new Error('não devia chamar'); };
  const telaLigada = { ativo: () => true, pedir: async () => true };
  expect(await acordar({ doc, tela: {}, telaLigada })).toEqual({ telaCheia: true, orientacao: false, telaLigada: true });
});
