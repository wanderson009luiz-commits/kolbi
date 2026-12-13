// Só tipos (JSDoc), para o editor; não faz nada na execução.

/** @typedef {'neutro'|'curioso'|'feliz'|'susto'|'parafusadeira'|'entendi'|'sono'|'conta-giros'|'ouvindo'|'pensando'|'falando'} NomeExpressao */
/** @typedef {'a_conferir'|'confirmado'} Situacao */
/** @typedef {'oleo'|'norma'|'tanque'|'roda'|'pneu'|'freio'|'arrefecimento'} Campo */
/** @typedef {{titulo: string, url: string}} Fonte */
/** Uma versão vendida no Brasil. `ate: null` = ainda à venda. `fonte` é chave de FONTES.
 * @typedef {{id: string, modelo: string, serie: string, de: number, ate: number|null, motor: string, resumo: string, fonte: string, situacao: Situacao}} Versao */
/** Um dado do manual. `modelos: null` = todos os modelos da série. `de`/`ate` = anos em que vale (null = sem limite).
 * @typedef {{id: string, serie: string, modelos: string[]|null, de: number|null, ate: number|null, campo: Campo, valor: string, detalhe: string, fala: string, fonte: string, situacao: Situacao}} Dado */
/** @typedef {{FONTES: Record<string, Fonte>, VERSOES: Versao[], DADOS: Dado[]}} Base */
/** @typedef {{titulo: string, rotulo: string, valor: string, detalhe: string, fonte: string, situacao: Situacao}} Cartao */
/** @typedef {{entendeu: boolean, fala: string, cartao: Cartao|null, perguntar: boolean, expressao: NomeExpressao}} Resposta */
/** @typedef {'vazio'|'cancelado'|'sem-internet'|'bloqueado'|'sem-microfone'|'sem-suporte'|'erro'} MotivoEscuta */
/** @typedef {{ok: true, alternativas: string[]}|{ok: false, motivo: MotivoEscuta}} Escuta */

export {};
