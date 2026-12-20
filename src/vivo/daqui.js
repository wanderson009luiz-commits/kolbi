// Muito site de defeito de carro está escrito como em Portugal. Na oficina daqui ninguém fala "árvore de cames".
// [como vem, como se fala aqui, o gênero daqui quando muda]
const TROCAS = [
  ['árvores de cames', 'comandos de válvulas', 'o'], ['árvore de cames', 'comando de válvulas', 'o'], ['cablagens', 'chicotes', 'o'], ['cablagem', 'chicote', 'o'],
  ['motor de arranque', 'motor de partida'], ['arranques', 'partidas', 'a'], ['arranque', 'partida', 'a'], ['segmentos(?= dos? pist)', 'anéis'],
  ['líquido de refrigeração', 'líquido de arrefecimento'], ['junta da cabeça(?: do motor)?', 'junta do cabeçote'], ['cabeça do motor', 'cabeçote', 'o'],
  ['embraiagem', 'embreagem'], ['caixa de velocidades', 'câmbio', 'o'], ['travões', 'freios'], ['travão', 'freio'], ['termóstato', 'termostato'], ['gasóleo', 'diesel'],
  ['viaturas', 'carros', 'o'], ['viatura', 'carro', 'o'], ['avarias', 'defeitos', 'o'], ['avaria', 'defeito', 'o'], ['corrente de (?:cadeia|distribuição)', 'corrente de comando'],
  ['correia de distribuição', 'correia dentada'], ['tubo de escape', 'escapamento'], ['fugas(?= de (?:óleo|água|líquido|combustível|ar))', 'vazamentos', 'o'],
  ['fuga(?= de (?:óleo|água|líquido|combustível|ar))', 'vazamento', 'o'], ['fiável', 'confiável'], ['fiáveis', 'confiáveis'], ['parte-se', 'quebra'], ['solta-se', 'solta'],
].map(([vem, fica, genero]) => [new RegExp(`(?<!\\p{L})(?:([dna]?)([ao])(s?) )?(${vem})(?!\\p{L})`, 'giu'), fica, genero]);

const grande = (letra) => letra !== letra.toLowerCase();

/** @param {string} texto */
export function comoAqui(texto) {
  return TROCAS.reduce((t, [vem, fica, genero]) => t.replace(vem, (tudo, antes, artigo, plural, palavra) => {
    if (!artigo) return grande(palavra[0]) ? fica[0].toUpperCase() + fica.slice(1) : fica;
    if (antes.toLowerCase() === 'a' && genero === 'a') return `${grande(antes) ? 'À' : 'à'}${plural} ${fica}`; // "ao arranque": "à partida"
    const novo = genero ?? artigo.toLowerCase();
    return `${antes}${grande(artigo) ? novo.toUpperCase() : novo}${plural} ${fica}`;
  }), texto);
}
