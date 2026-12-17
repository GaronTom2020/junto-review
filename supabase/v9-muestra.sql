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
