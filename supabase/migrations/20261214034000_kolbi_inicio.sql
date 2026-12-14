-- Kolbi: área própria e fechada. Só a função kolbi-ia (conexão direta) entra aqui; a API pública não enxerga.
create schema if not exists kolbi;
revoke all on schema kolbi from public, anon, authenticated;

-- Um aparelho só fala com a IA depois de aprovado. O segredo fica no aparelho; aqui só o resumo (hash).
create table kolbi.aparelhos (
  id uuid primary key default gen_random_uuid(),
  segredo_hash text not null unique check (segredo_hash ~ '^[0-9a-f]{64}$'),
  nome text not null default '' check (length(nome) <= 60),
  codigo text not null check (codigo ~ '^[0-9]{6}$'),
  criado_em timestamptz not null default now(),
  aprovado_em timestamptz,
  revogado_em timestamptz,
  visto_em timestamptz
);

-- Convite de uso único: abre o Kolbi já aprovado, sem digitar código.
create table kolbi.convites (
  hash text primary key check (hash ~ '^[0-9a-f]{64}$'),
  criado_em timestamptz not null default now(),
  vence_em timestamptz not null,
  usado_em timestamptz,
  aparelho uuid references kolbi.aparelhos(id)
);

-- O que o dono ensinou. O id nasce no aparelho: mandar duas vezes não duplica. Apagar só marca.
create table kolbi.memoria (
  id uuid primary key,
  tipo text not null check (tipo in ('dado', 'caso', 'licao', 'pessoa')),
  carro text not null default '' check (length(carro) <= 60),
  ano integer check (ano between 1950 and 2100),
  assunto text not null default '' check (length(assunto) <= 120),
  texto text not null check (length(texto) between 1 and 1500),
  criado_em timestamptz not null,
  mudou_em timestamptz not null,
  apagado boolean not null default false,
  aparelho uuid references kolbi.aparelhos(id),
  recebido_em timestamptz not null default now()
);
create index memoria_recebido_em on kolbi.memoria (recebido_em);

-- Teto diário de passes da IA.
create table kolbi.uso (
  dia date not null,
  aparelho uuid not null references kolbi.aparelhos(id),
  passes integer not null default 0,
  primary key (dia, aparelho)
);

alter table kolbi.aparelhos enable row level security;
alter table kolbi.convites enable row level security;
alter table kolbi.memoria enable row level security;
alter table kolbi.uso enable row level security;
revoke all on all tables in schema kolbi from public, anon, authenticated;
