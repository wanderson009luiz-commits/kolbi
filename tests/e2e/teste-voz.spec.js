import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { coletarErros } from './ajuda.js';

const reconhecedorFalso = (texto, erro) => `
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() {
      setTimeout(() => ${erro
        ? `this.onerror && this.onerror({ error: '${erro}' })`
        : `this.onresult && this.onresult({ results: [[{ transcript: '${texto}' }]] })`}, 50);
      setTimeout(() => this.onend && this.onend(), 80);
    }
    stop() {} abort() {}
  };`;

test('pontua a frase pelo reconhecimento do navegador', async ({ page }) => {
  const erros = coletarErros(page);
  await page.addInitScript(reconhecedorFalso('kolbi c 200 2022'));
  await page.goto('/teste-voz/');
  await page.getByTestId('falar').click();
  await expect(page.getByTestId('pontos')).toContainText('2 de 2 termos');
  expect(erros).toEqual([]);
});

test('erro de rede vale vazio e o teste segue', async ({ page }) => {
  await page.addInitScript(reconhecedorFalso('', 'network'));
  await page.goto('/teste-voz/');
  await page.getByTestId('falar').click();
  await expect(page.getByTestId('pontos')).toContainText('0 de 2 termos');
  await page.getByTestId('proxima').click();
  await expect(page.getByTestId('frase-atual')).toContainText('Frase 2 de 20');
});

test('microfone negado mostra a mensagem', async ({ page }) => {
  await page.addInitScript(reconhecedorFalso('', 'not-allowed'));
  await page.goto('/teste-voz/');
  await page.getByTestId('falar').click();
  await expect(page.getByTestId('mensagem')).toContainText('Microfone bloqueado');
});

test('grava com o microfone falso, repete e exporta um resultado só', async ({ page }) => {
  const erros = coletarErros(page);
  await page.goto('/teste-voz/');
  await page.getByRole('button', { name: 'Gravação' }).click();
  for (let vez = 0; vez < 2; vez++) {
    if (vez === 1) {
      await page.getByTestId('repetir').click();
      await expect(page.getByTestId('pontos')).toBeEmpty();
    }
    await page.getByTestId('falar').click();
    await page.waitForTimeout(1000);
    await page.getByTestId('falar').click();
    await expect(page.getByTestId('pontos')).toContainText('Gravado');
  }
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('exportar').click()]);
  const json = JSON.parse(readFileSync(await download.path(), 'utf8'));
  expect(json.resultados).toHaveLength(1);
  expect(json.resultados[0].wavBase64.length).toBeGreaterThan(100);
  expect(erros).toEqual([]);
});

test('mostra embaixo dos pontos o que o celular entendeu', async ({ page }) => {
  const erros = coletarErros(page);
  await page.addInitScript(reconhecedorFalso('kolbi glc 200 2022'));
  await page.goto('/teste-voz/');
  await page.getByTestId('falar').click();
  await expect(page.getByTestId('pontos')).toHaveText('1 de 2 termos - faltou: C 200');
  await expect(page.getByTestId('transcricao')).toHaveText('O celular entendeu: "kolbi glc 200 2022"');
  await page.getByTestId('repetir').click();
  await expect(page.getByTestId('transcricao')).toBeEmpty();
  expect(erros).toEqual([]);
});
