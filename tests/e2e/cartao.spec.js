import { test, expect } from '@playwright/test';
import { coletarErros } from './ajuda.js';

const EXEMPLO = {
  titulo: 'C 200 · 2022 · W206', rotulo: 'Óleo do motor', valor: '6,0 L', detalhe: 'com filtro',
  fonte: 'Manual do Proprietário, Classe C Sedan W206, março de 2022', situacao: 'a_conferir',
};
const VALOR_LONGO = 'MB 229.71 / 229.72';
const VALOR_MUITO_LONGO = 'MB 229.71 / 229.72 / 229.73';

const abrir = async (page, tamanho) => {
  if (tamanho) await page.setViewportSize(tamanho);
  await page.goto('/?parado=1');
  await page.evaluate(async () => {
    // A página já tem o seu cartão e a sua legenda (main.js); estes testes usam os que criam aqui.
    document.querySelectorAll('[data-teste="cartao"], [data-teste="legenda"]').forEach((e) => e.remove());
    const { criarCartao } = await import('./src/tela/cartao.js');
    const { criarLegenda } = await import('./src/tela/legenda.js');
    window.cartao = criarCartao({ raiz: document.body });
    window.legenda = criarLegenda({ raiz: document.body });
  });
};
const mostrar = (page, c) => page.evaluate((c) => window.cartao.mostrar(c), c);

// tudo cabe: sem rolagem e sem corte, e cada caixa dentro da tela
const cabeInteiro = (page) => page.evaluate(async () => {
  const raiz = document.querySelector('[data-teste="cartao"]');
  await Promise.all(raiz.getAnimations().map((a) => a.finished)); // medir depois do deslize de entrada
  const falhas = [];
  for (const el of [raiz, ...raiz.querySelectorAll('[data-teste]')]) {
    if (el.hidden) continue;
    const r = el.getBoundingClientRect();
    if (el.scrollWidth > el.clientWidth) falhas.push(`${el.dataset.teste}: scrollWidth ${el.scrollWidth} > ${el.clientWidth}`);
    if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) falhas.push(`${el.dataset.teste}: fora da tela`);
  }
  if (raiz.scrollHeight > raiz.clientHeight) falhas.push('cartão rola na vertical');
  return falhas;
});

test('o cartão mostra os 6 textos e o selo', async ({ page }) => {
  const erros = coletarErros(page);
  await abrir(page);
  await mostrar(page, EXEMPLO);
  const cartao = page.getByTestId('cartao');
  await expect(cartao).toBeVisible();
  await expect(cartao).toHaveAttribute('role', 'status');
  await expect(page.getByTestId('cartao-titulo')).toHaveText('C 200 · 2022 · W206');
  await expect(page.getByTestId('cartao-rotulo')).toHaveText('Óleo do motor');
  await expect(page.getByTestId('cartao-valor')).toHaveText('6,0 L');
  await expect(page.getByTestId('cartao-detalhe')).toHaveText('com filtro');
  await expect(page.getByTestId('cartao-selo')).toHaveText('A CONFERIR');
  await expect(page.getByTestId('cartao-fonte')).toHaveText(EXEMPLO.fonte);
  await mostrar(page, { ...EXEMPLO, situacao: 'confirmado' });
  await expect(page.getByTestId('cartao-selo')).toHaveText('CONFERIDO');
  expect(await cabeInteiro(page)).toEqual([]);
  expect(erros).toEqual([]);
});

test('o cartão some em 20 s e renovar adia', async ({ page }) => {
  await page.clock.install();
  await abrir(page);
  await mostrar(page, EXEMPLO);
  await expect(page.getByTestId('cartao')).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-cartao', '');
  await page.clock.runFor(15000);
  await page.evaluate(() => window.cartao.renovar());
  await page.clock.runFor(15000);
  await expect(page.getByTestId('cartao')).toBeVisible();
  await page.clock.runFor(5100);
  await expect(page.getByTestId('cartao')).toBeHidden();
  await expect(page.locator('body')).not.toHaveAttribute('data-cartao', /.*/);
  expect(await page.evaluate(() => window.cartao.visivel())).toBe(false);
});

test('o fator do cartão vai de 1 a 0,54 e volta', async ({ page }) => {
  await abrir(page);
  const r = await page.evaluate(async () => {
    const { criarCartao } = await import('./src/tela/cartao.js');
    let t = 0;
    const c = criarCartao({ raiz: document.body, agora: () => t });
    const inicial = c.fator();
    c.mostrar({ titulo: 'a', rotulo: 'b', valor: 'c', detalhe: 'd', fonte: 'e', situacao: 'confirmado' });
    const meio = (t = 150, c.fator());
    const cheio = (t = 400, c.fator());
    c.esconder();
    const voltando = (t = 550, c.fator());
    const fim = (t = 800, c.fator());
    c.esconder();
    return { inicial, meio, cheio, voltando, fim };
  });
  expect(r.inicial).toBe(1);
  expect(r.meio).toBeLessThan(1); expect(r.meio).toBeGreaterThan(0.54);
  expect(r.cheio).toBeCloseTo(0.54, 5);
  expect(r.voltando).toBeGreaterThan(0.54); expect(r.voltando).toBeLessThan(1);
  expect(r.fim).toBe(1);
});

for (const tamanho of [{ width: 891, height: 411 }, { width: 640, height: 360 }]) {
  for (const valor of ['6,0 L', VALOR_LONGO, VALOR_MUITO_LONGO]) {
    test(`valor "${valor}" cabe inteiro em ${tamanho.width}×${tamanho.height}`, async ({ page }) => {
      await abrir(page, tamanho);
      await mostrar(page, { ...EXEMPLO, valor });
      await expect(page.getByTestId('cartao-valor')).toHaveText(valor);
      expect(await cabeInteiro(page)).toEqual([]);
    });
  }
}

const AGENDA = {
  titulo: 'Agenda', rotulo: 'Hoje · 7 para fazer', valor: '', detalhe: '', fonte: 'O que você me ditou', situacao: 'agenda',
  linhas: [
    ['GLB: revisão e 1 litro de óleo', true], ['CLA: alinhamento'], ['GLA: revisão B'], ['Classe A: troca de peça'], ['GLC: câmera de ré não funciona'],
    ['AMG: recall'], ['GLC: revisão'], ['GLC: ruído no ar-condicionado ao ligar'],
  ].map(([texto, feito = false]) => ({ texto, feito })),
};

for (const tamanho of [{ width: 891, height: 411 }, { width: 780, height: 360 }, { width: 640, height: 360 }]) {
  test(`agenda de oito carros cabe inteira em ${tamanho.width}×${tamanho.height}`, async ({ page }) => {
    await abrir(page, tamanho);
    await mostrar(page, AGENDA);
    const linhas = page.getByTestId('cartao-lista').locator('div');
    await expect(linhas).toHaveText(AGENDA.linhas.map((l) => l.texto));
    await expect(page.getByTestId('cartao-selo')).toHaveText('AGENDA');
    await expect(page.getByTestId('cartao-valor')).toBeHidden();
    expect(await linhas.evaluateAll((els) => els.map((el) => getComputedStyle(el).textDecorationLine))).toEqual(['line-through', ...Array(7).fill('none')]);
    expect(await cabeInteiro(page)).toEqual([]);
    await page.screenshot({ path: `test-results/agenda-${tamanho.width}.png` });
  });
}

test('agenda grande demais mostra o que cabe e quantos faltam; o próximo cartão volta ao normal', async ({ page }) => {
  await abrir(page);
  const linhas = Array.from({ length: 40 }, (_, i) => ({ texto: `Carro ${i + 1}: revisão completa com troca de óleo e filtros`, feito: false }));
  await mostrar(page, { ...AGENDA, linhas });
  const textos = await page.getByTestId('cartao-lista').locator('div').allTextContents();
  expect(textos.at(-1)).toBe(`e mais ${40 - (textos.length - 1)}`);
  expect(textos.at(-2)).toBe(linhas[textos.length - 2].texto);
  expect(await cabeInteiro(page)).toEqual([]);
  await mostrar(page, EXEMPLO);
  await expect(page.getByTestId('cartao-lista')).toBeHidden();
  await expect(page.getByTestId('cartao-valor')).toHaveText('6,0 L');
  expect(await cabeInteiro(page)).toEqual([]);
});

test('texto com <b> aparece como texto, sem criar elemento', async ({ page }) => {
  const erros = coletarErros(page);
  await abrir(page);
  await mostrar(page, { ...EXEMPLO, titulo: '<b>negrito</b>', fonte: 'a <img src=x onerror=alert(1)> b' });
  await expect(page.getByTestId('cartao-titulo')).toHaveText('<b>negrito</b>');
  expect(await page.locator('[data-teste="cartao"] b, [data-teste="cartao"] img').count()).toBe(0);
  expect(erros).toEqual([]);
});

test('a legenda longa mostra o fim, com reticências no começo, e some sozinha', async ({ page }) => {
  await page.clock.install();
  await abrir(page);
  const longa = `${'a'.repeat(100)} fim da frase`;
  await page.evaluate((t) => window.legenda.mostrar(t), longa);
  const legenda = page.getByTestId('legenda');
  await expect(legenda).toBeVisible();
  const texto = await legenda.textContent();
  expect(texto.startsWith('…')).toBe(true);
  expect(texto.length).toBeLessThanOrEqual(90);
  expect(texto.endsWith('fim da frase')).toBe(true);
  await page.clock.runFor(4100);
  await expect(legenda).toBeHidden();
  await page.evaluate(() => window.legenda.mostrar('fica', { ms: Infinity }));
  await page.clock.runFor(60000);
  await expect(legenda).toBeVisible();
  await page.evaluate(() => window.legenda.esconder());
  await expect(legenda).toBeHidden();
});

test('com cartão aberto a legenda sai da frente dele', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => window.legenda.mostrar('oi', { ms: Infinity }));
  const largura = () => page.getByTestId('legenda').evaluate((el) => el.getBoundingClientRect().right);
  const sem = await largura();
  await mostrar(page, EXEMPLO);
  const com = await largura();
  expect(sem).toBeCloseTo(891, 0);
  expect(com).toBeCloseTo(891 * 0.54, 0);
});

test('no modo gravação a legenda some e o cartão fica', async ({ page }) => {
  const erros = coletarErros(page);
  await abrir(page);
  await page.evaluate(() => window.legenda.mostrar('oi', { ms: Infinity }));
  await mostrar(page, EXEMPLO);
  await page.evaluate(() => { document.body.dataset.gravando = '1'; });
  await expect(page.getByTestId('legenda')).toBeHidden();
  await expect(page.getByTestId('cartao')).toBeVisible();
  expect(erros).toEqual([]);
});

test('sem movimento quando o aparelho pede', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrir(page);
  await mostrar(page, EXEMPLO);
  expect(await page.getByTestId('cartao').evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
});
