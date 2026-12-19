-- v17: material complementario en los envíos (portada, imágenes sueltas, videos y enlaces) y límite de extensión.
-- Pegalo en Supabase → SQL Editor → Run. Se puede volver a correr.
alter table public.submissions add column if not exists material jsonb;

-- el bucket de envíos admite también imágenes (portada e imágenes sueltas)
update storage.buckets set
  allowed_mime_types = array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/jpeg','image/png','image/webp'],
  file_size_limit = 6291456
where id = 'envios';

-- submit_piece: guarda también "material" (jsonb). Se redefine entera con el mismo cuerpo que schema.sql más ese campo.
create or replace function public.submit_piece(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_track text; v_id uuid; chars text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; suf text := ''; i int;
  v_nivel int := coalesce((p ->> 'nivel')::int, 1);
  v_modo text := coalesce(p ->> 'modo', 'nombre');
  v_mat jsonb := case when jsonb_typeof(p -> 'material') = 'object' then p -> 'material' else null end;
begin
  if coalesce(length(p ->> 'titulo'), 0) not between 8 and 200 then raise exception 'titulo invalido'; end if;
  if coalesce(length(p ->> 'resumen'), 0) not between 40 and 3000 then raise exception 'resumen invalido'; end if;
  if coalesce(p ->> 'tipo', '') = '' then raise exception 'tipo invalido'; end if;
  if (p ->> 'email') !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' or length(p ->> 'email') > 200 then raise exception 'email invalido'; end if;
  if coalesce(p ->> 'enlace', '') = '' and coalesce(p ->> 'archivo', '') = '' then raise exception 'falta el texto'; end if;
  if v_nivel not between 1 and 3 then raise exception 'sello invalido'; end if;
  if v_modo not in ('nombre', 'anonimo') then raise exception 'modo invalido'; end if;
  if v_mat is not null and length(v_mat::text) > 8000 then raise exception 'material demasiado largo'; end if;
  if (select count(*) from submissions where created_at > now() - interval '1 hour') >= 30 then raise exception 'demasiados envios, proba en un rato'; end if;
  if (select count(*) from submissions x join submission_authors y on y.submission_id = x.id
      where y.email = lower(p ->> 'email') and x.created_at > now() - interval '1 day') >= 5 then raise exception 'demasiados envios de este mail'; end if;
  loop
    suf := '';
    for i in 1..4 loop suf := suf || substr(chars, 1 + floor(random() * length(chars))::int, 1); end loop;
    v_track := 'JR-' || to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYMMDD') || '-' || suf;
    exit when not exists (select 1 from submissions where track = v_track);
  end loop;
  insert into submissions (track, titulo, tipo, linea, resumen, enlace, archivo, archivo_nombre, nivel, modo, material)
  values (v_track, p ->> 'titulo', p ->> 'tipo', p ->> 'linea', p ->> 'resumen', nullif(p ->> 'enlace', ''),
          nullif(p ->> 'archivo', ''), nullif(p ->> 'archivo_nombre', ''), v_nivel, v_modo, v_mat)
  returning id into v_id;
  insert into submission_authors (submission_id, nombre, email)
  values (v_id, case when v_modo = 'nombre' then nullif(left(p ->> 'nombre', 200), '') end, lower(p ->> 'email'));
  return v_track;
end $$;
grant execute on function public.submit_piece(jsonb) to anon, authenticated;
