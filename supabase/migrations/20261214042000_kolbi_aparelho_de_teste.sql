-- Aparelho de teste tem memória separada: o que um teste anota nunca chega ao Kolbi do dono.
alter table kolbi.aparelhos add column teste boolean not null default false;
alter table kolbi.convites add column teste boolean not null default false;
