import { it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { VERSAO } from '../../src/versao.js';

const sw = readFileSync('sw.js', 'utf8');
const listar = (pasta) => readdirSync(pasta, { recursive: true })
  .map((f) => `${pasta}/${String(f).replaceAll('\\', '/')}`)
  .filter((f) => statSync(f).isFile());

it('service worker e app têm a mesma versão', () => {
  expect(sw).toContain(`const VERSAO = '${VERSAO}'`);
});
it('o cache tem todos os arquivos do app, e só arquivos que existem', () => {
  for (const f of ['index.html', 'manifest.webmanifest', ...listar('src'), ...listar('icons')]) expect(sw).toContain(`'./${f}'`);
  for (const [, f] of sw.matchAll(/'\.\/([^']+)'/g)) expect(existsSync(f)).toBe(true);
});
it('trocar um arquivo do ouvido do nome obriga a subir o número do cache dele', () => {
  const tamanhos = Object.fromEntries(listar('src/nome').filter((f) => /sherpa/.test(f)).map((f) => [f, statSync(f).size]));
  expect({ cache: /CACHE_PESADO = '([^']+)'/.exec(sw)[1], tamanhos }).toEqual({
    cache: 'kolbi-ouvido-1',
    tamanhos: {
      'src/nome/LICENCA-sherpa-onnx.txt': 11358,
      'src/nome/sherpa-onnx-kws.js': 10175,
      'src/nome/sherpa-onnx-wasm-kws-main.data': 5449043,
      'src/nome/sherpa-onnx-wasm-kws-main.js': 79701,
      'src/nome/sherpa-onnx-wasm-kws-main.wasm': 13176245,
    },
  });
});
it('ícones com o tamanho certo', () => {
  const tam = (f) => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  expect(tam('icons/icon-192.png')).toEqual([192, 192]);
  expect(tam('icons/icon-512.png')).toEqual([512, 512]);
  expect(tam('icons/icon-maskable-512.png')).toEqual([512, 512]);
});
it('conferir/ e teste-voz/ ficam fora do cache: são páginas de apoio, abertas pela rede', () => {
  expect(sw).not.toContain('conferir');
  expect(sw).not.toContain('teste-voz');
});
it('o workflow publica conferir/ junto com o app', () => {
  const pages = readFileSync('.github/workflows/pages.yml', 'utf8');
  expect(pages).toMatch(/for item in [^\n]*\bconferir\b/);
});
