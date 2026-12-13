// Entender a pergunta: qual assunto o mecânico quer. Na dúvida, 'sem-dado': melhor dizer
// "não tenho" do que falar o número do assunto errado.

const lista = (texto) => new Set(texto.split(/\s+/));

const QUANTIDADE = lista('quanto quantos quanta quantas litro litros capacidade volume');
const CALIBRAGEM = lista('calibragem calibra calibrar calibrado calibrada libras libra psi');
const TORQUE = lista('torque aperto apertar apertado newton newtons nm parafuso parafusos porca porcas');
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

// Complemento depois de "óleo" ou "tanque": só vale o que é o carro (lista do aceito, não do proibido).
const PREPOSICAO = lista('de do da dos das no na nos nas pro pra para em');
const ARTIGO = lista('o a os as um uma');
const DO_CARRO = lista(
  `carro veiculo modelo classe esse essa este esta cliente mercedes meu minha seu sua ano qual quais quanto quantos quantas
  a b c e g s v gl ml sl cla cls clk gla glb glc gle glk gls slc slk eqa eqb eqc eqe eqs amg ce`,
);
const NEUTRA = lista(
  `e ou mas que qual quais quanto quantos quantas esse essa este esta ele ela nele nela nesse nessa neste nesta isso aqui ai ne
  entao agora hoje mesmo kolbi por favor pega leva vai usa usar uso cabe coloca colocar posso pode serve precisa tem fica entra
  enche vale w mineral sintetico semissintetico recomendado indicado correto certo litro litros motor carter troca ta`,
);
const ehNumero = (t) => /^\d+$/.test(t);

/** O que vem depois da palavra em `i` só fala do carro? `aceitas` = o que aquela palavra aceita além do comum. */
function complementoDoCarro(p, i, aceitas) {
  const aceita = (t) => DO_CARRO.has(t) || aceitas.has(t);
  const colada = p[i + 1];
  if (colada !== undefined && !PREPOSICAO.has(colada) && !ARTIGO.has(colada) && !NEUTRA.has(colada) && !aceita(colada)
    && !ehNumero(colada) && !/^[a-z]$/.test(colada)) return false;
  for (let k = i + 1; k < p.length; k++) {
    if (!PREPOSICAO.has(p[k])) continue;
    let j = k + 1;
    while (ARTIGO.has(p[j])) j++;
    const palavra = p[j];
    if (palavra === undefined) continue;
    const numero = ehNumero(palavra) && (palavra.length >= 3 || p[j + 1] === 'w');
    if (!aceita(palavra) && !numero) return false;
  }
  return true;
}
const DO_OLEO = lista('motor carter troca');
const DO_TANQUE = lista('combustivel gasolina diesel etanol alcool');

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
export function lerPergunta(p) {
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

    const oleoDoCarro = p.every((w, i) => w !== 'oleo' || complementoDoCarro(p, i, DO_OLEO));
    const tanqueDoCarro = p.every((w, i) => w !== 'tanque' || complementoDoCarro(p, i, DO_TANQUE));
    if (!freio && t.has('oleo') && !oleoDoCarro) semDado = true;
    else if (!freio && (t.has('oleo') || t.has('carter'))) {
      if (tem(QUANTIDADE)) campos.add('oleo');
      else if (tem(NORMA) || temPadraoDeViscosidade(p)) campos.add('norma');
      else campos.add('oleo');
    } else if (!freio && temPadraoDeViscosidade(p)) campos.add('norma');

    if (tem(CALIBRAGEM) || pressaoDePneu) campos.add('pneu');

    if (t.has('tanque') && !tanqueDoCarro) semDado = true;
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
