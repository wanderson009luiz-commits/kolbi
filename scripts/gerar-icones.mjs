// Gera os 3 ícones do app: node scripts/gerar-icones.mjs
// Serve o repositório por http (módulos ES não carregam por file://), desenha scripts/icone.html
// no Chromium do Playwright e salva os PNGs. Ao terminar não sobra servidor aberto.
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const raiz = resolve(fileURLToPath(new URL('..', import.meta.url)));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const ICONES = [['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512]];

const servidor = createServer(async (req, res) => {
  const caminho = normalize(join(raiz, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!caminho.startsWith(raiz)) { res.writeHead(403).end(); return; }
  try {
    const corpo = await readFile(caminho);
    res.writeHead(200, { 'content-type': TIPOS[extname(caminho)] || 'application/octet-stream' }).end(corpo);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
const { port } = servidor.address();

const navegador = await chromium.launch();
try {
  await mkdir(join(raiz, 'icons'), { recursive: true });
  for (const [arquivo, tamanho] of ICONES) {
    const pagina = await navegador.newPage({ viewport: { width: tamanho, height: tamanho }, deviceScaleFactor: 1 });
    pagina.on('pageerror', (e) => { throw e; });
    await pagina.goto(`http://127.0.0.1:${port}/scripts/icone.html?tamanho=${tamanho}`);
    await pagina.waitForFunction(() => document.title === 'pronto');
    await writeFile(join(raiz, 'icons', arquivo), await pagina.locator('#icone').screenshot({ type: 'png' }));
    await pagina.close();
    console.log(`icons/${arquivo} ${tamanho}x${tamanho}`);
  }
} finally {
  await navegador.close();
  servidor.close();
}
