import { it, expect } from 'vitest';
import { reconhecer } from '../../teste-voz/reconhecimento.js';

const fabrica = (ev) => class {
  start() {
    queueMicrotask(() => {
      if (ev.erro) this.onerror?.({ error: ev.erro });
      else this.onresult?.({ results: [[{ transcript: ev.texto }]] });
      this.onend?.();
    });
  }
  stop() {}
  abort() {}
};

it('devolve a transcrição', async () => {
  await expect(reconhecer({ Construtor: fabrica({ texto: 'feito' }) })).resolves.toBe('feito');
});
it('erro de rede vira vazio', async () => {
  await expect(reconhecer({ Construtor: fabrica({ erro: 'network' }) })).resolves.toBe('');
});
it('erro de rede vira vazio e conta qual foi o erro', async () => {
  const codigos = [];
  await expect(reconhecer({ Construtor: fabrica({ erro: 'network' }), aoErro: (c) => codigos.push(c) })).resolves.toBe('');
  expect(codigos).toEqual(['network']);
});
it('microfone negado rejeita', async () => {
  await expect(reconhecer({ Construtor: fabrica({ erro: 'not-allowed' }) })).rejects.toThrow('microfone-bloqueado');
});
it('sem suporte rejeita', async () => {
  await expect(reconhecer({ Construtor: null })).rejects.toThrow('sem-suporte');
});
