import { test, expect } from '@playwright/test';
import { coletarErros } from './ajuda.js';
import { VERSAO } from '../../src/versao.js';
import * as BASE from '../../src/base/carros.js';
import { itens, faltas, responder, CHAVE, PAUSA_DEPOIS_DE_ANDAR_MS } from '../../conferir/conferir.js';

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
  expect((await guardado(page)).respostas[unico.id]).toEqual({ estado: 'certo', texto: '', assinatura: unico.assinaturas[unico.id] });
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
  expect(linhas).toContain(`${unico.id} (${unico.valor}): errado → 6,5 L`);
  expect(linhas.at(-1)).toBe(`Total: 1 de ${total} conferidos, 1 errados, 0 faltas preenchidas.`);
  await expect(page.getByTestId('mensagem')).toHaveText('Copiado. Cole na conversa do projeto.');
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
  await expect(caixa).toHaveValue(new RegExp(`^Kolbi ${VERSAO.replaceAll('.', '\\.')}, conferência\\n${unico.id} \\(${unico.valor.replace(/[().]/g, '\\$&')}\\): certo`));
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

test('se a linha da base mudou, a resposta antiga não vale', async ({ page }) => {
  await page.addInitScript(([chave, id]) => {
    if (!localStorage.getItem(chave)) localStorage.setItem(chave, JSON.stringify({ respostas: { [id]: { estado: 'certo', texto: '', assinatura: 'a linha era outra' } }, faltas: {} }));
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
      baixos: [...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null && b.getBoundingClientRect().height < 44).length,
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

// ---------------------------------------------------------------- 0.2.1: correções depois da revisão

const grupos = [...new Set(lista.map((i) => i.grupo))];
const barraBaixo = (page) => page.evaluate(() => document.getElementById('barra').getBoundingClientRect().bottom);
const semear = (page, respostas, extra = {}) => page.addInitScript(([chave, dado]) => {
  if (!localStorage.getItem(chave)) localStorage.setItem(chave, JSON.stringify(dado));
}, [CHAVE, { respostas, faltas: {}, ...extra }]);

test('índice: título, um botão por série na ordem da página, com quantos já foram conferidos', async ({ page }) => {
  await page.goto('/conferir/');
  await expect(page.getByRole('heading', { name: 'Escolha a série' })).toBeVisible();
  const botoes = page.getByTestId('serie');
  await expect(botoes).toHaveCount(grupos.length + 1);
  for (const [i, g] of grupos.entries()) {
    const quantos = lista.filter((x) => x.grupo === g).length;
    await expect(botoes.nth(i)).toContainText(g);
    await expect(botoes.nth(i)).toContainText(`0 de ${quantos}`);
  }
  await expect(botoes.last()).toHaveText('Ainda sem número');
  const titulos = await page.locator('main h2').allTextContents();
  expect(titulos).toEqual(['Escolha a série', ...grupos, 'Ainda sem número']);
});

test('índice: tocar leva ao começo do grupo, com o título abaixo da barra, e os números mudam na hora', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/conferir/');
  for (const alvo of [grupos[5], grupos.at(-1), 'Ainda sem número']) {
    await page.getByTestId('serie').filter({ hasText: alvo }).first().click();
    const titulo = page.locator('main h2', { hasText: alvo }).first();
    await expect(titulo).toBeInViewport();
    expect((await titulo.boundingBox()).y).toBeGreaterThanOrEqual(await barraBaixo(page) - 1);
    await page.getByTestId('ir-series').click();
    await expect(page.getByRole('heading', { name: 'Escolha a série' })).toBeInViewport();
  }
  const g = grupos[0];
  const primeiro = lista.find((i) => i.grupo === g);
  await page.waitForTimeout(PAUSA_DEPOIS_DE_ANDAR_MS + 150);
  await doItem(page, primeiro).getByTestId('certo').click();
  await expect(page.getByTestId('serie').first()).toContainText(`1 de ${lista.filter((x) => x.grupo === g).length}`);
  await expect(page.getByTestId('contador')).toHaveText(`1 de ${total} conferidos`);
});

test('índice: grupo todo conferido ganha a borda verde', async ({ page }) => {
  const g = grupos[2];
  let r = {};
  for (const i of lista.filter((x) => x.grupo === g)) r = responder(r, i, 'certo');
  await semear(page, r);
  await page.goto('/conferir/');
  const verde = (n) => page.getByTestId('serie').nth(n).evaluate((b) => getComputedStyle(b).borderTopColor);
  expect(await verde(2)).toBe('rgb(102, 255, 0)');
  expect(await verde(1)).not.toBe('rgb(102, 255, 0)');
  await doItem(page, lista.find((i) => i.grupo === g)).getByTestId('certo').click();
  await expect.poll(() => verde(2)).not.toBe('rgb(102, 255, 0)');
});

for (const largura of [320, 390]) {
  test(`${largura} px: a barra de cima fica numa linha, com Séries e Copiar de 44 px ou mais`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 700 });
    await page.goto('/conferir/');
    await doItem(page, unico).getByTestId('certo').click();
    await page.getByTestId('serie').last().click();
    const caixas = await Promise.all(['contador', 'ir-series', 'copiar'].map((t) => page.getByTestId(t).boundingBox()));
    const [c, series, copiar] = caixas;
    expect(series.height).toBeGreaterThanOrEqual(44);
    expect(copiar.height).toBeGreaterThanOrEqual(44);
    expect(Math.abs(series.y - copiar.y)).toBeLessThan(2);
    expect(c.y + c.height).toBeLessThanOrEqual(copiar.y + copiar.height + 1);
    expect(c.x + c.width).toBeLessThanOrEqual(series.x + 1);
    expect(copiar.x + copiar.width).toBeLessThanOrEqual(largura);
    expect(await barraBaixo(page)).toBeLessThan(80);
    await expect(page.getByTestId('contador')).toHaveText(`1 de ${total} conferidos`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
}

test('Copiar: a mensagem aparece logo abaixo da barra, de qualquer ponto da página', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/conferir/');
  await page.getByTestId('serie').last().click();
  await page.getByTestId('copiar').click();
  const msg = page.getByTestId('mensagem');
  await expect(msg).toHaveText('Copiado. Cole na conversa do projeto.');
  await expect(msg).toBeInViewport();
  expect((await msg.boundingBox()).y).toBeLessThan(await barraBaixo(page));
  await expect(page.getByText('Copiar resultado')).toHaveCount(0);
});

test('Copiar sem permissão: a caixa com o texto fica na barra e o Fechar a esconde', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/conferir/');
  await page.getByTestId('serie').last().click();
  await page.getByTestId('copiar').click();
  const caixa = page.getByTestId('resultado');
  await expect(caixa).toBeVisible();
  await expect(caixa).toBeInViewport();
  const b = await caixa.boundingBox();
  expect(b.y + b.height).toBeLessThanOrEqual(await barraBaixo(page) + 1);
  const fechar = page.getByTestId('fechar');
  expect((await fechar.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await fechar.click();
  await expect(caixa).toBeHidden();
  await expect(page.getByTestId('mensagem')).toHaveText('');
});

test('a explicação diz Copiar e não "Copiar resultado"', async ({ page }) => {
  await page.goto('/conferir/');
  await expect(page.getByText('Compare cada número com o manual do carro e toque em Certo ou Errado. Pode parar e continuar outro dia. Quando quiser, toque em Copiar e cole o texto na conversa do projeto.')).toBeVisible();
});

test('toque duplo: depois do Certo a página anda e o segundo toque, no mesmo ponto, não marca o próximo', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/conferir/');
  const alvos = [3, 10, 20, 40, 60].map((k) => lista[k]);
  for (const [n, item] of alvos.entries()) {
    const proximo = lista[lista.indexOf(item) + 1];
    // põe o Certo deste item no ponto da tela onde o Certo do próximo vai parar depois que a página andar
    const [x, y] = await page.evaluate(([ids, idsProximo]) => {
      const q = (v) => document.querySelector(`[data-ids="${v.join(' ')}"]`);
      const barra = document.getElementById('barra').getBoundingClientRect().bottom;
      const prox = q(idsProximo);
      const certoProx = prox.querySelector('[data-teste="certo"]').getBoundingClientRect();
      const alvoY = barra + 8 + (certoProx.top - prox.getBoundingClientRect().top) + certoProx.height / 2;
      const certo = q(ids).querySelector('[data-teste="certo"]');
      const r = certo.getBoundingClientRect();
      window.scrollBy(0, r.top + r.height / 2 - alvoY);
      const a = certo.getBoundingClientRect();
      return [a.left + a.width / 2, a.top + a.height / 2];
    }, [item.ids, proximo.ids]);
    await page.mouse.click(x, y);
    await page.mouse.click(x, y);
    await expect(page.getByTestId('contador')).toHaveText(`${n + 1} de ${total} conferidos`);
    await expect(doItem(page, item).getByTestId('certo')).toHaveAttribute('aria-pressed', 'true');
    await expect(doItem(page, proximo).getByTestId('certo')).toHaveAttribute('aria-pressed', 'false');
    await page.waitForTimeout(PAUSA_DEPOIS_DE_ANDAR_MS + 150);
  }
});

test('depois da pausa, o Certo e o Errado voltam a responder', async ({ page }) => {
  await page.goto('/conferir/');
  await doItem(page, lista[0]).getByTestId('certo').click();
  await page.waitForTimeout(PAUSA_DEPOIS_DE_ANDAR_MS + 150);
  await doItem(page, lista[1]).getByTestId('errado').click();
  await expect(page.getByTestId('contador')).toHaveText(`2 de ${total} conferidos`);
});

test('Errado leva o cursor para o campo: quem digita logo depois do toque não perde a resposta', async ({ page }) => {
  await page.goto('/conferir/');
  const item = doItem(page, unico);
  await item.getByTestId('errado').click();
  await page.keyboard.type('M 999');
  await expect(item.getByLabel('Qual é o certo?')).toHaveValue('M 999');
  await expect(item.getByTestId('errado')).toHaveAttribute('aria-pressed', 'true');
  expect((await guardado(page)).respostas[unico.id].texto).toBe('M 999');
});

test('o que ele digitou volta ao marcar Errado de novo, mesmo depois de passar por Certo; no texto só com o estado errado', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/conferir/');
  const item = doItem(page, unico);
  await item.getByTestId('errado').click();
  await page.keyboard.type('6,5 L');
  await page.waitForTimeout(PAUSA_DEPOIS_DE_ANDAR_MS + 150);
  await item.getByTestId('errado').click(); // desfaz
  await expect(item.getByTestId('errado')).toHaveAttribute('aria-pressed', 'false');
  await page.waitForTimeout(PAUSA_DEPOIS_DE_ANDAR_MS + 150);
  await item.getByTestId('certo').click();
  await page.waitForTimeout(PAUSA_DEPOIS_DE_ANDAR_MS + 150);
  await page.getByTestId('copiar').click();
  let linhas = (await page.evaluate(() => navigator.clipboard.readText())).split(/\r?\n/);
  expect(linhas).toContain(`${unico.id} (${unico.valor}): certo`);
  expect(linhas.join('\n')).not.toContain('6,5 L');
  await page.waitForTimeout(PAUSA_DEPOIS_DE_ANDAR_MS + 150);
  await item.getByTestId('errado').click();
  await expect(item.getByLabel('Qual é o certo?')).toHaveValue('6,5 L');
  await page.reload();
  await expect(doItem(page, unico).getByLabel('Qual é o certo?')).toHaveValue('6,5 L');
  await page.getByTestId('copiar').click();
  linhas = (await page.evaluate(() => navigator.clipboard.readText())).split(/\r?\n/);
  expect(linhas).toContain(`${unico.id} (${unico.valor}): errado → 6,5 L`);
});

test('guardado estragado: resposta null não derruba a página e o item volta sem resposta', async ({ page }) => {
  const erros = coletarErros(page);
  const outro = lista.find((i) => i !== unico && i.ids.length === 1);
  const bom = responder({}, outro, 'certo');
  await semear(page, { [unico.id]: null, ...bom, x1: 7, x2: { estado: 'xpto', texto: '', assinatura: 'a' }, x3: { estado: 'certo', texto: 5, assinatura: 'a' } },
    { digitados: { [unico.id]: null } });
  await page.goto('/conferir/');
  await expect(page.getByTestId('item')).toHaveCount(total);
  await expect(page.getByTestId('contador')).toHaveText(`1 de ${total} conferidos`);
  await expect(doItem(page, unico).getByTestId('certo')).toHaveAttribute('aria-pressed', 'false');
  await doItem(page, unico).getByTestId('errado').click();
  await expect(page.getByTestId('contador')).toHaveText(`2 de ${total} conferidos`);
  expect(erros).toEqual([]);
});

test('duas abas: o que uma marca, a outra mostra no cartão, no índice e no contador', async ({ page, context }) => {
  await page.goto('/conferir/');
  const outra = await context.newPage();
  await outra.goto('/conferir/');
  const g = unico.grupo;
  const quantos = lista.filter((x) => x.grupo === g).length;
  await doItem(page, unico).getByTestId('errado').click();
  await page.keyboard.type('6,5 L');
  const indiceDele = outra.getByTestId('serie').nth(grupos.indexOf(g));
  await expect(outra.getByTestId('contador')).toHaveText(`1 de ${total} conferidos`);
  await expect(indiceDele).toContainText(`1 de ${quantos}`);
  await expect(doItem(outra, unico).getByTestId('errado')).toHaveAttribute('aria-pressed', 'true');
  await expect(doItem(outra, unico).getByLabel('Qual é o certo?')).toHaveValue('6,5 L');
  // e de volta: desfazer na outra aba
  await doItem(outra, unico).getByTestId('errado').click();
  await expect(page.getByTestId('contador')).toHaveText(`0 de ${total} conferidos`);
  await expect(doItem(page, unico).getByTestId('errado')).toHaveAttribute('aria-pressed', 'false');
});

test('item de várias séries: uma linha por série, com o modelo quando há e os anos', async ({ page }) => {
  await page.goto('/conferir/');
  const r130 = lista.find((i) => i.rotulo === 'Parafuso da roda' && i.valor === '130 Nm' && i.ids.length > 1);
  const linhas = await doItem(page, r130).getByTestId('series').locator('li').allTextContents();
  expect(linhas).toEqual([
    'Classe C · W205 · 2019 a 2021', 'GLA · H247 · todos os anos', 'GLB · X247 · todos os anos',
    'Classe A · W177 · todos os anos', 'Classe A · V177 · todos os anos', 'CLA · C118 · todos os anos',
  ]);
  const r150 = lista.find((i) => i.rotulo === 'Parafuso da roda' && i.valor === '150 Nm' && i.ids.length > 1);
  await expect(doItem(page, r150).getByTestId('series').getByText('GLC · X253 · GLC 220 d · todos os anos')).toHaveCount(1);
});

// ---------------------------------------------------------------- 0.2.1: toque duplo em qualquer botão que mexe a tela

const DEPOIS_DE_PAUSAR = PAUSA_DEPOIS_DE_ANDAR_MS + 150;
const dois = async (page, x, y) => {
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(120);
  await page.touchscreen.tap(x, y);
};
const nenhumMarcado = (page) => expect(page.getByTestId('contador')).toHaveText(`0 de ${total} conferidos`);

test('toque duplo em cada botão do índice: o segundo toque cai num Certo ou Errado e não marca nada', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/conferir/');
  let testados = 0;
  for (let i = 0; i <= grupos.length; i++) {
    // acha um ponto onde, depois que o índice levar ao grupo, um Certo ou Errado vai estar, e põe o botão do índice nesse ponto
    const ponto = await page.evaluate((n) => {
      const botao = document.querySelectorAll('[data-teste="serie"]')[n];
      const destino = document.querySelectorAll('[data-teste="grupo"], [data-teste="sem-numero"]')[n];
      const antes = window.scrollY;
      const barra = document.getElementById('barra').getBoundingClientRect().bottom;
      const centro = () => { const r = botao.getBoundingClientRect(); return r.top + r.height / 2; };
      const doBotao = botao.getBoundingClientRect();
      const y0 = centro();
      destino.scrollIntoView({ block: 'start' });
      const candidatos = [...document.querySelectorAll('[data-teste="certo"], [data-teste="errado"]')].map((b) => b.getBoundingClientRect())
        .filter((r) => r.top >= barra && r.bottom <= window.innerHeight && r.left + r.width / 2 > doBotao.left && r.left + r.width / 2 < doBotao.right)
        .map((r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 }));
      window.scrollTo(0, antes);
      const maximo = document.documentElement.scrollHeight - window.innerHeight;
      for (const c of candidatos) {
        const novo = antes + (y0 - c.y);
        if (novo < 0 || novo > maximo || c.y < barra + 4) continue;
        window.scrollTo(0, novo);
        if (Math.abs(centro() - c.y) < 1 && botao.contains(document.elementFromPoint(c.x, c.y))) return c;
      }
      return null;
    }, i);
    // os primeiros botões do índice ficam acima de qualquer Certo ou Errado que o grupo mostre: ali não há ponto onde o defeito apareça
    if (ponto === null) continue;
    testados += 1;
    await dois(page, ponto.x, ponto.y);
    await nenhumMarcado(page);
    await page.waitForTimeout(DEPOIS_DE_PAUSAR);
  }
  expect(testados).toBeGreaterThanOrEqual(grupos.length - 3);
});

test('toque duplo em Fechar, com a página rolada até três cartões: o segundo toque não marca nenhum item', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  for (const k of [5, 30, 70]) {
    await page.goto('/conferir/'); // a permissão de copiar fica negada: a caixa abre
    await page.getByTestId('copiar').click();
    await expect(page.getByTestId('resultado')).toBeVisible();
    const ponto = await page.evaluate(async (n) => {
      const quadro = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      const caixa = document.getElementById('caixa-copia');
      window.scrollTo(0, 1500); // a barra só fica presa no alto com a página rolada
      await quadro();
      const f = document.getElementById('fechar').getBoundingClientRect();
      const p = { x: f.left + f.width / 2, y: f.top + f.height / 2 };
      const botoes = [...document.querySelectorAll('[data-ids]')][n].querySelectorAll('[data-teste="certo"], [data-teste="errado"]');
      const botao = [...botoes].find((b) => { const r = b.getBoundingClientRect(); return r.left < p.x && r.right > p.x; });
      // com a caixa fechada, põe esse botão sob o dedo; depois reabre e confere que o ponto do Fechar não se mexeu
      for (let volta = 0; volta < 3; volta++) {
        caixa.hidden = true;
        await quadro();
        const r = botao.getBoundingClientRect();
        window.scrollBy(0, r.top + r.height / 2 - p.y);
        await quadro();
        caixa.hidden = false;
        await quadro();
        caixa.hidden = true;
        await quadro();
        const sob = document.elementFromPoint(p.x, p.y);
        caixa.hidden = false;
        await quadro();
        if (sob === botao) return p;
      }
      return null;
    }, k);
    expect(ponto, `cartão ${k}`).not.toBeNull();
    await dois(page, ponto.x, ponto.y);
    await expect(page.getByTestId('resultado')).toBeHidden();
    await nenhumMarcado(page);
  }
});

test('toque duplo em Errado: o item continua errado, com o campo aberto', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/conferir/');
  const item = doItem(page, lista[8]);
  await item.scrollIntoViewIfNeeded();
  const r = await item.getByTestId('errado').boundingBox();
  await dois(page, r.x + r.width / 2, r.y + r.height / 2);
  await expect(item.getByTestId('errado')).toHaveAttribute('aria-pressed', 'true');
  await expect(item.getByLabel('Qual é o certo?')).toBeVisible();
  await expect(page.getByTestId('contador')).toHaveText(`1 de ${total} conferidos`);
});

test('Certo num item e, 120 ms depois, toque onde está o Errado do seguinte: só o primeiro fica marcado', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/conferir/');
  const item = lista[12];
  const proximo = lista[13];
  const [certo, errado] = await page.evaluate(([ids, idsProximo]) => {
    const q = (v) => document.querySelector(`[data-ids="${v.join(' ')}"]`);
    const barra = document.getElementById('barra').getBoundingClientRect().bottom;
    const prox = q(idsProximo);
    const e = prox.querySelector('[data-teste="errado"]').getBoundingClientRect();
    const topo = prox.getBoundingClientRect().top;
    q(ids).scrollIntoView({ block: 'center' });
    const c = q(ids).querySelector('[data-teste="certo"]').getBoundingClientRect();
    // o cartão do seguinte vai parar logo abaixo da barra, como no scrollIntoView do Certo
    return [[c.left + c.width / 2, c.top + c.height / 2], [e.left + e.width / 2, barra + 8 + (e.top - topo) + e.height / 2]];
  }, [item.ids, proximo.ids]);
  await page.touchscreen.tap(...certo);
  await page.waitForTimeout(120);
  await page.touchscreen.tap(...errado);
  await expect(page.getByTestId('contador')).toHaveText(`1 de ${total} conferidos`);
  await expect(doItem(page, item).getByTestId('certo')).toHaveAttribute('aria-pressed', 'true');
  await expect(doItem(page, proximo).getByTestId('errado')).toHaveAttribute('aria-pressed', 'false');
});
