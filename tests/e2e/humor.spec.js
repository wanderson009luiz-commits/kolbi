import { test, expect } from '@playwright/test';
import { coletarErros } from './ajuda.js';

test('acordado, fica feliz e volta ao neutro', async ({ page }) => {
  const erros = coletarErros(page);
  await page.goto('/?parado=1');
  await page.getByTestId('acordar').click();
  await expect(page.locator('body')).toHaveAttribute('data-expressao', 'feliz');
  await expect(page.locator('body')).toHaveAttribute('data-expressao', 'neutro', { timeout: 5000 });
  expect(erros).toEqual([]);
});

test('com ?expressao a expressão fica fixa', async ({ page }) => {
  const erros = coletarErros(page);
  await page.goto('/?expressao=susto&parado=1');
  await page.getByTestId('acordar').click();
  await page.waitForTimeout(2000);
  await expect(page.locator('body')).toHaveAttribute('data-expressao', 'susto');
  expect(erros).toEqual([]);
});
