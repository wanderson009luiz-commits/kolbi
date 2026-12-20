-- Fichas de fábrica que o dono mandou o Kolbi aprender: um pacote só, lido apenas pelos aparelhos aprovados dele.
create table kolbi.fichas (
  id boolean primary key default true check (id),
  versao text not null check (versao ~ '^[0-9]{8}-[0-9a-f]{8}$'),
  pacote jsonb not null,
  aparelho uuid references kolbi.aparelhos(id),
  mudou_em timestamptz not null default now()
);
alter table kolbi.fichas enable row level security;
revoke all on kolbi.fichas from public, anon, authenticated;

-- O Kolbi muda o próprio jeito: regras e habilidades que ele testou e adotou, e o que aprendeu tentando.
alter table kolbi.memoria drop constraint memoria_tipo_check;
alter table kolbi.memoria add constraint memoria_tipo_check
  check (tipo in ('dado', 'caso', 'licao', 'pessoa', 'tarefa', 'jeito', 'humor', 'diario', 'pesquisa', 'regra', 'habilidade', 'evolucao'));
