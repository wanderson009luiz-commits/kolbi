import { test, expect } from '@playwright/test';
import { coletarErros, instalarVoz } from './ajuda.js';

test('abre dormindo, já pede a tela ligada e acorda com um toque', async ({ page }) => {
  const erros = coletarErros(page);
  await instalarVoz(page);
  await page.addInitScript(() => {
    window.__pedidos = 0;
    Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { window.__pedidos++; return { released: false, addEventListener() {} }; } } });
  });
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-expressao', 'sono');
  await expect.poll(() => page.evaluate(() => window.__pedidos)).toBe(1);
  await page.getByTestId('acordar').click();
  await expect(page.getByTestId('acordar')).toBeHidden();
  await expect(page.locator('body')).toHaveAttribute('data-acordado', '1');
  expect(await page.evaluate(() => window.__pedidos)).toBe(1);
  expect(erros).toEqual([]);
});

test('tela ligada negada: acorda igual e sem erro no console', async ({ page }) => {
  const erros = coletarErros(page);
  await instalarVoz(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { throw new DOMException('negado', 'NotAllowedError'); } } });
  });
  await page.goto('/');
  await page.getByTestId('acordar').click();
  await expect(page.locator('body')).toHaveAttribute('data-acordado', '1');
  expect(erros).toEqual([]);
});
