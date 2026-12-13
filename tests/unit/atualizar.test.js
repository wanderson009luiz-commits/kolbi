import { it, expect, vi } from 'vitest';
import { recarregarAoAtualizar } from '../../src/atualizar.js';

/** Service worker falso: `controller` diz se já havia versão controlando a página. */
function falso(controller) {
  const ouvintes = [];
  return {
    controller,
    addEventListener: (nome, fn) => { if (nome === 'controllerchange') ouvintes.push(fn); },
    trocar: () => ouvintes.forEach((fn) => fn()),
  };
}

it('primeira instalação não recarrega', () => {
  const sw = falso(null);
  const recarregar = vi.fn();
  recarregarAoAtualizar({ sw, podeRecarregar: () => true, recarregar });
  sw.trocar();
  expect(recarregar).not.toHaveBeenCalled();
});

it('atualização com ele dormindo recarrega uma vez, mesmo com dois controllerchange', () => {
  const sw = falso({});
  const recarregar = vi.fn();
  recarregarAoAtualizar({ sw, podeRecarregar: () => true, recarregar });
  sw.trocar();
  sw.trocar();
  expect(recarregar).toHaveBeenCalledTimes(1);
});

it('acordado não recarrega', () => {
  const sw = falso({});
  const recarregar = vi.fn();
  recarregarAoAtualizar({ sw, podeRecarregar: () => false, recarregar });
  sw.trocar();
  expect(recarregar).not.toHaveBeenCalled();
});

it('sem serviceWorker não faz nada e não falha', () => {
  const recarregar = vi.fn();
  expect(() => recarregarAoAtualizar({ sw: undefined, podeRecarregar: () => true, recarregar })).not.toThrow();
  expect(recarregar).not.toHaveBeenCalled();
});
