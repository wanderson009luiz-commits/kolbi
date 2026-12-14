-- O aprendiz guarda mais que lições: agenda do dia, jeito do dono, humor, diário e o que estudou na internet.
alter table kolbi.memoria drop constraint memoria_tipo_check;
alter table kolbi.memoria add constraint memoria_tipo_check
  check (tipo in ('dado', 'caso', 'licao', 'pessoa', 'tarefa', 'jeito', 'humor', 'diario', 'pesquisa'));
alter table kolbi.memoria add column dia date;
alter table kolbi.memoria add column feito boolean not null default false;
