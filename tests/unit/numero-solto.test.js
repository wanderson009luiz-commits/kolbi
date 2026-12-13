// Número solto: ou é outro carro e o Kolbi pergunta, ou a resposta leva o nome do ativo na frente.
import { describe, it, expect } from 'vitest';
import { criarConversa } from '../../src/cabeca/conversa.js';
import { criarConsulta } from '../../src/base/consulta.js';

const PERGUNTA = 'De qual carro? Fala o modelo e o ano.';
const nova = () => criarConversa({ anoAtual: 2026 });
const com = (carro) => { const c = nova(); c.entender([carro]); return c; };
const ativoDe = (c) => (c.carro() ? `${c.carro().versao.modelo} ${c.carro().ano}` : null);
const consulta = criarConsulta({ anoAtual: 2026 });

const numerosDe = (v) => [v.modelo.split(' ')[1] ?? '', v.serie.slice(1), v.motor.replace(/\D/g, '')];
const daBase = [...new Set(consulta.modelos().flatMap((m) => consulta.versoesDe(m, null)).flatMap(numerosDe))].sort();
const FORA = ['160', '190', '213', '230', '238', '280', '320', '350', '400', '430', '450', '500', '560', '580', '600'];
const AMG = ['35', '43', '45', '53', '63'];

const MOLDES = [
  'quanto de óleo na N', 'quanto de óleo no N', 'quanto de óleo leva o N', 'quanto de óleo leva a N', 'quanto leva de óleo N',
  'óleo N', 'óleo da N', 'óleo de N', 'óleo para N', 'óleo para a N', 'óleo pra uma N', 'óleo desse N', 'óleo dessa N',
  'óleo daquela N', 'a N leva quanto de óleo', 'o N leva quanto de óleo', 'N quanto de óleo', 'quantos litros de óleo a N usa',
  'quanto de óleo em uma N', 'quanto de óleo com a N', 'chegou uma N quanto de óleo', 'agora é a N quanto de óleo',
  'agora é N quanto de óleo', 'esse é N quanto de óleo', 'essa N leva quanto de óleo', 'e a N quanto de óleo', 'e o óleo da N',
  'tanque da N', 'tanque N', 'tanque desse N', 'quanto cabe no tanque do N', 'calibragem da N', 'calibragem N',
  'calibragem desse N', 'pressão do pneu da N', 'pressão do pneu N', 'torque da roda da N', 'torque da roda N',
  'torque da roda desse N', 'qual óleo usa a N', 'qual óleo usa o N', 'norma do óleo da N', 'fluido de freio da N',
  'fluido de freio N', 'aditivo da N', 'aditivo N',
];

describe('número solto: a varredura', () => {
  it('toda frase com cartão e carro ativo mantido começa com o nome do ativo', () => {
    const falhas = [];
    for (const ativo of ['A 200 2020', 'C 200 2022', 'C 180 2019', 'GLC 300 2021', 'GLC 220 d 2021', 'GLA 200 2021']) {
      const base = com(ativo);
      const nome = ativoDe(base);
      const meus = numerosDe(base.carro().versao);
      for (const [grupo, lista] of [['base', daBase], ['fora', FORA], ['amg', AMG]]) {
        for (const n of lista) {
          if (meus.includes(n)) continue;
          for (const molde of MOLDES) {
            const medida = (grupo !== 'base' && molde === 'torque da roda N' && Number(n) <= 200 && (grupo === 'fora' || grupo === 'amg'))
              || (grupo === 'amg' && (molde === 'calibragem N' || molde === 'pressão do pneu N'));
            if (medida) continue;
            const c = com(ativo);
            const frase = molde.replace('N', n);
            const r = c.entender([frase]);
            if (ativoDe(c) === nome && r.cartao && !r.fala.startsWith(nome)) falhas.push(`${ativo}: ${frase} => ${r.fala.slice(0, 50)}`);
          }
        }
      }
    }
    expect(falhas).toEqual([]);
  }, 120000);
});

describe('número solto: não perde o carro', () => {
  const FICAM = ['pneu 205 55 16', 'medida do pneu 205 55', 'pressão do pneu 205 55', 'pressão do pneu 225 45 17', 'pneu 205',
    'a pressão no pneu é 250 kpa', 'calibra com 35', 'calibra no 35', 'calibragem 35 libras', 'calibragem 35', 'aperta a roda no 150',
    'roda no 130', 'roda 150', 'torque da roda 130', 'torque da roda é 130', 'torque de 150 na roda', 'aperta com 130',
    'aperta a vela com 25', 'trocou com 250 mil', 'trocou o óleo com 120 mil km', 'óleo a 120 graus', 'norma 229.5',
    'norma 229 ponto 5', '229.71 serve', 'norma 236.14 serve', 'óleo 5w30', 'óleo 0w20 229.71', 'posso usar 229.52',
    'óleo leva 5 litros e meio', 'são 6 litros de óleo', 'roda aro 18', 'tá com 100 mil', 'tem 150 cavalos',
    'motor de 150 cavalos', 'óleo do câmbio 722.9', 'quanto de gás 134 a', 'tanque leva 50', 'tanque de 45 litros', 'erro 113',
    'me fala do', 'óleo', 'e o pneu', 'quanto de óleo', 'torque da roda', 'roda amg', 'pneu 225 45 17 pressão',
    'quanto custa 300 reais', 'esse carro é diesel'];
  for (const ativo of ['A 200 2020', 'C 200 2022', 'GLC 220 d 2021']) {
    it(`${ativo}: nenhuma das ${FICAM.length} frases apaga o carro`, () => {
      const perdeu = [];
      for (const f of FICAM) {
        const c = com(ativo);
        c.entender([f]);
        if (ativoDe(c) !== ativo) perdeu.push(f);
      }
      expect(perdeu).toEqual([]);
    });
  }
});

describe('número solto: frases exatas', () => {
  const pergunta = (ativo, frases) => {
    for (const f of frases) {
      it(`${ativo} + "${f}": pergunta e apaga o ativo`, () => {
        const c = com(ativo);
        expect(c.entender([f]).fala).toBe(PERGUNTA);
        expect(c.carro()).toBeNull();
      });
    }
  };
  pergunta('A 200 2020', ['quanto de óleo leva o 350', 'óleo 450', 'a 250 leva quanto de óleo', 'óleo da 45',
    'torque da roda da 160', 'calibragem da 45', 'ele a 200 2020', 'a 200 d leva quanto de óleo']);
  pergunta('C 200 2022', ['óleo da 200 d', 'quanto de óleo do C 200 e do GLA 200']);
  pergunta('GLC 300 2021', ['200 2019', 'seu 200 22']);

  for (const f of ['agora é o 350', 'chegou um 450']) {
    it(`A 200 2020 + "${f}" e depois "quanto de óleo": pergunta`, () => {
      const c = com('A 200 2020');
      c.entender([f]);
      expect(c.entender(['quanto de óleo']).fala).toBe(PERGUNTA);
      expect(c.carro()).toBeNull();
    });
  }

  it('"a 250 leva quanto de óleo", depois "A 250 2020": 5,5 litros do A 250', () => {
    const c = com('A 200 2020');
    c.entender(['a 250 leva quanto de óleo']);
    const r = c.entender(['A 250 2020']);
    expect(r.fala.startsWith('A 250 2020. Óleo do motor: 5,5 litros')).toBe(true);
    expect(ativoDe(c)).toBe('A 250 2020');
  });

  it('"a 200 leva quanto de óleo" é o próprio ativo, com o nome na frente', () => {
    const c = com('A 200 2020');
    expect(c.entender(['a 200 leva quanto de óleo']).fala.startsWith('A 200 2020. Óleo do motor: 5,1 litros')).toBe(true);
    expect(ativoDe(c)).toBe('A 200 2020');
  });

  for (const f of ['óleo 63', 'óleo do 1.6']) {
    it(`A 200 2020 + "${f}": fica com o ativo e diz o nome`, () => {
      const c = com('A 200 2020');
      expect(c.entender([f]).fala.startsWith('A 200 2020. Óleo do motor')).toBe(true);
      expect(ativoDe(c)).toBe('A 200 2020');
    });
  }

  for (const f of ['quanto de óleo do 19', 'o 19 leva quanto de óleo']) {
    it(`C 200 2022 + "${f}": troca para o C 200 2019`, () => {
      const c = com('C 200 2022');
      expect(c.entender([f]).fala.startsWith('C 200 2019. Óleo do motor: 6,6 litros')).toBe(true);
      expect(ativoDe(c)).toBe('C 200 2019');
    });
  }

  for (const f of ['óleo 530 serve', 'posso usar óleo cinco trinta', 'óleo 0 20']) {
    it(`C 200 2022 + "${f}": é norma de óleo, o ativo fica`, () => {
      const c = com('C 200 2022');
      expect(c.entender([f]).fala).toContain('norma MB 229.71 ou 72, só 0W-20');
      expect(ativoDe(c)).toBe('C 200 2022');
    });
  }

  for (const f of ['a GLA leva quanto de óleo', 'o tanque da GLA é de quanto']) {
    it(`C 200 2022 + "${f}": pergunta qual GLA`, () => {
      const c = com('C 200 2022');
      expect(c.entender([f]).fala).toContain('Qual GLA: 200 ou 250?');
      expect(c.carro()).toBeNull();
    });
  }

  it('C 200 2022 + "a GLE leva quanto de óleo": GLE fora da base', () => {
    const c = com('C 200 2022');
    expect(c.entender(['a GLE leva quanto de óleo']).fala).toContain('GLE ainda não está na minha base. Confere no WIS.');
    expect(c.carro()).toBeNull();
  });

  it('sem carro, "GLA 200 15/16" vira GLA 200 2016', () => {
    const c = nova();
    expect(c.entender(['GLA 200 15/16']).fala.startsWith('GLA 200, 2016')).toBe(true);
    expect(ativoDe(c)).toBe('GLA 200 2016');
  });
});

describe('número solto: pergunta aberta do modelo', () => {
  for (const f of ['a 200 graus', 'torque de 200 nm', 'tem 200 cavalos', 'calibra a 250 kpa']) {
    it(`GLA 2019 + "${f}": não escolhe o modelo`, () => {
      const c = nova();
      c.entender(['GLA 2019']);
      c.entender([f]);
      expect(c.carro()).toBeNull();
    });
  }
  it('GLA 2019 + "a 200": GLA 200 2019', () => {
    const c = nova();
    c.entender(['GLA 2019']);
    c.entender(['a 200']);
    expect(ativoDe(c)).toBe('GLA 200 2019');
  });
});
