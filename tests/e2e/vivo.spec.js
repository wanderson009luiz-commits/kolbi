// Conversa ao vivo na tela: servidor e IA de mentira, navegador de verdade, microfone falso do Chromium.
import { test, expect } from '@playwright/test';
import { coletarErros } from './ajuda.js';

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

async function conversar(page, context) {
  await context.grantPermissions(['microphone']);
  const ia = await preparar(page);
  await page.goto('/');
  await expect.poll(() => estado(page)).toBeTruthy();
  if (await estado(page) === 'atento') await page.locator('[data-teste="falar"]').click({ position: { x: 400, y: 200 } });
  await expect.poll(() => estado(page)).toBe('conversa');
  let n = 0;
  return {
    ...ia, mandar: (m) => ia.mandar(m), recebidas: ia.recebidas,
    async chamar(name, args) {
      const id = `f${++n}`;
      ia.mandar({ toolCall: { functionCalls: [{ id, name, args }] } });
      const achar = () => ia.recebidas.flatMap((m) => m.toolResponse?.functionResponses ?? []).find((r) => r.id === id)?.response;
      await expect.poll(achar).toBeTruthy();
      return achar();
    },
  };
}

test('cronômetro: conta na tela, sai da frente do cartão, toca, avisa por voz e o toque cala', async ({ page, context }) => {
  const erros = coletarErros(page);
  const ia = await conversar(page, context);
  await ia.chamar('cronometro', { acao: 'comecar', minutos: 10, nome: 'óleo escorrendo' });
  const relogios = page.getByTestId('relogios');
  await expect(relogios).toContainText(/(10:00|9:5\d)óleo escorrendo/);
  await ia.chamar('cronometro', { acao: 'comecar', segundos: 6, nome: 'spray' });
  await ia.chamar('consultar_carro', { modelo: 'C 200', ano: 2019, assunto: 'oleo' });
  await page.locator('.cartao').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const [faixa, cartao] = await Promise.all([relogios, page.locator('.cartao')].map((l) => l.boundingBox()));
  expect(faixa.x + faixa.width).toBeLessThanOrEqual(cartao.x + 1);
  await page.screenshot({ path: 'test-results/cronometro-e-cartao.png' });
  await expect(relogios).toContainText('ACABOUspray', { timeout: 9000 });
  await expect.poll(() => ia.recebidas.some((m) => m.realtimeInput?.text?.includes('Acabou o tempo de "spray": 6 segundos')), { timeout: 12000 }).toBe(true); // o microfone falso apita sem parar
  await page.screenshot({ path: 'test-results/cronometro-acabou.png' });
  await page.locator('[data-teste="falar"]').click({ position: { x: 300, y: 300 } });
  await expect(relogios).not.toContainText('spray');
  await expect(relogios).toContainText('óleo escorrendo');
  expect(await estado(page)).toBe('conversa'); // o toque só calou o alarme
  await page.reload();
  await expect(relogios).toContainText(/9:\d\dóleo escorrendo/); // continua depois de recarregar
  await page.evaluate(() => { document.body.dataset.gravando = '1'; });
  await expect(relogios).toBeHidden();
  expect(erros).toEqual([]);
});

test('agenda ditada aparece em lista; painel mostra o que ele aprendeu e marca tempo sem voz', async ({ page, context }) => {
  const erros = coletarErros(page);
  const ia = await conversar(page, context);
  await ia.chamar('agenda', { acao: 'anotar', itens: [{ carro: 'GLB', servico: 'revisão e 1 litro de óleo' }, { carro: 'GLC', servico: 'câmera de ré não funciona' }] });
  expect((await ia.chamar('agenda', { acao: 'feito', numero: 1 })).lista[0]).toContain('(feito)');
  await expect(page.getByTestId('cartao-lista').locator('[data-feito]')).toHaveText('GLB: revisão e 1 litro de óleo');
  await ia.chamar('sentir_humor', { humor: 'animado', motivo: 'acabou a revisão' });
  await page.evaluate(() => { for (let i = 0; i < 3; i++) document.body.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 10, bubbles: true })); });
  const aprendeu = page.getByTestId('aprendizado');
  await expect(aprendeu).toContainText('Agenda de hoje: 2');
  await expect(aprendeu).toContainText('Seu humor: animado: acabou a revisão');
  await page.getByTestId('tempo-20').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/painel-ao-vivo.png' });
  await page.getByTestId('tempo-20').click();
  await page.getByTestId('tempo-20').click({ timeout: 500 }).catch(() => {}); // o primeiro clique pode ser o do próprio abrir
  await expect(page.getByTestId('painel')).toBeHidden();
  await expect(page.getByTestId('relogios')).toContainText(/(20:00|19:5\d)Cronômetro/);
  expect(erros).toEqual([]);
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
