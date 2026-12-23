-- ─────────────────────────────────────────────────────────────
-- LOCA MVP — migración 0015: registro de corridas de los crons (Vercel Schedules)
-- Ejecutar en: Supabase Dashboard → SQL Editor → New query
--
-- Cada corrida de /api/cron/publish-scheduled y /api/cron/meta/refresh-tokens
-- deja una fila con su resultado. El backoffice (/admin/auto-publish) la usa
-- para mostrar la última corrida, detectar si el cron dejó de correr (tope
-- mensual de Vercel o schedule caído) y contar el consumo del mes.
--
-- Escribe solo el servidor (service role). Leen solo los admins.
-- Tabla sin crear ⇒ los crons siguen funcionando; solo falta el registro.
-- ─────────────────────────────────────────────────────────────

create table public.cron_runs (
  id bigserial primary key,
  job text not null,                       -- 'publish-scheduled' | 'meta-refresh-tokens'
  trigger text not null default 'schedule' -- 'schedule' (Vercel) | 'admin_dry' (simulación desde el admin)
    check (trigger in ('schedule', 'admin_dry')),
  started_at timestamptz not null,
  finished_at timestamptz not null default now(),
  duration_ms integer not null default 0,
  ok boolean not null default true,
  summary jsonb,                           -- resumen de la corrida (candidatas, publicadas, fallidas…)
  error text
);

create index cron_runs_job_started_idx on public.cron_runs (job, started_at desc);
create index cron_runs_started_idx on public.cron_runs (started_at desc);

alter table public.cron_runs enable row level security;

create policy cron_runs_admin_read on public.cron_runs
  for select using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

-- Limpieza: no hace falta borrar; a razón de ~3.000 filas por mes es irrelevante.
