import { test, expect } from '@playwright/test';
import { coletarErros, instalarVoz, segurarFala, soltarFala } from './ajuda.js';

test('acordado: feliz enquanto cumprimenta, ouvindo, e neutro quando ninguém fala', async ({ page }) => {
  const erros = coletarErros(page);
  await page.clock.install();
  await instalarVoz(page);
  await page.goto('/?parado=1');
  await segurarFala(page);
  await page.getByTestId('acordar').click();
  await expect(page.locator('body')).toHaveAttribute('data-expressao', 'feliz');
  await page.clock.runFor(3000); // feliz (2,5 s) não volta sozinho ao neutro no meio da saudação
  await expect(page.locator('body')).toHaveAttribute('data-expressao', 'feliz');
  await soltarFala(page);
  await expect(page.locator('body')).toHaveAttribute('data-expressao', 'ouvindo');
  await page.clock.runFor(13000); // ninguém falou: o microfone fecha sozinho
  await expect(page.locator('body')).toHaveAttribute('data-expressao', 'neutro');
  await expect(page.getByTestId('legenda')).toHaveText('Toque em mim para falar.');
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
