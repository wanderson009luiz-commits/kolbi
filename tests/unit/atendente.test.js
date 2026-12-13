import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { criarAtendente, PAUSA_MS, PENSAR_MS } from '../../src/cerebro/atendente.js';
import { limiteDaFala, nivelDaFala } from '../../src/voz/falar.js';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

const SAUDACAO = 'Oi! Eu sou o Kolbi. Qual é o carro?';
const CARTAO = { titulo: 'C 200', rotulo: 'Óleo', valor: '6,0 L', detalhe: '', fonte: 'Manual', situacao: 'a_conferir' };
const resposta = (extra = {}) => ({ entendeu: true, ouvi: 'quanto de óleo', fala: 'Seis litros, ainda a conferir.', cartao: CARTAO, perguntar: false, expressao: 'entendi', ...extra });

/** Peças falsas: cada `ouvir` fica aberto até o teste resolver; cada `falar` também. */
function montar({ resp = resposta(), cartaoVisivel = false } = {}) {
  const ouvido = {
    abertas: [], atual: null, simultaneas: 0, maximo: 0,
    ouvir: vi.fn((ganchos) => new Promise((resolver) => {
      ouvido.atual?.resolver({ ok: false, motivo: 'cancelado' });
      const escuta = { ganchos, resolver: (r) => { if (ouvido.atual === escuta) ouvido.atual = null; ouvido.simultaneas--; resolver(r); } };
      ouvido.abertas.push(escuta);
      ouvido.atual = escuta;
      ouvido.simultaneas++;
      ouvido.maximo = Math.max(ouvido.maximo, ouvido.simultaneas);
    })),
    cancelar: vi.fn(() => { ouvido.atual?.resolver({ ok: false, motivo: 'cancelado' }); }),
    ouvindo: () => ouvido.atual !== null,
    ultima: () => ouvido.abertas.at(-1),
  };
  const voz = {
    falas: [], atual: null, modo: 'normal',
    falar: vi.fn((texto) => {
      voz.falas.push(texto);
      if (voz.modo === 'sem-voz') return Promise.resolve('sem-voz');
      return new Promise((resolver) => {
        voz.atual?.resolver('cortado');
        const fala = { resolver: (r) => { if (voz.atual === fala) voz.atual = null; resolver(r); } };
        voz.atual = fala;
      });
    }),
    calar: vi.fn(() => { voz.atual?.resolver('cortado'); }),
    falando: () => voz.atual !== null,
    terminar: () => voz.atual?.resolver('fim'),
  };
  const humor = { chamadas: [], nome: 'sono', mostrar: vi.fn((n, ms) => { humor.chamadas.push(n); humor.nome = n; humor.ms = ms; }), atual: () => humor.nome };
  const motor = { definirNivel: vi.fn(), definirOlhar: vi.fn() };
  const cartao = { mostrar: vi.fn(), esconder: vi.fn(), renovar: vi.fn(), visivel: vi.fn(() => cartaoVisivel), fator: () => 1 };
  const legenda = { texto: '', ms: null, mostrar: vi.fn((t, o) => { legenda.texto = t; legenda.ms = o?.ms; }), esconder: vi.fn(() => { legenda.texto = ''; }) };
  const conversa = { entender: vi.fn(() => resp) };
  const atendente = criarAtendente({ ouvido, voz, conversa, humor, motor, cartao, legenda, agora: () => Date.now() });
  const tempo = (ms) => vi.advanceTimersByTimeAsync(ms);
  /** Acorda, deixa a saudação terminar e a pausa passar: a escuta está aberta. */
  const ate = async () => { atendente.acordar(); await tempo(0); voz.terminar(); await tempo(PAUSA_MS); };
  const dizerOuvido = async (alternativas, i = ouvido.abertas.length - 1) => { ouvido.abertas[i].resolver({ ok: true, alternativas }); await tempo(0); };
  return { atendente, ouvido, voz, humor, motor, cartao, legenda, conversa, tempo, ate, dizerOuvido };
}

// ------------------------------------------------------------------ acordar

it('acordar: feliz sem prazo, a saudação sai dentro do gesto e a escuta abre depois da pausa', async () => {
  const m = montar();
  m.atendente.acordar(); // sem await: o toque ainda não terminou
  expect(m.voz.falar).toHaveBeenCalledTimes(1);
  expect(m.voz.falas[0]).toBe(SAUDACAO);
  expect(m.humor.mostrar).toHaveBeenCalledWith('feliz', Infinity);
  expect(m.atendente.estado()).toBe('falando');
  await m.tempo(PAUSA_MS * 3);
  expect(m.ouvido.ouvir).not.toHaveBeenCalled(); // ainda falando

  m.voz.terminar();
  await m.tempo(PAUSA_MS - 1);
  expect(m.ouvido.ouvir).not.toHaveBeenCalled();
  expect(m.atendente.estado()).toBe('ouvindo'); // já ouvindo, microfone ainda fechado
  expect(m.humor.atual()).toBe('ouvindo');
  await m.tempo(1);
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(1);
});

it('acordar sem voz: a saudação fica escrita e a escuta abre depois dela', async () => {
  const m = montar();
  m.voz.modo = 'sem-voz';
  m.atendente.acordar();
  await m.tempo(0);
  expect(m.legenda.texto).toBe(SAUDACAO);
  expect(m.legenda.ms).toBe(Math.min(20000, limiteDaFala(SAUDACAO)));
  expect(m.ouvido.ouvir).not.toHaveBeenCalled();
  await m.tempo(limiteDaFala(SAUDACAO) + PAUSA_MS);
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(1);
});

it('um toque na saudação corta a fala e abre a escuta, uma vez só', async () => {
  const m = montar();
  m.atendente.acordar();
  await m.tempo(0);
  m.atendente.tocar();
  expect(m.voz.calar).toHaveBeenCalled();
  expect(m.atendente.estado()).toBe('ouvindo');
  await m.tempo(PAUSA_MS * 4);
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(1);
  expect(m.voz.falas).toEqual([SAUDACAO]);
});

// ------------------------------------------------------------------ ouvir, pensar, falar

it('legenda: "Pode falar…" só quando o microfone abre, depois o parcial limpo', async () => {
  const m = montar();
  await m.ate();
  expect(m.legenda.texto).not.toBe('Pode falar…');
  m.ouvido.ultima().ganchos.aoComecar();
  expect(m.legenda.texto).toBe('Pode falar…');
  expect(m.legenda.ms).toBe(Infinity);
  m.ouvido.ultima().ganchos.aoParcial('quanto de óleo');
  expect(m.legenda.texto).toBe('quanto de óleo');
  m.ouvido.ultima().ganchos.aoParcial('esse carro é uma merda');
  expect(m.legenda.texto).toBe('esse carro é uma •••');
});

it('ciclo completo com cartão: pensa 400 ms, mostra o cartão, esconde a legenda e fala', async () => {
  const m = montar();
  await m.ate();
  await m.dizerOuvido(['quanto de oleo', 'quanto de óleo']);
  expect(m.atendente.estado()).toBe('pensando');
  expect(m.humor.atual()).toBe('pensando');
  expect(m.conversa.entender).toHaveBeenCalledWith(['quanto de oleo', 'quanto de óleo']);
  expect(m.legenda.texto).toBe('quanto de óleo'); // resposta.ouvi
  expect(m.voz.falas).toEqual([SAUDACAO]);
  await m.tempo(PENSAR_MS - 1);
  expect(m.voz.falas).toEqual([SAUDACAO]);
  await m.tempo(1);
  expect(m.atendente.estado()).toBe('falando');
  expect(m.humor.atual()).toBe('falando');
  expect(m.cartao.mostrar).toHaveBeenCalledWith(CARTAO);
  expect(m.legenda.esconder).toHaveBeenCalled();
  expect(m.legenda.texto).toBe('');
  expect(m.voz.falas.at(-1)).toBe('Seis litros, ainda a conferir.');
  m.voz.terminar();
  await m.tempo(0);
  expect(m.humor.atual()).toBe('entendi');
  expect(m.cartao.renovar).toHaveBeenCalledTimes(1);
  expect(m.atendente.estado()).toBe('parado');
  await m.tempo(5000);
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(1); // sem pergunta, não reabre
});

it('sem cartão: esconde o anterior e a legenda mostra a fala; legenda do que ouviu cai em alternativas[0]', async () => {
  const m = montar({ resp: resposta({ cartao: null, ouvi: '', entendeu: false, fala: 'Quer saber o quê?' }) });
  await m.ate();
  await m.dizerOuvido(['blá blá palavrão merda']);
  expect(m.legenda.texto).toBe('blá blá palavrão •••');
  await m.tempo(PENSAR_MS);
  expect(m.cartao.esconder).toHaveBeenCalled();
  expect(m.cartao.mostrar).not.toHaveBeenCalled();
  expect(m.legenda.texto).toBe('Quer saber o quê?');
});

it('pergunta do Kolbi: sem expressão no fim, vai direto a ouvindo e reabre a escuta uma vez', async () => {
  const m = montar({ resp: resposta({ perguntar: true, expressao: 'curioso', cartao: null, fala: 'De que ano?' }) });
  await m.ate();
  await m.dizerOuvido(['c 200']);
  await m.tempo(PENSAR_MS);
  m.voz.terminar();
  await m.tempo(0);
  expect(m.humor.chamadas).not.toContain('curioso');
  expect(m.humor.atual()).toBe('ouvindo');
  expect(m.atendente.estado()).toBe('ouvindo');
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(1);
  await m.tempo(PAUSA_MS);
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(2);
  await m.tempo(5000);
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(2);
});

it('cartão: os 20 s contam do fim da fala', async () => {
  const m = montar();
  await m.ate();
  await m.dizerOuvido(['óleo']);
  await m.tempo(PENSAR_MS);
  expect(m.cartao.renovar).not.toHaveBeenCalled();
  m.voz.terminar();
  await m.tempo(0);
  expect(m.cartao.renovar).toHaveBeenCalledTimes(1);
});

it('resposta sem voz: a fala aparece escrita por min(20 s, limite) e o ciclo segue', async () => {
  const fala = 'Esta é uma resposta bem comprida que precisa de tempo para ser lida na tela do aparelho com calma, ok?';
  const m = montar({ resp: resposta({ cartao: null, perguntar: true, fala }) });
  await m.ate();
  m.voz.modo = 'sem-voz';
  await m.dizerOuvido(['oi']);
  await m.tempo(PENSAR_MS);
  expect(m.legenda.texto).toBe(fala);
  expect(m.legenda.ms).toBe(Math.min(20000, limiteDaFala(fala)));
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(1);
  await m.tempo(limiteDaFala(fala) + PAUSA_MS);
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(2);
});

// ------------------------------------------------------------------ escuta sem resposta

it('vazio numa escuta aberta pelo toque: curioso, legenda por 6 s, sem voz e sem reabrir', async () => {
  const m = montar();
  m.atendente.tocar();
  await m.tempo(0);
  m.ouvido.ultima().resolver({ ok: false, motivo: 'vazio' });
  await m.tempo(0);
  expect(m.humor.atual()).toBe('curioso');
  expect(m.legenda.texto).toBe('Não ouvi. Toque em mim e fale mais perto.');
  expect(m.legenda.ms).toBe(6000);
  expect(m.voz.falar).not.toHaveBeenCalled();
  await m.tempo(10000);
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(1);
  expect(m.atendente.estado()).toBe('parado');
  expect(m.atendente.ultimo().motivo).toBe('vazio');
});

it('vazio numa escuta aberta pelo Kolbi: "Toque em mim para falar." e volta ao neutro', async () => {
  const m = montar();
  await m.ate();
  m.ouvido.ultima().resolver({ ok: false, motivo: 'vazio' });
  await m.tempo(0);
  expect(m.humor.atual()).toBe('neutro');
  expect(m.legenda.texto).toBe('Toque em mim para falar.');
  expect(m.legenda.ms).toBe(6000);
  expect(m.voz.falas).toEqual([SAUDACAO]);
  await m.tempo(10000);
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(1);
});

const ERROS = [
  ['sem-internet', 'Estou sem internet. Sem ela eu não escuto.'],
  ['sem-suporte', 'Esse navegador não escuta. Me abre no Chrome.'],
  ['sem-microfone', 'Não achei o microfone.'],
  ['erro', 'Deu um erro aqui. Tenta de novo.'],
  ['bloqueado', 'Preciso do microfone. Libera ele pra mim.'],
];
for (const [motivo, fala] of ERROS) {
  it(`${motivo}: fala o texto exato e o próximo toque abre a escuta de novo`, async () => {
    const m = montar();
    m.atendente.tocar();
    await m.tempo(0);
    m.ouvido.ultima().resolver({ ok: false, motivo });
    await m.tempo(0);
    expect(m.voz.falas).toEqual([fala]);
    expect(m.atendente.estado()).toBe('falando');
    expect(m.atendente.ultimo().motivo).toBe(motivo);
    if (motivo === 'bloqueado') {
      expect(m.legenda.texto).toBe('Chrome → ⋮ → Configurações → Configurações do site → Microfone → liberar o Kolbi');
      expect(m.legenda.ms).toBe(15000);
    } else {
      expect(m.legenda.texto).toBe(fala);
    }
    m.voz.terminar();
    await m.tempo(0);
    expect(m.atendente.estado()).toBe('parado');
    expect(m.humor.atual()).toBe('neutro');
    expect(m.ouvido.ouvir).toHaveBeenCalledTimes(1); // não reabre sozinho
    m.atendente.tocar(); // (b) o próximo toque abre a escuta
    await m.tempo(0);
    expect(m.ouvido.ouvir).toHaveBeenCalledTimes(2);
    expect(m.atendente.estado()).toBe('ouvindo');
  });
}

it('bloqueado sem voz: o caminho continua na legenda (não vira a fala)', async () => {
  const m = montar();
  m.voz.modo = 'sem-voz';
  m.atendente.tocar();
  await m.tempo(0);
  m.ouvido.ultima().resolver({ ok: false, motivo: 'bloqueado' });
  await m.tempo(0);
  expect(m.legenda.texto).toMatch(/^Chrome → ⋮/);
});

// ------------------------------------------------------------------ toques

it('tocar: parado abre a escuta na hora; ouvindo cancela e volta ao neutro', async () => {
  const m = montar();
  m.atendente.tocar();
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(1);
  expect(m.atendente.estado()).toBe('ouvindo');
  expect(m.humor.mostrar).toHaveBeenLastCalledWith('ouvindo', Infinity);
  m.atendente.tocar();
  expect(m.ouvido.cancelar).toHaveBeenCalled();
  expect(m.atendente.estado()).toBe('parado');
  expect(m.humor.atual()).toBe('neutro');
  await m.tempo(5000);
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(1);
});

it('tocar pensando não faz nada', async () => {
  const m = montar();
  await m.ate();
  await m.dizerOuvido(['óleo']);
  expect(m.atendente.estado()).toBe('pensando');
  m.atendente.tocar();
  expect(m.atendente.estado()).toBe('pensando');
  await m.tempo(PENSAR_MS);
  expect(m.atendente.estado()).toBe('falando');
});

it('tocar falando: cala primeiro e só então escuta, depois da pausa', async () => {
  const m = montar();
  await m.ate();
  await m.dizerOuvido(['óleo']);
  await m.tempo(PENSAR_MS);
  expect(m.voz.falando()).toBe(true);
  m.atendente.tocar();
  expect(m.voz.calar).toHaveBeenCalled();
  expect(m.voz.falando()).toBe(false);
  expect(m.atendente.estado()).toBe('ouvindo');
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(1);
  await m.tempo(PAUSA_MS);
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(2);
  expect(m.cartao.renovar).not.toHaveBeenCalled(); // a fala cortada não conta como terminada
});

it('um toque na pausa de 200 ms cancela a escuta que ia abrir', async () => {
  const m = montar();
  m.atendente.acordar();
  await m.tempo(0);
  m.voz.terminar();
  await m.tempo(PAUSA_MS - 50);
  m.atendente.tocar();
  expect(m.atendente.estado()).toBe('parado');
  expect(m.humor.atual()).toBe('neutro');
  await m.tempo(5000);
  expect(m.ouvido.ouvir).not.toHaveBeenCalled();
});

it('10 toques seguidos: nunca mais de uma escuta aberta ao mesmo tempo', async () => {
  const m = montar();
  for (let i = 0; i < 10; i++) { m.atendente.tocar(); await m.tempo(PAUSA_MS * 2); }
  expect(m.ouvido.maximo).toBe(1);
  expect(m.ouvido.ouvir).toHaveBeenCalledTimes(5); // abre, cancela, abre, cancela…
});

it('resposta de um ciclo velho é ignorada', async () => {
  const m = montar();
  m.atendente.tocar();
  const velha = m.ouvido.ultima();
  m.atendente.tocar(); // cancela
  m.atendente.tocar(); // nova escuta
  velha.resolver({ ok: true, alternativas: ['óleo'] });
  await m.tempo(PENSAR_MS * 2);
  expect(m.conversa.entender).not.toHaveBeenCalled();
  expect(m.atendente.estado()).toBe('ouvindo');
});

it('fim de uma fala velha, cortada por um toque, não reabre nem mexe no cartão', async () => {
  const m = montar();
  await m.ate();
  await m.dizerOuvido(['óleo']);
  await m.tempo(PENSAR_MS);
  const fala = m.voz.atual;
  m.atendente.tocar();
  fala.resolver('fim');
  await m.tempo(0);
  expect(m.cartao.renovar).not.toHaveBeenCalled();
  expect(m.humor.chamadas.at(-1)).toBe('ouvindo');
});

it('parar: cancela escuta e fala e volta ao neutro', async () => {
  const m = montar();
  await m.ate();
  await m.dizerOuvido(['óleo']);
  await m.tempo(PENSAR_MS);
  m.atendente.parar();
  expect(m.voz.calar).toHaveBeenCalled();
  expect(m.ouvido.cancelar).toHaveBeenCalled();
  expect(m.atendente.estado()).toBe('parado');
  expect(m.humor.atual()).toBe('neutro');
  m.atendente.tocar();
  await m.tempo(0);
  expect(m.atendente.estado()).toBe('ouvindo');
});

it('parar parado não mexe na expressão', () => {
  const m = montar();
  m.atendente.parar();
  expect(m.humor.mostrar).not.toHaveBeenCalled();
});

// ------------------------------------------------------------------ olhos

it('atualizar: olha para o cartão; sem cartão, olha de frente', () => {
  const com = montar({ cartaoVisivel: true });
  com.atendente.atualizar();
  expect(com.motor.definirOlhar).toHaveBeenLastCalledWith(0.6, 0);
  const sem = montar({ cartaoVisivel: false });
  sem.atendente.atualizar();
  expect(sem.motor.definirOlhar).toHaveBeenLastCalledWith(0, 0);
});

it('atualizar: a boca mexe enquanto fala e volta a 0 uma vez só ao terminar', async () => {
  const m = montar();
  m.atendente.acordar();
  await m.tempo(100);
  m.atendente.atualizar();
  expect(m.motor.definirNivel).toHaveBeenLastCalledWith(nivelDaFala(100));
  m.voz.terminar();
  await m.tempo(0);
  m.atendente.atualizar();
  expect(m.motor.definirNivel).toHaveBeenLastCalledWith(0);
  const n = m.motor.definirNivel.mock.calls.length;
  m.atendente.atualizar();
  m.atendente.atualizar();
  expect(m.motor.definirNivel.mock.calls.length).toBe(n);
});

it('ultimo: o que ouviu (limpo) e o motivo', async () => {
  const m = montar({ resp: resposta({ ouvi: 'óleo da merda do carro' }) });
  expect(m.atendente.ultimo()).toEqual({ ouvi: '', motivo: '' });
  await m.ate();
  await m.dizerOuvido(['x']);
  expect(m.atendente.ultimo()).toEqual({ ouvi: 'óleo da ••• do carro', motivo: 'ok' });
});

// ------------------------------------------------------------------ falhas

for (const motivo of ['sem-internet', 'sem-suporte', 'sem-microfone', 'erro', 'bloqueado']) {
  it(`${motivo}: esconde o cartão que estava na tela`, async () => {
    const m = montar({ cartaoVisivel: true });
    m.atendente.tocar();
    await m.tempo(0);
    m.ouvido.ultima().resolver({ ok: false, motivo });
    await m.tempo(0);
    expect(m.cartao.esconder).toHaveBeenCalled();
  });
}

for (const motivo of ['vazio', 'cancelado']) {
  it(`${motivo}: deixa o cartão na tela`, async () => {
    const m = montar({ cartaoVisivel: true });
    m.atendente.tocar();
    await m.tempo(0);
    m.ouvido.ultima().resolver({ ok: false, motivo });
    await m.tempo(0);
    expect(m.cartao.esconder).not.toHaveBeenCalled();
  });
}

it('conversa.entender lançando erro: fala o erro, esconde o cartão e volta ao neutro', async () => {
  const m = montar({ cartaoVisivel: true });
  m.conversa.entender.mockImplementation(() => { throw new Error('quebrou'); });
  await m.ate();
  await m.dizerOuvido(['óleo']);
  expect(m.voz.falas.at(-1)).toBe('Deu um erro aqui. Tenta de novo.');
  expect(m.cartao.esconder).toHaveBeenCalled();
  expect(m.atendente.ultimo().motivo).toBe('erro');
  m.voz.terminar();
  await m.tempo(0);
  expect(m.atendente.estado()).toBe('parado');
  expect(m.humor.atual()).toBe('neutro');
});

it('exceção inesperada dentro de responder: volta a parado e neutro, sem olhos presos em pensando', async () => {
  const m = montar();
  m.cartao.mostrar.mockImplementation(() => { throw new Error('inesperado'); });
  m.atendente.tocar();
  await m.tempo(0);
  await m.dizerOuvido(['óleo']);
  await m.tempo(PENSAR_MS);
  expect(m.atendente.estado()).toBe('parado');
  expect(m.humor.atual()).toBe('neutro');
});

it('exceção de um ciclo que já foi cortado não mexe no ciclo novo', async () => {
  const m = montar();
  m.cartao.mostrar.mockImplementation(() => {
    m.atendente.parar();
    m.atendente.tocar(); // ciclo novo, já ouvindo
    throw new Error('inesperado');
  });
  m.atendente.tocar();
  await m.tempo(0);
  await m.dizerOuvido(['óleo'], 0);
  await m.tempo(PENSAR_MS);
  expect(m.atendente.estado()).toBe('ouvindo');
  expect(m.humor.atual()).toBe('ouvindo');
});

it('acordar não vira rejeição: uma exceção volta a parado e neutro', async () => {
  const m = montar();
  m.voz.falar.mockImplementation(() => { throw new Error('inesperado'); });
  await expect(m.atendente.acordar()).resolves.toBeUndefined();
  expect(m.atendente.estado()).toBe('parado');
  expect(m.humor.atual()).toBe('neutro');
});

// ------------------------------------------------------------------ depois da resposta

it('resposta que não reabre a escuta: a legenda diz "Toque em mim para falar." por 6 s', async () => {
  const m = montar();
  await m.ate();
  await m.dizerOuvido(['óleo']);
  await m.tempo(PENSAR_MS);
  m.voz.terminar();
  await m.tempo(0);
  expect(m.atendente.estado()).toBe('parado');
  expect(m.legenda.texto).toBe('Toque em mim para falar.');
  expect(m.legenda.ms).toBe(6000);
});

it('resposta que reabre a escuta (pergunta) não mostra o aviso de toque', async () => {
  const m = montar({ resp: resposta({ perguntar: true }) });
  await m.ate();
  await m.dizerOuvido(['óleo']);
  await m.tempo(PENSAR_MS);
  m.voz.terminar();
  await m.tempo(0);
  expect(m.legenda.texto).not.toBe('Toque em mim para falar.');
});
