// A voz que mora no celular lê letra, não lê número: "5,1 litros" vira "cinco vírgula um litros", "GLA 200" vira "gê éle á duzentos".
import { paraFala } from './falar.js';

const ATE_19 = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CENTENAS = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
const LETRAS = {
  A: 'á', B: 'bê', C: 'cê', D: 'dê', E: 'é', F: 'éfe', G: 'gê', H: 'agá', I: 'i', J: 'jota', K: 'cá', L: 'éle', M: 'ême', N: 'êne', O: 'ó', P: 'pê', Q: 'quê',
  R: 'érre', S: 'ésse', T: 'tê', U: 'u', V: 'vê', W: 'dáblio', X: 'xis', Y: 'ípsilon', Z: 'zê',
};
const FEMININAS = /^\s+(?:horas?|vezes|peças?|caixas?|voltas?|chaves?|arruelas?|velas?|rodas?)\b/;

/** 0 a 999999 por extenso. */
export function emPalavras(n) {
  if (n < 20) return ATE_19[n];
  if (n < 100) return DEZENAS[Math.floor(n / 10)] + (n % 10 ? ` e ${ATE_19[n % 10]}` : '');
  if (n === 100) return 'cem';
  if (n < 1000) return CENTENAS[Math.floor(n / 100)] + (n % 100 ? ` e ${emPalavras(n % 100)}` : '');
  const mil = Math.floor(n / 1000);
  const resto = n % 1000;
  return (mil === 1 ? 'mil' : `${emPalavras(mil)} mil`) + (resto ? `${resto < 101 || resto % 100 === 0 ? ' e' : ''} ${emPalavras(resto)}` : '');
}

const numero = (d) => (d.length > 1 && d[0] === '0' ? [...d].map((x) => ATE_19[x]).join(' ') : d.length > 6 ? [...d].map((x) => ATE_19[x]).join(' ') : emPalavras(Number(d)));

/** Como a oficina diz, quando não é letra por letra. */
const DITAS = { WIS: 'uís', XENTRY: 'zêntri', DOT: 'dót', LED: 'léd' };
const MEDIDAS = { km: 'quilômetros', mm: 'milímetros', cm: 'centímetros', ml: 'mililitros', kg: 'quilos', '°C': 'graus', '°': 'graus', V: 'volts', A: 'ampères' };
const soletrar = (s) => [...s].map((l) => LETRAS[l]).join(' ');
const PALAVRAS = new Set(['OK', 'SIM', 'EU', 'ELE', 'ELA', 'QUE', 'SEM', 'COM', 'UM', 'UMA', 'BOM', 'BOA', 'VAI', 'DIA', 'JA', 'SO', 'LA', 'DE', 'DO', 'DA']);

/** O texto pronto para a voz do celular: sem dígito, sem sigla e sem enfeite de escrita. */
export function porExtensoTudo(texto) {
  const semSigla = String(texto ?? '').replace(/[*_#`~]|\p{Extended_Pictographic}/gu, '')
    .replace(/(\d) ?(km|mm|cm|ml|kg|°C|°|V|A)(?![\p{L}\d])/gu, (_, n, m) => `${n} ${MEDIDAS[m]}`)
    .replace(/(?<!\p{L})(?:WIS|XENTRY|DOT|LED)(?!\p{L})/gu, (s) => DITAS[s])
    .replace(/(?<!\p{L})[A-Z]{2,3}(?!\p{L})/gu, (s) => (PALAVRAS.has(s) ? s.toLowerCase() : `${soletrar(s)} `)) // GLA, OM, W213
    .replace(/(?<![\p{L}\d])[A-Z](?=[ -]?\d{2,3}(?!\d))/gu, (l) => `${LETRAS[l]} `) // A 200, M 254, W206
    .replace(/(\d) d(?!\p{L})/gu, '$1 dê').replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2'); // 300 d; 2.500 é milhar
  return paraFala(semSigla)
    .replace(/(\d{1,2}):(\d{2})\b/g, (_, h, m) => (m === '00' ? `${h} horas` : `${h} e ${m}`))
    .replace(/(\d+)[,.](\d+)/g, '$1 vírgula $2')
    .replace(/\d+/g, (d, onde, tudo) => {
      const dito = numero(d);
      return FEMININAS.test(tudo.slice(onde + d.length)) ? dito.replace(/\bdois$/, 'duas').replace(/\bum$/, 'uma') : dito;
    })
    .replace(/(?<!\p{L})[B-DF-NP-Z](?!\p{L})/gu, (l) => LETRAS[l])
    .replace(/\s+/g, ' ').replace(/ (?=[,.!?;:])/g, '').trim();
}
