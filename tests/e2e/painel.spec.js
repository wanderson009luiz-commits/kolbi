import { test, expect } from '@playwright/test';
import { coletarErros, instalarVoz } from './ajuda.js';
import { VERSAO } from '../../src/versao.js';

test.beforeEach(({ page }) => instalarVoz(page));

const tocarCanto = async (page, vezes = 3) => {
  for (let i = 0; i < vezes; i++) await page.touchscreen.tap(20, 20);
};

test('3 toques abrem o painel e trocam a expressão', async ({ page }) => {
  const erros = coletarErros(page);
  await page.goto('/?parado=1');
  await page.getByTestId('acordar').click();
  await tocarCanto(page);
  await expect(page.getByTestId('painel')).toBeVisible();
  await page.getByTestId('exp-susto').click();
  await expect(page.locator('body')).toHaveAttribute('data-expressao', 'susto');
  expect(erros).toEqual([]);
});

test('?debug=1 abre direto e o modo gravação esconde tudo', async ({ page }) => {
  const erros = coletarErros(page);
  await page.goto('/?debug=1&parado=1');
  await expect(page.getByTestId('painel')).toBeVisible();
  await page.getByRole('button', { name: 'Modo gravação' }).click();
  await expect(page.getByTestId('painel')).toBeHidden();
  await tocarCanto(page);
  await expect(page.getByTestId('painel')).toBeVisible();
  expect(erros).toEqual([]);
});

test('mostra fps, expressão, status, tamanho e versão, e atualiza sozinho', async ({ page }) => {
  await page.goto('/?debug=1&parado=1');
  const painel = page.getByTestId('painel');
  await expect(painel).toContainText('Expressão: sono');
  await expect(painel).toContainText(/Quadros por segundo: [1-9]\d*/);
  await expect(painel).toContainText('Tela cheia: não');
  await expect(painel).toContainText('Paisagem: não');
  await expect(painel).toContainText(/Tela: 891 × 411 px/);
  await expect(painel).toContainText(`Versão: ${VERSAO}`);
  await expect(painel).toContainText('Bipes: sem som antes de acordar');
  await expect(painel.getByTestId('bipes')).toBeDisabled();
  await page.getByTestId('exp-curioso').click();
  await expect(painel).toContainText('Expressão: curioso');
});

test('depois de acordar o botão de bipes liga e desliga', async ({ page }) => {
  await page.goto('/?debug=1&parado=1');
  await page.getByTestId('acordar').click();
  const bipes = page.getByTestId('painel').getByTestId('bipes');
  await expect(bipes).toBeEnabled();
  await expect(bipes).toHaveText('Bipes: ligados');
  await bipes.click();
  await expect(bipes).toHaveText('Bipes: desligados');
  await bipes.click();
  await expect(bipes).toHaveText('Bipes: ligados');
});

test('o controle de nível chega ao motor', async ({ page }) => {
  await page.goto('/?debug=1&parado=1');
  const nivel = page.getByTestId('nivel');
  await nivel.fill('0.8');
  await expect(page.getByTestId('painel')).toContainText('Nível: 0.80');
});

test('o toque que abre não aperta o controle que aparece embaixo do dedo', async ({ page }) => {
  await page.goto('/?expressao=curioso&parado=1');
  await page.getByTestId('acordar').click();
  // Painel em tela cheia e sem título: o botão "neutro" fica exatamente sob o canto tocado.
  await page.addStyleTag({ content: '.painel { inset: 0 !important; width: auto !important; padding: 0 !important; } .painel h1, .painel .linha { display: none !important; }' });
  await tocarCanto(page);
  await expect(page.getByTestId('painel')).toBeVisible();
  const caixa = await page.getByTestId('exp-neutro').boundingBox();
  expect(caixa.x).toBeLessThan(20);
  expect(caixa.y).toBeLessThan(20);
  await page.waitForTimeout(300);
  await expect(page.locator('body')).toHaveAttribute('data-expressao', 'curioso');
  await page.touchscreen.tap(20, 20); // um toque novo e deliberado aperta o botão
  await expect(page.locator('body')).toHaveAttribute('data-expressao', 'neutro');
});

test('abrir e fechar várias vezes não acumula nada', async ({ page }) => {
  const erros = coletarErros(page);
  await page.goto('/?parado=1');
  await page.getByTestId('acordar').click();
  for (let i = 0; i < 4; i++) {
    await tocarCanto(page);
    await expect(page.getByTestId('painel')).toBeVisible();
    await page.getByRole('button', { name: 'Fechar' }).click();
    await expect(page.getByTestId('painel')).toBeHidden();
  }
  expect(await page.locator('[data-teste="painel"]').count()).toBe(1);
  expect(erros).toEqual([]);
});

test('4 toques rápidos: o quarto não fecha nem aperta nada', async ({ page }) => {
  await page.goto('/?parado=1');
  await page.getByTestId('acordar').click();
  await tocarCanto(page, 4);
  await expect(page.getByTestId('painel')).toBeVisible();
  await expect(page.locator('body')).not.toHaveAttribute('data-gravando', '1');
});

test('um toque fora do canto no meio zera a contagem', async ({ page }) => {
  await page.goto('/?parado=1');
  await page.getByTestId('acordar').click();
  await tocarCanto(page, 2);
  await page.touchscreen.tap(300, 300);
  await tocarCanto(page, 1);
  await expect(page.getByTestId('painel')).toBeHidden();
});

test('o painel rola numa tela baixa e fechar deixa o botão de acordar funcionando', async ({ page }) => {
  await page.goto('/?debug=1&parado=1');
  const painel = page.getByTestId('painel');
  const medidas = await painel.evaluate((el) => ({
    rola: el.scrollHeight > el.clientHeight,
    overflow: getComputedStyle(el).overflowY,
    toque: getComputedStyle(el).touchAction,
  }));
  expect(medidas).toEqual({ rola: true, overflow: 'auto', toque: 'pan-y' });
  const cdp = await page.context().newCDPSession(page);
  // Arrastar o dedo para cima de verdade (toque, não roda do mouse).
  const toque = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 800, y }] });
  await toque('touchStart', 350);
  for (let y = 350; y > 150; y -= 20) { await toque('touchMove', y); await page.waitForTimeout(16); }
  await toque('touchEnd');
  await expect.poll(() => painel.evaluate((el) => el.scrollTop)).toBeGreaterThan(50);
  await page.getByRole('button', { name: 'Fechar' }).scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(painel).toBeHidden();
  await page.getByTestId('acordar').click();
  await expect(page.locator('body')).toHaveAttribute('data-acordado', '1');
});

test('modo gravação antes de acordar: esconde a dica e o toque ainda acorda', async ({ page }) => {
  const erros = coletarErros(page);
  await page.goto('/?debug=1&parado=1');
  await page.getByRole('button', { name: 'Modo gravação' }).click();
  await expect(page.getByTestId('painel')).toBeHidden();
  await expect(page.locator('[data-teste="acordar"] span')).toBeHidden();
  await page.touchscreen.tap(450, 200);
  await expect(page.locator('body')).toHaveAttribute('data-acordado', '1');
  expect(erros).toEqual([]);
});

test('sair do modo gravação não traz de volta a dica que já sumiu', async ({ page }) => {
  await page.goto('/?debug=1&parado=1');
  await page.addStyleTag({ content: '.acordar span { animation-delay: 0s !important; animation-duration: 10ms !important; }' });
  await expect.poll(() => page.locator('[data-teste="acordar"] span').evaluate((s) => getComputedStyle(s).opacity)).toBe('0');
  await page.getByRole('button', { name: 'Modo gravação' }).click();
  // Toques simulados no documento: os toques reais no canto também acordariam o Kolbi (o botão fica embaixo).
  await page.evaluate(() => {
    for (let i = 0; i < 3; i++) document.dispatchEvent(new PointerEvent('pointerdown', { clientX: 20, clientY: 20, bubbles: true }));
  });
  await expect(page.getByTestId('painel')).toBeVisible();
  await page.getByRole('button', { name: 'Fechar' }).click();
  expect(await page.locator('[data-teste="acordar"] span').evaluate((s) => getComputedStyle(s).opacity)).toBe('0');
});

test('o status reflete o que o acordar conseguiu', async ({ page }) => {
  const erros = coletarErros(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { throw new DOMException('negado', 'NotAllowedError'); } } });
  });
  await page.goto('/?debug=1&parado=1');
  await page.getByTestId('acordar').click();
  await expect(page.locator('body')).toHaveAttribute('data-acordado', '1');
  await expect(page.getByTestId('painel')).toContainText('Tela ligada: não');
  expect(erros).toEqual([]);
});

test('a tela ligada pedida ao abrir aparece no painel como "sim"', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => ({ released: false, addEventListener() {} }) } });
  });
  await page.goto('/?debug=1&parado=1');
  await expect(page.getByTestId('painel')).toContainText('Tela ligada: sim');
});

test('com o painel aberto a cara inteira (os dois olhos e o ícone) fica à mostra', async ({ page }) => {
  const nomes = ['neutro', 'curioso', 'feliz', 'susto', 'parafusadeira', 'entendi', 'sono', 'conta-giros', 'ouvindo', 'pensando', 'falando'];
  for (const nome of nomes) {
    await page.goto(`/?debug=1&parado=1&expressao=${nome}`);
    await page.waitForTimeout(300);
    const { borda, direita } = await page.evaluate(() => {
      const c = document.querySelector('canvas');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let maior = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] + d[i + 1] > 40) maior = Math.max(maior, (i / 4) % c.width);
      }
      const k = c.width / window.innerWidth;
      return { borda: document.querySelector('[data-teste="painel"]').getBoundingClientRect().left, direita: maior / k };
    });
    expect(direita, nome).toBeLessThan(borda);
  }
});

test('o painel não usa nenhuma cor com canal azul (nem o botão desativado)', async ({ page }) => {
  await page.goto('/?debug=1&parado=1');
  await expect(page.getByTestId('bipes')).toBeDisabled();
  const azuis = await page.getByTestId('painel').evaluate((raiz) => {
    const achados = [];
    for (const e of [raiz, ...raiz.querySelectorAll('*')]) {
      const css = getComputedStyle(e);
      for (const prop of ['color', 'background-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'accent-color']) {
        const m = css[prop].match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (m && Number(m[3]) > 0) achados.push(`${e.tagName} ${prop} ${css[prop]}`);
      }
    }
    return achados;
  });
  expect(azuis).toEqual([]);
});
