// O Kolbi dentro do app do celular: o objeto KolbiNativo é de mentira, o ouvido do nome e o navegador são de verdade.
// som/kolbi.wav é voz sintética chamando "Kolbi"; som/papo.wav é leitura de domínio público (LibriVox).
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { coletarErros } from './ajuda.js';

// O app libera o som sem toque, como aqui.
test.use({ launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] } });

test.setTimeout(90000); // o ouvido do nome tem 19 MB para ligar

const FUNCAO = 'https://vldiylyynkgprpfxyyej.supabase.co/functions/v1/kolbi-ia';
const estado = (page) => page.evaluate(() => document.body.dataset.vivo);

async function abrirNoCelular(page) {
  const ia = { recebidas: [], mandar: null };
  await page.addInitScript(() => {
    localStorage.setItem('kolbi.aprovado', '1');
    localStorage.setItem('kolbi.segredo', 's'.repeat(43));
    const pedidos = [];
    const anotar = (nome, volta) => (...args) => { pedidos.push([nome, ...args]); return volta; };
    window.__celular = { pedidos, trancado: true };
    window.KolbiNativo = {
      situacao: () => JSON.stringify({ versao: '1.9', no_comando: true, trancado: window.__celular.trancado }),
      bateria: () => JSON.stringify({ por_cento: 80, carregando: true, temperatura_c: 31 }),
      luz: () => 200,
      lanterna: anotar('lanterna', true), volume: anotar('volume', 8), vibrar: anotar('vibrar'), brilho: anotar('brilho'), rosto: anotar('rosto'),
      wifi: anotar('wifi'), ajustes: anotar('ajustes'), sair: anotar('sair'), devolver: anotar('devolver'), atualizar: anotar('atualizar'),
    };
    // Microfone que só toca o que o teste mandar.
    window.__tocar = async (b64) => {
      const { contexto, saida } = window.__mic;
      const fonte = contexto.createBufferSource();
      fonte.buffer = await contexto.decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer);
      fonte.connect(saida);
      fonte.start();
      await new Promise((ok) => { fonte.onended = ok; });
    };
    navigator.mediaDevices.getUserMedia = async (pedido) => {
      window.__pedidoDeMicrofone = pedido.audio;
      const contexto = new AudioContext();
      const saida = contexto.createMediaStreamDestination();
      window.__mic = { contexto, saida };
      return saida.stream;
    };
  });
  await page.route(FUNCAO, async (rota) => {
    const pedido = rota.request().postDataJSON() ?? {};
    const corpo = {
      passe: { passe: 'auth_tokens/falso', modelo: 'gemini-4-live', comecarAte: Date.now() + 28 * 60000, vale: Date.now() + 30 * 60000 },
      memoria: { memoria: [], ate: new Date().toISOString() },
    }[pedido.acao];
    await rota.fulfill({ json: corpo, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } });
  });
  await page.routeWebSocket(/generativelanguage\.googleapis\.com/, (ws) => {
    ws.onMessage((t) => {
      const m = JSON.parse(t);
      ia.recebidas.push(m);
      if (m.setup) ws.send(JSON.stringify({ setupComplete: {} }));
    });
  });
  await page.goto('/?debug=1');
  await expect(page.getByTestId('nome')).toHaveText('Reconhece o nome Kolbi: sim', { timeout: 30000 });
  await expect.poll(() => estado(page)).toBe('atento');
  return ia;
}
const tocar = (page, arquivo) => page.evaluate((b64) => window.__tocar(b64), readFileSync(`tests/e2e/som/${arquivo}.wav`).toString('base64'));

test('ninguém na frente: papo dos outros não abre a conversa, "Kolbi" abre', async ({ page }) => {
  const erros = coletarErros(page);
  const ia = await abrirNoCelular(page);
  expect((await page.evaluate(() => window.__pedidoDeMicrofone)).echoCancellation).toBe(false);
  await tocar(page, 'papo');
  expect(await estado(page)).toBe('atento');
  expect(ia.recebidas).toEqual([]);
  await tocar(page, 'kolbi');
  await expect.poll(() => estado(page)).toBe('conversa');
  await expect.poll(() => ia.recebidas.filter((m) => m.realtimeInput?.audio).length).toBeGreaterThan(20);
  expect(erros).toEqual([]);
});

test('de cara para ele, basta falar; e os olhos vão até a pessoa', async ({ page }) => {
  await abrirNoCelular(page);
  expect(await page.evaluate(() => window.__celular.pedidos.some(([nome, liga]) => nome === 'rosto' && liga === true))).toBe(true);
  await page.evaluate(() => { window.__olhando = setInterval(() => window.kolbiAparelho({ tipo: 'rosto', x: 0.9, y: -0.5, tamanho: 0.3 }), 100); });
  await expect.poll(() => page.evaluate(() => document.body.dataset.expressao)).toBe('feliz');
  await page.waitForTimeout(2200);
  await page.screenshot({ path: 'test-results/olhando-para-a-pessoa.png' });
  await tocar(page, 'papo');
  await expect.poll(() => estado(page)).toBe('conversa');
});

test('painel: situação do celular, Wi-Fi, e dois toques para soltar', async ({ page }) => {
  await abrirNoCelular(page);
  await expect(page.locator('[data-teste="celular"]')).toHaveText('App do celular: 1.9, dono do aparelho, trancado');
  await expect(page.getByTestId('ligar-ao-vivo')).toBeHidden(); // já está ligada
  const chamou = (nome) => page.evaluate((n) => window.__celular.pedidos.filter(([p]) => p === n).length, nome);
  await page.locator('[data-teste="wifi"]').click();
  expect(await chamou('wifi')).toBe(1);
  const soltar = page.locator('[data-teste="soltar"]');
  await soltar.click();
  expect(await chamou('sair')).toBe(0);
  await expect(soltar).toHaveText('Toque de novo: soltar o celular');
  await page.screenshot({ path: 'test-results/painel-celular.png' });
  await soltar.click();
  expect(await chamou('sair')).toBe(1);
});
