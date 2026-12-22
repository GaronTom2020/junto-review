-- Junto Review · esquema para Supabase (Postgres)
-- Pegalo entero en Supabase → SQL Editor → Run. Se puede volver a correr sin romper nada.
-- Idea de seguridad: todo está cerrado por defecto (RLS). El público solo lee notas publicadas;
-- cualquiera puede ENVIAR una pieza (solo por la función submit_piece) pero nadie puede LEERLAS salvo el equipo.
-- Los datos de contacto de quien envía viven en una tabla aparte, también solo para el equipo.

create extension if not exists pgcrypto;

-- ---------- Equipo ----------
create table if not exists public.admins (email text primary key);
alter table public.admins enable row level security;   -- sin políticas: solo lo lee is_admin()

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------- Números ----------
create table if not exists public.issues (
  vol int not null, n int not null, anio int not null,
  nombre text not null, fecha text, pdf text,
  primary key (vol, n)
);
alter table public.issues enable row level security;

-- ---------- Notas publicadas (lo que ve el público) ----------
create table if not exists public.notes (
  id text primary key,
  linea text not null check (linea in ('Periodismo', 'Académico')),
  nivel int not null check (nivel between 1 and 3),
  titulo text not null,
  tags text[] not null default '{}',
  min int not null default 5,
  autor text,                       -- null = anónima
  resumen text,
  cuerpo text,                      -- párrafos separados por línea en blanco; "## " = intertítulo; "> " = cita destacada
  vol int, numero int,
  publicada boolean not null default false,
  publicada_en timestamptz,
  submission_id uuid,
  created_at timestamptz not null default now(),
  foreign key (vol, numero) references public.issues (vol, n) on update cascade on delete set null
);
alter table public.notes enable row level security;

create or replace function public.notes_stamp() returns trigger language plpgsql as $$
begin
  if new.publicada and new.publicada_en is null then new.publicada_en := now(); end if;
  if not new.publicada then new.publicada_en := null; end if;
  return new;
end $$;
drop trigger if exists notes_stamp on public.notes;
create trigger notes_stamp before insert or update on public.notes for each row execute function public.notes_stamp();

-- ---------- Envíos (solo equipo) ----------
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  track text not null unique,
  titulo text not null, tipo text not null, linea text,
  resumen text not null, enlace text, archivo text, archivo_nombre text,
  nivel int not null check (nivel between 1 and 3),
  modo text not null check (modo in ('nombre', 'anonimo')),
  estado text not null default 'recibido' check (estado in ('recibido', 'en_revision', 'devuelto', 'aceptado', 'publicado', 'archivado')),
  notas_internas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.submissions enable row level security;

-- quién envió: aparte, para que nombre y mail nunca viajen con la pieza
create table if not exists public.submission_authors (
  submission_id uuid primary key references public.submissions (id) on delete cascade,
  nombre text, email text not null
);
alter table public.submission_authors enable row level security;

create or replace function public.touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists submissions_touch on public.submissions;
create trigger submissions_touch before update on public.submissions for each row execute function public.touch();

-- ---------- Favoritos de lectores ----------
create table if not exists public.favorites (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  note_id text not null references public.notes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, note_id)
);
alter table public.favorites enable row level security;

-- ---------- Políticas ----------
drop policy if exists notes_read on public.notes;
create policy notes_read on public.notes for select to anon, authenticated using (publicada);
drop policy if exists notes_admin on public.notes;
create policy notes_admin on public.notes for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists issues_read on public.issues;
create policy issues_read on public.issues for select to anon, authenticated using (true);
drop policy if exists issues_admin on public.issues;
create policy issues_admin on public.issues for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists subs_admin on public.submissions;
create policy subs_admin on public.submissions for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists authors_admin on public.submission_authors;
create policy authors_admin on public.submission_authors for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists fav_own on public.favorites;
create policy fav_own on public.favorites for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Enviar una pieza (lo único que puede hacer el público sobre los envíos) ----------
create or replace function public.submit_piece(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_track text; v_id uuid; chars text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; suf text := ''; i int;
  v_nivel int := coalesce((p ->> 'nivel')::int, 1);
  v_modo text := coalesce(p ->> 'modo', 'nombre');
begin
  if coalesce(length(p ->> 'titulo'), 0) not between 8 and 200 then raise exception 'titulo invalido'; end if;
  if coalesce(length(p ->> 'resumen'), 0) not between 40 and 1000 then raise exception 'resumen invalido'; end if;
  if coalesce(p ->> 'tipo', '') = '' then raise exception 'tipo invalido'; end if;
  if (p ->> 'email') !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' or length(p ->> 'email') > 200 then raise exception 'email invalido'; end if;
  if coalesce(p ->> 'enlace', '') = '' and coalesce(p ->> 'archivo', '') = '' then raise exception 'falta el texto'; end if;
  if v_nivel not between 1 and 3 then raise exception 'sello invalido'; end if;
  if v_modo not in ('nombre', 'anonimo') then raise exception 'modo invalido'; end if;
  -- freno al abuso: tope global por hora y tope por mail por día
  if (select count(*) from submissions where created_at > now() - interval '1 hour') >= 30 then raise exception 'demasiados envios, proba en un rato'; end if;
  if (select count(*) from submissions x join submission_authors y on y.submission_id = x.id
      where y.email = lower(p ->> 'email') and x.created_at > now() - interval '1 day') >= 5 then raise exception 'demasiados envios de este mail'; end if;
  loop
    suf := '';
    for i in 1..4 loop suf := suf || substr(chars, 1 + floor(random() * length(chars))::int, 1); end loop;
    v_track := 'JR-' || to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYMMDD') || '-' || suf;
    exit when not exists (select 1 from submissions where track = v_track);
  end loop;
  insert into submissions (track, titulo, tipo, linea, resumen, enlace, archivo, archivo_nombre, nivel, modo)
  values (v_track, p ->> 'titulo', p ->> 'tipo', p ->> 'linea', p ->> 'resumen', nullif(p ->> 'enlace', ''),
          nullif(p ->> 'archivo', ''), nullif(p ->> 'archivo_nombre', ''), v_nivel, v_modo)
  returning id into v_id;
  insert into submission_authors (submission_id, nombre, email)
  values (v_id, case when v_modo = 'nombre' then nullif(left(p ->> 'nombre', 200), '') end, lower(p ->> 'email'));
  return v_track;
end $$;
grant execute on function public.submit_piece(jsonb) to anon, authenticated;

-- ---------- Consultar el estado (número de seguimiento + mail) ----------
create or replace function public.track_status(p_track text, p_email text)
returns table (estado text, titulo text, actualizado timestamptz)
language sql stable security definer set search_path = public as $$
  select s.estado, s.titulo, s.updated_at
  from submissions s join submission_authors a on a.submission_id = s.id
  where s.track = upper(trim(p_track)) and a.email = lower(trim(p_email));
$$;
grant execute on function public.track_status(text, text) to anon, authenticated;

-- ---------- Archivos adjuntos (bucket privado) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('envios', 'envios', false, 5242880,
        array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists envios_subir on storage.objects;
create policy envios_subir on storage.objects for insert to anon, authenticated with check (bucket_id = 'envios');
drop policy if exists envios_leer on storage.objects;
create policy envios_leer on storage.objects for select to authenticated using (bucket_id = 'envios' and public.is_admin());
drop policy if exists envios_borrar on storage.objects;
create policy envios_borrar on storage.objects for delete to authenticated using (bucket_id = 'envios' and public.is_admin());

-- ---------- Suscripciones por mail (sin cuenta) ----------
create table if not exists public.subscribers (
  email text primary key,
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  confirmado boolean not null default false,
  created_at timestamptz not null default now(),
  confirmado_en timestamptz
);
alter table public.subscribers enable row level security;
drop policy if exists subs_admin_all on public.subscribers;
create policy subs_admin_all on public.subscribers for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Anotarse: queda pendiente hasta que la persona confirme desde su mail (doble confirmación).
create or replace function public.subscribe(p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(coalesce(p_email, '')));
begin
  if e !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' or length(e) > 200 then raise exception 'email invalido'; end if;
  if (select count(*) from subscribers where created_at > now() - interval '1 hour') >= 60 then raise exception 'demasiados pedidos, proba en un rato'; end if;
  insert into subscribers (email) values (e)
  on conflict (email) do update set created_at = now()
    where not subscribers.confirmado and subscribers.created_at < now() - interval '10 minutes';
end $$;
grant execute on function public.subscribe(text) to anon, authenticated;

create or replace function public.confirm_subscription(p_token text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update subscribers set confirmado = true, confirmado_en = coalesce(confirmado_en, now()) where token = p_token;
  return found;
end $$;
grant execute on function public.confirm_subscription(text) to anon, authenticated;

create or replace function public.unsubscribe(p_token text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from subscribers where token = p_token;
  return found;
end $$;
grant execute on function public.unsubscribe(text) to anon, authenticated;
-- ---------- Imágenes de las notas y orden en el sitio (v7) ----------
-- Se puede correr varias veces sin problema.
alter table public.notes add column if not exists portada_img text;   -- imagen de portada de la nota (URL https)
alter table public.notes add column if not exists orden int;          -- orden en el sitio: menor = antes; el primero es la nota de tapa

-- Bucket público para imágenes (el sitio las achica antes de subir; tope de 2 MB por si acaso)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('imagenes', 'imagenes', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists img_subir on storage.objects;
create policy img_subir on storage.objects for insert to authenticated with check (bucket_id = 'imagenes' and public.is_admin());
drop policy if exists img_borrar on storage.objects;
create policy img_borrar on storage.objects for delete to authenticated using (bucket_id = 'imagenes' and public.is_admin());
-- ---------- Ajustes del sitio: modo de muestra (v9) ----------
-- Se puede correr varias veces sin problema.
create table if not exists public.site_settings (
  key text primary key,
  value text not null
);
alter table public.site_settings enable row level security;
drop policy if exists settings_read on public.site_settings;
create policy settings_read on public.site_settings for select to anon, authenticated using (true);
drop policy if exists settings_admin on public.site_settings;
create policy settings_admin on public.site_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
-- 'on' = se ven notas de ejemplo (si no hay publicadas) y los placeholders entre corchetes; 'off' = el sitio muestra solo lo publicado
insert into public.site_settings (key, value) values ('muestra', 'on') on conflict (key) do nothing;

-- v18: marca RDA (Recomendaciones declinadas por el autor); ver supabase/v18-rda.sql
alter table public.notes add column if not exists rda boolean not null default false;
