-- Consultas de uso frecuente para el SQL Editor de Supabase (Junto Review).
-- Se corren una por una: seleccioná el bloque y apretá Run. No cambian el esquema.
-- Las marcadas [ESCRIBE] modifican datos: leelas antes de correrlas.
-- El SQL Editor corre como postgres, por eso ve todo (salta las reglas RLS).

-- 1. Envíos pendientes de atención -----------------------------------------
select track, titulo, linea, nivel, estado, created_at
from public.submissions
where estado in ('recibido', 'en_revision', 'devuelto')
order by created_at;

-- 2. Envíos por estado -----------------------------------------------------
select estado, count(*) from public.submissions group by 1 order by 2 desc;

-- 3. [ESCRIBE] Dar permisos al equipo (cambiá el mail) ---------------------
insert into public.admins (email) values ('mail@gmail.com') on conflict do nothing;

-- 4. [ESCRIBE] Sacar a alguien del equipo (cambiá el mail) -----------------
delete from public.admins where lower(email) = lower('mail@gmail.com');

-- 5. Quién es admin hoy ----------------------------------------------------
select email from public.admins order by email;

-- 6. Notas publicadas y borradores, por número -----------------------------
select vol, numero, publicada, count(*) as notas
from public.notes
group by 1, 2, 3
order by vol nulls last, numero nulls last, publicada desc;

-- 7. Suscriptores confirmados y sin confirmar ------------------------------
select confirmado, count(*) from public.subscribers group by 1;

-- 8. Más leídas y más queridas (contadores cacheados) ----------------------
select n.titulo, c.lectores, c.likes
from public.note_counts c
join public.notes n on n.id = c.note_id
where n.publicada
order by c.lectores desc, c.likes desc
limit 20;

-- 9. Métricas completas por nota (lo mismo que la pestaña Métricas) --------
-- No se usa admin_note_stats(): exige sesión de admin y acá no la hay.
select n.id, n.titulo,
  (select count(distinct v.viewer) from public.note_views v where v.note_id = n.id) as lectores,
  (select count(*) from public.note_views v where v.note_id = n.id) as visitas,
  (select count(*) from public.note_reads r where r.note_id = n.id and r.completed) as completas,
  (select count(*) from public.note_likes l where l.note_id = n.id) as likes
from public.notes n
where n.publicada
order by lectores desc, n.titulo;

-- 10. Visitas por día (se guardan 30 días) ---------------------------------
select day, n from public.view_day order by day desc limit 30;

-- 11. Cola de mails (últimos 50) -------------------------------------------
select created_at, para, asunto, estado, enviado_por
from public.outbox
order by created_at desc
limit 50;

-- 12. Ver el resumen semanal sin mandarlo ----------------------------------
select public.digest_text(7);

-- 13. [ESCRIBE] Limpieza manual de datos viejos ----------------------------
select public.purge_old();

-- 14. Auditoría de seguridad: todas las tablas tienen que dar true ---------
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by rowsecurity, tablename;

-- 15. Políticas de acceso vigentes -----------------------------------------
select tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- 16. Tareas programadas (pg_cron): debería haber resumen semanal y limpieza
select jobname, schedule, active from cron.job order by jobname;

-- 17. Últimas ejecuciones de esas tareas -----------------------------------
select j.jobname, d.status, d.start_time, left(d.return_message, 120) as mensaje
from cron.job_run_details d
join cron.job j using (jobid)
order by d.start_time desc
limit 20;
