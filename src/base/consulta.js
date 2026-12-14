// Consulta à base: só procura, nunca inventa. Quem fala o número é o dado da base.
import * as BASE_REAL from './carros.js';

const semRepetir = (lista) => [...new Set(lista)];

/**
 * @param {{base?: import('../tipos.js').Base, anoAtual?: number}} [opcoes]
 */
export function criarConsulta({ base = BASE_REAL, anoAtual = new Date().getFullYear() } = {}) {
  const { FONTES, VERSOES, DADOS } = base;
  const valeNoAno = (limites, ano) => (limites.de === null || limites.de <= ano) && (limites.ate === null || ano <= limites.ate);

  return {
    modelos: () => semRepetir(VERSOES.map((v) => v.modelo)),
    series: () => semRepetir(VERSOES.map((v) => v.serie)),

    /** `ano: null` devolve todas as versões do modelo. */
    versoesDe(modelo, ano) {
      return VERSOES.filter((v) => v.modelo === modelo
        && (ano === null || (v.de <= ano && ano <= (v.ate ?? anoAtual + 1))));
    },

    /** "254": as versões com motor M 254 ou OM 254. */
    versoesDoMotor: (digitos) => VERSOES.filter((v) => v.motor.replace(/\D/g, '').startsWith(digitos)),

    /** A linha que cita o modelo vence a linha da série inteira. */
    dadoDe(versao, ano, campo) {
      const candidatos = DADOS.filter((d) => d.serie === versao.serie && d.campo === campo && valeNoAno(d, ano)
        && (d.modelos === null || d.modelos.includes(versao.modelo)));
      return candidatos.find((d) => d.modelos !== null) ?? candidatos[0] ?? null;
    },

    fonteDe: (chave) => FONTES[chave],
  };
}
