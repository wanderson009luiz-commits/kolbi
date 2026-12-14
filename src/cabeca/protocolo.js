// Protocolo de cada carro, na ordem do dono. Um carro por vez; guarda onde parou.

export const PASSOS = [
  'Cobrir banco e volante',
  'Entrar com o XENTRY e tirar o AKT',
  'Teste de Entrada',
  'Iniciar no WorkShop',
  'Trabalho',
  'Finalizar no XENTRY',
  'Teste de Saída',
  'Alimentar o WorkShop',
  'Finalizar no WorkShop e passar para o próximo carro',
];
const CHAVE = 'kolbi.protocolo';

/** @param {{guarda?: Storage, agora?: () => number}} [opcoes] */
export function criarProtocolo({ guarda = localStorage, agora = Date.now } = {}) {
  let aberto = null;
  try {
    const lido = JSON.parse(guarda.getItem(CHAVE) ?? 'null');
    if (lido && Number.isInteger(lido.passo) && lido.passo >= 0 && lido.passo < PASSOS.length) aberto = lido;
  } catch { /* guardado estragado: começa do zero */ }

  const salvar = () => { if (aberto) guarda.setItem(CHAVE, JSON.stringify(aberto)); else guarda.removeItem(CHAVE); };
  const onde = () => (aberto
    ? { aberto: true, carro: aberto.carro, passo: aberto.passo + 1, de: PASSOS.length, agora: PASSOS[aberto.passo], depois: PASSOS[aberto.passo + 1] ?? 'fim' }
    : { aberto: false });

  return {
    onde,
    comecar(carro, trocar = false) {
      if (aberto && !trocar) return { ...onde(), aviso: 'Já tem um carro aberto. Pergunte se é para trocar.' };
      aberto = { carro: String(carro ?? '').slice(0, 60), passo: 0, desde: agora() };
      salvar();
      return onde();
    },
    feito() {
      if (!aberto) return onde();
      if (aberto.passo === PASSOS.length - 1) {
        const minutos = Math.round((agora() - aberto.desde) / 60000);
        const { carro } = aberto;
        aberto = null;
        salvar();
        return { aberto: false, terminou: carro, minutos, lembrar: 'Pergunte qual foi a causa e anote o caso.' };
      }
      aberto.passo++;
      salvar();
      return onde();
    },
    voltar() {
      if (aberto && aberto.passo > 0) { aberto.passo--; salvar(); }
      return onde();
    },
    cancelar() { aberto = null; salvar(); return onde(); },
  };
}
