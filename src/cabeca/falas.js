// Textos e cartões da conversa. Só monta o que a base entrega; número técnico nenhum nasce aqui.

export const FALAS = {
  semCarro: 'De qual carro? Fala o modelo e o ano.',
  semDado: 'Isso eu não tenho confirmado. Confere no WIS.',
  torqueMotor: 'Torque de motor fica no WIS. Eu só tenho o da roda.',
  protocolo: 'Isso eu ainda vou aprender. Por enquanto, me pergunta do carro.',
  parar: 'Beleza.',
  semUltima: 'Ainda não falei nada. Qual é o carro?',
  quer: 'Quer saber o quê?',
  naoEntendiSemCarro: 'Não entendi. Fala o modelo e o ano, tipo C 200, 2022.',
  naoEntendiComCarro: 'Não entendi. Pergunta de óleo, tanque, pneu, roda, freio ou motor.',
  outraMarca: 'Esse carro não está na minha base.',
  naoPeguei: 'Ainda não peguei. Toca em mim e fala mais perto.',
};

export const ROTULOS = {
  oleo: 'Óleo do motor',
  norma: 'Norma do óleo',
  tanque: 'Tanque de combustível',
  roda: 'Parafuso da roda',
  pneu: 'Pressão dos pneus',
  freio: 'Fluido de freio',
  arrefecimento: 'Arrefecimento',
};

/** "a", "a ou b", "a, b ou c". */
export const listaCom = (itens) => (itens.length <= 1 ? (itens[0] ?? '') : `${itens.slice(0, -1).join(', ')} ou ${itens.at(-1)}`);

export const rotuloDaClasse = (sigla) => (sigla.length === 1 ? `Classe ${sigla}` : sigla);

export const foraDaBase = (nome) => `${nome.length === 1 ? `Classe ${nome}` : nome} ainda não está na minha base. Confere no WIS.`;

/** "de 2019 a 2026"; faixas que se tocam viram uma só; `ate: null` fica "de 2022 para cá". */
export function faixasDeAnos(versoes) {
  const faixas = [];
  for (const v of [...versoes].sort((a, b) => a.de - b.de)) {
    const ultima = faixas.at(-1);
    if (ultima && v.de <= (ultima.ate ?? Infinity) + 1) {
      ultima.ate = ultima.ate === null || v.ate === null ? null : Math.max(ultima.ate, v.ate);
    } else {
      faixas.push({ de: v.de, ate: v.ate });
    }
  }
  const textos = faixas.map(({ de, ate }) => {
    if (ate === null) return `de ${de} para cá`;
    return ate === de ? `de ${de}` : `de ${de} a ${ate}`;
  });
  return textos.length <= 1 ? (textos[0] ?? '') : `${textos.slice(0, -1).join(', ')} e ${textos.at(-1)}`;
}

export const foraDosAnos = (nome, ano, versoes) => `Não tenho ${nome} ${ano} na base. Tenho ${faixasDeAnos(versoes)}.`;

const NUMERAIS = { 2: 'duas', 3: 'três', 4: 'quatro' };
export const duasVersoes = (ano, versoes) => `Em ${ano} tem ${NUMERAIS[versoes.length] ?? versoes.length}: `
  + `${listaCom(versoes.map((v) => `${v.serie} com motor ${v.motor}`))}. Qual é?`;

const conferir = (situacao) => (situacao === 'a_conferir' ? ', ainda a conferir.' : '.');

export const falaDoCarro = (versao, ano) => `${versao.modelo}, ${ano}: série ${versao.serie}, motor ${versao.motor}${conferir(versao.situacao)}`;
export const falaDoDado = (dado) => `${dado.fala}${conferir(dado.situacao)}`;

const tituloDoCarro = (versao, ano) => `${versao.modelo} · ${ano} · ${versao.serie}`;

export function cartaoDoDado(consulta, versao, ano, dado) {
  return {
    titulo: tituloDoCarro(versao, ano),
    rotulo: ROTULOS[dado.campo],
    valor: dado.valor,
    detalhe: dado.detalhe,
    fonte: consulta.fonteDe(dado.fontes[0]).titulo,
    situacao: dado.situacao,
  };
}

export function cartaoDoCarro(consulta, versao, ano) {
  return {
    titulo: tituloDoCarro(versao, ano),
    rotulo: 'Série e motor',
    valor: versao.serie,
    detalhe: `${versao.motor} · ${versao.resumo}`,
    fonte: consulta.fonteDe(versao.fontes[0]).titulo,
    situacao: versao.situacao,
  };
}

export const perguntaDoAno = (nome) => `${nome} de que ano?`;
export const perguntaSemModelo = (ano) => `Qual modelo de ${ano}?`;
export const perguntaDaVersao = (versoes) => `${listaCom(versoes.map((v) => v.serie))}?`;

/** `escopo` é o que o mecânico disse: uma família ('GLA'), uma ou mais séries, ou um modelo. `opcoes` são os modelos que sobraram. */
export function perguntaDoModelo(escopo, opcoes) {
  if (escopo.tipo === 'familia') {
    return `Qual ${rotuloDaClasse(escopo.sigla)}: ${listaCom(opcoes.map((m) => m.slice(escopo.sigla.length + 1)))}?`;
  }
  const quais = escopo.series.length === 1 ? escopo.series[0] : 'deles';
  return `Qual ${quais}: ${listaCom(opcoes)}?`;
}
