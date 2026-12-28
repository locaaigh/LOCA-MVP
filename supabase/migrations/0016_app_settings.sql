-- ─────────────────────────────────────────────────────────────
-- LOCA MVP — migración 0016: settings de la app editables desde el backoffice
-- Ejecutar en: Supabase Dashboard → SQL Editor → New query
--
-- Tabla genérica clave → valor (jsonb) para configuración que los admins
-- cambian sin redeploy. Los defaults viven en código; acá solo las
-- EXCEPCIONES. Primer uso: "carousel" (carruseles encendidos, slides por
-- defecto y máximo) — ver src/lib/ai/carousel-settings.ts.
--
-- Tabla vacía o sin crear ⇒ la app usa los defaults, nada se rompe.
-- ─────────────────────────────────────────────────────────────

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_by_email text,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;

-- Lee el servidor (service role) y el backoffice. Sin lectura pública.
create policy app_settings_admin_read on public.app_settings
  for select using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

-- Escritura solo admins. Las rutas /api/admin escriben con el cliente de la
-- SESIÓN (no el service role), así esta policy es el candado final.
create policy app_settings_admin_write on public.app_settings
  for all
  using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));
