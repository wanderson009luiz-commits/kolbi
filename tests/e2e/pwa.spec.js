import { test, expect } from '@playwright/test';
import { coletarErros } from './ajuda.js';
import { VERSAO } from '../../src/versao.js';

test('manifest de tela cheia e paisagem', async ({ request }) => {
  const m = await (await request.get('/manifest.webmanifest')).json();
  expect(m).toMatchObject({ id: './', start_url: './', scope: './', display: 'fullscreen', orientation: 'landscape', background_color: '#000000' });
  expect(m.icons.map((i) => i.sizes)).toEqual(['192x192', '512x512', '512x512']);
});

test('abre sem internet depois da primeira visita', async ({ page, context }) => {
  const erros = coletarErros(page);
  await page.goto('/?parado=1');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-expressao', 'sono');
  expect(erros).toEqual([]);
});

test('versão nova apaga o cache antigo e arquivo fora do cache vem da rede', async ({ page }) => {
  await page.goto('/?parado=1');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    await caches.open('kolbi-antigo');
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
  });
  await page.reload(); // registra de novo: install + activate
  const nomes = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    await new Promise((ok) => { const t = setInterval(async () => { if ((await caches.keys()).every((n) => n !== 'kolbi-antigo')) { clearInterval(t); ok(); } }, 50); });
    return caches.keys();
  });
  expect(nomes).toEqual([`kolbi-${VERSAO}`]);
  const status = await page.evaluate(async () => (await fetch('./teste-voz/index.html')).status);
  expect(status).toBe(200);
});

test('a ativação mexe só nos caches do Kolbi: o de outro app sobrevive e o kolbi velho some', async ({ page }) => {
  await page.goto('/?parado=1');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    await caches.open('outro-app-1');
    await caches.open('kolbi-0.0.1');
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
  });
  await page.reload();
  const nomes = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    await new Promise((ok) => { const t = setInterval(async () => { if (!(await caches.keys()).includes('kolbi-0.0.1')) { clearInterval(t); ok(); } }, 50); });
    return (await caches.keys()).sort();
  });
  expect(nomes).toEqual(['outro-app-1', `kolbi-${VERSAO}`].sort());
});

/** Conta quantas vezes a página carregou (o init script roda a cada documento novo). */
const contarCargas = (page) => page.addInitScript(() => {
  sessionStorage.setItem('cargas', String(Number(sessionStorage.getItem('cargas') ?? 0) + 1));
});
const cargas = (page) => page.evaluate(() => Number(sessionStorage.getItem('cargas')));

async function trocarDeServiceWorker(page, cacheAntigo) {
  await page.goto('/?parado=1');
  await page.evaluate(async (antigo) => {
    await navigator.serviceWorker.ready;
    if (antigo) await caches.open(antigo);
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
  }, cacheAntigo);
  await page.reload(); // registra de novo: install + activate
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
}

test('com o cache kolbi-0.1.0 no aparelho, a ativação recarrega a página uma vez (a 0.1.0 não tem recarga própria)', async ({ page }) => {
  await contarCargas(page);
  await trocarDeServiceWorker(page, 'kolbi-0.1.0');
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).includes('kolbi-0.1.0'))).toBe(false);
  await expect.poll(() => cargas(page)).toBe(3); // abrir, recarregar, recarga do service worker
  await page.waitForTimeout(1500);
  expect(await cargas(page)).toBe(3);
});

test('sem o cache kolbi-0.1.0 a ativação não recarrega a página', async ({ page }) => {
  await contarCargas(page);
  await trocarDeServiceWorker(page, 'kolbi-0.0.1');
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).includes('kolbi-0.0.1'))).toBe(false);
  await page.waitForTimeout(1500);
  expect(await cargas(page)).toBe(2);
});
