import { it, expect, vi, beforeEach } from 'vitest';
import { criarVivo, NOME, PRE_ROLO, prometeuAnotar, prometeuPesquisar, QUIETO_MS, SEM_RESPOSTA_MS, VEZ_MS } from '../../src/vivo/vivo.js';
import { criarVigia } from '../../src/vivo/vigia.js';

let t; let p; let vivo; let linhas;
const Q = new Int16Array(512);
const respirar = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };

beforeEach(() => {
  t = 1000; linhas = [];
  let expressao = 'neutro';
  p = {
    servidor: { passe: vi.fn(async () => ({ passe: 'p', modelo: 'gemini-4-live' })), encherBolso: vi.fn(async () => {}) },
    microfone: { ligar: vi.fn(async () => {}), desligar: vi.fn() },
    altofalante: { ate: 0, tocar: vi.fn(() => { p.altofalante.ate = t + 1000; }), parar: vi.fn(() => { p.altofalante.ate = 0; }), falando: () => t < p.altofalante.ate, nivel: () => 0.5, fimDaFrase: vi.fn() },
    detector: { fala: false, ouvir: () => ({ fala: p.detector.fala }), exigir: vi.fn(), esquecer: vi.fn() },
    abrirSessao: vi.fn(({ ao, setup }) => {
      const linha = { ao, setup, som: vi.fn(), pausa: vi.fn(), empurrar: vi.fn(), presa: vi.fn(() => false), texto: vi.fn(), responder: vi.fn(), fechar: vi.fn() };
      linhas.push(linha);
      return linha;
    }),
    montarSetup: vi.fn((o) => o),
    executar: vi.fn(async () => ({ feito: true })),
    vigia: criarVigia(),
    humor: { mostrar: vi.fn((n) => { expressao = n; }), atual: () => expressao },
    motor: { definirNivel: vi.fn(), definirOlhar: vi.fn() },
    cartao: { mostrar: vi.fn(), visivel: () => false },
    legenda: { mostrar: vi.fn() },
    aoConversar: vi.fn(), agora: () => t,
  };
  vivo = criarVivo(p);
});

const ouvir = (n, fala = false) => { p.detector.fala = fala; for (let i = 0; i < n; i++) { t += 32; vivo.quadro(Q); vivo.atualizar(); } };
const passar = (ms) => { p.detector.fala = false; for (let i = 0; i < ms; i += 100) { t += 100; vivo.quadro(Q); vivo.atualizar(); } };
const linha = () => linhas.at(-1);
async function conversar() {
  await vivo.ligar();
  ouvir(60); ouvir(3, true);
  await respirar();
  linha().ao.pronto();
}

it('sem toque: a voz abre a linha e o começo da frase vai junto', async () => {
  await vivo.ligar();
  expect(vivo.estado()).toBe('atento');
  ouvir(100);
  expect(p.abrirSessao).not.toHaveBeenCalled();
  ouvir(1, true);
  expect(vivo.estado()).toBe('abrindo');
  await respirar();
  ouvir(10, true);
  expect(linha().som).not.toHaveBeenCalled();
  linha().ao.pronto();
  expect(vivo.estado()).toBe('conversa');
  expect(linha().som).toHaveBeenCalledTimes(PRE_ROLO + 10);
  expect(p.humor.atual()).toBe('ouvindo');
});

it('fora da conversa nenhum som sai do aparelho', async () => {
  await vivo.ligar();
  ouvir(2000);
  expect(p.servidor.passe).not.toHaveBeenCalled();
  expect(linhas).toHaveLength(0);
});

it('enquanto ele fala não se ouve; depois volta a ouvir', async () => {
  await conversar();
  linha().som.mockClear();
  linha().ao.som(Q, 24000);
  ouvir(10, true);
  expect(p.humor.atual()).toBe('falando');
  expect(linha().som).not.toHaveBeenCalled();
  expect(linha().pausa).toHaveBeenCalledTimes(1);
  linha().ao.fimDaVez();
  passar(2000);
  expect(linha().som).toHaveBeenCalled();
  expect(p.humor.atual()).toBe('ouvindo');
});

it('internet engasga no meio da fala: a vez continua sendo dele', async () => {
  await conversar();
  linha().ao.som(Q, 24000);
  passar(1500); // o som acabou, mas ele não terminou a frase
  linha().som.mockClear();
  ouvir(5);
  expect(linha().som).not.toHaveBeenCalled();
});

it('papo dos outros: fecha calado, esquece a linha e fica mais exigente', async () => {
  await conversar();
  linha().ao.retomada('h1');
  passar(SEM_RESPOSTA_MS + 200);
  expect(vivo.estado()).toBe('atento');
  expect(linha().fechar).toHaveBeenCalled();
  expect(p.detector.exigir).toHaveBeenLastCalledWith(2);
  ouvir(2, true);
  await respirar();
  expect(linha().setup.retomar).toBeNull();
});

it('conversa de verdade: espera mais e retoma de onde parou', async () => {
  await conversar();
  linha().ao.retomada('h1');
  linha().ao.som(Q, 24000);
  linha().ao.fimDaVez();
  passar(SEM_RESPOSTA_MS + 5000);
  expect(vivo.estado()).toBe('conversa');
  passar(QUIETO_MS);
  expect(vivo.estado()).toBe('atento');
  expect(p.detector.exigir).toHaveBeenLastCalledWith(0);
  ouvir(2, true);
  await respirar();
  expect(linha().setup.retomar).toBe('h1');
});

it('chamado pelo nome e a IA muda: cutuca uma vez só', async () => {
  await conversar();
  linha().ao.voce('Colby, anota aí');
  passar(2500);
  expect(linha().texto).not.toHaveBeenCalled();
  passar(1000);
  expect(linha().texto).toHaveBeenCalledTimes(1);
  expect(linha().texto.mock.calls[0][0]).toContain('Colby, anota aí');
  passar(5000);
  expect(linha().texto).toHaveBeenCalledTimes(1);
});

it('respondeu a tempo ou não era com ele: não cutuca', async () => {
  await conversar();
  linha().ao.voce('Kolbi, tudo bem?');
  passar(1000);
  linha().ao.som(Q, 24000);
  linha().ao.fimDaVez();
  passar(6000);
  linha().ao.voce('E o almoço hoje?');
  passar(6000);
  expect(linha().texto).not.toHaveBeenCalled();
});

it('o nome dele do jeito que a transcrição escreve', () => {
  for (const s of ['Kolbi, oi', 'Colby anota', 'Calpe', 'Kaubi', 'Cobe, quanto', 'calbe carro novo', 'Calbi. Qual', 'ô Corbi', 'Qualb, anota aí']) expect(NOME.test(s), s).toBe(true);
  for (const s of ['não cabe aqui', 'cobre o banco', 'a Kombi chegou', 'deu um golpe', 'copo', 'cabo solto', 'o carro subiu', 'qual é', 'qual bomba']) expect(NOME.test(s), s).toBe(false);
});

it('ferramenta: executa, devolve e, se ele ficar mudo, cobra o resultado', async () => {
  await conversar();
  p.executar.mockResolvedValueOnce({ diga: '6,6 litros' });
  await linha().ao.ferramentas([{ id: 'a', name: 'consultar_carro', args: { modelo: 'C 200' } }]);
  expect(p.executar).toHaveBeenCalledWith('consultar_carro', { modelo: 'C 200' });
  expect(linha().responder).toHaveBeenCalledWith([{ id: 'a', name: 'consultar_carro', response: { diga: '6,6 litros' } }]);
  passar(3200);
  expect(linha().texto).toHaveBeenCalledTimes(1);
  linha().texto.mockClear();
  await linha().ao.ferramentas([{ id: 'b', name: 'cara', args: { nome: 'feliz' } }]);
  passar(5000);
  expect(linha().texto).not.toHaveBeenCalled();
});

it('número sem fonte: cartão de aviso e correção falada', async () => {
  await conversar();
  linha().ao.ele('Leva uns 7 litros.');
  linha().ao.fimDaVez();
  expect(p.cartao.mostrar).toHaveBeenCalledWith(expect.objectContaining({ situacao: 'aviso', valor: '7' }));
  expect(linha().texto.mock.calls[0][0]).toContain('não está confirmado');
});

it('mandou dormir: termina o tchau, fecha e os olhos dormem, mas a voz acorda', async () => {
  await conversar();
  p.executar.mockImplementationOnce(async () => { vivo.dormir(); return { feito: true }; });
  await linha().ao.ferramentas([{ id: 'a', name: 'encerrar_conversa', args: {} }]);
  linha().ao.som(Q, 24000);
  linha().ao.fimDaVez();
  passar(1000);
  expect(vivo.estado()).toBe('conversa');
  passar(4000);
  expect(vivo.estado()).toBe('atento');
  expect(p.humor.atual()).toBe('sono');
  passar(8000);
  ouvir(2, true);
  expect(vivo.estado()).toBe('abrindo');
});

it('linha caiu no meio: volta sozinha; caindo sem parar, desiste e espera', async () => {
  await conversar();
  linha().ao.som(Q, 24000);
  linha().ao.retomada('h1');
  for (let i = 0; i < 3; i++) {
    linha().ao.fechou('caiu 1006');
    await respirar();
    expect(linha().setup.retomar).toBe('h1');
    linha().ao.pronto();
  }
  linha().ao.fechou('caiu 1006');
  expect(vivo.estado()).toBe('atento');
  expect(p.legenda.mostrar).toHaveBeenCalled();
  const antes = linhas.length;
  ouvir(5, true);
  expect(linhas).toHaveLength(antes);
});

it('a linha guardada não volta: começa outra sem perder a frase', async () => {
  await conversar();
  linha().ao.som(Q, 24000); linha().ao.fimDaVez(); linha().ao.retomada('velha');
  passar(QUIETO_MS + 2000);
  ouvir(60); ouvir(5, true);
  await respirar();
  expect(linha().setup.retomar).toBe('velha');
  linha().ao.fechou('recusou 1008');
  await respirar();
  expect(linha().setup.retomar).toBeNull();
  linha().ao.pronto();
  expect(linha().som.mock.calls.length).toBeGreaterThanOrEqual(PRE_ROLO);
});

it('aviso do servidor de que vai fechar: troca de linha quando ninguém fala', async () => {
  await conversar();
  linha().ao.retomada('h2');
  linha().ao.vaiFechar();
  const antes = linhas.length;
  ouvir(30, true);
  expect(linhas).toHaveLength(antes);
  passar(1000);
  await respirar();
  expect(linhas).toHaveLength(antes + 1);
  expect(linha().setup.retomar).toBe('h2');
});

it('sem internet: avisa, espera e tenta de novo depois', async () => {
  await vivo.ligar();
  p.servidor.passe.mockRejectedValueOnce(new Error('sem-internet'));
  ouvir(2, true);
  await respirar();
  expect(vivo.estado()).toBe('atento');
  expect(p.legenda.mostrar).toHaveBeenCalledWith('Estou sem internet.', expect.anything());
  ouvir(3, true);
  expect(p.servidor.passe).toHaveBeenCalledTimes(1);
  passar(4000);
  ouvir(2, true);
  expect(p.servidor.passe).toHaveBeenCalledTimes(2);
});

it('toque: corta a fala, chama e encerra', async () => {
  await vivo.ligar();
  vivo.tocar();
  await respirar();
  linha().ao.pronto();
  expect(linha().texto.mock.calls[0][0]).toContain('tocou em você');
  linha().ao.som(Q, 24000);
  vivo.tocar();
  expect(p.altofalante.parar).toHaveBeenCalled();
  linha().ao.som(Q, 24000);
  expect(p.altofalante.tocar).toHaveBeenCalledTimes(1);
  linha().ao.fimDaVez();
  vivo.tocar();
  expect(vivo.estado()).toBe('atento');
});

it('trocar de voz abre outra linha, sem a antiga', async () => {
  await conversar();
  linha().ao.retomada('h1');
  p.executar.mockImplementationOnce(async () => { vivo.trocarVoz(); return { feito: true }; });
  await linha().ao.ferramentas([{ id: 'a', name: 'mudar_voz', args: {} }]);
  await respirar();
  expect(linha().setup.retomar).toBeNull();
  linha().ao.pronto();
  expect(linha().texto.mock.calls[0][0]).toContain('trocar de voz');
});

it('desligar para tudo; acontecimento atrasado da linha velha é ignorado', async () => {
  await conversar();
  const velha = linha();
  vivo.desligar();
  expect(velha.fechar).toHaveBeenCalled();
  expect(p.microfone.desligar).toHaveBeenCalled();
  velha.ao.som(Q, 24000); velha.ao.fechou('x');
  expect(p.altofalante.tocar).not.toHaveBeenCalled();
  expect(vivo.estado()).toBe('desligado');
});

it('com detector de nome, só "Kolbi" abre a linha', async () => {
  const nome = { chamou: false, ouvir: () => nome.chamou };
  vivo = criarVivo({ ...p, nome });
  await vivo.ligar();
  ouvir(50, true);
  expect(vivo.estado()).toBe('atento');
  nome.chamou = true;
  ouvir(1, true);
  expect(vivo.estado()).toBe('abrindo');
});

const comNome = () => {
  p.nome = { resposta: false, ouvir: vi.fn(() => p.nome.resposta), zerar: vi.fn() };
  vivo = criarVivo(p);
};
it('com o ouvido do nome, papo dos outros não abre a linha; "Kolbi" abre', async () => {
  comNome();
  await vivo.ligar();
  ouvir(200, true);
  expect(vivo.estado()).toBe('atento');
  p.nome.resposta = true; ouvir(1, true);
  expect(vivo.estado()).toBe('abrindo');
});
it('chamado no fim da frase, ele recebe a frase inteira', async () => {
  comNome();
  await vivo.ligar();
  ouvir(100); ouvir(120, true);
  p.nome.resposta = true; ouvir(1, true);
  await respirar();
  linha().ao.pronto();
  expect(linha().som).toHaveBeenCalledTimes(120 + 10); // os 121 quadros da frase (o último abre a linha) e um pouco antes
});
it('abriu pelo nome e a IA ficou muda: pergunta se era com ela, uma vez', async () => {
  comNome();
  await vivo.ligar();
  p.nome.resposta = true; ouvir(1, true); p.nome.resposta = false;
  await respirar();
  linha().ao.pronto();
  linha().ao.voce('Cobe, vem cá.'); // NOME já conhece Cobe
  passar(3500);
  expect(linha().texto).toHaveBeenCalledTimes(1);
  linha().ao.som(new Int16Array(2400), 24000); linha().ao.fimDaVez();
  passar(2000);
  linha().ao.voce('E o almoço?');
  passar(4000);
  expect(linha().texto).toHaveBeenCalledTimes(1);
});
it('aparelho sem o ouvido do nome continua abrindo pela voz', async () => {
  comNome();
  p.nome.resposta = null;
  await vivo.ligar();
  ouvir(1, true);
  expect(vivo.estado()).toBe('abrindo');
});
const comCorpo = () => {
  p.corpo = {
    rosto: { x: 0.5, y: 0.1 }, junto: true, escuro: false, atualizar: vi.fn(),
    olhar: () => p.corpo.rosto, deFrente: () => p.corpo.rosto !== null, acompanhado: () => p.corpo.junto, noEscuro: () => p.corpo.escuro,
  };
  vivo = criarVivo(p);
};
it('quem fala olhando para ele não precisa chamar pelo nome', async () => {
  comNome(); comCorpo();
  p.corpo.rosto = null;
  await vivo.ligar();
  ouvir(100, true);
  expect(vivo.estado()).toBe('atento');
  p.corpo.rosto = { x: 0, y: 0 };
  ouvir(1, true);
  expect(vivo.estado()).toBe('abrindo');
});
it('segue o rosto com os olhos e só dorme quando está sozinho', async () => {
  comCorpo();
  await vivo.ligar();
  passar(100);
  expect(p.motor.definirOlhar).toHaveBeenLastCalledWith(0.5, 0.1);
  passar(6 * 60 * 1000);
  expect(p.humor.atual()).toBe('neutro');
  p.corpo.junto = false; p.corpo.rosto = null; passar(100);
  expect(p.humor.atual()).toBe('sono');
  expect(p.motor.definirOlhar).toHaveBeenLastCalledWith(0, 0);
  p.corpo.junto = true; p.corpo.escuro = true; passar(100);
  expect(p.humor.atual()).toBe('sono');
});
it('depois do tchau, só volta se chamarem pelo nome', async () => {
  comNome(); comCorpo();
  await vivo.ligar();
  ouvir(1, true);
  await respirar();
  linha().ao.pronto();
  linha().ao.som(new Int16Array(2400), 24000);
  vivo.dormir();
  passar(4000);
  expect(vivo.estado()).toBe('atento');
  ouvir(10, true);
  expect(vivo.estado()).toBe('atento');
  p.nome.resposta = true; ouvir(1, true);
  expect(vivo.estado()).toBe('abrindo');
});

const responder = (dito) => { linha().ao.som(Q, 24000); linha().ao.ele(dito); linha().ao.fimDaVez(); passar(1500); };
it('a própria voz não vira cara de pensando', async () => {
  await conversar();
  linha().ao.som(Q, 24000);
  ouvir(20, true); // o detector pegaria a voz dele
  linha().ao.fimDaVez();
  passar(1500);
  expect(p.detector.esquecer).toHaveBeenCalled();
  expect(p.humor.atual()).toBe('ouvindo');
  ouvir(10, true); ouvir(1);
  expect(p.humor.atual()).toBe('pensando');
});
it('a IA repete a frase anterior sem ninguém ter falado: ele fica calado', async () => {
  await conversar();
  const frase = 'E esse WorkShop a gente vai verificar a OS? Do veículo e saber quais são as queixas do cliente, se é revisão, se é diagnóstico? E aí iniciar.';
  passar(9000);
  linha().ao.voce(frase);
  responder('Isso mesmo!');
  p.altofalante.tocar.mockClear(); p.legenda.mostrar.mockClear();
  passar(2000);
  linha().ao.voce(frase.replace('OS? Do', 'OS do'));
  linha().ao.som(Q, 24000); linha().ao.ele('Perfeito.'); linha().ao.fimDaVez();
  expect(p.altofalante.tocar).not.toHaveBeenCalled();
  expect(p.legenda.mostrar).not.toHaveBeenCalled();
  passar(9000); // agora deu tempo de ele repetir de verdade
  linha().ao.voce(frase);
  linha().ao.som(Q, 24000);
  expect(p.altofalante.tocar).toHaveBeenCalledTimes(1);
});
it('disse que anotou e não anotou: é cobrado; se não fizer, a frase do dono é guardada como foi dita', async () => {
  await conversar();
  const licao = 'A Mercedes pede o teste de combustível porque o álcool danifica a bomba.';
  linha().ao.voce(licao);
  responder('Faz total sentido! Vou anotar essa dica de ouro.');
  expect(linha().texto).toHaveBeenCalledTimes(1);
  expect(linha().texto.mock.calls[0][0]).toContain(licao);
  expect(p.executar).not.toHaveBeenCalled();
  responder('Anotado!');
  expect(p.executar).toHaveBeenCalledExactlyOnceWith('anotar', { tipo: 'licao', texto: licao });
  expect(linha().texto).toHaveBeenCalledTimes(1);
});
it('anotou de verdade, ou a linha caiu antes: uma nota só', async () => {
  await conversar();
  const licao = 'O AKT é o teste de entrada, vem antes dos outros.';
  await linha().ao.ferramentas([{ id: 'a', name: 'anotar', args: { texto: licao } }]);
  linha().ao.voce(licao); // a transcrição às vezes chega depois
  responder('Anotado: AKT.');
  expect(linha().texto).not.toHaveBeenCalled();
  passar(3000);
  linha().ao.voce(licao);
  responder('Anotei aqui.');
  expect(linha().texto).toHaveBeenCalledTimes(1);
  await linha().ao.ferramentas([{ id: 'b', name: 'anotar', args: { texto: licao } }]);
  responder('Anotado.');
  expect(p.executar).toHaveBeenCalledTimes(2);
  passar(3000);
  linha().ao.voce(licao);
  responder('Vou guardar essa.');
  vivo.tocar(); // encerra a conversa
  expect(p.executar).toHaveBeenLastCalledWith('anotar', { tipo: 'licao', texto: licao });
});
it('o que conta como promessa de anotar', () => {
  for (const s of ['Vou anotar essa dica de ouro.', 'Anotado!', 'Boa! Anotei aqui.', 'Tá anotado.', 'Anotado aqui, chefe.', 'Guardei essa.', 'Anotado: óleo 5,8 litros']) expect(prometeuAnotar(s), s).toBe(true);
  for (const s of ['Me passa que eu anoto.', 'Não tenho isso anotado.', 'Quer que eu deixe anotado?', 'Posso anotar?', 'Já tenho anotado.', 'Me passa para eu anotar aqui!', 'Você anotou o torque ontem.', '']) expect(prometeuAnotar(s), s).toBe(false);
});

it('assunto que parte dele: parado, abre a linha e fala; conversando, espera a vez', async () => {
  await vivo.ligar();
  vivo.dizer('(acabou o óleo)');
  passar(100);
  expect(vivo.estado()).toBe('abrindo');
  await respirar();
  linha().ao.pronto();
  expect(linha().texto).toHaveBeenCalledExactlyOnceWith('(acabou o óleo)', '');
  linha().ao.som(Q, 24000);
  vivo.dizer('(acabou a cura)');
  vivo.dizer('(acabou o spray)');
  passar(500); // ele está falando
  expect(linha().texto).toHaveBeenCalledTimes(1);
  linha().ao.fimDaVez();
  ouvir(40, true); // o dono está falando
  expect(linha().texto).toHaveBeenCalledTimes(1);
  passar(600);
  expect(linha().texto).toHaveBeenLastCalledWith('(acabou a cura) (acabou o spray)', '');
  passar(3000);
  expect(linha().texto).toHaveBeenCalledTimes(2);
});

it('rádio ligado ou gente falando sem parar: o aviso espera só seis segundos', async () => {
  await conversar();
  linha().ao.fimDaVez();
  vivo.dizer('(acabou o óleo)');
  ouvir(Math.floor((VEZ_MS - 500) / 32), true);
  expect(linha().texto).not.toHaveBeenCalled();
  ouvir(Math.ceil(1000 / 32), true);
  expect(linha().texto).toHaveBeenCalledExactlyOnceWith('(acabou o óleo)', '');
});

it('a linha guardada não voltou: o recado não se perde', async () => {
  await conversar();
  linha().ao.retomada('h1');
  linha().ao.som(Q, 24000); linha().ao.fimDaVez();
  passar(QUIETO_MS + 2000);
  vivo.dizer('(acabou o óleo)');
  passar(100);
  await respirar();
  expect(linha().setup.retomar).toBe('h1');
  linha().ao.fechou('1008');
  await respirar();
  expect(linha().setup.retomar).toBeNull();
  linha().ao.pronto();
  expect(linha().texto).toHaveBeenCalledExactlyOnceWith('(acabou o óleo)', '');
});

it('desligado, ninguém fala sozinho', async () => {
  vivo.dizer('(x)');
  await vivo.ligar();
  passar(500);
  expect(p.abrirSessao).not.toHaveBeenCalled();
});

it('diário: guarda o que foi com ele, uma vez só; papo dos outros fica de fora', async () => {
  await conversar();
  linha().ao.voce('E o almoço hoje?');
  linha().ao.fimDaVez();
  expect(p.aoConversar).not.toHaveBeenCalled();
  linha().ao.voce('Kolbi, marca ');
  linha().ao.voce('dez minutos');
  await linha().ao.ferramentas([{ id: 'a', name: 'cronometro', args: {} }]);
  linha().ao.ele('Dez minutos, ');
  linha().ao.ele('contando.');
  linha().ao.fimDaVez();
  expect(p.aoConversar).toHaveBeenCalledExactlyOnceWith('Kolbi, marca dez minutos', 'Dez minutos, contando.');
  linha().ao.ele('Ah, e o óleo?'); // ele continuou sem o dono falar
  linha().ao.fimDaVez();
  expect(p.aoConversar).toHaveBeenLastCalledWith('', 'Ah, e o óleo?');
});

it('diário: cortado no meio, guarda o que ele chegou a dizer', async () => {
  await conversar();
  linha().ao.voce('Kolbi, conta a história do M 254');
  linha().ao.ele('O M 254 nasceu');
  linha().ao.cortado();
  expect(p.aoConversar).toHaveBeenCalledExactlyOnceWith('Kolbi, conta a história do M 254', 'O M 254 nasceu');
});

const LOCAL = { local: true, modelo: 'local' };
it('sem internet: abre a linha do celular, com a saudação pronta, e diz em que quadro há voz', async () => {
  p.servidor.passe.mockResolvedValue(LOCAL);
  await vivo.ligar();
  ouvir(40);
  vivo.tocar();
  await respirar();
  expect(linha().setup).toMatchObject({ modelo: 'local', retomar: null });
  linha().ao.pronto();
  expect(linha().texto).toHaveBeenCalledWith(expect.any(String), 'Opa! Fala aí.');
  ouvir(2, true); ouvir(1);
  expect(linha().som.mock.calls.slice(-3).map(([, fala]) => fala)).toEqual([true, true, false]);
});

it('a linha da internet não abre: a do celular assume sem perder a frase nem o aviso', async () => {
  p.servidor.caiu = vi.fn(() => true);
  await vivo.ligar();
  ouvir(60);
  vivo.dizer('(acabou a cura)', 'Acabou a cura.');
  ouvir(3);
  await respirar();
  ouvir(4, true);
  p.servidor.passe.mockResolvedValue(LOCAL);
  linha().ao.fechou('erro');
  await respirar();
  expect(linhas).toHaveLength(2);
  linha().ao.pronto();
  expect(linha().texto).toHaveBeenCalledWith('(acabou a cura)', 'Acabou a cura.');
  expect(linha().som.mock.calls.filter(([, fala]) => fala)).toHaveLength(4);
});

it('a internet cai no meio da conversa: continua pelo celular; parado, nada muda', async () => {
  await conversar();
  p.servidor.passe.mockResolvedValue(LOCAL);
  vivo.trocarDeCabeca();
  await respirar();
  expect(linhas[0].fechar).toHaveBeenCalled();
  expect(linha().setup.modelo).toBe('local');
  linha().ao.pronto();
  expect(vivo.estado()).toBe('conversa');
  vivo.tocar();
  passar(100);
  expect(vivo.estado()).toBe('atento');
  vivo.trocarDeCabeca();
  await respirar();
  expect(linhas).toHaveLength(2);
});

it('a internet cai enquanto a linha abria: recomeça com o que já foi dito', async () => {
  await vivo.ligar();
  ouvir(60); ouvir(3, true);
  await respirar();
  p.servidor.passe.mockResolvedValue(LOCAL);
  vivo.trocarDeCabeca();
  await respirar();
  linha().ao.pronto();
  expect(linhas).toHaveLength(2);
  expect(linha().som.mock.calls.length).toBeGreaterThanOrEqual(PRE_ROLO);
});

it('a frase acabou e o servidor não deu sinal: empurra uma vez', async () => {
  await conversar();
  linha().ao.voce('oi'); linha().ao.fimDaVez();
  ouvir(20, true);
  passar(2000);
  expect(linha().empurrar).not.toHaveBeenCalled();
  passar(700);
  expect(linha().empurrar).toHaveBeenCalledTimes(1);
  passar(6000);
  expect(linha().empurrar).toHaveBeenCalledTimes(1);
  ouvir(20, true);
  linha().ao.voce('tchau'); // deu sinal a tempo
  ouvir(1); linha().ao.ele('Falou!');
  passar(4000);
  expect(linha().empurrar).toHaveBeenCalledTimes(1);
});

it('a internet engasgou: o celular assume com a frase que não saiu; sem reserva, espera', async () => {
  p.servidor.caiu = vi.fn(() => false);
  await conversar();
  linha().ao.voce('oi'); linha().ao.fimDaVez();
  const primeira = linha();
  primeira.presa.mockReturnValue(true);
  ouvir(30, true);
  passar(3000);
  expect(p.servidor.caiu).toHaveBeenCalled();
  expect(linhas).toHaveLength(1);
  p.servidor.caiu.mockReturnValue(true);
  p.servidor.passe.mockResolvedValue({ local: true, modelo: 'local' });
  passar(100);
  await respirar();
  expect(primeira.fechar).toHaveBeenCalled();
  expect(linhas).toHaveLength(2);
  linha().ao.pronto();
  expect(linha().som.mock.calls.filter(([, temVoz]) => temVoz)).toHaveLength(30);
});

it('engasgo curto não troca de linha', async () => {
  p.servidor.caiu = vi.fn(() => true);
  await conversar();
  linha().presa.mockReturnValue(true); passar(2000);
  linha().presa.mockReturnValue(false); passar(200);
  linha().presa.mockReturnValue(true); passar(2000);
  expect(linhas).toHaveLength(1);
});

it('disse que vai pesquisar e não pesquisou: é cobrado uma vez; pesquisou, não', async () => {
  await conversar();
  const l = linha();
  l.ao.voce('Qual o torque do bujão da GLC?'); l.ao.ele('Não veio na ficha. Estou pesquisando na internet, já te falo.'); l.ao.fimDaVez();
  expect(l.texto).toHaveBeenCalledTimes(1);
  expect(l.texto.mock.calls[0][0]).toMatch(/pesquisar_internet.*torque do bujão da GLC/);
  l.ao.ele('Vou pesquisar.'); l.ao.fimDaVez();
  expect(l.texto).toHaveBeenCalledTimes(1);
  l.ao.voce('E o da GLA?'); await l.ao.ferramentas([{ id: '1', name: 'pesquisar_internet', args: {} }]); l.ao.ele('Estou pesquisando. Achei.'); l.ao.fimDaVez();
  expect(l.texto).toHaveBeenCalledTimes(1);
});

it('o que conta como promessa de pesquisar', () => {
  for (const s of ['Estou pesquisando na internet.', 'Vou pesquisar agora.', 'Peraí, deixa eu procurar.', 'Já pesquiso para você.', 'Vou dar uma olhada na internet.', 'Tô buscando.']) expect(prometeuPesquisar(s), s).toBe(true);
  for (const s of ['Quer que eu pesquise?', 'Vou pesquisar isso?', 'Não achei nada pesquisando.', 'Depois eu vou procurar com calma.', 'Você pode procurar no WIS.', 'São 5,1 litros.']) expect(prometeuPesquisar(s), s).toBe(false);
});
