import { it, expect, vi } from 'vitest';
import { criarNome } from '../../src/vivo/nome.js';

const Q = () => new Int16Array(512);
function montar() {
  let linha;
  class Trabalhador { constructor(endereco) { linha = this; this.endereco = endereco; this.postMessage = vi.fn(); this.terminate = vi.fn(); } }
  const nome = criarNome({ Trabalhador });
  return { nome, linha: () => linha, dizer: (data) => linha.onmessage({ data }) };
}

it('antes de ficar pronto diz que não sabe; depois, só manda som quando há algo acima do fundo', () => {
  const { nome, linha, dizer } = montar();
  expect(String(linha().endereco)).toContain('/nome/ouvido.worker.js');
  expect(nome.ouvir(Q(), true)).toBe(null);
  dizer('pronto');
  for (let i = 0; i < 30; i++) expect(nome.ouvir(Q(), false)).toBe(false);
  expect(linha().postMessage).not.toHaveBeenCalled();
  nome.ouvir(Q(), true);
  expect(linha().postMessage).toHaveBeenCalledTimes(17); // meio segundo de antes, mais este
  for (let i = 0; i < 100; i++) nome.ouvir(Q(), false);
  expect(linha().postMessage).toHaveBeenCalledTimes(17 + 46); // e 1,5 s depois
});
it('chamou uma vez, avisa uma vez', () => {
  const { nome, dizer } = montar();
  dizer('pronto'); dizer('kolbi');
  expect(nome.ouvir(Q(), false)).toBe(true);
  expect(nome.ouvir(Q(), false)).toBe(false);
});
it('zerar esquece o chamado antigo', () => {
  const { nome, dizer, linha } = montar();
  dizer('pronto'); dizer('kolbi'); nome.zerar();
  expect(linha().postMessage).toHaveBeenLastCalledWith('zerar');
  expect(nome.ouvir(Q(), false)).toBe(false);
});
it('aparelho que não consegue reconhecer o nome volta a abrir pela voz', () => {
  const { nome, dizer, linha } = montar();
  dizer('pronto'); dizer('falhou');
  expect(linha().terminate).toHaveBeenCalled();
  expect(nome.ouvir(Q(), true)).toBe(null);
  nome.zerar();
  const quebrado = criarNome({ Trabalhador: class { constructor() { throw new Error('sem Worker'); } } });
  expect(quebrado.ouvir(Q(), true)).toBe(null);
});
