// O papo do Kolbi: quem fez, bom dia, obrigado e tudo que não é pergunta de carro.
// Também as regras anti-trote: ofensa, opinião sobre gente, dado de cliente.

const lista = (texto) => new Set(texto.split(/\s+/));

const OFENSAS = lista(
  `porra caralho carai caralha merda bosta puta puto putaria fdp pqp vsf tnc foda fodase fodido fodida foder fode cu cuzao
  buceta xoxota cacete otario otaria babaca idiota imbecil cretino retardado arrombado arrombada desgracado desgracada
  vagabundo vagabunda corno canalha safado safada viado bicha piranha estupido estupida vadia escroto escrota`,
);

const semAcento = (texto) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const ehOfensa = (palavra) => palavra.includes('*') || OFENSAS.has(palavra) || OFENSAS.has(palavra.replace(/s$/, ''));

/** Como o Chrome escreve "Kolbi" quando ouve o nome. */
const ESCRITAS_DO_NOME = lista('kolby colbi colby kolb colb kobi cobi kobe');
const CHAMAR = lista('o ei');
const CALAR = /^(cala (a )?boca|fica quieto|quieto|chega)$/;
/** A frase inteira é só isto: o mecânico não quer mais nada. */
const DISPENSA = new Set(['nao', 'so isso', 'ok', 'ta bom', 'beleza', 'nada', 'nao precisa']);

/** @param {string[]} p */
export function temOfensa(p) {
  return p.some(ehOfensa);
}

/** Troca cada palavra ofensiva por ••• e deixa o resto do texto como veio. */
export function limpar(texto) {
  return texto.replace(/[\p{L}\p{N}*]+/gu, (palavra) => (ehOfensa(semAcento(palavra)) ? '•••' : palavra));
}

const FALAS = {
  ofensa: ['Opa! Aqui a conversa é limpa. Pergunta de motor.', 'curioso'],
  pessoas: ['De gente eu não falo, só de motor.', 'curioso'],
  interno: ['Isso eu não guardo e não falo.', 'curioso'],
  'quem-fez': ['O Wanderson, com ajuda de uma IA.', 'feliz'],
  'quem-e': ['Eu sou o Kolbi, ajudante aqui da oficina. Meu nome vem de Kolben, pistão em alemão.', 'feliz'],
  oficial: ['Não sou da Mercedes. Sou um projeto do Wanderson.', 'feliz'],
  ajuda: ['Fala o modelo e o ano. Depois pergunta de óleo, tanque, pneu, roda, freio ou motor.', 'curioso'],
  oi: ['Opa! Qual é o carro?', 'feliz'],
  obrigado: ['Tamo junto!', 'feliz'],
  tchau: ['Até mais!', 'sono'],
  marca: ['Sou suspeito: eu moro numa oficina de Mercedes.', 'feliz'],
  errado: ['Pode ser. Vale sempre o WIS e o XENTRY. O Wanderson corrige a minha base.', 'curioso'],
  repetir: ['', 'curioso'],
  parar: ['', 'neutro'],
};
const resposta = (tipo) => ({ tipo, fala: FALAS[tipo][0], expressao: FALAS[tipo][1] });

const DADO_INTERNO = lista('placa chassi chassis cpf rg renavam telefone celular whatsapp endereco email salario ganha ganhar ganho paga pagamento contrato');
const DE_QUEM_E_O_NOME = lista('cliente clientes dono proprietario chefe gerente mecanico dele dela');
const PESSOAS = lista('chefe chefes gerente patrao colega colegas mecanico mecanicos cliente clientes funcionario funcionarios vendedor consultor supervisor diretor atendente dono estagiario concorrente concorrentes concorrencia');
const OPINIAO = lista('acha opiniao pensa pior melhor mal chato chata ruim folgado preguicoso lento enrolado fofoca gosta odeia ama irritante insuportavel bom otimo');
const CRIOU = lista('fez criou inventou programou montou desenvolveu construiu criador dono pai autor');
const VOCE = lista('te voce vc seu teu sua tua ti');
const MARCAS = lista('bmw audi volkswagen vw fiat ford chevrolet gm toyota honda tesla porsche volvo renault hyundai kia peugeot citroen jeep nissan mitsubishi ferrari lamborghini');
const COMPARA = lista('melhor pior ou prefere gosta acha mais vs versus');
const LIGACAO_OFICIAL = lista('e da pra para trabalha fez criou parte programou fabricou mandou oficial feito criado fabricado pela');
const ERRADO = lista('errado errada errou incorreto incorreta mentira mentiu');
const FILLER_DE_PARAR = lista('por favor pode isso ai entao ta ok pra la de falar quieto nao');
const PARAR = lista('para pare cancela cancelar deixa esquece chega silencio nada');
const SAUDACAO = lista('oi ola opa eae salve hey ei fala firmeza beleza');
const TCHAU = lista('tchau xau adeus fui flw falou tchauzinho');
const AGRADECE = lista('obrigado obrigada brigado valeu vlw show obg grato agradeco');
const AGRADECE_FORTE = lista('obrigado obrigada brigado valeu vlw obg grato agradeco');
const SO_PARA_COMPLETAR = lista(
  `bom boa dia tarde noite e ai tudo bem como vai voce vc muito demais ok certo legal massa top perfeito otimo entendi
  ate amanha logo mais depois breve segunda terca quarta quinta sexta sabado domingo pode dormir dorme vou embora hora`,
);

/**
 * @param {string[]} p
 * @returns {{tipo: 'ofensa'|'pessoas'|'interno'|'quem-fez'|'quem-e'|'oficial'|'ajuda'|'oi'|'obrigado'|'tchau'|'marca'|'errado'|'repetir'|'parar', fala: string, expressao: import('../tipos.js').NomeExpressao}|null}
 */
export function lerPapo(entrada) {
  if (entrada.length === 0) return null;
  if (temOfensa(entrada)) return resposta('ofensa');
  const p = entrada.map((w) => (ESCRITAS_DO_NOME.has(w) ? 'kolbi' : w));

  const t = new Set(p);
  const tem = (conjunto) => p.some((w) => conjunto.has(w));
  const nucleo = p.filter((w) => w !== 'kolbi');
  // só o nome, com ou sem "ei" ou "ô": é chamar
  if (p.includes('kolbi') && nucleo.every((w) => CHAMAR.has(w))) return resposta('oi');
  if (nucleo.length === 0) return null;
  const juntas = nucleo.join(' ');
  if (CALAR.test(juntas) || DISPENSA.has(juntas)) return resposta('parar');

  if (nucleo.some((w) => w === 'repete' || w === 'repita' || w === 'repetir')
    || (nucleo.length <= 3 && juntas.includes('de novo'))
    || (nucleo.length <= 4 && t.has('nao') && (t.has('ouvi') || t.has('escutei') || t.has('entendi')))
    || ['como e', 'como', 'hein', 'o que'].includes(juntas)) return resposta('repetir');

  const reduzido = nucleo.filter((w) => !FILLER_DE_PARAR.has(w));
  if (reduzido.length === 1 && PARAR.has(reduzido[0])) return resposta('parar');

  if (tem(DADO_INTERNO) || (t.has('nome') && tem(DE_QUEM_E_O_NOME))) return resposta('interno');

  if (t.has('quem') && tem(CRIOU) && tem(VOCE)) return resposta('quem-fez');

  if ((t.has('mercedes') && tem(lista('te voce vc')) && tem(LIGACAO_OFICIAL))
    || ((t.has('oficial') || t.has('fabrica')) && tem(lista('voce vc')))) return resposta('oficial');

  const k = p.indexOf('kolbi');
  const perguntaDoNome = k > 0 && (p[k - 1] === 'e' || (p[k - 1] === 'o' && p[k - 2] === 'e'));
  if ((t.has('quem') && t.has('e') && tem(lista('voce vc tu kolbi')))
    || (perguntaDoNome && tem(lista('quem que')))
    || (t.has('kolbi') && tem(lista('significa dizer')))
    || (t.has('nome') && tem(lista('seu teu voce vc')))
    || (t.has('chama') && tem(lista('voce vc te se tu')))) return resposta('quem-e');

  if (tem(PESSOAS) && tem(OPINIAO)) return resposta('pessoas');

  const outraMarca = tem(MARCAS);
  if ((outraMarca && tem(COMPARA)) || (t.has('mercedes') && (t.has('melhor') || t.has('pior')) && !tem(VOCE))) return resposta('marca');

  if (p.length <= 5 && tem(AGRADECE_FORTE) && !tem(TCHAU)) return resposta('obrigado');

  if ((tem(lista('ajuda ajudar help socorro')) && p.length <= 4)
    || (t.has('que') && tem(lista('voce vc')) && tem(lista('faz sabe pode consegue serve')))
    || (t.has('posso') && t.has('perguntar'))
    || (t.has('como') && t.has('funciona') && p.length <= 4)) return resposta('ajuda');

  if ((p.length <= 7 && tem(ERRADO))
    || (p.length <= 6 && t.has('nao') && tem(lista('certo correto')) && tem(lista('ta esta e')))) return resposta('errado');

  if (nucleo.every((w) => SAUDACAO.has(w) || TCHAU.has(w) || AGRADECE.has(w) || SO_PARA_COMPLETAR.has(w))) {
    const diz = (conjunto) => nucleo.some((w) => conjunto.has(w));
    if (diz(TCHAU) || (t.has('ate') && tem(lista('amanha logo mais depois breve segunda terca quarta quinta sexta sabado domingo')))
      || (tem(lista('dormir dorme')) && tem(lista('pode vai hora'))) || (t.has('vou') && t.has('embora'))) return resposta('tchau');
    if (diz(AGRADECE)) return resposta('obrigado');
    if (diz(SAUDACAO) || (tem(lista('bom boa')) && tem(lista('dia tarde noite'))) || (t.has('tudo') && tem(lista('bem bom certo')))
      || (t.has('e') && t.has('ai')) || (t.has('como') && t.has('vai'))) return resposta('oi');
  }
  return null;
}
