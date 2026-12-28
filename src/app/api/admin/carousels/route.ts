import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin";
import { getSupabaseServer } from "@/lib/supabase/server";
import { getCarouselSettingsRow } from "@/lib/settings/carousel";
import { invalidateAppSettingsCache } from "@/lib/settings/app-settings";
import {
  CAROUSEL_LIMITS,
  CAROUSEL_SETTINGS_KEY,
  DEFAULT_CAROUSEL_SETTINGS,
  normalizeCarouselSettings,
  type CarouselSettings,
} from "@/lib/ai/carousel-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 404 (no 403) para no-admins: no confirmamos que la ruta existe.
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

/** Settings efectivos de carruseles + default de código + auditoría. */
export async function GET() {
  const session = await getAdminSession();
  if (!session) return notFound();
  const row = await getCarouselSettingsRow(true);
  return NextResponse.json({ ...row, defaults: DEFAULT_CAROUSEL_SETTINGS, limits: CAROUSEL_LIMITS });
}

/**
 * PATCH { enabled?, defaultSlides?, maxSlides? } o { reset: true }.
 * Escribe con el cliente de la SESIÓN (no el service role): la policy de RLS
 * de app_settings es el candado final.
 */
export async function PATCH(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return notFound();
  const body = (await req.json().catch(() => ({}))) as Partial<CarouselSettings> & { reset?: boolean };
  const supabase = getSupabaseServer();

  if (body.reset) {
    const { error } = await supabase.from("app_settings").delete().eq("key", CAROUSEL_SETTINGS_KEY);
    if (error) return NextResponse.json({ error: `No se pudo restaurar: ${error.message}` }, { status: 500 });
    invalidateAppSettingsCache(CAROUSEL_SETTINGS_KEY);
    return NextResponse.json({ ok: true });
  }

  const current = (await getCarouselSettingsRow(true)).settings;
  const merged = normalizeCarouselSettings({ ...current, ...body });
  if (body.defaultSlides != null && (body.defaultSlides < CAROUSEL_LIMITS.min || body.defaultSlides > CAROUSEL_LIMITS.max)) {
    return NextResponse.json({ error: `Las slides por defecto van de ${CAROUSEL_LIMITS.min} a ${CAROUSEL_LIMITS.max}` }, { status: 400 });
  }
  if (body.maxSlides != null && (body.maxSlides < CAROUSEL_LIMITS.min || body.maxSlides > CAROUSEL_LIMITS.max)) {
    return NextResponse.json({ error: `El máximo va de ${CAROUSEL_LIMITS.min} a ${CAROUSEL_LIMITS.max}` }, { status: 400 });
  }
  if (body.defaultSlides != null && body.maxSlides == null && body.defaultSlides > current.maxSlides) {
    return NextResponse.json({ error: `Las slides por defecto no pueden superar el máximo (${current.maxSlides})` }, { status: 400 });
  }

  const { error } = await supabase.from("app_settings").upsert(
    {
      key: CAROUSEL_SETTINGS_KEY,
      value: merged,
      updated_by: session.userId,
      updated_by_email: session.email,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );
  if (error) return NextResponse.json({ error: `No se pudo guardar: ${error.message}` }, { status: 500 });
  invalidateAppSettingsCache(CAROUSEL_SETTINGS_KEY);
  return NextResponse.json({ ok: true, settings: merged });
}
