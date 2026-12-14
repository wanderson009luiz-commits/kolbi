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

test('o ouvido do nome é guardado no primeiro uso e atravessa a troca de versão', async ({ page }) => {
  const arquivo = './src/nome/sherpa-onnx-kws.js';
  await page.goto('/?parado=1');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  expect(await page.evaluate(async (a) => (await fetch(a)).status, arquivo)).toBe(200);
  expect(await page.evaluate(() => caches.keys())).toContain('kolbi-ouvido-1');
  await page.evaluate(async () => {
    await caches.open('kolbi-0.0.1');
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
  });
  await page.reload();
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).sort())).toEqual([`kolbi-${VERSAO}`, 'kolbi-ouvido-1'].sort());
  await page.context().setOffline(true);
  expect(await page.evaluate(async (a) => (await fetch(a)).status, arquivo)).toBe(200);
});
