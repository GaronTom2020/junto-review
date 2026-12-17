-- Junto Review · mails desde el sistema (opcional, se corre DESPUÉS de schema.sql)
-- 1) Aviso al equipo cuando llega un envío nuevo.  2) Mails que el equipo manda desde el panel.
-- Los mails salen de la casilla del club a través de un Google Apps Script (supabase/apps-script.gs): gratis, sin SMTP.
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

-- Entrega un mail al Apps Script. Devuelve false si todavía no está configurado.
create or replace function public.send_mail(p_to text, p_subject text, p_body text) returns boolean
language plpgsql security definer set search_path = public as $$
declare u text; s text;
begin
  select value into u from public.settings where key = 'mail_url';
  select value into s from public.settings where key = 'mail_secret';
  if coalesce(u, '') = '' or coalesce(s, '') = '' then return false; end if;
  perform net.http_post(url := u,
    body := jsonb_build_object('secret', s, 'to', p_to, 'subject', p_subject, 'body', p_body),
    headers := '{"Content-Type": "application/json"}'::jsonb);
  return true;
exception when others then return false;
end $$;
revoke all on function public.send_mail(text, text, text) from public, anon, authenticated;

-- Mails que manda el equipo desde el panel: se registran y se entregan
create or replace function public.outbox_send() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.estado := case when public.send_mail(new.para, new.asunto, new.cuerpo) then 'entregado' else 'sin_configurar' end;
  return new;
end $$;
drop trigger if exists outbox_send on public.outbox;
create trigger outbox_send before insert on public.outbox for each row execute function public.outbox_send();

-- Aviso de envío nuevo. No incluye nombre ni mail del autor: solo datos de la pieza y el enlace al panel.
create or replace function public.notify_submission() returns trigger
language plpgsql security definer set search_path = public as $$
declare dest text; site text;
begin
  select value into dest from public.settings where key = 'aviso_a';
  select value into site from public.settings where key = 'sitio';
  if coalesce(dest, '') <> '' then
    perform public.send_mail(dest,
      'Junto · Nueva pieza ' || new.track || ' · ' || (array['Abierto', 'Editado', 'Arbitrado'])[new.nivel],
      'Llegó una pieza nueva.' || E'\n\n' ||
      'Seguimiento: ' || new.track || E'\n' || 'Título: ' || new.titulo || E'\n' ||
      'Tipo: ' || new.tipo || E'\n' || 'Sello pedido: ' || (array['Abierto', 'Editado', 'Arbitrado'])[new.nivel] || E'\n' ||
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

