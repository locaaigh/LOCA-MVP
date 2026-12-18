-- ─────────────────────────────────────────────────────────────
-- LOCA MVP — migración 0014: política de texto sobre las imágenes
-- Ejecutar en: Supabase Dashboard → SQL Editor → New query
--
-- Decide, por propósito de la pieza, si la imagen lleva un titular compuesto
-- por código (overlay) o sale sin texto. Los defaults viven en código
-- (src/lib/ai/image/text-policy.ts); acá solo las EXCEPCIONES que el admin
-- edita desde /admin/text-policy sin redeploy.
--
-- Modos:
--   always       → siempre con texto
--   never        → nunca con texto
--   by_business  → con texto si el negocio NO tiene fotos de producto
--                  (servicios, profesionales); sin texto si las tiene.
--
-- Tabla vacía o sin crear ⇒ la app usa los defaults, nada se rompe.
-- ─────────────────────────────────────────────────────────────

create table public.image_text_policy (
  purpose text primary key,               -- PiecePurpose (ej: 'venta')
  mode text not null check (mode in ('always', 'never', 'by_business')),
  updated_by uuid references auth.users (id) on delete set null,
  updated_by_email text,
  updated_at timestamptz not null default now()
);

alter table public.image_text_policy enable row level security;

-- La leen solo los agentes (server, service role) y el backoffice. No hay
-- lectura pública: no la necesita el cliente.
create policy image_text_policy_admin_read on public.image_text_policy
  for select using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

-- Escritura solo admins. Las rutas /api/admin escriben con el cliente de la
-- SESIÓN (no el service role), así esta policy es el candado final.
create policy image_text_policy_admin_write on public.image_text_policy
  for all
  using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));
