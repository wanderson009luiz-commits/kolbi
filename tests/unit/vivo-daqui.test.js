import { it, expect } from 'vitest';
import { comoAqui } from '../../src/vivo/daqui.js';

it.each([
  ['O variador da árvore de cames parte-se.', 'O variador do comando de válvulas quebra.'],
  ['Falha nos segmentos dos pistões e ruído no arranque a frio.', 'Falha nos anéis dos pistões e ruído na partida a frio.'],
  ['Ao arranque, a cablagem; cablagem de massa.', 'À partida, o chicote; chicote de massa.'],
  ['As avarias mais comuns: fugas de óleo e o termóstato.', 'Os defeitos mais comuns: vazamentos de óleo e o termostato.'],
  ['A viatura perde líquido de refrigeração.', 'O carro perde líquido de arrefecimento.'],
  ['Corrente de cadeia e correia de distribuição.', 'corrente de comando e correia dentada.'],
  ['A árvore caiu. Segmento SUV. Vazamento na tampa.', 'A árvore caiu. Segmento SUV. Vazamento na tampa.'],
])('%s', (vem, fica) => { expect(comoAqui(vem).toLowerCase()).toBe(fica.toLowerCase()); });
