// Só tipos (JSDoc), para o editor; não faz nada na execução.

/** @typedef {'neutro'|'curioso'|'feliz'|'susto'|'parafusadeira'|'entendi'|'sono'|'conta-giros'|'ouvindo'|'pensando'|'falando'} NomeExpressao */
/** As duas primeiras são da base; as outras, da conversa ao vivo.
 * @typedef {'a_conferir'|'confirmado'|'manual'|'ensinado'|'licao'|'passo'|'aviso'|'internet'|'agenda'} Situacao */
/** @typedef {'oleo'|'norma'|'tanque'|'roda'|'pneu'|'freio'|'arrefecimento'} Campo */
/** @typedef {{titulo: string, url: string}} Fonte */
/** Uma versão vendida no Brasil. `ate: null` = ainda à venda. `fontes`: 1 a 3 chaves de FONTES; a primeira é a que aparece na tela.
 * @typedef {{id: string, modelo: string, serie: string, de: number, ate: number|null, motor: string, resumo: string, fontes: string[], situacao: Situacao}} Versao */
/** Um dado do manual. `modelos: null` = todos os modelos da série. `de`/`ate` = anos em que vale (null = sem limite).
 * @typedef {{id: string, serie: string, modelos: string[]|null, de: number|null, ate: number|null, campo: Campo, valor: string, detalhe: string, fala: string, fontes: string[], situacao: Situacao}} Dado */
/** O que ainda não tem fonte.
 * @typedef {{versao: string, campo: Campo, motivo: string}} Falta */
/** @typedef {{FONTES: Record<string, Fonte>, VERSOES: Versao[], DADOS: Dado[], FALTAS?: Falta[]}} Base */
/** Com `linhas`, o cartão mostra uma lista no lugar do valor.
 * @typedef {{titulo: string, rotulo: string, valor: string, detalhe: string, fonte: string, situacao: Situacao, linhas?: {texto: string, feito?: boolean}[]}} Cartao */
/** `ouvi` é a alternativa escolhida, como o Chrome escreveu ('' quando nenhuma serviu).
 * @typedef {{entendeu: boolean, ouvi: string, fala: string, cartao: Cartao|null, perguntar: boolean, expressao: NomeExpressao}} Resposta */
/** @typedef {'vazio'|'cancelado'|'sem-internet'|'bloqueado'|'sem-microfone'|'sem-suporte'|'erro'} MotivoEscuta */
/** @typedef {{ok: true, alternativas: string[]}|{ok: false, motivo: MotivoEscuta}} Escuta */

export {};
