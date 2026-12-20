// Porta do servidor do Kolbi: liga as regras (nucleo.js) ao banco e à internet.
// O schema kolbi é fechado para a API pública; esta função entra por conexão direta.
import postgres from 'npm:postgres@3.4.7';
import { atender, origemAceita } from './nucleo.js';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 2, idle_timeout: 20 });

const LEVA = 2000; // anotações por resposta

const banco = {
  async aparelho(hash: string) {
    const [a] = await sql`
      update kolbi.aparelhos set visto_em = now() where segredo_hash = ${hash}
      returning id, codigo, aprovado_em is not null as aprovado, revogado_em is not null as revogado, teste`;
    return a ?? null;
  },
  async pendentesNaHora() {
    const [{ n }] = await sql`
      select count(*)::int as n from kolbi.aparelhos where aprovado_em is null and criado_em > now() - interval '1 hour'`;
    return n;
  },
  async criarAparelho({ hash, codigo, nome }: { hash: string; codigo: string; nome: string }) {
    const [a] = await sql`
      insert into kolbi.aparelhos (segredo_hash, codigo, nome) values (${hash}, ${codigo}, ${nome})
      returning id, codigo, false as aprovado, false as revogado, teste`;
    return a;
  },
  usarConvite(hash: string, aparelho: string) {
    return sql.begin(async (t) => {
      const usados = await t`
        update kolbi.convites set usado_em = now(), aparelho = ${aparelho}
        where hash = ${hash} and usado_em is null and vence_em > now() returning teste`;
      if (usados.length === 0) return false;
      await t`update kolbi.aparelhos set aprovado_em = now(), teste = ${usados[0].teste} where id = ${aparelho} and revogado_em is null`;
      return true;
    });
  },
  async contarPasse(aparelho: string, teto: number) {
    const linhas = await sql`
      insert into kolbi.uso (dia, aparelho, passes) values ((now() at time zone 'America/Recife')::date, ${aparelho}, 1)
      on conflict (dia, aparelho) do update set passes = kolbi.uso.passes + 1 where kolbi.uso.passes < ${teto}
      returning passes`;
    return linhas.length > 0;
  },
  async contarPesquisa(aparelho: string, teto: number) {
    const linhas = await sql`
      insert into kolbi.uso (dia, aparelho, pesquisas) values ((now() at time zone 'America/Recife')::date, ${aparelho}, 1)
      on conflict (dia, aparelho) do update set pesquisas = kolbi.uso.pesquisas + 1 where kolbi.uso.pesquisas < ${teto}
      returning pesquisas`;
    return linhas.length > 0;
  },
  async versaoDasFichas() {
    const [f] = await sql`select versao from kolbi.fichas`;
    return f?.versao ?? null;
  },
  async fichas() {
    const [f] = await sql`select pacote from kolbi.fichas`;
    return f?.pacote ?? null;
  },
  async guardarFichas(aparelho: string, pacote: { versao: string }) {
    await sql`
      insert into kolbi.fichas (versao, pacote, aparelho) values (${pacote.versao}, ${sql.json(pacote)}, ${aparelho})
      on conflict (id) do update set versao = excluded.versao, pacote = excluded.pacote, aparelho = excluded.aparelho, mudou_em = now()`;
  },
  async sincronizar(aparelho: string, enviar: Record<string, unknown>[], desde: string) {
    for (const m of enviar) {
      await sql`
        insert into kolbi.memoria (id, tipo, carro, ano, assunto, texto, dia, feito, criado_em, mudou_em, apagado, aparelho)
        values (${m.id as string}, ${m.tipo as string}, ${m.carro as string}, ${m.ano as number | null}, ${m.assunto as string}, ${m.texto as string},
          ${m.dia as string | null}, ${m.feito as boolean}, ${m.criado_em as string}, ${m.mudou_em as string}, ${m.apagado as boolean}, ${aparelho})
        on conflict (id) do update set tipo = excluded.tipo, carro = excluded.carro, ano = excluded.ano, assunto = excluded.assunto, texto = excluded.texto,
          dia = excluded.dia, feito = excluded.feito, mudou_em = excluded.mudou_em, apagado = excluded.apagado, recebido_em = now()
        where excluded.mudou_em > kolbi.memoria.mudou_em`;
    }
    // Cinco segundos de folga: o que entrou junto com esta leitura volta na próxima, sem se perder.
    const [{ ate }] = await sql`select now() - interval '5 seconds' as ate`;
    // Aparelho de teste só vê anotação de teste, e o do dono nunca vê essas.
    const linhas = await sql`
      select m.id, m.tipo, m.carro, m.ano, m.assunto, m.texto, to_char(m.dia, 'YYYY-MM-DD') as dia, m.feito, m.criado_em, m.mudou_em, m.apagado, m.recebido_em
      from kolbi.memoria m left join kolbi.aparelhos dono on dono.id = m.aparelho
      where m.recebido_em > ${desde}
        and coalesce(dono.teste, false) = (select teste from kolbi.aparelhos where id = ${aparelho})
      order by m.recebido_em limit ${LEVA}`;
    const memoria = linhas.map(({ recebido_em: _, ...m }) => m);
    return { memoria, ate: linhas.length === LEVA ? linhas[LEVA - 1].recebido_em : ate }; // sobrou: o resto vem na próxima
  },
};

Deno.serve(async (req: Request) => {
  const origem = req.headers.get('origin') ?? '';
  const cabecalhos: Record<string, string> = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origemAceita(origem)) {
    cabecalhos['Access-Control-Allow-Origin'] = origem;
    cabecalhos['Access-Control-Allow-Headers'] = 'content-type, x-kolbi-segredo';
    cabecalhos['Access-Control-Allow-Methods'] = 'POST';
    cabecalhos['Access-Control-Max-Age'] = '86400';
  }
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabecalhos });
  const responder = (status: number, corpo: unknown) => new Response(JSON.stringify(corpo), { status, headers: cabecalhos });
  if (req.method !== 'POST') return responder(405, { erro: 'metodo' });
  try {
    const bruto = await req.text();
    if (bruto.length > 200_000) return responder(413, { erro: 'grande' });
    const pedido = JSON.parse(bruto);
    const { status, corpo } = await atender(pedido && typeof pedido === 'object' ? pedido : {}, req.headers.get('x-kolbi-segredo') ?? '', {
      banco, buscar: fetch, chave: Deno.env.get('KOLBI_GEMINI_API_KEY'),
    });
    return responder(status, corpo);
  } catch (e) {
    if (e instanceof SyntaxError) return responder(400, { erro: 'json' });
    console.error('kolbi-ia', e instanceof Error ? e.message : 'erro');
    return responder(500, { erro: 'servidor' });
  }
});
