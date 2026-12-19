-- v16: eficiencia. Menos lecturas, menos escrituras y menos almacenamiento.
-- Se corre una vez en el SQL Editor de Supabase (después de v13-metricas.sql). Se puede volver a correr sin problema.
--
--  · Índices para lo que más se consulta.
--  · Contadores por nota (note_counts): note_stats() deja de contar fila por fila cada vez que alguien abre el sitio.
--  · record_view() deja de contar todas las visitas del día en cada visita (usaba un count(*) sobre toda la tabla).
--  · Limpieza programada: se borran las visitas de más de 120 días (los contadores se conservan), el registro de pedidos
--    de mail de más de 2 días y los mails del panel de más de 180 días.

-- ---------- 1. Índices ----------
create index if not exists notes_publicadas_orden on public.notes (orden nulls last, publicada_en desc) where publicada;
create index if not exists note_views_nota_viewer on public.note_views (note_id, viewer);
create index if not exists note_views_dia on public.note_views (day);
create index if not exists note_reads_nota on public.note_reads (note_id);
create index if not exists note_likes_nota on public.note_likes (note_id);

-- ---------- 2. Contadores ----------
create table if not exists public.note_counts (
  note_id text primary key references public.notes (id) on delete cascade,
  lectores bigint not null default 0,
  likes bigint not null default 0
);
alter table public.note_counts enable row level security;   -- cerrada: la lee note_stats() y la escriben los disparadores

create table if not exists public.view_day (
  day date primary key,
  n bigint not null default 0
);
alter table public.view_day enable row level security;       -- cerrada

-- Se calculan una vez con lo que ya hay.
insert into public.note_counts (note_id, lectores, likes)
select n.id,
       (select count(distinct v.viewer) from public.note_views v where v.note_id = n.id),
       (select count(*) from public.note_likes l where l.note_id = n.id)
from public.notes n
on conflict (note_id) do update set lectores = excluded.lectores, likes = excluded.likes;

create or replace function public.record_view(p_note text, p_viewer text) returns void
language plpgsql security definer set search_path = public as $$
declare hoy bigint; nuevo boolean;
begin
  if coalesce(char_length(p_viewer), 0) not between 8 and 64 then return; end if;
  if not exists (select 1 from notes where id = p_note and publicada) then return; end if;
  -- freno global: más de 200.000 visitas anotadas en un día no se anotan
  insert into view_day (day, n) values (current_date, 1)
    on conflict (day) do update set n = view_day.n + 1 returning n into hoy;
  if hoy > 200000 then return; end if;
  nuevo := not exists (select 1 from note_views where note_id = p_note and viewer = p_viewer);
  insert into note_views (note_id, viewer) values (p_note, p_viewer) on conflict do nothing;
  if nuevo then
    insert into note_counts (note_id, lectores) values (p_note, 1)
      on conflict (note_id) do update set lectores = note_counts.lectores + 1;
  end if;
end $$;
grant execute on function public.record_view(text, text) to anon, authenticated;

create or replace function public.likes_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into note_counts (note_id, likes) values (new.note_id, 1)
      on conflict (note_id) do update set likes = note_counts.likes + 1;
  elsif tg_op = 'DELETE' then
    update note_counts set likes = greatest(likes - 1, 0) where note_id = old.note_id;
  end if;
  return null;
end $$;
drop trigger if exists note_likes_count on public.note_likes;
create trigger note_likes_count after insert or delete on public.note_likes for each row execute function public.likes_count();

create or replace function public.note_stats() returns table (note_id text, lectores bigint, likes bigint)
language sql stable security definer set search_path = public as $$
  select c.note_id, c.lectores, c.likes
  from note_counts c join notes n on n.id = c.note_id
  where n.publicada;
$$;
grant execute on function public.note_stats() to anon, authenticated;

-- ---------- 3. Limpieza ----------
create or replace function public.purge_old() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from note_views where day < current_date - 120;
  delete from view_day where day < current_date - 30;
  delete from outbox where created_at < now() - interval '180 days';
  begin
    execute 'delete from net._http_response where created < now() - interval ''2 days''';
  exception when others then null;   -- pg_net no instalada: no hay nada que limpiar
  end;
end $$;
revoke all on function public.purge_old() from public, anon, authenticated;

do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule('junto-limpieza') where exists (select 1 from cron.job where jobname = 'junto-limpieza');
  perform cron.schedule('junto-limpieza', '30 4 * * 0', 'select public.purge_old()');
exception when others then
  raise notice 'pg_cron no disponible: la limpieza no se programó. Podés correr select public.purge_old(); a mano de vez en cuando.';
end $$;
