import { test, expect } from '@playwright/test';
import { coletarErros, instalarVoz, dizer, falas, falharEscuta, segurarFala, soltarFala } from './ajuda.js';
import { paraFala } from '../../src/voz/falar.js';
import { FONTES, VERSOES, DADOS } from '../../src/base/carros.js';

const SAUDACAO = 'Oi! Eu sou o Kolbi. Qual é o carro?';
const body = (page) => page.locator('body');
const escutas = (page) => page.evaluate(() => window.__voz.escutas);
const versao = VERSOES.find((v) => v.id === 'c200-w206');
const oleo = DADOS.find((d) => d.id === 'w206-oleo');
const seloDe = (situacao) => (situacao === 'confirmado' ? 'CONFERIDO' : 'A CONFERIR');
const sufixo = (situacao) => (situacao === 'a_conferir' ? ', ainda a conferir.' : '.');

/** Abre, acorda o Kolbi e espera a escuta abrir de verdade. */
async function acordar(page, { query = '?parado=1', opcoes } = {}) {
  await instalarVoz(page, opcoes);
  await page.goto(`/${query}`);
  await page.getByTestId('acordar').click();
  await expect(body(page)).toHaveAttribute('data-expressao', 'ouvindo');
  await page.waitForFunction(() => window.__voz.escuta?.aberta === true);
}
const toque = (page) => page.getByTestId('falar').click();
const ouvindo = (page) => expect(body(page)).toHaveAttribute('data-expressao', 'ouvindo');

test('acordar: cumprimenta no próprio toque, ouve, entende o carro e mostra o cartão', async ({ page }) => {
  const erros = coletarErros(page);
  await instalarVoz(page);
  await page.goto('/?parado=1');
  await expect(page.getByTestId('falar')).toBeHidden();
  await page.getByTestId('acordar').click();
  await expect(page.getByTestId('falar')).toBeVisible();
  await expect(page.getByTestId('falar')).toHaveAttribute('aria-label', 'Falar com o Kolbi');
  await expect(body(page)).toHaveAttribute('data-expressao', 'ouvindo');
  expect(await falas(page)).toEqual([SAUDACAO]);
  // (a) a primeira fala saiu no mesmo toque, sem await antes: o Chrome só libera a voz num gesto
  expect(await page.evaluate(() => window.__voz.falasNoToque[0])).toBe(true);
  await expect(page.getByTestId('legenda')).toHaveText('Pode falar…');

  await dizer(page, 'C 200 2022');
  await expect(page.getByTestId('cartao')).toBeVisible();
  await expect(page.getByTestId('cartao-valor')).toHaveText(versao.serie);
  await expect(page.getByTestId('cartao-titulo')).toHaveText('C 200 · 2022 · W206');
  await expect(page.getByTestId('cartao-fonte')).toHaveText(FONTES[versao.fontes[0]].titulo);
  await expect(page.getByTestId('cartao-selo')).toHaveText(seloDe(versao.situacao));
  await expect.poll(() => falas(page)).toHaveLength(2);
  expect((await falas(page))[1]).toBe(paraFala(`${versao.modelo}, 2022: série ${versao.serie}, motor ${versao.motor}${sufixo(versao.situacao)} Quer saber o quê?`));
  expect(erros).toEqual([]);
});

test('"quanto de óleo": o número grande, o selo, a fonte e a fala vêm da base', async ({ page }) => {
  const erros = coletarErros(page);
  await acordar(page, { query: '?parado=1&debug=1' });
  await dizer(page, 'C 200 2022');
  await expect(page.getByTestId('cartao')).toBeVisible();
  await ouvindo(page); // ele perguntou "Quer saber o quê?" e já reabriu a escuta, sem toque
  await dizer(page, ['quanto de óleo', 'quanto de oleo']);
  await expect(page.getByTestId('cartao-valor')).toHaveText(oleo.valor);
  await expect(page.getByTestId('cartao-rotulo')).toHaveText('Óleo do motor');
  await expect(page.getByTestId('cartao-selo')).toHaveText(seloDe(oleo.situacao));
  await expect(page.getByTestId('cartao-fonte')).toHaveText(FONTES[oleo.fontes[0]].titulo);
  await expect.poll(() => falas(page)).toHaveLength(3);
  const dita = (await falas(page))[2];
  expect(dita).toBe(`${oleo.fala}${sufixo(oleo.situacao)}`);
  // o painel mostra o que foi ouvido, o estado da escuta e a voz
  await expect(page.getByTestId('ouvi')).toHaveText('Ouvi: quanto de óleo');
  await expect(page.getByTestId('escuta')).toHaveText('Escuta: ok');
  await expect(page.getByTestId('voz')).toHaveText('Voz: português');
  expect(erros).toEqual([]);
});

test('"óleo do câmbio": o cartão anterior sai e ele manda para o WIS', async ({ page }) => {
  const erros = coletarErros(page);
  await acordar(page);
  await dizer(page, 'C 200 2022');
  await expect(page.getByTestId('cartao')).toBeVisible();
  await ouvindo(page);
  await segurarFala(page); // a legenda com a resposta só dura enquanto ele fala; depois vem o aviso de toque
  await dizer(page, 'óleo do câmbio');
  await expect(page.getByTestId('cartao')).toBeHidden();
  await expect.poll(() => falas(page)).toHaveLength(3);
  expect((await falas(page))[2]).toBe(paraFala('Isso eu não tenho confirmado. Confere no WIS.')); // a voz soletra W I S
  await expect(page.getByTestId('legenda')).toHaveText('Isso eu não tenho confirmado. Confere no WIS.');
  await soltarFala(page);
  await expect(page.getByTestId('legenda')).toHaveText('Toque em mim para falar.');
  expect(erros).toEqual([]);
});

test('microfone bloqueado: fala e mostra o caminho na tela', async ({ page }) => {
  const erros = coletarErros(page);
  await acordar(page, { query: '?parado=1&debug=1' });
  await falharEscuta(page, 'not-allowed');
  await expect.poll(() => falas(page)).toEqual([SAUDACAO, 'Preciso do microfone. Libera ele pra mim.']);
  await expect(page.getByTestId('legenda')).toHaveText('Chrome → ⋮ → Configurações → Configurações do site → Microfone → liberar o Kolbi');
  await expect(page.getByTestId('escuta')).toHaveText('Escuta: bloqueado');
  expect(erros).toEqual([]);
});

test('sem internet: fala e escreve', async ({ page }) => {
  const erros = coletarErros(page);
  await acordar(page);
  await falharEscuta(page, 'network');
  await expect.poll(() => falas(page)).toEqual([SAUDACAO, 'Estou sem internet. Sem ela eu não escuto.']);
  await expect(page.getByTestId('legenda')).toHaveText('Estou sem internet. Sem ela eu não escuto.');
  expect(erros).toEqual([]);
});

test('(b) depois de qualquer erro de escuta, o próximo toque abre a escuta de novo', async ({ page }) => {
  const erros = coletarErros(page);
  await acordar(page);
  let esperadas = 1;
  for (const codigo of ['network', 'not-allowed', 'audio-capture', 'service-not-allowed', 'language-not-supported', 'no-speech']) {
    await falharEscuta(page, codigo);
    await expect(body(page)).toHaveAttribute('data-expressao', /^(neutro|curioso)$/);
    await expect.poll(() => page.evaluate(() => window.__voz.pendentes.length === 0 && !window.__voz.escuta)).toBe(true);
    expect(await escutas(page)).toBe(esperadas); // não reabre sozinho
    await toque(page);
    esperadas++;
    await expect.poll(() => escutas(page)).toBe(esperadas);
    await ouvindo(page);
  }
  expect(erros).toEqual([]);
});

test('toque durante a fala corta a fala e só então abre a escuta', async ({ page }) => {
  const erros = coletarErros(page);
  await instalarVoz(page);
  await page.goto('/?parado=1');
  await segurarFala(page);
  await page.getByTestId('acordar').click();
  await expect.poll(() => falas(page)).toEqual([SAUDACAO]);
  expect(await escutas(page)).toBe(0);
  await toque(page);
  expect(await page.evaluate(() => window.__voz.canceladas)).toBeGreaterThan(0);
  await expect.poll(() => escutas(page)).toBe(1);
  await ouvindo(page);
  await soltarFala(page); // o fim velho da saudação não reabre nem fala de novo
  await page.waitForTimeout(400);
  expect(await escutas(page)).toBe(1);
  expect(await falas(page)).toEqual([SAUDACAO]);
  expect(erros).toEqual([]);
});

test('toque com a escuta aberta cancela e volta ao neutro; toque de novo abre', async ({ page }) => {
  await acordar(page);
  await toque(page);
  await expect(body(page)).toHaveAttribute('data-expressao', 'neutro');
  await expect(page.getByTestId('legenda')).toBeHidden();
  await page.getByTestId('falar').focus();
  await page.keyboard.press('Enter'); // teclado (detail 0) vale em qualquer lugar
  await expect.poll(() => escutas(page)).toBe(2);
});

test('toque no canto não abre a escuta, e 3 toques abrem o painel; tocar no painel também não', async ({ page }) => {
  const erros = coletarErros(page);
  await acordar(page);
  await falharEscuta(page, 'no-speech'); // vazio: volta ao neutro, parado
  await expect(body(page)).toHaveAttribute('data-expressao', 'neutro');
  await page.touchscreen.tap(20, 20);
  await page.waitForTimeout(300);
  expect(await escutas(page)).toBe(1);
  await expect(body(page)).toHaveAttribute('data-expressao', 'neutro');
  await page.touchscreen.tap(30, 30);
  await page.touchscreen.tap(40, 40);
  await expect(page.getByTestId('painel')).toBeVisible();
  await page.waitForTimeout(300);
  expect(await escutas(page)).toBe(1);
  // (c) com o painel aberto por cima, tocar nele não abre a escuta
  await page.getByTestId('fps').click();
  await page.getByTestId('versao').click();
  await page.waitForTimeout(300);
  expect(await escutas(page)).toBe(1);
  await expect(body(page)).toHaveAttribute('data-expressao', 'neutro');
  expect(erros).toEqual([]);
});

test('o cartão some 20 s depois do fim da fala', async ({ page }) => {
  await page.clock.install();
  await acordar(page);
  await dizer(page, 'C 200 2022');
  await expect(page.getByTestId('cartao')).toBeVisible();
  await page.clock.runFor(1000);
  await expect(page.getByTestId('cartao')).toBeVisible();
  await page.clock.runFor(15000);
  await expect(page.getByTestId('cartao')).toBeVisible();
  await page.clock.runFor(6000);
  await expect(page.getByTestId('cartao')).toBeHidden();
});

test('com o cartão, o olho esquerdo é redesenhado na metade esquerda e nada fica atrás do cartão', async ({ page }) => {
  await acordar(page);
  await dizer(page, 'C 200 2022');
  await expect(page.getByTestId('cartao')).toBeVisible();
  await page.waitForTimeout(500); // a transição do fator dura 300 ms
  const r = await page.evaluate(() => {
    const c = document.querySelector('[data-teste="olhos"]');
    const k = c.width / innerWidth;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const ambar = (x, y) => { const i = (Math.round(y * k) * c.width + Math.round(x * k)) * 4; return d[i] > 100 && d[i + 2] < 40; };
    let atras = 0;
    for (let y = 0; y < c.height; y++) {
      for (let x = Math.round(0.56 * c.width); x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (d[i] + d[i + 1] > 40) atras++;
      }
    }
    // olho esquerdo com os olhos na largura 0,54: centro em L/2 - 0,34 × min(altura, L/2)
    const L = innerWidth * 0.54;
    const xEsq = L / 2 - 0.34 * Math.min(innerHeight, L / 2);
    return { esquerdo: ambar(xEsq, innerHeight / 2), antes: ambar(innerWidth / 2 - 0.34 * Math.min(innerHeight, innerWidth / 2) + 120, innerHeight / 2), atras };
  });
  expect(r.esquerdo).toBe(true);
  expect(r.atras).toBe(0);
});

test('sem speechSynthesis a resposta aparece escrita e o ciclo segue', async ({ page }) => {
  await page.clock.install();
  const erros = coletarErros(page);
  await instalarVoz(page, { semSintese: true });
  await page.goto('/?parado=1');
  await page.getByTestId('acordar').click();
  await expect(page.getByTestId('legenda')).toHaveText(SAUDACAO);
  await page.clock.runFor(5000); // o tempo de ler a saudação
  await expect(body(page)).toHaveAttribute('data-expressao', 'ouvindo');
  await dizer(page, 'C 200 2022');
  const fala = `${versao.modelo}, 2022: série ${versao.serie}, motor ${versao.motor}${sufixo(versao.situacao)} Quer saber o quê?`;
  await expect(page.getByTestId('legenda')).toHaveText(fala);
  await expect(page.getByTestId('cartao')).toBeVisible();
  expect(erros).toEqual([]);
});

test('página escondida cancela a escuta e volta ao neutro', async ({ page }) => {
  const erros = coletarErros(page);
  await acordar(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(body(page)).toHaveAttribute('data-expressao', 'neutro');
  expect(await page.evaluate(() => window.__voz.escuta)).toBeNull();
  expect(erros).toEqual([]);
});

test('com ?expressao a conversa fica desligada', async ({ page }) => {
  await instalarVoz(page);
  await page.goto('/?expressao=curioso&parado=1');
  await page.getByTestId('acordar').click();
  await expect(page.getByTestId('falar')).toBeHidden();
  await page.waitForTimeout(300);
  expect(await falas(page)).toEqual([]);
  expect(await escutas(page)).toBe(0);
  await expect(body(page)).toHaveAttribute('data-expressao', 'curioso');
});

test('sem reconhecimento de voz: fala e escreve o motivo', async ({ page }) => {
  const erros = coletarErros(page);
  await instalarVoz(page, { semReconhecimento: true });
  await page.goto('/?parado=1');
  await page.getByTestId('acordar').click();
  await expect.poll(() => falas(page)).toEqual([SAUDACAO, 'Esse navegador não escuta. Me abre no Chrome.']);
  expect(erros).toEqual([]);
});

test.describe('Firefox', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:162.0) Gecko/20100101 Firefox/162.0' });
  test('depois da saudação a legenda manda abrir no Chrome e a fala sai', async ({ page }) => {
    const erros = coletarErros(page);
    await instalarVoz(page);
    await page.goto('/?parado=1');
    await page.getByTestId('acordar').click();
    await expect(page.getByTestId('legenda')).toHaveText('Esse navegador não escuta. Me abre no Chrome.');
    await expect.poll(() => falas(page)).toEqual([SAUDACAO, 'Esse navegador não escuta. Me abre no Chrome.']);
    expect(await escutas(page)).toBe(0);
    expect(erros).toEqual([]);
  });
});
