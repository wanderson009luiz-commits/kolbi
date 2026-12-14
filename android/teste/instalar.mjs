// Põe o Kolbi no celular ligado pelo cabo e diz o que falta.
// node android/teste/instalar.mjs <kolbi.apk> [convite]      instala e abre
// node android/teste/instalar.mjs dono                       vira dono do aparelho (só sem nenhuma conta no celular)
import { adb, ate, esperar, naPagina, PACOTE, sh, situacao } from './cabo.mjs';

const [oque, convite] = process.argv.slice(2);
const tente = (f) => { try { return f(); } catch (e) { return `não deu: ${(e.stderr || e.message).trim().split('\n').at(-1)}`; } };
/** Só o tipo de cada conta: o nome dela é dado pessoal e não aparece aqui. */
const contas = () => [...sh('dumpsys account').matchAll(/Account \{name=.*?, type=([\w.]+)\}/g)].map((m) => m[1]).filter((t, i, l) => l.indexOf(t) === i);

console.log('aparelho:', sh('getprop ro.product.model'), '| Android', sh('getprop ro.build.version.release'), '| One UI', sh('getprop ro.build.version.oneui'), '| correção', sh('getprop ro.build.version.security_patch'));
console.log('navegador interno:', /versionName=(\S+)/.exec(sh('dumpsys package com.google.android.webview'))?.[1] ?? '?');
console.log('contas que impedem ser dono:', contas().join(', ') || 'nenhuma');

if (oque === 'dono') {
  console.log(tente(() => sh(`dpm set-device-owner ${PACOTE}/.Dono`)));
  sh(`am start -n ${PACOTE}/.Casa`);
} else if (oque) {
  const r = tente(() => adb('install', '-r', '-g', oque).trim().split('\n').at(-1));
  console.log('instalar:', r);
  if (r !== 'Success') process.exit(1);
  sh(`am start -n ${PACOTE}/.Casa${/^[\w-]{20,100}$/.test(convite ?? '') ? ` --es convite ${convite}` : ''}`);
}
await ate('o Kolbi abrir', async () => (await naPagina('document.body.dataset.expressao')), 60000);
await esperar(3000);
console.log('app:', JSON.stringify(await situacao()));
console.log('página:', await naPagina(`import('./src/versao.js').then((m) => JSON.stringify({ versao: m.VERSAO, aoVivo: document.body.dataset.vivo ?? 'não', aprovado: localStorage.getItem('kolbi.aprovado') === '1' }))`));
console.log('som:', /mode = (MODE_\w+)/i.exec(sh('dumpsys audio'))?.[1], '| bateria:', await naPagina('KolbiNativo.bateria()'));
