// Baixa o ouvido e a voz da cabeça do celular, lendo a lista do próprio app, para o emulador receber pelo cabo. O pensamento (2,4 GB) não cabe nele.
import { createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const lista = readFileSync(join(AQUI, '..', 'app', 'src', 'main', 'java', 'br', 'kolbi', 'app', 'Bagagem.java'), 'utf8');
const lugar = Object.fromEntries([...lista.matchAll(/String (OUVIDO|VOZ) = "([^"]+)"/g)].map((m) => [m[1], m[2]]));
const pecas = [...lista.matchAll(/new Peca\("([^"]+)", (OUVIDO|VOZ), "([^"]+)"/g)];
if (pecas.length !== 11) throw new Error(`esperava 11 arquivos, achei ${pecas.length}`);
await Promise.all(pecas.map(async ([, pasta, deOnde, arquivo]) => {
  const r = await fetch(`https://huggingface.co/${lugar[deOnde]}/${arquivo}`);
  if (!r.ok) throw new Error(`${arquivo}: ${r.status}`);
  mkdirSync(join(AQUI, 'bagagem', pasta), { recursive: true });
  await pipeline(Readable.fromWeb(r.body), createWriteStream(join(AQUI, 'bagagem', pasta, arquivo)));
}));
console.log('chegou');
