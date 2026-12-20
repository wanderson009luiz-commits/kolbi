import { it, expect } from 'vitest';
import { saberDeOficina } from '../../src/base/oficina.js';

it.each([
  ['Por que o óleo do motor fica preto?', /fuligem/], ['Porque o oóleo do motor fica preto.', /fuligem/], ['O carro chia quando freia devagar, o que pode ser?', /pastilha/],
  ['O carro cheia quando freia devagar o que pode ser', /pastilha/], ['Motor tá tremendo na marcha lenta', /Marcha lenta/], ['O volante treme quando eu freio', /disco da frente/],
  ['o pedal do freio tá borrachudo', /ar no sistema/], ['bateria descarregando toda noite', /fuga de corrente/], ['o ar não tá gelando', /pressões/], ['o ar só gela andando', /condensador/],
  ['Posso usar a arruela velha no bujão?', /uma vez só/], ['A luz do óleo acendeu', /desliga na hora/], ['O que significa OM?', /diesel/], ['barulho de corrente na partida', /tensionador/],
  ['Tá saindo fumaça azul', /óleo queimando/], ['carro não pega', /faísca/], ['Como eu descubro qual bobina tá ruim?', /Troca a bobina de lugar/], ['o câmbio dá tranco', /adaptação/],
])('%s', (pergunta, resposta) => { expect(saberDeOficina(pergunta)).toMatch(resposta); });

it.each(['quantos litros de óleo leva a GLA 200', 'e o óleo do câmbio?', 'vou trocar o óleo da C 180', 'Quem é você?', 'tudo bem com você?', 'liga a lanterna', 'Vou almoçar e volto já', 'hoje tá quente demais', ''])('%s: não é daqui', (dito) => {
  expect(saberDeOficina(dito)).toBe('');
});

it('piada tem mais de uma', () => {
  expect(saberDeOficina('conta uma piada', () => 0)).not.toBe(saberDeOficina('conta outra piada', () => 1));
});
