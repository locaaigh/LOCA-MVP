// ─────────────────────────────────────────────────────────────
// Settings de la app editables desde el backoffice (tabla `app_settings`,
// migración 0016). Clave → valor jsonb. Los defaults viven en código; acá
// solo se leen las EXCEPCIONES. Sin Supabase, sin tabla o con error → default.
// SOLO server-side (cliente admin, con caché corto por clave).
// ─────────────────────────────────────────────────────────────
import { getSupabaseAdmin, hasSupabaseAdminConfig } from "@/lib/supabase/admin";

export interface AppSettingRow<T> {
  value: T;
  updatedByEmail: string | null;
  updatedAt: string | null;
}

const cache = new Map<string, { at: number; row: AppSettingRow<unknown> | null }>();
// Caché POR INSTANCIA de Vercel: TTL corto para que un cambio del admin se vea
// rápido en las demás instancias.
const TTL_MS = 60_000;

/** Fila cruda del setting (null si no hay override). */
export async function getAppSettingRow<T>(key: string, force = false): Promise<AppSettingRow<T> | null> {
  if (!hasSupabaseAdminConfig()) return null;
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.at < TTL_MS) return hit.row as AppSettingRow<T> | null;
  const { data, error } = await getSupabaseAdmin()
    .from("app_settings")
    .select("value, updated_by_email, updated_at")
    .eq("key", key)
    .maybeSingle();
  if (error) return (hit?.row as AppSettingRow<T> | null) ?? null; // tabla sin crear, etc.
  const row = data
    ? { value: data.value as T, updatedByEmail: (data.updated_by_email as string | null) ?? null, updatedAt: (data.updated_at as string | null) ?? null }
    : null;
  cache.set(key, { at: Date.now(), row });
  return row;
}

/** Valor del setting o `fallback` si no hay override. */
export async function getAppSetting<T>(key: string, fallback: T, force = false): Promise<T> {
  const row = await getAppSettingRow<T>(key, force);
  return row ? row.value : fallback;
}

/** Invalida el caché (lo llaman las rutas de escritura del backoffice). */
export function invalidateAppSettingsCache(key?: string): void {
  if (key) cache.delete(key);
  else cache.clear();
}
