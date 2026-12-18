import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin";
import { getSupabaseServer } from "@/lib/supabase/server";
import { PIECE_PURPOSES, type PiecePurpose, type TextPolicyMode } from "@/lib/ai/types";
import {
  DEFAULT_TEXT_POLICY,
  TEXT_POLICY_MODES,
  TEXT_POLICY_MODE_LABELS,
  TEXT_POLICY_MODE_HELP,
  getTextPolicyOverrides,
  invalidateTextPolicyCache,
} from "@/lib/ai/image/text-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 404 (no 403) para no-admins: no confirmamos que la ruta existe.
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

const PURPOSE_LABELS: Record<PiecePurpose, string> = {
  venta: "Venta",
  producto: "Producto / servicio puntual",
  educativo: "Educativo",
  promo: "Promo",
  testimonio: "Testimonio",
  marca: "Marca",
  fecha_especial: "Fecha especial",
  detras_de_escena: "Detrás de escena",
  equipo: "Equipo",
};

/** Política completa para el backoffice: default de código + override + auditoría, por propósito. */
export async function GET() {
  const session = await getAdminSession();
  if (!session) return notFound();

  const overrides = new Map((await getTextPolicyOverrides(true)).map((o) => [o.purpose, o]));
  const rows = PIECE_PURPOSES.map((purpose) => {
    const o = overrides.get(purpose);
    return {
      purpose,
      label: PURPOSE_LABELS[purpose],
      defaultMode: DEFAULT_TEXT_POLICY[purpose],
      mode: o?.mode ?? DEFAULT_TEXT_POLICY[purpose],
      overridden: !!o,
      updatedByEmail: o?.updatedByEmail ?? null,
      updatedAt: o?.updatedAt ?? null,
    };
  });
  return NextResponse.json({
    rows,
    modes: TEXT_POLICY_MODES.map((m) => ({ id: m, label: TEXT_POLICY_MODE_LABELS[m], help: TEXT_POLICY_MODE_HELP[m] })),
  });
}

/**
 * Cambia el modo de un propósito: { purpose, mode } o { purpose, reset: true }.
 * Escribe con el cliente de la SESIÓN (no el service role): la policy de RLS
 * de image_text_policy es el candado final.
 */
export async function PATCH(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return notFound();

  const body = (await req.json()) as { purpose?: string; mode?: string; reset?: boolean };
  const purpose = PIECE_PURPOSES.find((p) => p === body.purpose);
  if (!purpose) return NextResponse.json({ error: "Propósito desconocido" }, { status: 400 });

  const supabase = getSupabaseServer();

  if (body.reset) {
    const { error } = await supabase.from("image_text_policy").delete().eq("purpose", purpose);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidateTextPolicyCache();
    return NextResponse.json({ ok: true, purpose, mode: DEFAULT_TEXT_POLICY[purpose] });
  }

  const mode = TEXT_POLICY_MODES.find((m) => m === body.mode) as TextPolicyMode | undefined;
  if (!mode) return NextResponse.json({ error: "Modo inválido" }, { status: 400 });

  const { error } = await supabase.from("image_text_policy").upsert({
    purpose,
    mode,
    updated_by: session.userId,
    updated_by_email: session.email,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    // Migración 0014 sin correr: mensaje claro en vez de un error críptico.
    if (/image_text_policy/.test(error.message)) {
      return NextResponse.json({ error: "Falta correr la migración 0014_image_text_policy.sql en Supabase." }, { status: 500 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  invalidateTextPolicyCache();
  return NextResponse.json({ ok: true, purpose, mode });
}
