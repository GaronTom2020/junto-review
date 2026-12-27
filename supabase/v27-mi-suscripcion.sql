-- Junto · v27: ver y cambiar la suscripción desde «Cuenta» (pestaña Novedades).
-- Correr una vez en Supabase → SQL Editor. Solo actúa sobre el mail verificado de quien ingresó.

create or replace function public.my_subscription() returns text
language sql security definer stable set search_path = public as $$
  select case when s.confirmado then 'activa' when s.email is not null then 'pendiente' else 'no' end
  from auth.users u left join public.subscribers s on s.email = lower(u.email)
  where u.id = auth.uid() and u.email_confirmed_at is not null
$$;

-- Con la cuenta el mail ya está verificado: no hace falta el mail de confirmación.
create or replace function public.set_my_subscription(p_on boolean) returns text
language plpgsql security definer set search_path = public as $$
declare e text;
begin
  select lower(email) into e from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if e is null then raise exception 'sin sesion'; end if;
  if p_on then
    insert into subscribers (email, confirmado, confirmado_en) values (e, true, now())
    on conflict (email) do update set confirmado = true, confirmado_en = coalesce(subscribers.confirmado_en, now());
    return 'activa';
  end if;
  delete from subscribers where email = e;
  return 'no';
end $$;

revoke all on function public.my_subscription() from public, anon;
revoke all on function public.set_my_subscription(boolean) from public, anon;
grant execute on function public.my_subscription() to authenticated;
grant execute on function public.set_my_subscription(boolean) to authenticated;
