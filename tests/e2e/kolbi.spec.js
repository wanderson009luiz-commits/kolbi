import { test, expect } from '@playwright/test';
import { coletarErros } from './ajuda.js';

const NOMES = ['neutro', 'curioso', 'feliz', 'susto', 'parafusadeira', 'entendi', 'sono', 'conta-giros', 'ouvindo', 'pensando', 'falando'];
const pixel = (page, fx, fy) => page.evaluate(([fx, fy]) => {
  const c = document.querySelector('[data-teste="olhos"]');
  const d = c.getContext('2d').getImageData(Math.round(c.width * fx), Math.round(c.height * fy), 1, 1).data;
  return [d[0], d[1], d[2]];
}, [fx, fy]);
const pixelsAmbar = (page) => page.evaluate(() => {
  const c = document.querySelector('[data-teste="olhos"]');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] > 100 && d[i + 2] < 40) n++;
  return n;
});
// centro do olho esquerdo, em fração da largura (ESPACAMENTO = 0.34)
const xOlhoEsquerdo = (w, h) => (w / 2 - 0.34 * Math.min(h, w / 2)) / w;

test('neutro: olho esquerdo âmbar, fundo preto, console limpo', async ({ page }) => {
  const erros = coletarErros(page);
  await page.goto('/?expressao=neutro&parado=1');
  await page.waitForTimeout(300);
  const [r, g, b] = await pixel(page, xOlhoEsquerdo(891, 411), 0.5);
  expect(r).toBeGreaterThan(200); expect(g).toBeGreaterThan(140); expect(b).toBeLessThan(30);
  expect(await pixel(page, 0.02, 0.05)).toEqual([0, 0, 0]);
  await expect(page.locator('body')).toHaveAttribute('data-expressao', 'neutro');
  expect(erros).toEqual([]);
});

test('girou o celular: olhos redesenhados inteiros no centro', async ({ page }) => {
  await page.goto('/?expressao=neutro&parado=1');
  await page.setViewportSize({ width: 411, height: 891 });
  await page.waitForTimeout(300);
  const [r, , b] = await pixel(page, xOlhoEsquerdo(411, 891), 0.5);
  expect(r).toBeGreaterThan(200); expect(b).toBeLessThan(30);
  expect(await pixel(page, 0.01, 0.5)).toEqual([0, 0, 0]);
});

for (const nome of NOMES) {
  test(`desenha a expressão ${nome}`, async ({ page }) => {
    await page.goto(`/?expressao=${nome}&parado=1`);
    await page.waitForTimeout(300);
    expect(await pixelsAmbar(page)).toBeGreaterThan(1000);
  });
}

test('nome inválido em ?expressao é ignorado: começa em sono, sem erro', async ({ page }) => {
  const erros = coletarErros(page);
  // "constructor" existe em todo objeto JavaScript, mas não é expressão
  await page.goto('/?expressao=constructor&parado=1');
  await expect(page.locator('body')).toHaveAttribute('data-expressao', 'sono');
  await page.waitForTimeout(300);
  expect(await pixelsAmbar(page)).toBeGreaterThan(1000);
  expect(erros).toEqual([]);
});

test('nenhuma transição quebra o desenho; o clarão do susto é branco desde o 1º quadro', async ({ page }) => {
  const erros = coletarErros(page);
  await page.goto('/?parado=1');
  const resultado = await page.evaluate(async () => {
    const { criarMotor } = await import('./src/olhos/motor.js');
    const { NOMES_EXPRESSOES } = await import('./src/olhos/expressoes.js');
    const { desenharOlhos } = await import('./src/olhos/desenho.js');
    const c = document.createElement('canvas');
    c.width = 400; c.height = 200;
    const ctx = c.getContext('2d');
    let t = 0;
    const m = criarMotor({ agora: () => t });
    const falhas = [];
    for (const de of NOMES_EXPRESSOES) {
      for (const para of NOMES_EXPRESSOES) {
        t += 1000;
        m.definirExpressao(de, 0);
        m.definirExpressao(para);
        const inicio = t;
        for (const dt of [0, 50, 109, 110, 111, 160, 219, 220]) {
          t = inicio + dt;
          for (const piscada of [0, 1]) for (const nivel of [0, 1]) {
            try {
              desenharOlhos(ctx, 400, 200, { ...m.quadro(), piscada, nivel }, para);
            } catch (e) {
              falhas.push(`${de}→${para} +${dt}ms: ${e.message}`);
            }
          }
        }
      }
    }
    // susto com a transição padrão: o clarão vale já no primeiro quadro
    t += 1000;
    m.definirExpressao('neutro', 0);
    m.definirExpressao('susto');
    desenharOlhos(ctx, 400, 200, m.quadro(), 'susto');
    const centroEsquerdo = [...ctx.getImageData(200 - 0.34 * 200, 100, 1, 1).data.slice(0, 3)];
    return { falhas, centroEsquerdo };
  });
  expect(resultado.falhas).toEqual([]);
  expect(resultado.centroEsquerdo).toEqual([255, 255, 255]);
  expect(erros).toEqual([]);
});
