// ─────────────────────────────────────────────────────────────
// Política de texto sobre las imágenes: ¿esta pieza lleva un titular
// compuesto por código (overlay) o sale sin texto?
//
// Un solo lugar para la decisión. Antes estaba repartida entre el prompt del
// calendario, el código del calendario y el agente de contenido, y ninguno
// miraba qué tipo de negocio era: un servicio sin fotos de producto recibía
// piezas de venta como ilustraciones con espacio vacío.
//
// Defaults en código (DEFAULT_TEXT_POLICY) + overrides por propósito en la
// tabla `image_text_policy` (migración 0014), editables desde
// /admin/text-policy. Tabla ausente o Supabase caído ⇒ defaults.
//
// Cada decisión se guarda en la pieza (`textDecision`) con la regla y el
// motivo en castellano, y el pipeline la copia al registro de generación,
// así el admin ve "esta pieza salió con texto porque…" aunque la política
// cambie después.
// ─────────────────────────────────────────────────────────────
import type { Business, ContentFormat } from "@/lib/types";
import { getSupabaseAdmin, hasSupabaseAdminConfig } from "@/lib/supabase/admin";
import { PIECE_PURPOSES, type PiecePurpose, type TextDecision, type TextPolicyMode } from "../types";

export const TEXT_POLICY_MODES: TextPolicyMode[] = ["always", "never", "by_business"];

export const TEXT_POLICY_MODE_LABELS: Record<TextPolicyMode, string> = {
  always: "Siempre con texto",
  never: "Nunca con texto",
  by_business: "Con texto si no hay fotos de producto",
};

export const TEXT_POLICY_MODE_HELP: Record<TextPolicyMode, string> = {
  always: "La imagen siempre lleva un titular compuesto por código.",
  never: "La imagen sale sin texto; el mensaje va en el caption.",
  by_business: "Servicios y profesionales (sin fotos de producto): con texto. Negocios con fotos de producto: sin texto, la imagen es el producto.",
};

/** Defaults de código. Cambiarlos acá cambia el comportamiento para todos los negocios sin override. */
export const DEFAULT_TEXT_POLICY: Record<PiecePurpose, TextPolicyMode> = {
  educativo: "always",
  promo: "always",
  testimonio: "always",
  fecha_especial: "always",
  detras_de_escena: "never",
  equipo: "never",
  venta: "by_business",
  producto: "by_business",
  marca: "by_business",
};

export type TextPolicy = Record<PiecePurpose, TextPolicyMode>;

export interface TextPolicyOverride {
  purpose: PiecePurpose;
  mode: TextPolicyMode;
  updatedByEmail: string | null;
  updatedAt: string | null;
}

export interface ResolvedTextPolicy {
  policy: TextPolicy;
  /** Propósitos cuyo modo viene de la tabla (override del admin). */
  overridden: Set<PiecePurpose>;
}

const isMode = (v: unknown): v is TextPolicyMode => TEXT_POLICY_MODES.includes(v as TextPolicyMode);
const isPurpose = (v: unknown): v is PiecePurpose => PIECE_PURPOSES.includes(v as PiecePurpose);

let cache: { at: number; data: TextPolicyOverride[] } | null = null;
// Mismo criterio que field-config.ts: caché por instancia, TTL corto.
const TTL_MS = 60_000;

export async function getTextPolicyOverrides(force = false): Promise<TextPolicyOverride[]> {
  if (!hasSupabaseAdminConfig()) return [];
  if (!force && cache && Date.now() - cache.at < TTL_MS) return cache.data;
  const { data, error } = await getSupabaseAdmin().from("image_text_policy").select("purpose, mode, updated_by_email, updated_at");
  // Migración 0014 sin correr o DB caída: defaults (y lo último cacheado si había).
  if (error || !data) return cache?.data ?? [];
  const rows: TextPolicyOverride[] = [];
  for (const r of data as Record<string, unknown>[]) {
    if (!isPurpose(r.purpose) || !isMode(r.mode)) continue;
    rows.push({
      purpose: r.purpose,
      mode: r.mode,
      updatedByEmail: (r.updated_by_email as string | null) ?? null,
      updatedAt: (r.updated_at as string | null) ?? null,
    });
  }
  cache = { at: Date.now(), data: rows };
  return rows;
}

/** Invalida el caché (lo llama la ruta de escritura del backoffice). */
export function invalidateTextPolicyCache(): void {
  cache = null;
}

/** Política efectiva: defaults + overrides. */
export async function resolveTextPolicy(force = false): Promise<ResolvedTextPolicy> {
  const policy: TextPolicy = { ...DEFAULT_TEXT_POLICY };
  const overridden = new Set<PiecePurpose>();
  for (const o of await getTextPolicyOverrides(force)) {
    policy[o.purpose] = o.mode;
    overridden.add(o.purpose);
  }
  return { policy, overridden };
}

/** Negocio con al menos un producto con fotos subidas (misma regla que references.ts). */
export function hasProductPhotos(business: Pick<Business, "productsServices">): boolean {
  return (business.productsServices ?? []).some((p) => p.type === "producto" && (p.photos?.length ?? 0) > 0);
}

/**
 * Decisión pura: ¿lleva texto? Con regla y motivo legibles.
 * `source` distingue si el modo salió de un override del admin o del default.
 */
export function decideText(
  business: Pick<Business, "productsServices">,
  purpose: PiecePurpose,
  format: ContentFormat,
  resolved: ResolvedTextPolicy = { policy: DEFAULT_TEXT_POLICY, overridden: new Set() }
): TextDecision {
  if (format === "story") {
    return { needsText: true, rule: "story", reason: "Las stories son imagen fija con texto: el titular es el contenido.", source: "fixed" };
  }
  const mode = resolved.policy[purpose] ?? DEFAULT_TEXT_POLICY[purpose] ?? "never";
  const source = resolved.overridden.has(purpose) ? "admin" : "default";
  const prefix = source === "admin" ? "Política del admin" : "Política por defecto";
  if (mode === "always") {
    return { needsText: true, rule: "purpose_always", mode, source, reason: `${prefix}: el propósito "${purpose}" lleva titular siempre.` };
  }
  if (mode === "never") {
    return { needsText: false, rule: "purpose_never", mode, source, reason: `${prefix}: el propósito "${purpose}" nunca lleva texto; el mensaje va en el caption.` };
  }
  const withPhotos = hasProductPhotos(business);
  return withPhotos
    ? {
        needsText: false,
        rule: "business_has_product_photos",
        mode,
        source,
        reason: `${prefix}: "${purpose}" depende del negocio. Tiene fotos de producto, así que la imagen es el producto real, sin titular.`,
      }
    : {
        needsText: true,
        rule: "business_no_product_photos",
        mode,
        source,
        reason: `${prefix}: "${purpose}" depende del negocio. No tiene fotos de producto (servicio o profesional), así que lleva titular para que la pieza no quede vacía.`,
      };
}

/** Bloque para el prompt del calendario: la política YA resuelta para este negocio, propósito por propósito. */
export function describeTextPolicyForPrompt(business: Pick<Business, "productsServices">, resolved: ResolvedTextPolicy): string {
  const withPhotos = hasProductPhotos(business);
  const lines = PIECE_PURPOSES.map((p) => {
    const d = decideText(business, p, "post_estatico", resolved);
    return `  - ${p}: ${d.needsText ? "CON texto sobre la imagen" : "SIN texto sobre la imagen"}`;
  });
  return `- "needsTextOverlay" según esta política (la app la aplica igual; este negocio ${withPhotos ? "TIENE" : "NO tiene"} fotos de producto):\n${lines.join("\n")}\n  - Las stories siempre llevan texto.`;
}
