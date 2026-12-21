-- v18: marca RDA (Recomendaciones declinadas por el autor).
-- La pone el equipo en la nota cuando el autor decidió no aplicar alguna sugerencia del informe de revisión.
-- Se corre una vez en el SQL Editor de Supabase. Es seguro volver a correrlo.
alter table public.notes add column if not exists rda boolean not null default false;
