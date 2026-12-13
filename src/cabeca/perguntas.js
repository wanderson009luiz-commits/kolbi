// Entender a pergunta: qual assunto o mecânico quer. Na dúvida, 'sem-dado': melhor dizer
// "não tenho" do que falar o número do assunto errado.

const lista = (texto) => new Set(texto.split(/\s+/));

const QUANTIDADE = lista('quanto quantos quanta quantas litro litros capacidade volume quantidade');
const CALIBRAGEM = lista('calibragem calibra calibrar calibrado calibrada libras libra psi');
const TORQUE = lista('torque aperto aperta apertar apertado quilos kgf newton newtons nm parafuso parafusos porca porcas');
const RODA = lista('roda rodas');
const PECAS_DE_TORQUE = lista(
  'cubo cabecote biela bujao vela velas carter coletor volante virabrequim comando tampa cardan eixo mancal polia filtro injetor',
);
const FLUIDO_DE_FREIO = lista('fluido oleo dot');
const NORMA = lista('norma normas viscosidade especificacao sae grau aprovacao mb homologado sintetico mineral semissintetico qual que quais usa usar posso coloca colocar recomendado indicado leva');
const PNEU = lista('pneu pneus');
const ARREFECIMENTO = lista('radiador aditivo arrefecimento anticongelante coolant');
const COMBUSTIVEL = lista('gasolina diesel etanol alcool');
const POTENCIA = lista('cavalos cv hp potencia flex serie cilindrada cilindros litragem');
const PEDIDO_DE_MOTOR = lista('qual que quais esse essa este');

// Defeito, medida ou conta: nenhum campo da base responde.
const DEFEITO = lista(
  `vazamento vazamentos vaza vazando vazar vazou barulho ruido estalo cheiro fumaca luz luzes acendeu acesa aceso
  falha falhas falhando erro baixando baixa baixo alta problema defeito quebrou quebrado furado furo empenada
  desgaste desgastado gastando gasta consumo consome consumindo autonomia temperatura quente esquentando
  superaquecendo superaquecimento nivel vareta medidor sujo suja`,
);
const INTERVALO = lista('quando tempo km quilometro quilometros quilometragem intervalo periodo meses dias horas revisao manutencao vence vencimento validade custa custo preco reais caro barato orcamento');
// Outra peça ou outro fluido: o campo não vale.
const OUTRA_PECA = lista(
  `filtro bomba disco discos pastilha pastilhas lona lonas rolamento aro medida vela velas bateria cambio caixa transmissao
  diferencial direcao hidraulica embreagem mao rail turbo injetor injetores sensor correia amortecedor escapamento catalisador
  ar expansao arla valvula sangria sangrar pedal abs servo`,
);
// Palavras de carro que, sozinhas, fazem a resposta ser "não tenho" em vez de "não entendi".
const TECNICO = lista(
  `oleo carter freio freios pneu pneus roda rodas tanque combustivel motor radiador aditivo agua bateria vela velas
  filtro pastilha disco codigo torque aperto cambio embreagem turbo suspensao amortecedor`,
);

// Lista do aceito, por posição: perto de "óleo" e "tanque", só passa palavra que fale do carro.
const PREPOSICAO = lista('de do da dos das no na nos nas pro pra para em num numa');
const DEMONSTRATIVO = lista('desse dessa deste desta nesse nessa neste nesta');
const ARTIGO = lista('o a os as um uma');
const PRONOME = lista('eu ele ela nos voce vc tu me te se eles elas');
const PEDE_O_COMPLEMENTO = lista('leva pega vai usa cabe tem precisa');
const DO_CARRO = lista(
  `carro veiculo maquina modelo classe mercedes cliente meu minha seu sua ano esse essa este esta
  a b c e g s v gl ml sl cla cls clk gla glb glc gle glk gls slc slk eqa eqb eqc eqe eqs amg ce`,
);
const NEUTRAS = lista(
  `com sem dele dela nele nela isso aqui ai ne entao agora hoje mesmo kolbi favor e ou mas que qual quais quanto quantos quantas
  ponho coloco boto bota coloca colocar botar vou devo preciso posso pode uso usar trocar troca aguenta serve fica entra enche vale ta
  bom certo original novo total quantidade capacidade volume norma viscosidade tipo litro litros w mineral sintetico semissintetico
  recomenda recomendado indicado correto chefe pessoal gente cara`,
);
const DO_OLEO = lista('oleo motor carter troca');
const DO_TANQUE = lista('tanque combustivel gasolina diesel etanol alcool reserva cheio vazio');

const ehNumeroDeModelo = (p, j) => /^\d+$/.test(p[j]) && (p[j].length >= 3 || p[j + 1] === 'w');
const ehCodigoDeMotor = (p, j) => /^[a-z]{1,2}$/.test(p[j]) && /^\d{3}$/.test(p[j + 1] ?? '');
const ehGatilho = (w) => PREPOSICAO.has(w) || DEMONSTRATIVO.has(w) || ARTIGO.has(w);

function aceita(p, j, doAssunto) {
  const w = p[j];
  return w === undefined || ehGatilho(w) || PEDE_O_COMPLEMENTO.has(w) || PRONOME.has(w) || DO_CARRO.has(w) || NEUTRAS.has(w)
    || doAssunto.has(w) || ehNumeroDeModelo(p, j) || ehCodigoDeMotor(p, j);
}

/** Primeira palavra a partir de `j` que não seja uma das puladas. */
const primeiraDepois = (p, j, puladas) => {
  while (p[j] !== undefined && puladas.has(p[j])) j++;
  return j;
};

/** Tudo o que cerca a palavra do assunto ("oleo" ou "tanque") fala do carro? */
function aoRedorSoFalaDoCarro(p, assunto, doAssunto) {
  if (!p.includes(assunto)) return true;
  return p.every((w, i) => {
    if (w === assunto) return aceita(p, i + 1, doAssunto);
    if (w === 'motor' && /^eletric[oa]$/.test(p[i + 1] ?? '')) return false;
    if (PEDE_O_COMPLEMENTO.has(w)) return aceita(p, primeiraDepois(p, i + 1, new Set([...ARTIGO, ...PRONOME])), doAssunto);
    if (ehGatilho(w)) return aceita(p, primeiraDepois(p, i + 1, ARTIGO), doAssunto);
    return true;
  });
}

/** "com o filtro", "trocar o filtro": filtro que vem na troca de óleo não é outra peça. */
function semFiltroDaTroca(p) {
  if (!p.includes('oleo') || !p.some((w) => QUANTIDADE.has(w))) return p;
  return p.filter((w, i) => {
    if (w !== 'filtro') return true;
    const antes = ARTIGO.has(p[i - 1]) ? p[i - 2] : p[i - 1];
    return !['com', 'sem', 'trocar', 'troca', 'trocando'].includes(antes);
  });
}

const ehCodigoDeFalha = (p, i) => {
  const proximo = p[i + 1] ?? '';
  if (p[i] === 'p' || p[i] === 'u') return /^[0-3]\d{3}$/.test(proximo);
  if (p[i] === 'b' || p[i] === 'c') return /^[01]\d{3}$/.test(proximo);
  return false;
};

const temPadraoDeViscosidade = (p) => p.some((t, i) => /^\d+$/.test(t) && p[i + 1] === 'w' && /^\d+$/.test(p[i + 2] ?? ''));

/**
 * @param {string[]} p
 * @returns {import('../tipos.js').Campo|'motor'|'torque-motor'|'sem-dado'|'protocolo'|null}
 */
export function lerPergunta(entrada) {
  const p = semFiltroDaTroca(entrada);
  if (p.length === 0) return null;
  const t = new Set(p);
  const tem = (conjunto) => p.some((w) => conjunto.has(w));
  const tecnico = tem(TECNICO) || tem(OUTRA_PECA) || tem(DEFEITO) || p.some((_, i) => ehCodigoDeFalha(p, i));

  if (t.has('akt') || t.has('workshop') || t.has('protocolo')
    || (t.has('teste') && t.has('entrada')) || (t.has('proximo') && t.has('passo'))
    || (t.has('caso') && (t.has('causa') || t.has('ultimo') || t.has('anterior')))) return 'protocolo';

  const pressaoDePneu = t.has('pressao') && tem(PNEU);
  if (tem(INTERVALO) || tem(DEFEITO) || (t.has('pressao') && !pressaoDePneu)) return tecnico || t.has('pressao') ? 'sem-dado' : null;

  if (tem(TORQUE)) {
    return t.has('roda') || t.has('rodas') ? (tem(PECAS_DE_TORQUE) ? 'torque-motor' : 'roda') : 'torque-motor';
  }

  const outraPeca = tem(OUTRA_PECA);
  const campos = new Set();
  let semDado = false;

  if (!outraPeca) {
    const freio = t.has('freio') || t.has('freios') || t.has('dot');
    if (freio && tem(FLUIDO_DE_FREIO)) campos.add('freio');

    if (!freio && !aoRedorSoFalaDoCarro(p, 'oleo', DO_OLEO)) semDado = true;
    else if (!freio && (t.has('oleo') || t.has('carter'))) {
      if (tem(QUANTIDADE)) campos.add('oleo');
      else if (tem(NORMA) || temPadraoDeViscosidade(p)) campos.add('norma');
      else campos.add('oleo');
    } else if (!freio && temPadraoDeViscosidade(p)) campos.add('norma');

    if (tem(CALIBRAGEM) || pressaoDePneu) campos.add('pneu');

    if (!aoRedorSoFalaDoCarro(p, 'tanque', DO_TANQUE)) semDado = true;
    else if (t.has('tanque') || ((t.has('combustivel') || tem(COMBUSTIVEL)) && tem(QUANTIDADE))) campos.add('tanque');

    if (tem(ARREFECIMENTO)) {
      if (tem(QUANTIDADE) || t.has('combustivel') || tem(COMBUSTIVEL)) semDado = true; // a base só tem a proporção
      else campos.add('arrefecimento');
    }

    if (campos.size === 0 && !semDado) {
      const mDigitos = p.some((w, i) => (w === 'm' || w === 'eme') && /^\d{3}$/.test(p[i + 1] ?? ''));
      if ((t.has('motor') && (tem(PEDIDO_DE_MOTOR) || mDigitos)) || tem(POTENCIA) || t.has('combustivel') || tem(COMBUSTIVEL)) {
        return 'motor';
      }
    }
  }

  if (!semDado && campos.size === 1) return [...campos][0];
  if (semDado || campos.size > 1 || tecnico) return 'sem-dado';
  return null;
}
