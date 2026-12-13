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
  await expect(page.getByTestId('mensagem')).toHaveText('Sem internet: toque Repetir.');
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
    await expect(page.getByTestId('falar')).toHaveText('Parar', { timeout: 15000 });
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

// Guarda os microfones e os AudioContext abertos, para conferir que a gravação solta tudo.
const vigiarAudio = () => {
  window.__fluxos = [];
  window.__contextos = [];
  const pedir = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => { const f = await pedir(c); window.__fluxos.push(f); return f; };
  const Original = window.AudioContext;
  window.AudioContext = class extends Original {
    constructor(...a) { super(...a); window.__contextos.push(this); }
  };
};
const tudoSolto = () => window.__fluxos.length > 0
  && window.__fluxos.every((f) => f.getTracks().every((t) => t.readyState === 'ended'))
  && window.__contextos.length > 0 && window.__contextos.every((c) => c.state === 'closed');

test('gravação que falha ao terminar mostra o erro, solta o microfone e não trava', async ({ page }) => {
  const erros = coletarErros(page);
  await page.addInitScript(vigiarAudio);
  await page.addInitScript(() => { AudioNode.prototype.disconnect = () => { throw new Error('falha ao desligar'); }; });
  await page.goto('/teste-voz/');
  await page.getByRole('button', { name: 'Gravação' }).click();
  const falar = page.getByTestId('falar');
  await falar.click();
  await expect(falar).toHaveText('Parar', { timeout: 15000 });
  await falar.click();
  await expect(page.getByTestId('mensagem')).toHaveText('Não deu para gravar. Tente de novo.');
  await expect(falar).toHaveText('Gravar');
  await expect(falar).toBeEnabled();
  await expect.poll(() => page.evaluate(tudoSolto)).toBe(true);
  expect(erros).toEqual([]);
});

test('gravação que falha ao começar solta o microfone e fecha o áudio', async ({ page }) => {
  const erros = coletarErros(page);
  await page.addInitScript(vigiarAudio);
  await page.addInitScript(() => { window.AudioWorkletNode = class { constructor() { throw new Error('falha ao montar'); } }; });
  await page.goto('/teste-voz/');
  await page.getByRole('button', { name: 'Gravação' }).click();
  await page.getByTestId('falar').click();
  await expect(page.getByTestId('mensagem')).toHaveText('Não deu para gravar. Tente de novo.', { timeout: 15000 });
  await expect.poll(() => page.evaluate(tudoSolto)).toBe(true);
  expect(erros).toEqual([]);
});

test('depois da frase 20 aparece o resumo, com modelo e número errados contados como erro', async ({ page }) => {
  const erros = coletarErros(page);
  // Repete cada frase como está escrita, menos duas: ouve "GLC 200" no lugar de "C 200" e "52" no lugar de "5,2".
  await page.addInitScript(() => {
    window.SpeechRecognition = window.webkitSpeechRecognition = class {
      start() {
        const ouvido = document.getElementById('texto').textContent.replace('C 200', 'GLC 200').replace('5,2', '52');
        setTimeout(() => this.onresult && this.onresult({ results: [[{ transcript: ouvido }]] }), 20);
        setTimeout(() => this.onend && this.onend(), 40);
      }
      stop() {} abort() {}
    };
  });
  await page.goto('/teste-voz/');
  for (let n = 1; n <= 20; n++) {
    await expect(page.getByTestId('frase-atual')).toContainText(`Frase ${n} de 20`);
    await page.getByTestId('falar').click();
    await expect(page.getByTestId('pontos')).toContainText('termos');
    await page.getByTestId('proxima').click();
  }
  await expect(page.getByTestId('resumo')).toBeVisible();
  await expect(page.getByTestId('resumo')).toHaveText('Navegador, microfone do A54: 95% dos termos certos, 18 de 20 frases perfeitas.');
  expect(erros).toEqual([]);
});

test('um toque logo depois do fim da gravação não começa outra por cima (corte dos 6 s)', async ({ page }) => {
  const erros = coletarErros(page);
  await page.goto('/teste-voz/');
  await page.getByRole('button', { name: 'Gravação' }).click();
  const falar = page.getByTestId('falar');
  await falar.click();
  await expect(falar).toHaveText('Parar', { timeout: 15000 });
  // Toca em "Parar" e, no instante em que o botão volta a "Gravar", toca de novo:
  // é o dedo que chega em "Parar" junto com o corte dos 6 s.
  await page.evaluate(() => new Promise((resolve) => {
    const botao = document.querySelector('[data-teste="falar"]');
    new MutationObserver((_, observador) => {
      if (botao.textContent !== 'Gravar') return;
      observador.disconnect();
      botao.click();
      resolve();
    }).observe(botao, { childList: true });
    botao.click();
  }));
  await page.waitForTimeout(600);
  expect(await falar.evaluate((b) => [b.textContent, b.disabled])).toEqual(['Gravar', false]);
  await expect(page.getByTestId('pontos')).toContainText('Gravado');
  // Passada a pausa, o botão volta a gravar.
  await falar.click();
  await expect(falar).toHaveText('Parar', { timeout: 15000 });
  await falar.click();
  await expect(falar).toHaveText('Gravar');
  expect(erros).toEqual([]);
});
