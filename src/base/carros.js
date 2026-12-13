// Base do Kolbi: carros vendidos no Brasil e dados do manual do proprietário.
// Cada número aponta para a página de onde saiu. Tudo nasce "a conferir": quando o dono
// confere um item na página conferir/, o id dele entra em CONFIRMADOS.

const CONFIRMADOS = new Set([]);

const SITE = 'https://www2.mercedes-benz.com.br';
const MANUAIS = `${SITE}/passengercars/services/manuals.html`;
const PDFS = `${SITE}/passengercars/owners-manuals/pt-br/pdf`;

// O endereço de cada página do manual online muda conforme a época da edição.
const OLEO = 'oleo-para-motor-2/qualidade-e-quantidade-de-enchimento-do-oleo-para-motor';
const OLEO_ANTES = 'oleo-para-motor-2/qualidade-e-volume-de-enchimento-de-oleo-para-motor';
const TANQUE = 'combustivel/capacidade-do-reservatorio-e-reserva-de-combustivel';
const RODA = 'substituicao-da-roda/rebaixar-o-veiculo-apos-substituicao-da-roda';
const RODA_2022 = 'substituicao-da-roda/abaixar-veiculo-apos-substituicao-da-roda';
const RODA_2021 = 'substituicao-da-roda/abaixar-veiculo-apos-a-substituicao-da-roda';
const RODA_2019 = 'substituicao-da-roda/abaixar-o-veiculo-apos-a-substituicao-da-roda';
const PNEU = 'pressao-do-pneu/tabela-de-pressao-dos-pneus';
const FREIO = 'materiais-auxiliares/indicacoes-relativas-ao-fluido-de-freio';
const ARREFECIMENTO = 'liquido-de-arrefecimento/indicacoes-relativas-ao-liquido-de-arrefecimento';
const ARREFECIMENTO_ANTES = 'liquido-de-arrefecimento/instrucoes-sobre-o-liquido-de-arrefecimento';

const online = (titulo, edicao, pagina) => ({ titulo: `Manual ${titulo}`, url: `${MANUAIS}/${edicao}-mbux/${pagina}` });
// `pagina` é a impressa no manual; o arquivo tem três páginas antes dela.
const pdf = (titulo, arquivo, pagina) => ({
  titulo: `Manual ${titulo}, p. ${pagina}`,
  url: `${PDFS}/mercedes-${arquivo}-manual-de-opera%C3%A7%C3%A3o-1.pdf#page=${pagina + 3}`,
});
const imprensa = (quando, caminho) => ({
  titulo: `Imprensa Mercedes-Benz, ${quando}`,
  url: `https://imprensa.mercedes-benz.com.br/releases/${caminho}`,
});

/** @type {Record<string, import('../tipos.js').Fonte>} */
export const FONTES = {
  'tabela-motores': {
    titulo: 'Mercedes-Benz do Brasil, tabela de ruído, coluna Motor',
    url: `${SITE}/content/dam/brazil/passengercars/informative/noise-opacity/tabela-ru%C3%ADdo_veiculos_Mercedes-Benz.pdf`,
  },

  'imprensa-c-2014': imprensa('08/2014', 'novo-mercedes-benz-classe-c-chega-ao-brasil-com-inovacoes-a-cada-detalhe'),
  'imprensa-c180-2016': imprensa('2016', 'mercedes-benz-lanca-classe-c-180-com-motorizacao-flex-fuel'),
  'imprensa-c300-2017': imprensa('2017', 'mercedes-benz-c-300-sport-e-o-novo-topo-de-linha-da-familia-classe-c-no-brasil'),
  'imprensa-c-2018': imprensa('10/2018', 'novo-mercedes-benz-classe-c-chega-ao-brasil-com-tecnologia-eq-boost-e-mudancas-de-estilo'),
  'imprensa-c-2022': imprensa('01/2022', 'mercedes-benz-apresenta-novo-classe-c-mais-tecnologico-inteligente-e-eletrificado'),
  'imprensa-gla250-2015': imprensa('04/2015', 'mercedes-benz-apresenta-novo-gla-250-com-mais-potencia-e-dinamismo'),
  'imprensa-gla-2017': imprensa('2017', 'mercedes-benz-apresenta-nova-proposta-para-o-gla'),
  'imprensa-gla-2021': imprensa('02/2021', 'mercedes-benz-gla-200-amg-line-chega-ao-mercado-brasileiro-com-design-inovador'),
  'imprensa-suv-2023': imprensa('10/2023', 'mercedes-benz-apresenta-novos-suvs-compactos-eletrificados'),
  'imprensa-glb-2020': imprensa('10/2020', 'mercedes-benz-glb-chega-ao-mercado-brasileiro-com-versatilidade-e-funcionalidade'),
  'imprensa-glb220-2026': imprensa('04/2026', 'mercedesbenz-apresenta-gla-200-e-glb-220-night-edition-com-design-expressivo-e-versatilidade'),
  'imprensa-a250-2014': imprensa('03/2014', 'mercedes-benz-a-250-turbo-sport-chega-ao-brasil-com-maior-potencia-e-dinamismo'),
  'imprensa-a-2016': imprensa('01/2016', 'mercedes-benz-classe-a-chega-ao-brasil-mais-tecnologico-e-potente'),
  'imprensa-a250-2019': imprensa('01/2019', 'mercedes-benz-apresenta-nova-versao-do-classe-a-com-tecnologia-inovadora'),
  'imprensa-a-sedan-2019': imprensa('07/2019', 'mercedes-benz-inicia-as-vendas-do-classe-a-sedan-no-brasil'),
  'imprensa-a-2023': imprensa('07/2023', 'mercedes-benz-apresenta-os-novos-automoveis-classe-a-exclusividade-e-esportividade'),
  'imprensa-cla-2014': imprensa('09/2014', 'mercedes-benz-lanca-tres-novas-versoes-do-cla-no-brasil'),
  'imprensa-cla-2016': imprensa('08/2016', 'sinonimo-de-design-e-conectividade-novo-mercedes-benz-cla-chega-ao-brasil'),
  'imprensa-cla180-2018': imprensa('01/2018', 'mercedes-benz-lanca-cla-180-no-brasil'),
  'imprensa-cla250-2019': imprensa('10/2019', 'mercedes-benz-cla-250-o-encontro-da-tecnologia-com-a-esportividade'),
  'imprensa-cla-2023': imprensa('09/2023', 'mercedes-benz-inicia-venda-do-novo-cla-coupe-no-brasil'),
  'imprensa-cla-2026': imprensa('11/2026', 'mercedes-benz-inaugura-nova-geracao-de-compactos-no-brasil-com-cla-200-amg-line'),
  'imprensa-glc-2016': imprensa('02/2016', 'mercedes-benz-glc-250-chega-ao-brasil-e-reflete-novo-conceito-de-design-dos-suvs-da-marca'),
  'imprensa-glc-2019': imprensa('10/2019', 'mercedes-benz-apresenta-nova-familia-glc-com-mbux-e-motor-a-diesel'),
  'imprensa-glc-2023': imprensa('11/2023', 'mercedes-benz-glc-combina-novo-design-e-motorizacao-eletrificada-em-duas-versoes'),

  'w205-2018-oleo': pdf('Classe C W205, set/2018', 'classe-c-sedan-2018-setembro-w205-comand', 475),
  'w205-2018-norma': pdf('Classe C W205, set/2018', 'classe-c-sedan-2018-setembro-w205-comand', 474),
  'w205-2018-tanque': pdf('Classe C W205, set/2018', 'classe-c-sedan-2018-setembro-w205-comand', 472),
  'w205-2018-roda': pdf('Classe C W205, set/2018', 'classe-c-sedan-2018-setembro-w205-comand', 459),
  'w205-2018-fluidos': pdf('Classe C W205, set/2018', 'classe-c-sedan-2018-setembro-w205-comand', 476),
  'w205-2019-oleo': pdf('Classe C W205, jan/2019', 'classe-c-sedan-2019-janeiro-w205-comand', 483),
  'w205-2020-oleo': pdf('Classe C W205, out/2020', 'classe-c-sedan-2020-outubro-w205-comand', 415),
  'w205-2020-norma': pdf('Classe C W205, out/2020', 'classe-c-sedan-2020-outubro-w205-comand', 414),
  'w205-2020-tanque': pdf('Classe C W205, out/2020', 'classe-c-sedan-2020-outubro-w205-comand', 412),
  'w205-2020-roda': pdf('Classe C W205, out/2020', 'classe-c-sedan-2020-outubro-w205-comand', 400),
  'w205-2020-fluidos': pdf('Classe C W205, out/2020', 'classe-c-sedan-2020-outubro-w205-comand', 416),
  'w205-2020-pneu': pdf('Classe C W205, out/2020', 'classe-c-sedan-2020-outubro-w205-comand', 388),

  'w206-2022-oleo': online('Classe C W206, mar/2022', 'classe-c-sedan-2022-03-w206', OLEO_ANTES),
  'w206-2022-tanque': online('Classe C W206, mar/2022', 'classe-c-sedan-2022-03-w206', TANQUE),
  'w206-2022-roda': online('Classe C W206, mar/2022', 'classe-c-sedan-2022-03-w206', RODA_2022),
  'w206-2024-roda': online('Classe C W206, set/2024', 'classe-c-sedan-2024-09-w206', RODA),
  'w206-2025-oleo': online('Classe C W206, out/2025', 'classe-c-sedan-2025-10-w206', OLEO),
  'w206-2025-tanque': online('Classe C W206, out/2025', 'classe-c-sedan-2025-10-w206', TANQUE),
  'w206-2026-oleo': online('Classe C W206, out/2026', 'classe-c-sedan-2026-10-w206', OLEO),
  'w206-2026-tanque': online('Classe C W206, out/2026', 'classe-c-sedan-2026-10-w206', TANQUE),
  'w206-2026-roda': online('Classe C W206, out/2026', 'classe-c-sedan-2026-10-w206', RODA),
  'w206-2026-pneu': online('Classe C W206, out/2026', 'classe-c-sedan-2026-10-w206', PNEU),
  'w206-2026-freio': online('Classe C W206, out/2026', 'classe-c-sedan-2026-10-w206', FREIO),
  'w206-2026-arrefecimento': online('Classe C W206, out/2026', 'classe-c-sedan-2026-10-w206', ARREFECIMENTO),

  'h247-2019-roda': online('GLA H247, dez/2019', 'gla-suv-2019-12-h247', RODA_2019),
  'h247-2021-oleo': pdf('GLA H247, mar/2021', 'gla-suv-2021-mar%C3%A7o-h247-mbux', 405),
  'h247-2021-norma': pdf('GLA H247, mar/2021', 'gla-suv-2021-mar%C3%A7o-h247-mbux', 404),
  'h247-2021-tanque': pdf('GLA H247, mar/2021', 'gla-suv-2021-mar%C3%A7o-h247-mbux', 402),
  'h247-2022-oleo': online('GLA H247, mar/2022', 'gla-suv-2022-03-h247', OLEO_ANTES),
  'h247-2022-tanque': online('GLA H247, mar/2022', 'gla-suv-2022-03-h247', TANQUE),
  'h247-2023-oleo': online('GLA H247, jan/2023', 'gla-suv-2023-01-h247', OLEO_ANTES),
  'h247-2024-oleo': online('GLA H247, out/2024', 'gla-suv-2024-10-h247', OLEO),
  'h247-2026-oleo': online('GLA H247, jul/2026', 'gla-suv-2026-07-h247', OLEO),
  'h247-2026-tanque': online('GLA H247, jul/2026', 'gla-suv-2026-07-h247', TANQUE),
  'h247-2026-roda': online('GLA H247, jul/2026', 'gla-suv-2026-07-h247', RODA),
  'h247-2026-pneu': online('GLA H247, jul/2026', 'gla-suv-2026-07-h247', PNEU),
  'h247-2026-freio': online('GLA H247, jul/2026', 'gla-suv-2026-07-h247', FREIO),
  'h247-2026-arrefecimento': online('GLA H247, jul/2026', 'gla-suv-2026-07-h247', ARREFECIMENTO),

  'x247-2019-roda': online('GLB X247, set/2019', 'glb-suv-2019-09-x247', RODA_2019),
  'x247-2020-oleo': pdf('GLB X247, set/2020', 'glb-suv-2020-setembro-x247-mbux', 402),
  'x247-2020-tanque': pdf('GLB X247, set/2020', 'glb-suv-2020-setembro-x247-mbux', 400),
  'x247-2022-oleo': online('GLB X247, mar/2022', 'glb-suv-2022-03-x247', OLEO_ANTES),
  'x247-2022-tanque': online('GLB X247, mar/2022', 'glb-suv-2022-03-x247', TANQUE),
  'x247-2023-oleo': online('GLB X247, jan/2023', 'glb-suv-2023-01-x247', OLEO_ANTES),
  'x247-2024-oleo': online('GLB X247, out/2024', 'glb-suv-2024-10-x247', OLEO),
  'x247-2025-oleo': online('GLB X247, abr/2025', 'glb-suv-2025-04-x247', OLEO),
  'x247-2025-tanque': online('GLB X247, abr/2025', 'glb-suv-2025-04-x247', TANQUE),
  'x247-2025-roda': online('GLB X247, abr/2025', 'glb-suv-2025-04-x247', RODA),
  'x247-2025-pneu': online('GLB X247, abr/2025', 'glb-suv-2025-04-x247', PNEU),
  'x247-2025-freio': online('GLB X247, abr/2025', 'glb-suv-2025-04-x247', FREIO),
  'x247-2025-arrefecimento': online('GLB X247, abr/2025', 'glb-suv-2025-04-x247', ARREFECIMENTO),

  'w177-2018-oleo': online('Classe A W177, jun/2018', 'classe-a-hatch-2018-06-w177', OLEO_ANTES),
  'w177-2022-oleo': online('Classe A W177, mar/2022', 'classe-a-hatch-2022-03-w177', OLEO_ANTES),
  'w177-2022-tanque': online('Classe A W177, mar/2022', 'classe-a-hatch-2022-03-w177', TANQUE),
  'w177-2022-roda': online('Classe A W177, mar/2022', 'classe-a-hatch-2022-03-w177', RODA_2022),
  'w177-2022-pneu': online('Classe A W177, mar/2022', 'classe-a-hatch-2022-03-w177', PNEU),
  'w177-2023-oleo': online('Classe A W177, out/2023', 'classe-a-hatch-2023-10-w177', OLEO),
  'w177-2026-oleo': online('Classe A W177, set/2026', 'classe-a-hatch-2026-09-w177', OLEO),
  'w177-2026-tanque': online('Classe A W177, set/2026', 'classe-a-hatch-2026-09-w177', TANQUE),
  'w177-2026-roda': online('Classe A W177, set/2026', 'classe-a-hatch-2026-09-w177', RODA),
  'w177-2026-freio': online('Classe A W177, set/2026', 'classe-a-hatch-2026-09-w177', FREIO),
  'w177-2026-arrefecimento': online('Classe A W177, set/2026', 'classe-a-hatch-2026-09-w177', ARREFECIMENTO),

  'v177-2018-oleo': online('Classe A Sedã V177, mar/2018', 'classe-a-sedan-2018-03-v177', OLEO_ANTES),
  'v177-2018-roda': online('Classe A Sedã V177, mar/2018', 'classe-a-sedan-2018-03-v177', RODA_2019),
  'v177-2022-oleo': online('Classe A Sedã V177, mar/2022', 'classe-a-sedan-2022-03-v177', OLEO_ANTES),
  'v177-2022-tanque': online('Classe A Sedã V177, mar/2022', 'classe-a-sedan-2022-03-v177', TANQUE),
  'v177-2024-tanque': online('Classe A Sedã V177, out/2024', 'classe-a-sedan-2024-10-v177', TANQUE),
  'v177-2024-roda': online('Classe A Sedã V177, out/2024', 'classe-a-sedan-2024-10-v177', RODA),
  'v177-2024-pneu': online('Classe A Sedã V177, out/2024', 'classe-a-sedan-2024-10-v177', PNEU),
  'v177-2024-freio': online('Classe A Sedã V177, out/2024', 'classe-a-sedan-2024-10-v177', FREIO),
  'v177-2024-arrefecimento': online('Classe A Sedã V177, out/2024', 'classe-a-sedan-2024-10-v177', ARREFECIMENTO),

  'c118-2019-oleo': pdf('CLA C118, set/2019', 'cla-coupe-2019-setembro-c118-mbux', 568),
  'c118-2019-norma': pdf('CLA C118, set/2019', 'cla-coupe-2019-setembro-c118-mbux', 567),
  'c118-2019-tanque': pdf('CLA C118, set/2019', 'cla-coupe-2019-setembro-c118-mbux', 565),
  'c118-2019-roda': online('CLA C118, set/2019', 'cla-coupe-2019-09-c118', RODA_2019),
  'c118-2022-oleo': online('CLA C118, mar/2022', 'cla-coupe-2022-03-c118', OLEO_ANTES),
  'c118-2022-tanque': online('CLA C118, mar/2022', 'cla-coupe-2022-03-c118', TANQUE),
  'c118-2024-oleo': online('CLA C118, abr/2024', 'cla-coupe-2024-04-c118', OLEO),
  'c118-2025-oleo': online('CLA C118, abr/2025', 'cla-coupe-2025-04-c118', OLEO),
  'c118-2025-tanque': online('CLA C118, abr/2025', 'cla-coupe-2025-04-c118', TANQUE),
  'c118-2025-roda': online('CLA C118, abr/2025', 'cla-coupe-2025-04-c118', RODA),
  'c118-2025-pneu': online('CLA C118, abr/2025', 'cla-coupe-2025-04-c118', PNEU),
  'c118-2025-freio': online('CLA C118, abr/2025', 'cla-coupe-2025-04-c118', FREIO),
  'c118-2025-arrefecimento': online('CLA C118, abr/2025', 'cla-coupe-2025-04-c118', ARREFECIMENTO),

  'c178-2026-tanque': online('CLA C178, abr/2026', 'cla-sedan-2026-04-c178', TANQUE),
  'c178-2026-roda': online('CLA C178, abr/2026', 'cla-sedan-2026-04-c178', RODA),
  'c178-2026-pneu': online('CLA C178, abr/2026', 'cla-sedan-2026-04-c178', PNEU),

  'x253-2018-oleo': pdf('GLC X253, mar/2018', 'glc-suv-2018-mar%C3%A7o-x253-comand', 428),
  'x253-2018-tanque': pdf('GLC X253, mar/2018', 'glc-suv-2018-mar%C3%A7o-x253-comand', 424),
  'x253-2018-roda': pdf('GLC X253, mar/2018', 'glc-suv-2018-mar%C3%A7o-x253-comand', 417),
  'x253-2021-oleo': pdf('GLC X253, jan/2021', 'glc-suv-2021-janeiro-x253-mbux', 400),
  'x253-2021-tanque': pdf('GLC X253, jan/2021', 'glc-suv-2021-janeiro-x253-mbux', 397),
  'x253-2021-roda': online('GLC X253, jan/2021', 'glc-suv-2021-01-x253', RODA_2021),
  'x253-2021-pneu': online('GLC X253, jan/2021', 'glc-suv-2021-01-x253', PNEU),
  'x253-2021-freio': online('GLC X253, jan/2021', 'glc-suv-2021-01-x253', FREIO),
  'x253-2021-arrefecimento': online('GLC X253, jan/2021', 'glc-suv-2021-01-x253', ARREFECIMENTO_ANTES),

  'c253-2021-oleo': pdf('GLC Coupé C253, jan/2021', 'glc-coupe-2021-janeiro-c253-mbux', 389),
  'c253-2021-norma': pdf('GLC Coupé C253, jan/2021', 'glc-coupe-2021-janeiro-c253-mbux', 388),
  'c253-2021-tanque': pdf('GLC Coupé C253, jan/2021', 'glc-coupe-2021-janeiro-c253-mbux', 386),
  'c253-2021-roda': pdf('GLC Coupé C253, jan/2021', 'glc-coupe-2021-janeiro-c253-mbux', 374),
  'c253-2021-pneu': pdf('GLC Coupé C253, jan/2021', 'glc-coupe-2021-janeiro-c253-mbux', 361),
  'c253-2021-arrefecimento': pdf('GLC Coupé C253, jan/2021', 'glc-coupe-2021-janeiro-c253-mbux', 390),

  'x254-2022-oleo': online('GLC X254, mai/2022', 'glc-suv-2022-05-x254', OLEO_ANTES),
  'x254-2022-roda': online('GLC X254, mai/2022', 'glc-suv-2022-05-x254', RODA_2022),
  'x254-2026-oleo': online('GLC X254, jun/2026', 'glc-suv-2026-06-x254', OLEO),
  'x254-2026-tanque': online('GLC X254, jun/2026', 'glc-suv-2026-06-x254', TANQUE),
  'x254-2026-roda': online('GLC X254, jun/2026', 'glc-suv-2026-06-x254', RODA),
  'x254-2026-pneu': online('GLC X254, jun/2026', 'glc-suv-2026-06-x254', PNEU),
  'x254-2026-freio': online('GLC X254, jun/2026', 'glc-suv-2026-06-x254', FREIO),
  'x254-2026-arrefecimento': online('GLC X254, jun/2026', 'glc-suv-2026-06-x254', ARREFECIMENTO),
};

const situacaoDe = (id) => (CONFIRMADOS.has(id) ? 'confirmado' : 'a_conferir');

// `anos` = [primeiro, último] ano-modelo; último `null` = ainda à venda.
// O motor vem da tabela oficial; o release confirma potência e lançamento.
const versao = (id, modelo, serie, [de, ate], motor, resumo, ...releases) => (
  { id, modelo, serie, de, ate, motor, resumo, fontes: ['tabela-motores', ...releases], situacao: situacaoDe(id) }
);

/** @type {import('../tipos.js').Versao[]} */
export const VERSOES = [
  versao('c180-w205', 'C 180', 'W205', [2015, 2021], 'M 274', '1.6 turbo, 156 cv, flex a partir de 2016 · 274.910', 'imprensa-c-2014', 'imprensa-c180-2016'),
  versao('c200-w205-2015', 'C 200', 'W205', [2015, 2017], 'M 274', '2.0 turbo, 184 cv, gasolina · 274.920', 'imprensa-c-2014'),
  versao('c200-w205-2018', 'C 200', 'W205', [2018, 2021], 'M 264', '1.5 turbo, 183 cv, gasolina, 48 V · 264.915', 'imprensa-c-2018'),
  versao('c250-w205', 'C 250', 'W205', [2015, 2018], 'M 274', '2.0 turbo, 211 cv, gasolina · 274.920', 'imprensa-c-2014'),
  versao('c300-w205-2017', 'C 300', 'W205', [2017, 2018], 'M 274', '2.0 turbo, 245 cv, gasolina · 274.920', 'imprensa-c300-2017'),
  versao('c300-w205-2019', 'C 300', 'W205', [2019, 2021], 'M 264', '2.0 turbo, 258 cv, gasolina · 264.920', 'imprensa-c-2018'),
  versao('c200-w206', 'C 200', 'W206', [2022, null], 'M 254', '1.5 turbo, 204 cv, gasolina, 48 V · 254.915', 'imprensa-c-2022'),
  versao('c300-w206', 'C 300', 'W206', [2022, null], 'M 254', '2.0 turbo, 258 cv, gasolina, 48 V · 254.920', 'imprensa-c-2022'),

  versao('gla200-x156', 'GLA 200', 'X156', [2015, 2020], 'M 270', '1.6 turbo, 156 cv, flex a partir de 2015 · 270.910', 'imprensa-gla-2017'),
  versao('gla250-x156', 'GLA 250', 'X156', [2015, 2020], 'M 270', '2.0 turbo, 211 cv, gasolina · 270.920', 'imprensa-gla250-2015', 'imprensa-gla-2017'),
  versao('gla200-h247-2021', 'GLA 200', 'H247', [2021, 2023], 'M 282', '1.3 turbo, 163 cv, gasolina · 282.914', 'imprensa-gla-2021'),
  versao('gla200-h247-2024', 'GLA 200', 'H247', [2024, null], 'M 282', '1.3 turbo, 163 cv, gasolina, 48 V · 282.814', 'imprensa-suv-2023'),

  versao('glb200-x247-2020', 'GLB 200', 'X247', [2020, 2023], 'M 282', '1.3 turbo, 163 cv, gasolina · 282.914', 'imprensa-glb-2020'),
  versao('glb200-x247-2024', 'GLB 200', 'X247', [2024, 2024], 'M 282', '1.3 turbo, 163 cv, gasolina, 48 V · 282.814', 'imprensa-suv-2023'),
  versao('glb220-x247', 'GLB 220', 'X247', [2025, null], 'M 260', '2.0 turbo, 190 cv, gasolina, 4MATIC, 48 V · 260.920', 'imprensa-glb220-2026'),

  versao('a200-w176', 'A 200', 'W176', [2015, 2018], 'M 270', '1.6 turbo, 156 cv, flex a partir de 2015 · 270.910', 'imprensa-a-2016'),
  versao('a250-w176', 'A 250', 'W176', [2015, 2018], 'M 270', '2.0 turbo, 211 cv, gasolina · 270.920', 'imprensa-a250-2014', 'imprensa-a-2016'),
  versao('a250-w177', 'A 250', 'W177', [2019, 2022], 'M 260', '2.0 turbo, 224 cv, gasolina · 260.920', 'imprensa-a250-2019'),
  versao('a200-v177', 'A 200', 'V177', [2019, 2022], 'M 282', '1.3 turbo, 163 cv, gasolina, sedã · 282.914', 'imprensa-a-sedan-2019'),
  versao('a200-w177', 'A 200', 'W177', [2023, 2025], 'M 282', '1.3 turbo, 163 cv, gasolina, 48 V, hatch ou sedã (V177) · 282.814', 'imprensa-a-2023'),

  versao('cla180-c117', 'CLA 180', 'C117', [2018, 2019], 'M 270', '1.6 turbo, 122 cv · 270.910', 'imprensa-cla180-2018'),
  versao('cla200-c117', 'CLA 200', 'C117', [2015, 2019], 'M 270', '1.6 turbo, 156 cv, flex a partir de 2015 · 270.910', 'imprensa-cla-2014', 'imprensa-cla-2016'),
  versao('cla250-c117', 'CLA 250', 'C117', [2015, 2018], 'M 270', '2.0 turbo, 211 cv, gasolina, 4MATIC · 270.920', 'imprensa-cla-2014', 'imprensa-cla-2016'),
  versao('cla250-c118', 'CLA 250', 'C118', [2019, 2022], 'M 260', '2.0 turbo, 224 cv, gasolina · 260.920', 'imprensa-cla250-2019'),
  versao('cla200-c118', 'CLA 200', 'C118', [2023, 2026], 'M 282', '1.3 turbo, 163 cv, gasolina, 48 V · 282.814', 'imprensa-cla-2023'),
  versao('cla200-c178', 'CLA 200', 'C178', [2026, null], 'M 252', '1.5 turbo, 163 cv, gasolina, 48 V', 'imprensa-cla-2026'),

  versao('glc250-x253', 'GLC 250', 'X253', [2016, 2019], 'M 274', '2.0 turbo, 211 cv, gasolina, 4MATIC, SUV ou Coupé (C253) · 274.920', 'imprensa-glc-2016'),
  versao('glc220d-x253', 'GLC 220 d', 'X253', [2020, 2022], 'OM 654', '2.0 diesel, 194 cv, 4MATIC · 654.920', 'imprensa-glc-2019'),
  versao('glc300-c253', 'GLC 300', 'C253', [2019, 2023], 'M 264', '2.0 turbo, 258 cv, gasolina, 4MATIC, Coupé · 264.920', 'imprensa-glc-2019'),
  versao('glc300-x254', 'GLC 300', 'X254', [2024, null], 'M 254', '2.0 turbo, 258 cv, gasolina, 4MATIC, 48 V, SUV ou Coupé (C254) · 254.920', 'imprensa-glc-2023'),
];

// Cada função monta cartão e fala a partir do mesmo número: os dois nunca divergem.
const semZero = (litros) => litros.replace(/,0$/, '');
const frase = (...partes) => partes.filter(Boolean).join('. ');
const enumerar = (itens) => (itens.length < 2 ? itens.join('') : `${itens.slice(0, -1).join(', ')} ou ${itens.at(-1)}`);

const oleo = (litros, nota) => ({
  campo: 'oleo', valor: `${litros} L`, detalhe: frase('Com filtro', nota),
  fala: `Óleo do motor: ${semZero(litros)} litros, com filtro`,
});
// Na fala, só a primeira norma vai inteira: "229.51, 52, 61 ou 71".
const norma = (normas, { para = 'Gasolina', nota, falaExtra } = {}) => ({
  campo: 'norma', valor: `MB ${enumerar(normas)}`, detalhe: frase(para, nota),
  fala: `Óleo do motor: norma MB ${enumerar(normas.map((n, i) => (i ? n.split('.')[1] : n)))}${falaExtra ? `, ${falaExtra}` : ''}`,
});
const tanque = (litros, reserva, nota) => {
  const opcoes = litros.includes(' ou ');
  return {
    campo: 'tanque', valor: `${litros} L`, detalhe: frase(opcoes && 'Conforme o carro', `Reserva: ${reserva} L`, nota),
    fala: `Tanque de combustível: ${litros} litros, ${opcoes ? 'conforme o carro, ' : ''}com ${reserva} de reserva`,
  };
};
const roda = (nm) => ({
  campo: 'roda', valor: `${nm} Nm`, detalhe: `Em cruz: até 80 Nm, depois ${nm} Nm`,
  fala: `Parafuso da roda: até 80 Nm em cruz, depois ${nm} Nm`,
});
const rodaDireto = (nm, nota) => ({
  campo: 'roda', valor: `${nm} Nm`, detalhe: frase('Em cruz', nota), fala: `Parafuso da roda: ${nm} Nm, em cruz`,
});
const pneu = () => ({
  campo: 'pneu', valor: 'Na portinhola do tanque', detalhe: 'Tabela na parte de dentro da portinhola',
  fala: 'Pressão dos pneus: está na tabela, na parte de dentro da portinhola do tanque',
});
const freio = () => ({
  campo: 'freio', valor: 'MB 331.0', detalhe: 'Confira a norma no rótulo', fala: 'Fluido de freio: norma MB 331.0',
});
const arrefecimento = () => ({
  campo: 'arrefecimento', valor: '50 % a 55 %', detalhe: 'De aditivo na mistura com água',
  fala: 'Arrefecimento: de 50 a 55 por cento de aditivo na mistura com água',
});

const TODOS = null;
const SEMPRE = [null, null];
const dado = (id, serie, modelos, [de, ate], conteudo, ...fontes) => (
  { id, serie, modelos, de, ate, ...conteudo, fontes, situacao: situacaoDe(id) }
);

const QUATRO_NORMAS = ['229.51', '229.52', '229.61', '229.71'];
const CINCO_NORMAS = [...QUATRO_NORMAS, '229.72'];

/** @type {import('../tipos.js').Dado[]} */
export const DADOS = [
  // Classe C W205
  dado('w205-c180-oleo-2015', 'W205', ['C 180'], [2015, 2018], oleo('7,0', 'Pelo manual de 2018'), 'w205-2018-oleo'),
  dado('w205-c180-oleo-2019', 'W205', ['C 180'], [2019, 2021], oleo('7,0', 'Tipo 205.040; o 205.076 leva 6,6 L'), 'w205-2020-oleo', 'w205-2018-oleo'),
  dado('w205-c180-norma-2015', 'W205', ['C 180'], [2015, 2018], norma(['229.3', '229.5', '229.51', '229.52', '229.6'], { nota: 'Pelo manual de 2018' }), 'w205-2018-norma'),
  dado('w205-c180-norma-2019', 'W205', ['C 180'], [2019, 2021], norma(['229.3', '229.5', '229.51', '229.52', '229.6']), 'w205-2020-norma', 'w205-2018-norma'),
  dado('w205-c180-tanque-2015', 'W205', ['C 180'], [2015, 2018], tanque('41 ou 66', '7', 'Pelo manual de 2018'), 'w205-2018-tanque'),
  dado('w205-c180-tanque-2019', 'W205', ['C 180'], [2019, 2021], tanque('41 ou 66', '7'), 'w205-2020-tanque', 'w205-2018-tanque'),
  dado('w205-c200-oleo', 'W205', ['C 200'], [2018, 2021], oleo('6,6'), 'w205-2020-oleo', 'w205-2019-oleo', 'w205-2018-oleo'),
  dado('w205-c300-oleo', 'W205', ['C 300'], [2019, 2021], {
    ...oleo('6,6', 'O manual de jan/2019 diz 6,3 L'),
    fala: 'Óleo do motor: 6,6 litros, com filtro. Um dos manuais diz 6,3',
  }, 'w205-2020-oleo', 'w205-2019-oleo', 'w205-2018-oleo'),
  dado('w205-c200-norma', 'W205', ['C 200'], [2018, 2021], norma(QUATRO_NORMAS), 'w205-2020-norma', 'w205-2018-norma'),
  dado('w205-c300-norma', 'W205', ['C 300'], [2019, 2021], norma(QUATRO_NORMAS), 'w205-2020-norma', 'w205-2018-norma'),
  dado('w205-c200-tanque', 'W205', ['C 200'], [2018, 2021], tanque('41 ou 66', '7'), 'w205-2020-tanque', 'w205-2018-tanque'),
  dado('w205-c300-tanque', 'W205', ['C 300'], [2019, 2021], tanque('66', '7'), 'w205-2020-tanque', 'w205-2018-tanque'),
  dado('w205-roda-2015', 'W205', TODOS, [2015, 2018], rodaDireto('130', 'Pelo manual de 2018'), 'w205-2018-roda'),
  dado('w205-roda-2019', 'W205', TODOS, [2019, 2021], roda('130'), 'w205-2020-roda', 'w205-2018-roda'),
  dado('w205-pneu', 'W205', TODOS, SEMPRE, pneu(), 'w205-2020-pneu'),
  dado('w205-freio', 'W205', TODOS, SEMPRE, freio(), 'w205-2020-fluidos', 'w205-2018-fluidos'),
  dado('w205-arrefecimento', 'W205', TODOS, SEMPRE, arrefecimento(), 'w205-2020-fluidos', 'w205-2018-fluidos'),

  // Classe C W206
  dado('w206-oleo', 'W206', TODOS, [2022, 2026], oleo('6,0'), 'w206-2025-oleo', 'w206-2022-oleo'),
  dado('w206-norma', 'W206', TODOS, SEMPRE, norma(['229.71', '229.72'], { nota: 'Só SAE 0W-20. Menor consumo: 229.72', falaExtra: 'só 0W-20' }), 'w206-2026-oleo', 'w206-2022-oleo'),
  dado('w206-tanque-2022', 'W206', TODOS, [2022, 2025], tanque('50 ou 66', '7'), 'w206-2022-tanque'),
  dado('w206-tanque-2026', 'W206', TODOS, [2026, null], tanque('66', '7'), 'w206-2026-tanque', 'w206-2025-tanque'),
  dado('w206-roda-2022', 'W206', TODOS, [2022, 2022], roda('150'), 'w206-2022-roda'),
  dado('w206-roda-2023', 'W206', TODOS, [2023, null], {
    campo: 'roda', valor: '150 ou 130 Nm', detalhe: 'Em cruz: até 80 Nm. Depois, 150 no parafuso comprido ou 130 no curto',
    fala: 'Parafuso da roda: até 80 Nm em cruz, depois 150 Nm no parafuso comprido ou 130 Nm no curto',
  }, 'w206-2026-roda', 'w206-2024-roda'),
  dado('w206-pneu', 'W206', TODOS, SEMPRE, pneu(), 'w206-2026-pneu'),
  dado('w206-freio', 'W206', TODOS, SEMPRE, freio(), 'w206-2026-freio'),
  dado('w206-arrefecimento', 'W206', TODOS, SEMPRE, arrefecimento(), 'w206-2026-arrefecimento'),

  // GLA H247
  dado('h247-oleo', 'H247', TODOS, SEMPRE, oleo('5,1'), 'h247-2026-oleo', 'h247-2022-oleo', 'h247-2021-oleo'),
  dado('h247-norma-2021', 'H247', TODOS, [2021, 2021], norma(QUATRO_NORMAS), 'h247-2021-norma'),
  dado('h247-norma-2022', 'H247', TODOS, [2022, 2022], norma(CINCO_NORMAS), 'h247-2022-oleo'),
  dado('h247-norma-2023', 'H247', TODOS, [2023, 2023], norma(['229.71', '229.72']), 'h247-2023-oleo'),
  dado('h247-norma-2024', 'H247', TODOS, [2024, null], norma(['229.71', '229.72', '229.81'], { nota: 'Menor consumo: 229.81' }), 'h247-2026-oleo', 'h247-2024-oleo'),
  dado('h247-tanque', 'H247', TODOS, SEMPRE, tanque('43', '5'), 'h247-2026-tanque', 'h247-2022-tanque', 'h247-2021-tanque'),
  dado('h247-roda', 'H247', TODOS, SEMPRE, roda('130'), 'h247-2026-roda', 'h247-2019-roda'),
  dado('h247-pneu', 'H247', TODOS, SEMPRE, pneu(), 'h247-2026-pneu'),
  dado('h247-freio', 'H247', TODOS, SEMPRE, freio(), 'h247-2026-freio', 'h247-2021-oleo'),
  dado('h247-arrefecimento', 'H247', TODOS, SEMPRE, arrefecimento(), 'h247-2026-arrefecimento'),

  // GLB X247
  dado('x247-glb200-oleo', 'X247', ['GLB 200'], SEMPRE, oleo('5,1'), 'x247-2025-oleo', 'x247-2022-oleo', 'x247-2020-oleo'),
  dado('x247-glb200-norma-2020', 'X247', ['GLB 200'], [2020, 2021], norma(QUATRO_NORMAS), 'x247-2020-oleo'),
  dado('x247-glb200-norma-2022', 'X247', ['GLB 200'], [2022, 2022], norma(CINCO_NORMAS), 'x247-2022-oleo'),
  dado('x247-glb200-norma-2023', 'X247', ['GLB 200'], [2023, 2023], norma(['229.71', '229.72']), 'x247-2023-oleo'),
  dado('x247-glb200-norma-2024', 'X247', ['GLB 200'], [2024, 2024], norma(['229.71', '229.72', '229.81'], { nota: 'Menor consumo: 229.81' }), 'x247-2025-oleo', 'x247-2024-oleo'),
  dado('x247-glb200-tanque', 'X247', ['GLB 200'], SEMPRE, tanque('52', '6'), 'x247-2025-tanque', 'x247-2022-tanque', 'x247-2020-tanque'),
  dado('x247-glb220-oleo', 'X247', ['GLB 220'], SEMPRE, oleo('5,0'), 'x247-2025-oleo'),
  dado('x247-glb220-norma', 'X247', ['GLB 220'], SEMPRE, norma(['229.71', '229.72'], { nota: 'Menor consumo: 229.72' }), 'x247-2025-oleo'),
  dado('x247-glb220-tanque', 'X247', ['GLB 220'], SEMPRE, tanque('60', '6'), 'x247-2025-tanque'),
  dado('x247-roda', 'X247', TODOS, SEMPRE, roda('130'), 'x247-2025-roda', 'x247-2019-roda'),
  dado('x247-pneu', 'X247', TODOS, SEMPRE, pneu(), 'x247-2025-pneu'),
  dado('x247-freio', 'X247', TODOS, SEMPRE, freio(), 'x247-2025-freio'),
  dado('x247-arrefecimento', 'X247', TODOS, SEMPRE, arrefecimento(), 'x247-2025-arrefecimento'),

  // Classe A W177 e V177
  dado('w177-a250-oleo', 'W177', ['A 250'], SEMPRE, oleo('5,5'), 'w177-2022-oleo', 'w177-2018-oleo'),
  dado('w177-a250-norma', 'W177', ['A 250'], SEMPRE, norma(QUATRO_NORMAS), 'w177-2018-oleo', 'w177-2022-oleo'),
  dado('w177-a250-tanque', 'W177', ['A 250'], SEMPRE, tanque('43 ou 51', '5'), 'w177-2022-tanque'),
  dado('w177-a200-oleo', 'W177', ['A 200'], SEMPRE, oleo('5,1'), 'w177-2026-oleo', 'w177-2023-oleo'),
  dado('w177-a200-norma', 'W177', ['A 200'], SEMPRE, norma(['229.71', '229.72', '229.81'], { nota: 'Menor consumo: 229.81' }), 'w177-2026-oleo', 'w177-2023-oleo'),
  dado('w177-a200-tanque', 'W177', ['A 200'], SEMPRE, tanque('43', '5'), 'w177-2026-tanque', 'v177-2024-tanque'),
  dado('w177-roda', 'W177', TODOS, SEMPRE, roda('130'), 'w177-2026-roda', 'w177-2022-roda'),
  dado('w177-pneu', 'W177', TODOS, SEMPRE, pneu(), 'w177-2022-pneu'),
  dado('w177-freio', 'W177', TODOS, SEMPRE, freio(), 'w177-2026-freio'),
  dado('w177-arrefecimento', 'W177', TODOS, SEMPRE, arrefecimento(), 'w177-2026-arrefecimento'),
  dado('v177-oleo', 'V177', TODOS, SEMPRE, oleo('5,1'), 'v177-2022-oleo', 'v177-2018-oleo'),
  dado('v177-norma', 'V177', TODOS, SEMPRE, norma(QUATRO_NORMAS), 'v177-2018-oleo', 'v177-2022-oleo'),
  dado('v177-tanque', 'V177', TODOS, SEMPRE, tanque('43', '5'), 'v177-2022-tanque', 'v177-2024-tanque'),
  dado('v177-roda', 'V177', TODOS, SEMPRE, roda('130'), 'v177-2024-roda', 'v177-2018-roda'),
  dado('v177-pneu', 'V177', TODOS, SEMPRE, pneu(), 'v177-2024-pneu'),
  dado('v177-freio', 'V177', TODOS, SEMPRE, freio(), 'v177-2024-freio'),
  dado('v177-arrefecimento', 'V177', TODOS, SEMPRE, arrefecimento(), 'v177-2024-arrefecimento'),

  // CLA C118 e C178
  dado('c118-cla250-oleo', 'C118', ['CLA 250'], SEMPRE, oleo('5,5'), 'c118-2022-oleo', 'c118-2019-oleo'),
  dado('c118-cla250-norma', 'C118', ['CLA 250'], SEMPRE, norma(QUATRO_NORMAS), 'c118-2019-norma', 'c118-2022-oleo'),
  dado('c118-cla250-tanque', 'C118', ['CLA 250'], SEMPRE, tanque('43 ou 51', '5'), 'c118-2022-tanque', 'c118-2019-tanque'),
  dado('c118-cla200-oleo', 'C118', ['CLA 200'], SEMPRE, oleo('5,1'), 'c118-2025-oleo', 'c118-2024-oleo'),
  dado('c118-cla200-norma', 'C118', ['CLA 200'], SEMPRE, norma(['229.71', '229.72', '229.81'], { nota: 'Menor consumo: 229.81' }), 'c118-2025-oleo', 'c118-2024-oleo'),
  dado('c118-cla200-tanque', 'C118', ['CLA 200'], SEMPRE, tanque('43', '5'), 'c118-2025-tanque'),
  dado('c118-roda', 'C118', TODOS, SEMPRE, roda('130'), 'c118-2025-roda', 'c118-2019-roda'),
  dado('c118-pneu', 'C118', TODOS, SEMPRE, pneu(), 'c118-2025-pneu'),
  dado('c118-freio', 'C118', TODOS, SEMPRE, freio(), 'c118-2025-freio', 'c118-2019-oleo'),
  dado('c118-arrefecimento', 'C118', TODOS, SEMPRE, arrefecimento(), 'c118-2025-arrefecimento'),
  dado('c178-tanque', 'C178', TODOS, SEMPRE, tanque('43', '5'), 'c178-2026-tanque'),
  dado('c178-roda', 'C178', TODOS, SEMPRE, roda('150'), 'c178-2026-roda'),
  dado('c178-pneu', 'C178', TODOS, SEMPRE, pneu(), 'c178-2026-pneu'),

  // GLC X253, C253 e X254
  dado('x253-glc250-oleo', 'X253', ['GLC 250'], SEMPRE, oleo('6,5', 'Pelo manual de 2018'), 'x253-2018-oleo'),
  dado('x253-glc250-norma', 'X253', ['GLC 250'], SEMPRE, norma(['229.5', '229.6'], { nota: 'Pelo manual de 2018' }), 'x253-2018-oleo'),
  dado('x253-glc250-tanque', 'X253', ['GLC 250'], SEMPRE, tanque('66', '7', 'Pelo manual de 2018'), 'x253-2018-tanque'),
  dado('x253-glc250-roda', 'X253', ['GLC 250'], SEMPRE, rodaDireto('150', 'Pelo manual de 2018'), 'x253-2018-roda'),
  dado('x253-glc220d-oleo', 'X253', ['GLC 220 d'], SEMPRE, oleo('6,3', 'Pelo manual de 2021'), 'x253-2021-oleo'),
  dado('x253-glc220d-norma', 'X253', ['GLC 220 d'], SEMPRE, norma(['229.52', '229.61', '229.71'], { para: 'Diesel', nota: 'Pelo manual de 2021' }), 'x253-2021-oleo'),
  dado('x253-glc220d-tanque', 'X253', ['GLC 220 d'], SEMPRE, tanque('66', '7', 'Pelo manual de 2021'), 'x253-2021-tanque'),
  dado('x253-glc220d-roda', 'X253', ['GLC 220 d'], SEMPRE, roda('150'), 'x253-2021-roda'),
  dado('x253-pneu', 'X253', TODOS, SEMPRE, pneu(), 'x253-2021-pneu'),
  dado('x253-freio', 'X253', TODOS, SEMPRE, freio(), 'x253-2021-freio'),
  dado('x253-arrefecimento', 'X253', TODOS, SEMPRE, arrefecimento(), 'x253-2021-arrefecimento'),
  dado('c253-oleo', 'C253', TODOS, SEMPRE, oleo('6,8', 'Pelo manual de 2021'), 'c253-2021-oleo'),
  dado('c253-norma', 'C253', TODOS, SEMPRE, norma(QUATRO_NORMAS, { nota: 'Pelo manual de 2021' }), 'c253-2021-norma'),
  dado('c253-tanque', 'C253', TODOS, SEMPRE, tanque('66', '7', 'Pelo manual de 2021'), 'c253-2021-tanque'),
  dado('c253-roda', 'C253', TODOS, SEMPRE, roda('150'), 'c253-2021-roda'),
  dado('c253-pneu', 'C253', TODOS, SEMPRE, pneu(), 'c253-2021-pneu'),
  dado('c253-freio', 'C253', TODOS, SEMPRE, freio(), 'c253-2021-oleo'),
  dado('c253-arrefecimento', 'C253', TODOS, SEMPRE, arrefecimento(), 'c253-2021-arrefecimento'),
  dado('x254-oleo', 'X254', TODOS, SEMPRE, oleo('6,0'), 'x254-2026-oleo', 'x254-2022-oleo'),
  dado('x254-norma', 'X254', TODOS, SEMPRE, norma(['229.71', '229.72'], { nota: 'Só SAE 0W-20. Menor consumo: 229.72', falaExtra: 'só 0W-20' }), 'x254-2026-oleo', 'x254-2022-oleo'),
  dado('x254-tanque', 'X254', TODOS, SEMPRE, tanque('62', '7'), 'x254-2026-tanque'),
  dado('x254-roda', 'X254', TODOS, SEMPRE, roda('150'), 'x254-2026-roda', 'x254-2022-roda'),
  dado('x254-pneu', 'X254', TODOS, SEMPRE, pneu(), 'x254-2026-pneu'),
  dado('x254-freio', 'X254', TODOS, SEMPRE, freio(), 'x254-2026-freio'),
  dado('x254-arrefecimento', 'X254', TODOS, SEMPRE, arrefecimento(), 'x254-2026-arrefecimento'),
];

const falta = (campos, motivo, ...versoes) => versoes.flatMap((v) => campos.map((campo) => ({ versao: v, campo, motivo })));

/**
 * O que ainda não tem fonte. O Kolbi responde que não tem confirmado.
 * @type {{versao: string, campo: import('../tipos.js').Campo, motivo: string}[]}
 */
export const FALTAS = [
  ...falta(
    ['oleo', 'norma', 'tanque'],
    'O manual mais antigo do W205 no site oficial é de set/2018 e não traz esse motor.',
    'c200-w205-2015', 'c250-w205', 'c300-w205-2017',
  ),
  ...falta(
    ['oleo', 'norma', 'tanque', 'roda', 'pneu'],
    'O site oficial não tem o manual dessa geração.',
    'gla200-x156', 'gla250-x156', 'a200-w176', 'a250-w176', 'cla180-c117', 'cla200-c117', 'cla250-c117',
  ),
  ...falta(['oleo', 'norma'], 'O manual de abr/2026 diz que o valor ainda não estava disponível.', 'cla200-c178'),
];
