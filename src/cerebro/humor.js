// Humor do Kolbi: mostra uma expressão e, se ela tem prazo, volta sozinho ao neutro.

/** Quanto tempo (ms) cada expressão passageira fica na tela. As outras ficam até a próxima. */
export const DURACOES = { susto: 1500, feliz: 2500, entendi: 2000, curioso: 3000, parafusadeira: 2000 };

/**
 * @param {{motor: {definirExpressao(nome: string): void}, agora?: () => number, aoMudar?: (nome: string) => void}} opcoes
 */
export function criarHumor({ motor, agora = () => performance.now(), aoMudar = () => {} }) {
  let atual = 'neutro';
  let fim = Infinity; // instante em que volta ao neutro

  function trocar(nome) {
    atual = nome;
    motor.definirExpressao(nome);
    aoMudar(nome);
  }

  return {
    /** duracaoMs vence a duração padrão; Infinity fica até a próxima. */
    mostrar(nome, duracaoMs = DURACOES[nome] ?? Infinity) {
      fim = nome === 'neutro' ? Infinity : agora() + duracaoMs;
      if (nome !== atual) trocar(nome); // a mesma expressão só renova o prazo
    },
    atual: () => atual,
    atualizar() {
      if (atual !== 'neutro' && agora() >= fim) {
        fim = Infinity;
        trocar('neutro');
      }
    },
  };
}
