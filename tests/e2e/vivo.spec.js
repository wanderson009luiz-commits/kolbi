// Conversa ao vivo na tela: servidor e IA de mentira, navegador de verdade, microfone falso do Chromium.
import { test, expect } from '@playwright/test';

const FUNCAO = 'https://vldiylyynkgprpfxyyej.supabase.co/functions/v1/kolbi-ia';
const IA = /generativelanguage\.googleapis\.com/;

async function preparar(page, { aprovado = true, convite = false } = {}) {
  const ia = { linhas: [], recebidas: [], pedidos: [], mandar: null };
  if (aprovado) await page.addInitScript(() => { localStorage.setItem('kolbi.aprovado', '1'); localStorage.setItem('kolbi.segredo', 's'.repeat(43)); });
  await page.route(FUNCAO, async (rota) => {
    const pedido = rota.request().postDataJSON() ?? {};
    ia.pedidos.push(pedido);
    const corpo = {
      passe: { passe: 'auth_tokens/falso', modelo: 'gemini-4-live', comecarAte: Date.now() + 28 * 60000, vale: Date.now() + 30 * 60000 },
      memoria: { memoria: [], ate: new Date().toISOString() },
      parear: convite ? { estado: 'aprovado' } : { estado: 'esperando', codigo: '123456' },
    }[pedido.acao];
    await rota.fulfill({ json: corpo, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } });
  });
  await page.routeWebSocket(IA, (ws) => {
    ia.mandar = (m) => ws.send(JSON.stringify(m));
    ws.onMessage((t) => {
      const m = JSON.parse(t);
      ia.recebidas.push(m);
      if (m.setup) { ia.linhas.push(m.setup); ia.mandar({ setupComplete: {} }); }
    });
  });
  return ia;
}
const estado = (page) => page.evaluate(() => document.body.dataset.vivo);

test('aprovado e com microfone liberado: acorda sozinho, sem nenhum toque, e fica atento', async ({ page, context }) => {
  await context.grantPermissions(['microphone']);
  const ia = await preparar(page);
  await page.goto('/');
  await expect.poll(() => estado(page)).toMatch(/atento|abrindo|conversa/);
  await expect(page.locator('[data-teste="acordar"]')).toBeHidden();
  expect(ia.pedidos.some((p) => p.acao === 'memoria')).toBe(true);
});

test('conversa inteira: toque chama, ferramenta mostra o cartão do manual, anotação fica guardada', async ({ page, context }) => {
  await context.grantPermissions(['microphone']);
  const ia = await preparar(page);
  await page.goto('/');
  await expect.poll(() => estado(page)).toBeTruthy();
  if (await estado(page) === 'atento') await page.locator('[data-teste="falar"]').click({ position: { x: 400, y: 200 } });
  await expect.poll(() => estado(page)).toBe('conversa');
  expect(ia.linhas[0].systemInstruction.parts[0].text).toContain('Você é o Kolbi');
  expect(ia.linhas[0].tools[0].functionDeclarations.map((f) => f.name)).toContain('anotar');

  ia.mandar({ toolCall: { functionCalls: [{ id: 'a', name: 'consultar_carro', args: { modelo: 'C 200', ano: 2019, assunto: 'oleo' } }] } });
  const cartao = page.locator('.cartao');
  await expect(cartao).toContainText('6,6 L');
  await expect(cartao).toContainText('DO MANUAL');
  await expect.poll(() => ia.recebidas.find((m) => m.toolResponse)?.toolResponse.functionResponses[0].response.carro_na_base).toBe(true);

  ia.mandar({ toolCall: { functionCalls: [{ id: 'b', name: 'anotar', args: { tipo: 'dado', carro: 'Sprinter 415', ano: 2018, assunto: 'óleo do motor', texto: 'Leva 11,5 litros de óleo' } }] } });
  await expect(cartao).toContainText('VOCÊ ENSINOU');
  await expect(cartao).toContainText('Leva 11,5 litros de óleo');
  await expect.poll(() => ia.pedidos.some((p) => p.acao === 'memoria' && p.enviar?.[0]?.carro === 'Sprinter 415')).toBe(true);
  await page.reload();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kolbi.memoria')).length)).toBe(1);
});

test('a voz dele sai, os olhos falam e a legenda mostra', async ({ page, context }) => {
  await context.grantPermissions(['microphone']);
  const ia = await preparar(page);
  await page.goto('/');
  await expect.poll(() => estado(page)).toBeTruthy();
  if (await estado(page) === 'atento') await page.locator('[data-teste="falar"]').click({ position: { x: 400, y: 200 } });
  await expect.poll(() => estado(page)).toBe('conversa');
  const som = Buffer.alloc(48000);
  for (let i = 0; i < 24000; i++) som.writeInt16LE(Math.round(9000 * Math.sin(i / 12)), 2 * i);
  ia.mandar({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: som.toString('base64') } }] }, outputTranscription: { text: 'Eu sou o Kolbi.' } } });
  await expect.poll(() => page.evaluate(() => document.body.dataset.expressao)).toBe('falando');
  await expect(page.locator('body')).toContainText('Eu sou o Kolbi.');
  ia.mandar({ serverContent: { turnComplete: true } });
  await expect.poll(() => page.evaluate(() => document.body.dataset.expressao)).not.toBe('falando');
});

test('convite no endereço aprova e some da barra', async ({ page, context }) => {
  await context.grantPermissions(['microphone']);
  const ia = await preparar(page, { aprovado: false, convite: true });
  await page.goto('/#convite=abc123');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kolbi.aprovado'))).toBe('1');
  expect(ia.pedidos.find((p) => p.acao === 'parear').convite).toBe('abc123');
  expect(page.url()).not.toContain('abc123');
  await expect.poll(() => estado(page)).toBeTruthy();
});

test('sem aprovação nada vai para a IA: segue o Kolbi de toque', async ({ page }) => {
  const ia = await preparar(page, { aprovado: false });
  await page.goto('/');
  await page.locator('[data-teste="acordar"]').click();
  await expect(page.locator('[data-teste="falar"]')).toBeVisible();
  expect(await estado(page)).toBeUndefined();
  expect(ia.pedidos).toEqual([]);
  expect(ia.linhas).toEqual([]);
});
