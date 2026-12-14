import { it, expect, vi, beforeEach } from 'vitest';
import { criarCorpo, ESCURO_MS, LEMBRAR_MS, SOZINHO_MS } from '../../src/vivo/corpo.js';

let t; let nativo; let p; let corpo; let ocupado;
beforeEach(() => {
  t = 100000; ocupado = false;
  nativo = {
    lux: 200, pilha: { por_cento: 80, carregando: true, temperatura_c: 30 },
    luz: () => nativo.lux, bateria: () => JSON.stringify(nativo.pilha), brilho: vi.fn(), rosto: vi.fn(), vibrar: vi.fn(),
  };
  p = { nativo, reagir: vi.fn(), avisar: vi.fn(), aoChegar: vi.fn(), ocupado: () => ocupado, janela: new EventTarget(), agora: () => t };
  corpo = criarCorpo(p);
});
const passar = (ms) => { for (let i = 0; i < ms; i += 500) { t += 500; corpo.atualizar(); } };
const rosto = (x, y, tamanho = 0.3) => corpo.receber({ tipo: 'rosto', x, y, tamanho });
function sacudir(forca = 20, vezes = 3) {
  for (let i = 0; i < vezes; i++) { t += 60; const e = new Event('devicemotion'); e.acceleration = { x: forca, y: 0, z: 0 }; p.janela.dispatchEvent(e); }
}

it('os olhos escorregam até o rosto e voltam a passear quando ele some', () => {
  expect(corpo.olhar()).toBe(null);
  rosto(1, 0);
  t += 16;
  const primeiro = corpo.olhar().x;
  expect(primeiro).toBeGreaterThan(0);
  expect(primeiro).toBeLessThan(0.2); // não pula
  for (let i = 0; i < 60; i++) { t += 16; corpo.olhar(); }
  rosto(1, 0);
  expect(corpo.olhar().x).toBeCloseTo(0.8, 1);
  for (let i = 0; i < 200; i++) { t += 16; corpo.olhar(); }
  expect(corpo.olhar()).toBe(null);
});
it('quem chega depois de um tempo sozinho ganha um sorriso, uma vez só', () => {
  rosto(0, 0);
  expect(p.reagir).toHaveBeenCalledWith('feliz', 1500);
  t += 1000; rosto(0, 0);
  expect(p.reagir).toHaveBeenCalledTimes(1);
  expect(corpo.deFrente()).toBe(true);
  t += 2000;
  expect(corpo.deFrente()).toBe(false);
  expect(corpo.acompanhado()).toBe(true);
  t += SOZINHO_MS + 1;
  expect(corpo.acompanhado()).toBe(false);
  ocupado = true; rosto(0, 0); // conversando, a cara é da conversa
  expect(p.reagir).toHaveBeenCalledTimes(1);
  expect(p.aoChegar).toHaveBeenCalledTimes(1);
});
it('sem rosto na imagem não conta como gente', () => {
  corpo.receber({ tipo: 'rosto', x: 0, y: 0, tamanho: 0 });
  expect(corpo.acompanhado()).toBe(false);
  corpo.receber({ tipo: 'constructor' });
  corpo.receber(null);
});
it('escuro por três minutos: apaga a tela; a luz acesa ou uma conversa trazem o brilho de volta', () => {
  nativo.lux = 0;
  passar(ESCURO_MS - 5000);
  expect(nativo.brilho).not.toHaveBeenCalled();
  passar(10000);
  expect(nativo.brilho).toHaveBeenLastCalledWith(0.03);
  expect(corpo.noEscuro()).toBe(true);
  ocupado = true; passar(2500);
  expect(nativo.brilho).toHaveBeenLastCalledWith(-1);
  ocupado = false; passar(2500);
  nativo.lux = 300; passar(2500);
  expect(nativo.brilho).toHaveBeenLastCalledWith(-1);
  expect(corpo.noEscuro()).toBe(false);
});
it('no escuro, com alguém na frente, continua aceso', () => {
  nativo.lux = 0;
  for (let i = 0; i < 400; i++) { passar(1000); rosto(0, 0); }
  expect(nativo.brilho).not.toHaveBeenCalled();
  passar(SOZINHO_MS + 2500);
  expect(nativo.brilho).toHaveBeenLastCalledWith(0.03);
  rosto(0, 0); passar(2500);
  expect(nativo.brilho).toHaveBeenLastCalledWith(-1);
});
it('sensor de luz que ainda não falou não apaga nada', () => {
  nativo.lux = -1;
  passar(ESCURO_MS * 2);
  expect(nativo.brilho).not.toHaveBeenCalled();
});
it('tomada: fica feliz ao ligar; com fome, pede comida de dez em dez minutos', () => {
  nativo.pilha = { por_cento: 12, carregando: false, temperatura_c: 30 };
  passar(2500);
  expect(p.avisar).toHaveBeenCalledWith('Estou com fome: 12% de bateria. Me põe na tomada?');
  passar(60000);
  expect(p.avisar).toHaveBeenCalledTimes(1);
  passar(LEMBRAR_MS);
  expect(p.avisar).toHaveBeenCalledTimes(2);
  nativo.pilha.carregando = true; passar(2500);
  expect(p.reagir).toHaveBeenCalledWith('feliz');
});
it('quente demais avisa', () => {
  nativo.pilha.temperatura_c = 45.6; passar(2500);
  expect(p.avisar).toHaveBeenCalledWith('Estou quente: 46 graus. Me tira do sol?');
});
it('sacudida assusta; de novo, irrita; batida solta na bancada não faz nada', () => {
  sacudir(30, 1); t += 5000; sacudir(5, 10);
  expect(p.reagir).not.toHaveBeenCalled();
  sacudir();
  expect(p.reagir).toHaveBeenLastCalledWith('susto', 2000);
  expect(nativo.vibrar).toHaveBeenCalledWith(80);
  t += 5000; sacudir();
  expect(p.reagir).toHaveBeenLastCalledWith('parafusadeira', 2000);
});
it('para tirar foto, o seguidor de rosto solta a câmera e depois volta, mesmo se a foto falhar', async () => {
  vi.useFakeTimers();
  const tirar = corpo.comCameraLivre(async () => { expect(nativo.rosto).toHaveBeenLastCalledWith(false); throw new Error('sem câmera'); });
  const r = expect(tirar({ lado: 'frente' })).rejects.toThrow('sem câmera');
  await vi.runAllTimersAsync();
  await r;
  expect(nativo.rosto).toHaveBeenLastCalledWith(true);
  vi.useRealTimers();
});
it('resultado da atualização aparece na legenda', () => {
  corpo.receber({ tipo: 'atualizacao', resultado: 'já é a mais nova' });
  expect(p.avisar).toHaveBeenCalledWith('App do celular: já é a mais nova.');
});
