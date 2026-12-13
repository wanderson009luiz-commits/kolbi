import { test, expect } from '@playwright/test';
import { coletarErros } from './ajuda.js';
import { VERSAO } from '../../src/versao.js';
import * as BASE from '../../src/base/carros.js';
import { itens, faltas, CHAVE } from '../../conferir/conferir.js';

const lista = itens(BASE);
const total = lista.length;
const unico = lista.find((i) => i.ids.length === 1 && i.rotulo === 'Óleo do motor');
const junto = lista.find((i) => i.ids.length > 1);
const doItem = (page, item) => page.locator(`[data-teste="item"][data-ids="${item.ids.join(' ')}"]`);
const guardado = (page) => page.evaluate((chave) => JSON.parse(localStorage.getItem(chave)), CHAVE);

test('abre a página com o título, a frase e o contador, sem erro no console', async ({ page }) => {
  const erros = coletarErros(page);
  await page.goto('/conferir/');
  await expect(page).toHaveTitle('Conferir os números do Kolbi');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Conferir os números do Kolbi');
  await expect(page.getByText('Página pessoal. Não é um canal da Mercedes-Benz.')).toBeVisible();
  await expect(page.getByTestId('contador')).toHaveText(`0 de ${total} conferidos`);
  await expect(page.getByTestId('item')).toHaveCount(total);
  expect(erros).toEqual([]);
});

test('nenhum id aparece na tela', async ({ page }) => {
  await page.goto('/conferir/');
  const texto = await page.locator('body').innerText();
  for (const item of lista.slice(0, 40)) for (const id of item.ids) expect(texto).not.toContain(id);
});

test('responder, recarregar e continuar respondido; o contador acompanha', async ({ page }) => {
  await page.goto('/conferir/');
  await doItem(page, unico).getByTestId('certo').click();
  await expect(page.getByTestId('contador')).toHaveText(`1 de ${total} conferidos`);
  await expect(doItem(page, unico).getByTestId('certo')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByTestId('contador')).toHaveText(`1 de ${total} conferidos`);
  await expect(doItem(page, unico).getByTestId('certo')).toHaveAttribute('aria-pressed', 'true');
  expect((await guardado(page)).respostas[unico.id]).toMatchObject({ estado: 'certo', valor: unico.valor, detalhe: unico.detalhe });
  // tocar de novo desfaz
  await doItem(page, unico).getByTestId('certo').click();
  await expect(page.getByTestId('contador')).toHaveText(`0 de ${total} conferidos`);
});

test('item que vale para várias séries guarda todos os ids com um toque só', async ({ page }) => {
  await page.goto('/conferir/');
  await doItem(page, junto).getByTestId('certo').click();
  await expect(page.getByTestId('contador')).toHaveText(`1 de ${total} conferidos`);
  expect(Object.keys((await guardado(page)).respostas).sort()).toEqual([...junto.ids].sort());
  await expect(page.getByRole('heading', { name: 'Vale para várias séries' })).toBeVisible();
});

test('Errado abre o campo "Qual é o certo?", com o aviso do WIS, e o texto vai para o resultado', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/conferir/');
  const item = doItem(page, unico);
  await expect(item.getByLabel('Qual é o certo?')).toBeHidden();
  await item.getByTestId('errado').click();
  await expect(item.getByLabel('Qual é o certo?')).toBeVisible();
  await expect(item.getByText('Use o manual do carro ou o BeVo. Não copie do WIS.')).toBeVisible();
  await item.getByLabel('Qual é o certo?').fill('6,5 L');
  await page.reload();
  await expect(doItem(page, unico).getByLabel('Qual é o certo?')).toHaveValue('6,5 L');
  await page.getByTestId('copiar').click();
  const copiado = await page.evaluate(() => navigator.clipboard.readText());
  const linhas = copiado.split(/\r?\n/);
  expect(linhas[0]).toBe(`Kolbi ${VERSAO}, conferência`);
  expect(linhas).toContain(`${unico.id}: errado → 6,5 L`);
  expect(linhas.at(-1)).toBe(`Total: 1 de ${total} conferidos, 1 errados, 0 faltas preenchidas.`);
  await expect(page.getByTestId('mensagem')).toContainText('Copiado');
});

test('Certo no item do meio leva o próximo sem resposta para a tela', async ({ page }) => {
  await page.goto('/conferir/');
  await doItem(page, lista[0]).getByTestId('certo').click();
  await expect(doItem(page, lista[1])).toBeInViewport();
});

test('sem permissão para copiar, o texto aparece numa caixa selecionada', async ({ page }) => {
  // o contexto do Playwright não concede a área de transferência: o navegador recusa de verdade
  await page.goto('/conferir/');
  await doItem(page, unico).getByTestId('certo').click();
  await page.getByTestId('copiar').click();
  const caixa = page.getByTestId('resultado');
  await expect(caixa).toBeVisible();
  await expect(caixa).toHaveValue(new RegExp(`^Kolbi ${VERSAO.replaceAll('.', '\\.')}, conferência\\n${unico.id}: certo`));
  const selecionado = await caixa.evaluate((el) => el.value.slice(el.selectionStart, el.selectionEnd));
  expect(selecionado).toBe(await caixa.inputValue());
  await expect(page.getByTestId('mensagem')).toContainText('Não deu para copiar');
});

test('todos os links são os da base, abrem em outra aba e não repetem o título', async ({ page }) => {
  await page.goto('/conferir/');
  const links = await page.locator('main a').evaluateAll((as) => as.map((a) => ({ href: a.href, texto: a.textContent, alvo: a.target, rel: a.rel })));
  expect(links.every((l) => l.alvo === '_blank' && l.rel === 'noopener')).toBe(true);
  const esperados = lista.flatMap((i) => i.fontes.map((f) => f.url));
  expect(links.map((l) => l.href)).toEqual(esperados.map((u) => new URL(u).href));
  expect(links.map((l) => l.texto)).toEqual(lista.flatMap((i) => i.fontes.map((f) => f.titulo)));
});

test('Ainda sem número: aviso uma vez, um campo por dado que falta, fora do contador, e o que ele escreve sai no resultado', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/conferir/');
  const parte = page.getByTestId('sem-numero');
  await expect(parte.getByRole('heading', { name: 'Ainda sem número' })).toBeVisible();
  await expect(parte.getByText('Use o manual do carro ou o BeVo. Não copie do WIS.')).toHaveCount(1);
  const lf = faltas(BASE);
  await expect(parte.getByTestId('falta')).toHaveCount(lf.length);
  await expect(parte.getByTestId('falta-campo')).toHaveCount(lf.reduce((n, f) => n + f.campos.length, 0));
  await expect(page.getByTestId('contador')).toHaveText(`0 de ${total} conferidos`);
  const primeira = parte.getByTestId('falta').first();
  await expect(primeira).toContainText(lf[0].motivo);
  await primeira.getByLabel('Óleo do motor').fill('5,5 L');
  await page.reload();
  await expect(page.getByTestId('sem-numero').getByTestId('falta').first().getByLabel('Óleo do motor')).toHaveValue('5,5 L');
  await page.getByTestId('copiar').click();
  const linhas = (await page.evaluate(() => navigator.clipboard.readText())).split(/\r?\n/);
  expect(linhas).toContain(`falta ${lf[0].versao.id} oleo → 5,5 L`);
  expect(linhas.at(-1)).toBe(`Total: 0 de ${total} conferidos, 0 errados, 1 faltas preenchidas.`);
});

test('se a base mudou o número, a resposta antiga não vale', async ({ page }) => {
  await page.addInitScript(([chave, id]) => {
    if (!localStorage.getItem(chave)) localStorage.setItem(chave, JSON.stringify({ respostas: { [id]: { estado: 'certo', texto: '', valor: 'outro valor', detalhe: 'outro detalhe' } }, faltas: {} }));
  }, [CHAVE, unico.id]);
  await page.goto('/conferir/');
  await expect(page.getByTestId('contador')).toHaveText(`0 de ${total} conferidos`);
  const item = doItem(page, unico);
  await expect(item.getByTestId('certo')).toHaveAttribute('aria-pressed', 'false');
  await expect(item.getByText('Este número mudou')).toBeVisible();
});

test('armazenamento negado: a página funciona sem guardar e avisa', async ({ page }) => {
  const erros = coletarErros(page);
  await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('negado', 'SecurityError'); }, configurable: true }); });
  await page.goto('/conferir/');
  await expect(page.getByTestId('aviso-armazenamento')).toBeVisible();
  await doItem(page, unico).getByTestId('certo').click();
  await expect(page.getByTestId('contador')).toHaveText(`1 de ${total} conferidos`);
  expect(erros).toEqual([]);
});

for (const largura of [320, 390, 1280]) {
  test(`${largura} px: sem rolagem para os lados e botões de pelo menos 44 px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    const erros = coletarErros(page);
    await page.goto('/conferir/');
    await doItem(page, unico).getByTestId('errado').click();
    const medidas = await page.evaluate(() => ({
      pagina: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      baixos: [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height < 44).length,
      fora: [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).length,
    }));
    expect(medidas).toEqual({ pagina: 0, baixos: 0, fora: 0 });
    expect(erros).toEqual([]);
  });
}

test('com o service worker do Kolbi ativo, conferir/ abre a página e não o Kolbi', async ({ page }) => {
  const erros = coletarErros(page);
  await page.goto('/?parado=1');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await page.goto('/conferir/');
  await expect(page).toHaveTitle('Conferir os números do Kolbi');
  await expect(page.getByTestId('contador')).toHaveText(`0 de ${total} conferidos`);
  await expect(page.locator('body')).not.toHaveAttribute('data-expressao', /.*/);
  expect(erros).toEqual([]);
});
