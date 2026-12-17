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
