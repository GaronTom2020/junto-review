-- Junto Review · v13: carpetas de guardados, nombres de usuario, lecturas, me gusta y resumen semanal
-- Se corre DESPUÉS de schema.sql (y de avisos.sql si querés el resumen por mail). Se puede volver a correr sin romper nada.

-- ---------- Carpetas para las notas guardadas ----------
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 40),
  created_at timestamptz not null default now(),
  unique (user_id, nombre)
);
alter table public.folders enable row level security;
drop policy if exists folders_own on public.folders;
create policy folders_own on public.folders for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table public.favorites add column if not exists folder_id uuid references public.folders (id) on delete set null;
drop policy if exists fav_own on public.favorites;
create policy fav_own on public.favorites for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and (folder_id is null or exists (select 1 from public.folders f where f.id = folder_id and f.user_id = auth.uid())));

-- ---------- Nombres de usuario (públicos solo en los rankings; el mail nunca sale) ----------
create table if not exists public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_username_key on public.profiles (lower(username));
alter table public.profiles enable row level security;
drop policy if exists profiles_own on public.profiles;
create policy profiles_own on public.profiles for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.username_available(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_name ~ '^[A-Za-z0-9_]{3,20}$' and not exists (select 1 from public.profiles where lower(username) = lower(p_name) and user_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid));
$$;
grant execute on function public.username_available(text) to anon, authenticated;

-- ---------- Lecturas de cuentas (para el ranking y para no repetirte lo que ya leíste) ----------
create table if not exists public.note_reads (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  note_id text not null references public.notes (id) on delete cascade,
  completed boolean not null default false,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (user_id, note_id)
);
alter table public.note_reads enable row level security;
drop policy if exists reads_own on public.note_reads;
create policy reads_own on public.note_reads for select to authenticated using (user_id = auth.uid());
-- sin política de escritura: solo se escribe por record_read, que valida el tiempo transcurrido

-- Marca una nota como leída. Cuenta como completa solo si pasó al menos el 35 % del tiempo de lectura estimado
-- desde que se abrió (tope 10 min): así no se puede inflar el ranking llamando a la API sin leer.
create or replace function public.record_read(p_note text, p_completed boolean default false) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_min int; v_done boolean;
begin
  if auth.uid() is null then return false; end if;
  select n.min into v_min from notes n where n.id = p_note and n.publicada;
  if not found then return false; end if;
  insert into note_reads (user_id, note_id) values (auth.uid(), p_note) on conflict (user_id, note_id) do nothing;
  update note_reads set last_at = now(),
    completed = completed or (p_completed and now() - first_at >= make_interval(secs => least(greatest(v_min, 1) * 60 * 0.35, 600)))
  where user_id = auth.uid() and note_id = p_note
  returning completed into v_done;
  return coalesce(v_done, false);
end $$;
grant execute on function public.record_read(text, boolean) to authenticated;

-- ---------- Visitas (cualquiera, sin cuenta: un identificador al azar guardado en el aparato) ----------
create table if not exists public.note_views (
  note_id text not null references public.notes (id) on delete cascade,
  viewer text not null check (char_length(viewer) between 8 and 64),
  day date not null default current_date,
  primary key (note_id, viewer, day)
);
alter table public.note_views enable row level security;   -- cerrada: solo record_view escribe y note_stats lee

create or replace function public.record_view(p_note text, p_viewer text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(char_length(p_viewer), 0) not between 8 and 64 then return; end if;
  if not exists (select 1 from notes where id = p_note and publicada) then return; end if;
  -- freno global: más de 200.000 registros en un día no se anotan
  if (select count(*) from note_views where day = current_date) > 200000 then return; end if;
  insert into note_views (note_id, viewer) values (p_note, p_viewer) on conflict do nothing;
end $$;
grant execute on function public.record_view(text, text) to anon, authenticated;

-- ---------- Me gusta (requieren cuenta: uno por persona y nota) ----------
create table if not exists public.note_likes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  note_id text not null references public.notes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, note_id)
);
alter table public.note_likes enable row level security;
drop policy if exists likes_own on public.note_likes;
create policy likes_own on public.note_likes for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.notes n where n.id = note_id and n.publicada));

-- ---------- Números públicos por nota (para ordenar por lo más leído / lo más querido) ----------
create or replace function public.note_stats() returns table (note_id text, lectores bigint, likes bigint)
language sql stable security definer set search_path = public as $$
  select n.id,
         (select count(distinct v.viewer) from note_views v where v.note_id = n.id),
         (select count(*) from note_likes l where l.note_id = n.id)
  from notes n where n.publicada;
$$;
grant execute on function public.note_stats() to anon, authenticated;

-- ---------- Resumen para el equipo ----------
-- Devuelve el texto del resumen de los últimos p_days días. Interno: lo usan digest() y send_digest().
create or replace function public.digest_text(p_days int default 7) returns text
language plpgsql stable security definer set search_path = public as $$
declare t text := ''; r record; since date := current_date - greatest(p_days, 1); k int;
begin
  t := 'Resumen de Junto · últimos ' || greatest(p_days, 1) || ' días' || E'\n\n';

  t := t || 'Lectores con más notas leídas (completas)' || E'\n';
  k := 0;
  for r in select p.username, count(*) c from note_reads x join profiles p on p.user_id = x.user_id
           where x.completed and x.last_at::date >= since group by p.username order by c desc, p.username limit 3 loop
    k := k + 1; t := t || '  ' || k || '. @' || r.username || ' · ' || r.c || case when r.c = 1 then ' nota' else ' notas' end || E'\n';
  end loop;
  if k = 0 then t := t || '  (todavía no hay lecturas con cuenta)' || E'\n'; end if;

  t := t || E'\nLectores con más minutos leídos (minutos estimados de las notas completas)' || E'\n';
  k := 0;
  for r in select p.username, sum(n.min) m from note_reads x join profiles p on p.user_id = x.user_id join notes n on n.id = x.note_id
           where x.completed and x.last_at::date >= since group by p.username order by m desc, p.username limit 3 loop
    k := k + 1; t := t || '  ' || k || '. @' || r.username || ' · ' || r.m || ' min' || E'\n';
  end loop;
  if k = 0 then t := t || '  (sin datos)' || E'\n'; end if;

  t := t || E'\nColaboradores con más notas publicadas (en total)' || E'\n';
  k := 0;
  for r in select autor, count(*) c from notes where publicada and autor is not null group by autor order by c desc, autor limit 3 loop
    k := k + 1; t := t || '  ' || k || '. ' || r.autor || ' · ' || r.c || case when r.c = 1 then ' nota' else ' notas' end || E'\n';
  end loop;
  if k = 0 then t := t || '  (sin notas con firma)' || E'\n'; end if;

  t := t || E'\nColaboradores más leídos en el período (lectores distintos)' || E'\n';
  k := 0;
  for r in select n.autor, count(distinct v.viewer) c from note_views v join notes n on n.id = v.note_id
           where n.autor is not null and v.day >= since group by n.autor order by c desc, n.autor limit 3 loop
    k := k + 1; t := t || '  ' || k || '. ' || r.autor || ' · ' || r.c || case when r.c = 1 then ' lector' else ' lectores' end || E'\n';
  end loop;
  if k = 0 then t := t || '  (sin visitas)' || E'\n'; end if;

  t := t || E'\nNotas más leídas del período' || E'\n';
  k := 0;
  for r in select n.titulo, count(distinct v.viewer) c, (select count(*) from note_likes l where l.note_id = n.id) lk
           from note_views v join notes n on n.id = v.note_id where v.day >= since group by n.id, n.titulo order by c desc, n.titulo limit 5 loop
    k := k + 1; t := t || '  ' || k || '. ' || r.titulo || ' · ' || r.c || ' lectores · ' || r.lk || ' me gusta' || E'\n';
  end loop;
  if k = 0 then t := t || '  (sin visitas)' || E'\n'; end if;
  return t;
end $$;
revoke all on function public.digest_text(int) from public, anon, authenticated;

create or replace function public.digest(p_days int default 7) returns text
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'solo el equipo'; end if;
  return public.digest_text(p_days);
end $$;
grant execute on function public.digest(int) to authenticated;

-- Cantidades por nota para el panel (solo equipo)
create or replace function public.admin_note_stats() returns table (note_id text, titulo text, lectores bigint, visitas bigint, completas bigint, likes bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'solo el equipo'; end if;
  return query select n.id, n.titulo,
    (select count(distinct v.viewer) from note_views v where v.note_id = n.id),
    (select count(*) from note_views v where v.note_id = n.id),
    (select count(*) from note_reads r where r.note_id = n.id and r.completed),
    (select count(*) from note_likes l where l.note_id = n.id)
  from notes n where n.publicada order by 3 desc, n.titulo;
end $$;
grant execute on function public.admin_note_stats() to authenticated;

-- Manda el resumen al mail de avisos del equipo (necesita avisos.sql corrido y el ajuste 'aviso_a')
create or replace function public.send_digest(p_days int default 7) returns boolean
language plpgsql security definer set search_path = public as $$
declare dest text;
begin
  if not public.is_admin() then raise exception 'solo el equipo'; end if;
  select value into dest from public.settings where key = 'aviso_a';
  if coalesce(dest, '') = '' then return false; end if;
  return public.send_mail(dest, 'Junto · Resumen de lecturas', public.digest_text(p_days));
end $$;
grant execute on function public.send_digest(int) to authenticated;

create or replace function public.send_digest_cron() returns void
language plpgsql security definer set search_path = public as $$
declare dest text;
begin
  select value into dest from public.settings where key = 'aviso_a';
  if coalesce(dest, '') <> '' then perform public.send_mail(dest, 'Junto · Resumen semanal de lecturas', public.digest_text(7)); end if;
end $$;
revoke all on function public.send_digest_cron() from public, anon, authenticated;

-- Envío automático cada lunes (12:00 UTC = 9:00 en Argentina). Si pg_cron no está habilitado, se saltea:
-- activalo en Supabase → Database → Extensions → pg_cron, y volvé a correr este archivo.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule('junto-resumen-semanal') where exists (select 1 from cron.job where jobname = 'junto-resumen-semanal');
  perform cron.schedule('junto-resumen-semanal', '0 12 * * 1', 'select public.send_digest_cron()');
exception when others then
  raise notice 'pg_cron no disponible: el resumen semanal no se programó (el botón del panel sigue funcionando).';
end $$;
