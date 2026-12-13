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
// Peças ao redor da roda: o torque delas não é o do parafuso da roda.
const PECAS_DA_RODA = lista('pinca pincas semieixo manga bandeja pivo terminal barra suspensao homocinetica');
const FLUIDO_DE_FREIO = lista('fluido oleo dot');
const NORMA = lista('sae grau aprovacao mb homologado sintetico mineral semissintetico qual que quais usa usar posso coloca colocar recomendado indicado leva tipo codigo nome marca');
// Falar disso, mesmo sem a palavra "óleo", já é pergunta de norma.
const NORMA_SOZINHA = lista('norma normas viscosidade');
// "especificação" só é norma de óleo quando a frase fala de óleo (ou de nada mais): a do pneu ou da roda a base não tem.
const ESPECIFICACAO = lista('especificacao');
const LITROS = lista('litro litros');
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
const INTERVALO = lista('cada quando tempo km quilometro quilometros quilometragem intervalo periodo meses dias horas revisao manutencao vence vencimento validade custa custo preco reais caro barato orcamento');
// Outra peça ou outro fluido: o campo não vale.
const OUTRA_PECA = lista(
  `filtro bomba disco discos pastilha pastilhas lona lonas rolamento aro vela velas bateria cambio caixa transmissao
  diferencial direcao hidraulica embreagem mao rail turbo injetor injetores sensor correia amortecedor escapamento catalisador
  ar expansao arla valvula sangria sangrar pedal abs servo`,
);
// Palavras de carro que, sozinhas, fazem a resposta ser "não tenho" em vez de "não entendi".
const TECNICO = lista(
  `oleo carter freio freios pneu pneus roda rodas tanque combustivel motor radiador aditivo agua bateria vela velas
  filtro pastilha disco codigo torque aperto cambio embreagem turbo suspensao amortecedor medida`,
);

// A resposta sempre diz o assunto ("Óleo do motor: 6,6 litros"), então palavra desconhecida perto de
// "óleo" ou "tanque" não recusa. Só recusa quando a frase cita outra peça ou outro fluido.
const NAO_E_OLEO_DO_MOTOR = new Set([
  ...OUTRA_PECA,
  ...lista(`atf dct hidraulico hidraulica suspensao eixo transferencia haldex compressor limpador lavador esguicho capota teto
  conversor intercooler coletor junta bujao tampa corrente elevador macaco radiador agua partida arranque eletrico eletrica
  pag airmatic central cozinha soja coco`),
]);
const NAO_E_O_TANQUE = lista('limpador lavador esguicho arla ureia adblue expansao radiador agua oleo');
const ARTIGO = lista('o a os as um uma');
// Palavras de pedido que podem cercar uma palavra só: "e o pneu", "me fala o freio", "pneu traseiro".
const PEDIDO = lista('e agora me fala falar diz diga quero saber qual ver mostra mostrar do da dos das no na pra para kolbi ai traseiro traseira dianteiro dianteira');
const PALAVRA_SOZINHA = { pneu: 'pneu', pneus: 'pneu', roda: 'roda', rodas: 'roda', freio: 'freio', freios: 'freio', motor: 'motor' };
const PROTOCOLO = lista('akt workshop protocolo teste entrada proximo passo caso causa ultimo anterior');

/** Palavras de aperto e de roda: com elas, um número solto é medida de torque, não nome de carro. */
export const PALAVRAS_DE_APERTO = new Set([...TORQUE, ...RODA]);

/** Palavras de pressão de pneu: com elas, um número solto é pressão, não nome de carro. */
export const PALAVRAS_DE_PRESSAO = new Set(['pressao', ...CALIBRAGEM]);

/** Todas as palavras que este arquivo entende: quem fala "fora" disso está dizendo algo que não conheço. */
export const VOCABULARIO = new Set([
  ...QUANTIDADE, ...CALIBRAGEM, ...TORQUE, ...RODA, ...PECAS_DE_TORQUE, ...FLUIDO_DE_FREIO, ...NORMA, ...NORMA_SOZINHA, ...ESPECIFICACAO, ...LITROS, ...PNEU,
  ...ARREFECIMENTO, ...COMBUSTIVEL, ...POTENCIA, ...PEDIDO_DE_MOTOR, ...DEFEITO, ...INTERVALO, ...OUTRA_PECA, ...TECNICO, ...NAO_E_O_TANQUE,
  ...ARTIGO, ...PEDIDO, ...PROTOCOLO, ...Object.keys(PALAVRA_SOZINHA),
]);

/** A frase é só uma destas palavras, com artigo, ligação ou pedido em volta: "e o pneu" é a pergunta do pneu. */
function perguntaDaPalavraSozinha(p) {
  const restantes = distintas(p.filter((w) => !ARTIGO.has(w) && !PEDIDO.has(w)));
  return restantes.length === 1 ? (PALAVRA_SOZINHA[restantes[0]] ?? null) : null;
}
const distintas = (itens) => [...new Set(itens)];

/** Câmbio automático pelo nome: "7 g", "8 g", "9 g". */
const ehCambioPorNome = (p) => p.some((w, i) => /^[789]$/.test(w) && p[i + 1] === 'g');

/** "com o filtro", "trocar o filtro": filtro que vem na troca de óleo não é outra peça. */
function semFiltroDaTroca(p) {
  const falaDeOleo = p.includes('oleo') || p.some((w, i) => w === 'no' && p[i + 1] === 'motor');
  if (!falaDeOleo || !p.some((w) => QUANTIDADE.has(w))) return p;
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

/**
 * Posições dos números de uma viscosidade que começa em `i`: "5w30", ou como se fala, "cinco trinta" (530 ou 5 30) e "zero vinte" (020 ou 0 20).
 * @returns {number[]}
 */
export function viscosidadeEm(p, i) {
  const t = p[i] ?? '';
  const seguinte = p[i + 1] ?? '';
  if (/^\d+$/.test(t) && seguinte === 'w' && /^\d+$/.test(p[i + 2] ?? '')) return [i, i + 2];
  if (/^d[oa]s?$/.test(p[i - 1] ?? '')) return []; // "óleo da 530": aí é carro
  if (/^([05](16|20|30|40|50)|1[05][345]0)$/.test(t)) return [i];
  if ((/^[05]$/.test(t) && /^(16|20|30|40|50)$/.test(seguinte)) || (/^1[05]$/.test(t) && /^[345]0$/.test(seguinte))) return [i, i + 1];
  return [];
}
const temPadraoDeViscosidade = (p) => p.some((_, i) => viscosidadeEm(p, i).length > 0);
// Norma MB: "229 51", "229 5", "229 71".
const temNumeroDeNormaMB = (p) => p.some((t, i) => /^22[689]$/.test(t) && /^\d{1,2}$/.test(p[i + 1] ?? ''));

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

  if (tem(TORQUE) && !t.has('conversor')) {
    if (!(t.has('roda') || t.has('rodas'))) return 'torque-motor';
    if (tem(PECAS_DE_TORQUE)) return 'torque-motor';
    return tem(PECAS_DA_RODA) || p.some((w) => w !== 'aro' && OUTRA_PECA.has(w)) ? 'sem-dado' : 'roda';
  }

  const outraPeca = tem(OUTRA_PECA);
  const campos = new Set();
  let semDado = false;

  if (!outraPeca) {
    const freio = t.has('freio') || t.has('freios') || t.has('dot');
    if (freio && tem(FLUIDO_DE_FREIO)) campos.add('freio');

    const litrosNoMotor = tem(LITROS) && p.some((w, i) => w === 'no' && p[i + 1] === 'motor');
    const falaDeOleo = t.has('oleo') || t.has('carter') || litrosNoMotor;
    const pedeNorma = tem(NORMA_SOZINHA) || (tem(ESPECIFICACAO) && (falaDeOleo || !tecnico)) || temPadraoDeViscosidade(p) || temNumeroDeNormaMB(p);
    if (!freio && (falaDeOleo || pedeNorma)) {
      if (tem(NAO_E_OLEO_DO_MOTOR) || ehCambioPorNome(p)) semDado = true;
      else if (falaDeOleo && tem(QUANTIDADE)) campos.add('oleo');
      else if (pedeNorma || (falaDeOleo && tem(NORMA))) campos.add('norma');
      else campos.add('oleo');
    }

    if (tem(CALIBRAGEM) || pressaoDePneu) campos.add('pneu');

    if (t.has('tanque') && tem(NAO_E_O_TANQUE)) semDado = true;
    else if (t.has('tanque') || ((t.has('combustivel') || tem(COMBUSTIVEL)) && tem(QUANTIDADE))) campos.add('tanque');

    if (tem(ARREFECIMENTO)) {
      if (tem(QUANTIDADE) || t.has('combustivel') || tem(COMBUSTIVEL)) semDado = true; // a base só tem a proporção
      else campos.add('arrefecimento');
    }

    if (campos.size === 0 && !semDado) {
      const mDigitos = p.some((w, i) => (w === 'm' || w === 'eme') && /^\d{3}$/.test(p[i + 1] ?? ''));
      const pedeMotor = t.has('motor') && (tem(PEDIDO_DE_MOTOR) || mDigitos || tem(LITROS));
      if (pedeMotor || tem(POTENCIA) || t.has('combustivel') || tem(COMBUSTIVEL)) {
        return 'motor';
      }
      const sozinha = perguntaDaPalavraSozinha(p);
      if (sozinha) return sozinha;
    }
  }

  if (!semDado && campos.size === 1) return [...campos][0];
  if (semDado || campos.size > 1 || tecnico) return 'sem-dado';
  return null;
}
