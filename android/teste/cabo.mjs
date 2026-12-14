// Fala com o celular (ou com o emulador) pelo cabo: comandos do adb e JavaScript dentro da página do Kolbi.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const ADB = process.env.ADB ?? 'adb';
export const PACOTE = 'br.kolbi.app';
const PORTA = 9333;

export const adb = (...args) => execFileSync(ADB, args, { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] });
export const sh = (comando) => adb('shell', comando).trim();
export const foto = (arquivo) => writeFileSync(arquivo, execFileSync(ADB, ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 }));
export const esperar = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

/** Repete até dar certo; no fim do prazo, erra dizendo o que faltou. */
export async function ate(oque, teste, ms = 30000) {
  const fim = Date.now() + ms;
  let ultimo = '';
  while (Date.now() < fim) {
    try { const r = await teste(); if (r) return r; ultimo = String(r); } catch (e) { ultimo = e.message; }
    await esperar(500);
  }
  throw new Error(`não aconteceu: ${oque} (${ultimo})`);
}

/** As páginas vivas dentro do app. O certo é uma: duas são dois Kolbis disputando a mesma memória. */
export async function paginas() {
  const pid = sh(`pidof ${PACOTE}`);
  adb('forward', `tcp:${PORTA}`, `localabstract:webview_devtools_remote_${pid}`);
  return (await (await fetch(`http://127.0.0.1:${PORTA}/json`)).json()).filter((p) => p.type === 'page');
}

/** Roda código na página aberta no app e devolve o resultado. Aceita promessa. */
export async function naPagina(codigo) {
  const [alvo] = await paginas();
  if (!alvo) throw new Error('nenhuma página aberta');
  const linha = new WebSocket(alvo.webSocketDebuggerUrl);
  try {
    return await new Promise((ok, erro) => {
      linha.onopen = () => linha.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: codigo, awaitPromise: true, returnByValue: true } }));
      linha.onerror = () => erro(new Error('a página não respondeu'));
      linha.onmessage = (m) => {
        const r = JSON.parse(m.data);
        if (r.id !== 1) return;
        if (r.result?.exceptionDetails) erro(new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text));
        else ok(r.result?.result?.value);
      };
      setTimeout(() => erro(new Error('a página demorou')), 20000);
    });
  } finally { linha.close(); }
}

export const situacao = async () => JSON.parse(await naPagina('KolbiNativo.situacao()'));
/** Qual tela está na frente. */
export const naFrente = () => /(?:topResumedActivity|mResumedActivity|ResumedActivity)[^\n]*?\s([\w.]+\/[\w.$]+)/.exec(sh('dumpsys activity activities'))?.[1] ?? '';
