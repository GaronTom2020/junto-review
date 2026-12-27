-- Junto Review · mails desde el sistema (opcional, se corre DESPUÉS de schema.sql)
-- 1) Aviso al equipo cuando llega un envío nuevo.  2) Mails que el equipo manda desde el panel.
-- Los mails salen desde revista@juntoucema.com.ar por Brevo (supabase/README.md, Parte F).
-- Se puede volver a correr sin romper nada.

create extension if not exists pg_net;

-- Ajustes privados (nadie los puede leer desde el sitio; solo se editan en el SQL Editor)
create table if not exists public.settings (key text primary key, value text not null);
alter table public.settings enable row level security;

-- Registro de mails enviados desde el panel
create table if not exists public.outbox (
  id uuid primary key default gen_random_uuid(),
  para text not null, asunto text not null, cuerpo text not null,
  submission_id uuid references public.submissions (id) on delete set null,
  enviado_por text default (auth.jwt() ->> 'email'),
  estado text not null default 'en_cola',
  created_at timestamptz not null default now()
);
alter table public.outbox enable row level security;
drop policy if exists outbox_admin on public.outbox;
create policy outbox_admin on public.outbox for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Entrega un mail al servicio de envíos. Con brevo_key cargada va directo a Brevo (sale desde revista@);
-- sin ella usa el Apps Script anterior. Devuelve el id del pedido (para saber después qué contestó) o null si no hay nada configurado.
create or replace function public.send_mail_id(p_to text, p_subject text, p_body text) returns bigint
language plpgsql security definer set search_path = public as $$
declare k text; f text; u text; s text;
begin
  select value into k from public.settings where key = 'brevo_key';
  if coalesce(k, '') <> '' then
    select value into f from public.settings where key = 'mail_from';
    return net.http_post(url := 'https://api.brevo.com/v3/smtp/email',
      body := jsonb_build_object(
        'sender', jsonb_build_object('name', 'Junto', 'email', coalesce(nullif(f, ''), 'revista@juntoucema.com.ar')),
        'to', (select jsonb_agg(jsonb_build_object('email', trim(x))) from unnest(string_to_array(p_to, ',')) x where trim(x) <> ''),
        'subject', left(p_subject, 200),
        'textContent', left(p_body, 10000)),
      headers := jsonb_build_object('api-key', k, 'Content-Type', 'application/json'));
  end if;
  select value into u from public.settings where key = 'mail_url';
  select value into s from public.settings where key = 'mail_secret';
  if coalesce(u, '') = '' or coalesce(s, '') = '' then return null; end if;
  return net.http_post(url := u,
    body := jsonb_build_object('secret', s, 'to', p_to, 'subject', p_subject, 'body', p_body),
    headers := '{"Content-Type": "application/json"}'::jsonb);
exception when others then return null;
end $$;
revoke all on function public.send_mail_id(text, text, text) from public, anon, authenticated;

create or replace function public.send_mail(p_to text, p_subject text, p_body text) returns boolean
language sql security definer set search_path = public as $$
  select public.send_mail_id(p_to, p_subject, p_body) is not null;
$$;
revoke all on function public.send_mail(text, text, text) from public, anon, authenticated;

-- Mails que manda el equipo desde el panel: se registran y se entregan al servicio; el estado real se confirma después (outbox_live)
alter table public.outbox add column if not exists request_id bigint;
create or replace function public.outbox_send() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.request_id := public.send_mail_id(new.para, new.asunto, new.cuerpo);
  new.estado := case when new.request_id is null then 'sin_configurar' else 'en_cola' end;
  return new;
end $$;
drop trigger if exists outbox_send on public.outbox;
create trigger outbox_send before insert on public.outbox for each row execute function public.outbox_send();

-- Estado REAL de los mails del panel: mira qué contestó el servicio (Brevo responde 201; el Apps Script, «ok»).
-- pg_net guarda las respuestas unas horas; apenas aparece, el resultado queda anotado en la tabla.
create or replace function public.outbox_live(p_submission uuid default null, p_asunto text default null)
returns table (id uuid, para text, asunto text, submission_id uuid, enviado_por text, estado text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'solo el equipo'; end if;
  update public.outbox o set estado = case when r.status_code = 201 or r.content = 'ok' then 'enviado'
      else 'fallo: ' || left(coalesce(nullif(r.content, ''), r.error_msg, 'sin respuesta'), 80) end
  from net._http_response r
  where r.id = o.request_id and o.estado in ('en_cola', 'entregado');
  update public.outbox o set estado = 'sin_confirmar'
  where o.estado = 'en_cola' and o.created_at < now() - interval '1 day';
  return query select o.id, o.para, o.asunto, o.submission_id, o.enviado_por, o.estado, o.created_at
    from public.outbox o
    where (p_submission is null or o.submission_id = p_submission) and (p_asunto is null or o.asunto = p_asunto)
    order by o.created_at desc;
end $$;
grant execute on function public.outbox_live(uuid, text) to authenticated;

-- Aviso de envío nuevo. No incluye nombre ni mail del autor: solo datos de la pieza y el enlace al panel.
create or replace function public.notify_submission() returns trigger
language plpgsql security definer set search_path = public as $$
declare dest text; site text;
begin
  select value into dest from public.settings where key = 'aviso_a';
  select value into site from public.settings where key = 'sitio';
  if coalesce(dest, '') <> '' then
    perform public.send_mail(dest,
      'Junto · Nueva pieza ' || new.track || ' · ' || (array['Abierto', 'Editado', 'Simple ciego'])[new.nivel],
      'Llegó una pieza nueva.' || E'\n\n' ||
      'Seguimiento: ' || new.track || E'\n' || 'Título: ' || new.titulo || E'\n' ||
      'Tipo: ' || new.tipo || E'\n' || 'Sello pedido: ' || (array['Abierto', 'Editado', 'Simple ciego'])[new.nivel] || E'\n' ||
      'Firma: ' || case when new.modo = 'anonimo' then 'anónima' else 'con nombre' end || E'\n\n' ||
      'Verla en el panel: ' || coalesce(site, '') || '#admin');
  end if;
  return new;
exception when others then return new;   -- un fallo del aviso nunca debe impedir el envío
end $$;
drop trigger if exists submissions_notify on public.submissions;
create trigger submissions_notify after insert on public.submissions for each row execute function public.notify_submission();

-- Mail de confirmación de la suscripción (doble confirmación)
create or replace function public.notify_subscriber() returns trigger
language plpgsql security definer set search_path = public as $$
declare site text;
begin
  if new.confirmado then return new; end if;
  select value into site from public.settings where key = 'sitio';
  perform public.send_mail(new.email, 'Junto · Confirmá tu suscripción',
    'Pediste recibir las novedades de Junto.' || E'\n\n' ||
    'Para confirmar, entrá a este enlace: ' || coalesce(site, '') || '#suscripcion/' || new.token || E'\n\n' ||
    'Si no fuiste vos, ignorá este mail: no te vamos a escribir.' || E'\n\n' ||
    'Círculo de Ciencias Políticas · UCEMA');
  return new;
exception when others then return new;
end $$;
drop trigger if exists subscribers_notify on public.subscribers;
create trigger subscribers_notify after insert or update of created_at on public.subscribers for each row execute function public.notify_subscriber();

