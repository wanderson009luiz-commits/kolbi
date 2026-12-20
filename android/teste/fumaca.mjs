// Prova do app num celular de mentira (emulador), do jeito que vai ser no A54:
// instala, vira dono do aparelho, tranca, ouve, sobrevive a reinício e à falta de internet, e sabe devolver o celular.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { adb, ate, esperar, foto, naFrente, naPagina, PACOTE, paginas, sh, situacao } from './cabo.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..', '..');
const SAIDA = join(AQUI, 'saida');
const APK = join(AQUI, 'kolbi.apk');
const TELA = `${PACOTE}/.Casa`;
const LOCAL = 'http://localhost:5190/';
mkdirSync(SAIDA, { recursive: true });

let n = 0;
async function passo(nome, fazer) {
  n++;
  const numero = String(n).padStart(2, '0');
  try {
    const r = await fazer();
    console.log(`ok ${numero} ${nome}${r ? ` — ${r}` : ''}`);
  } catch (e) {
    console.log(`FALHOU ${numero} ${nome}: ${e.message}`);
    try { foto(join(SAIDA, `falha-${numero}.png`)); } catch { /* sem tela */ }
    throw e;
  }
}
const conferir = (certo, oque) => { if (!certo) throw new Error(oque); };
const naCasa = () => ate('o Kolbi na frente', () => naFrente() === TELA, 60000);
/** Logo depois de ligar, o Android recria a tela uma vez, e a página cai no meio da pergunta: espera a mesma página durar. */
const assentar = () => ate('a página assentar', async () => { const nasceu = await naPagina('performance.timeOrigin'); await esperar(6000); return nasceu && await naPagina('performance.timeOrigin') === nasceu; }, 120000);
const peloIcone = () => sh(`monkey -p ${PACOTE} -c android.intent.category.LAUNCHER 1`);
const telaInicial = () => sh('cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME').split('\n').at(-1).trim();

const site = spawn(process.execPath, [join(RAIZ, 'node_modules', 'http-server', 'bin', 'http-server'), '-a', '127.0.0.1', '-p', '5190', '-c-1', '-s', RAIZ], { stdio: 'ignore' });
try {
  await passo('a bagagem da cabeça chega pelo cabo', () => { sh('mkdir -p /data/local/tmp/kolbi'); const r = adb('push', join(AQUI, 'bagagem', '.'), '/data/local/tmp/kolbi/').trim().split('\n').at(-1); sh('chmod -R a+rX /data/local/tmp/kolbi'); return r; });
  await passo('instala', () => adb('install', '-r', '-g', APK).trim().split('\n').at(-1));
  // recém-ligado, o Android às vezes recusa por uns segundos
  await passo('vira dono do aparelho', () => ate('virar dono', () => /Success/.test(sh(`dpm set-device-owner ${PACOTE}/.Dono`)), 60000));

  await passo('sem internet mostra o aviso e volta sozinho', async () => {
    sh('svc wifi disable; svc data disable');
    await esperar(4000);
    sh(`am start -n ${TELA}`);
    await naCasa();
    await ate('o aviso de sem internet', async () => /sem internet/.test(await naPagina('document.body.innerText')));
    foto(join(SAIDA, 'sem-internet.png'));
    sh('svc wifi enable; svc data enable');
    await ate('a página de verdade', async () => (await naPagina('location.href')).startsWith('https://wanderson009luiz-commits.github.io/kolbi/'), 90000);
  });

  await passo('abre a página desta versão', async () => {
    adb('reverse', 'tcp:5190', 'tcp:5190');
    sh(`am start -n ${TELA} --es endereco ${LOCAL}`);
    await ate('a página local', async () => (await naPagina('location.href')) === LOCAL && await naPagina('document.body.dataset.expressao'));
    await esperar(2000);
    foto(join(SAIDA, 'kolbi.png'));
  });
  await passo('está no comando e trancado', async () => { const s = await ate('trancar', async () => { const x = await situacao(); return x.trancado && x; }); conferir(s.no_comando, JSON.stringify(s)); return JSON.stringify(s); });
  await passo('som sai sem toque', async () => { const e = await naPagina('(async () => { const c = new AudioContext(); await new Promise((ok) => setTimeout(ok, 500)); const e = c.state; c.close(); return e; })()'); conferir(e === 'running', e); });
  await passo('microfone abre sem pergunta', async () => {
    // com o "tirar eco" do navegador o Android entra em modo de ligação, e a voz sai baixa e abafada
    const modo = async (tirarEco) => {
      const r = await naPagina(`navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: ${tirarEco}, noiseSuppression: true, autoGainControl: true } }).then((f) => { window.som = f; return f.getAudioTracks()[0].readyState; }, (e) => e.name)`);
      conferir(r === 'live', r);
      await esperar(1500);
      const m = /mode = (MODE_\w+)/i.exec(sh('dumpsys audio'))?.[1];
      await naPagina('som.getTracks().forEach((t) => t.stop())');
      return m;
    };
    return `sem tirar eco: ${await modo(false)}; tirando eco: ${await modo(true)}`;
  });
  await passo('câmera abre sem pergunta e tira foto', async () => {
    const r = await naPagina(`import('${LOCAL}src/vivo/camera.js').then((m) => m.tirarFoto({})).then((f) => f.length, (e) => e.name)`);
    conferir(r > 1000, String(r));
    return `${r} letras`;
  });
  await passo('reconhece a palavra Kolbi dentro do aparelho', async () => {
    const r = await naPagina(`(async () => {
      const { criarNome } = await import('${LOCAL}src/vivo/nome.js');
      const nome = criarNome();
      const comeco = performance.now();
      while (!nome.pronto()) { if (performance.now() - comeco > 18000) return 'não ficou pronto'; await new Promise((ok) => setTimeout(ok, 100)); }
      const ligou = performance.now();
      const som = new Int16Array((await (await fetch('${LOCAL}tests/e2e/som/kolbi.wav')).arrayBuffer()).slice(44));
      for (let i = 0; i + 512 <= som.length; i += 512) nome.ouvir(som.slice(i, i + 512), true);
      for (let i = 0; i < 100; i++) { if (nome.ouvir(new Int16Array(512), false)) return JSON.stringify({ ligou_em_ms: Math.round(ligou - comeco), som_de_ms: som.length / 16, entendeu_em_ms: Math.round(performance.now() - ligou) }); await new Promise((ok) => setTimeout(ok, 50)); }
      return 'não reconheceu';
    })()`);
    conferir(r.startsWith('{'), r);
    return r;
  });
  await passo('sem internet: guarda a bagagem, fala, entende o que falou e avisa quando não dá para pensar', async () => {
    await naPagina(`window.cabeca ??= import('${LOCAL}src/vivo/cabeca.js').then((m) => { const c = m.criarCabeca(); const antes = window.kolbiAparelho; window.kolbiAparelho = (f) => (f.tipo === 'cabeca' ? c.receber(f) : antes?.(f)); return c; }); 'ok'`);
    await ate('a bagagem ser conferida', () => naPagina('cabeca.then((c) => c.tem())'), 120000);
    await naPagina(`cabeca.then(async (c) => {
      const inicio = performance.now();
      await c.acordar();
      const acordou = performance.now();
      let pedacos = [];
      let hz;
      await c.falar('Marca dez minutos pro óleo escorrer.', (som, taxa) => { pedacos = pedacos.concat(Array.from(som)); hz = taxa; });
      const falou = performance.now();
      const dezesseis = Int16Array.from({ length: Math.floor(pedacos.length * 16000 / hz) }, (_, i) => pedacos[Math.floor(i * hz / 16000)]);
      const ouviu = await c.ouvir(dezesseis);
      const entendeu = performance.now();
      const comprida = new Int16Array(30 * 16000); // a maior frase possível tem de passar de um processo ao outro
      for (let i = 0; i + dezesseis.length < comprida.length; i += dezesseis.length) comprida.set(dezesseis, i);
      const longa = await c.ouvir(comprida);
      const semPensamento = await c.pensar({ sistema: 'a', pergunta: 'b' }, () => {}).then(() => 'pensou?', (e) => e.message);
      c.dormir();
      return { ouviu, longa: longa.length, pico: pedacos.reduce((m, x) => Math.max(m, Math.abs(x)), 0), hz, segundos: pedacos.length / hz, semPensamento, ms: [acordou - inicio, falou - acordou, entendeu - falou].map(Math.round) };
    }).then((r) => { window.prova = r; }, (e) => { window.prova = { erro: e.message }; }); 'ok'`);
    const p = JSON.parse(await ate('falar e entender', () => naPagina('window.prova && JSON.stringify(prova)'), 180000));
    conferir(/dez minutos/i.test(p.ouviu ?? '') && p.longa > 100 && p.pico > 8000 && p.semPensamento === 'IOException', JSON.stringify(p));
    return JSON.stringify(p);
  });
  await passo('mexe no celular', async () => {
    const r = await naPagina(`(() => { const a = KolbiNativo.volume(0); const b = KolbiNativo.volume(15); const c = KolbiNativo.volume(-15); KolbiNativo.vibrar(50); KolbiNativo.brilho(0.2); KolbiNativo.brilho(-1);
      return JSON.stringify({ volume: [a, b, c], bateria: JSON.parse(KolbiNativo.bateria()), luz: KolbiNativo.luz(), lanterna: KolbiNativo.lanterna(false) }); })()`);
    const v = JSON.parse(r);
    conferir(v.volume[1] > v.volume[0] || v.volume[0] === 100, r);
    conferir(v.bateria.por_cento > 0, r);
    return r;
  });
  await passo('procura rosto sem derrubar nada', async () => {
    await naPagina('window.kolbiAparelho = (f) => { window.fatos = [...(window.fatos ?? []), f]; }; KolbiNativo.rosto(true)');
    await esperar(6000);
    const fatos = await naPagina('JSON.stringify((window.fatos ?? []).slice(-2))');
    await naPagina('KolbiNativo.rosto(false)');
    return `${fatos ?? 'sem fatos'} ${sh('logcat -d -s kolbi | grep rosto | tail -1')}`;
  });
  await passo('início, voltar e recentes não tiram ele da tela', async () => {
    for (const tecla of ['KEYCODE_HOME', 'KEYCODE_BACK', 'KEYCODE_APP_SWITCH']) { sh(`input keyevent ${tecla}`); await esperar(1500); conferir(naFrente() === TELA, `${tecla} levou para ${naFrente()}`); }
  });
  await passo('abre o Wi-Fi e volta', async () => {
    await naPagina('KolbiNativo.wifi()');
    await ate('a tela de Wi-Fi', () => /settings/i.test(naFrente()));
    foto(join(SAIDA, 'wifi.png'));
    sh('input keyevent KEYCODE_BACK');
    await naCasa();
  });
  await passo('instalar por cima traz ele de volta, três vezes', async () => { for (let i = 0; i < 3; i++) { adb('install', '-r', APK); await esperar(3000); await naCasa(); } });

  await passo('liga o celular e ele abre sozinho', async () => {
    adb('reboot');
    await esperar(15000);
    adb('wait-for-device');
    await ate('o celular ligar', () => sh('getprop sys.boot_completed') === '1', 240000);
    await naCasa();
    await ate('trancar depois de ligar', async () => (await situacao()).trancado, 90000);
    await assentar();
    foto(join(SAIDA, 'depois-de-ligar.png'));
  });

  await passo('solta o celular quando o dono pede', async () => {
    await naPagina('KolbiNativo.sair()');
    await ate('sair da frente', () => naFrente() !== TELA);
    await esperar(1500);
    foto(join(SAIDA, 'solto.png'));
    sh('input keyevent KEYCODE_HOME');
    await esperar(2000);
    conferir(naFrente() !== TELA, 'o início ainda é o Kolbi');
    return naFrente();
  });
  await passo('abre pelo ícone e tranca de novo', async () => {
    peloIcone();
    await naCasa();
    await ate('trancar de novo', async () => (await situacao()).trancado);
  });
  await passo('devolve o celular e pode ser desinstalado', async () => {
    await naPagina('KolbiNativo.devolver()').catch(() => {});
    await ate('deixar de ser dono', () => !/br\.kolbi/.test(sh('dpm list-owners')));
    // o Android tira o administrador um segundo depois de tirar o dono, e até lá recusa desinstalar
    await ate('ser desinstalado', () => adb('uninstall', PACOTE).trim() === 'Success');
  });
  await passo('sem ser dono, como tela inicial: pelo ícone e pelo Início há um Kolbi só', async () => {
    adb('install', '-r', '-g', APK);
    const umSo = async (como) => {
      await naCasa();
      await ate(`um Kolbi só ${como}`, async () => (await paginas()).length === 1);
      await esperar(3000); // um segundo Kolbi demora a aparecer
      const n = (await paginas()).length;
      conferir(n === 1 && naFrente() === TELA, `${n} páginas ${como}, na frente ${naFrente()}`);
    };
    peloIcone();
    await umSo('pelo ícone');
    sh(`cmd package set-home-activity ${TELA}`);
    conferir(telaInicial() === TELA, `a tela inicial é ${telaInicial()}`);
    for (let i = 0; i < 2; i++) {
      sh('input keyevent KEYCODE_HOME');
      await umSo('pelo Início');
      sh('am start -a android.settings.SETTINGS');
      await ate('sair para outro app', () => naFrente() !== TELA);
      sh('input keyevent KEYCODE_HOME');
      await umSo('voltando de outro app');
      peloIcone();
      await umSo('pelo ícone, já sendo a tela inicial');
    }
  });
  await passo('sem internet, depois da primeira visita, abre a página guardada e sabe que está sem internet', async () => {
    await ate('a página guardar tudo', () => naPagina("navigator.serviceWorker.ready.then(async () => (await caches.keys()).some((n) => n.startsWith('kolbi-') && !n.includes('ouvido')) && !!navigator.serviceWorker.controller)"), 60000);
    sh('svc wifi disable; svc data disable');
    await ate('saber que a internet caiu', async () => (await situacao()).rede === false);
    sh(`am force-stop ${PACOTE}`);
    peloIcone();
    await naCasa();
    await ate('a página de verdade, sem internet', async () => (await naPagina('location.href')).startsWith('https://') && await naPagina('document.body.dataset.expressao'), 60000);
    conferir((await situacao()).rede === false, 'diz que tem internet');
    foto(join(SAIDA, 'guardada.png'));
    sh('svc wifi enable; svc data enable');
    await ate('saber que a internet voltou', async () => (await situacao()).rede === true, 60000);
  });
  console.log('TUDO CERTO');
} finally {
  site.kill();
  try { writeFileSync(join(SAIDA, 'registro.txt'), adb('logcat', '-d', '-t', '4000')); } catch { /* emulador já foi */ }
}
