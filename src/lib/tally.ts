/**
 * Formularios de Tally embebidos en el sitio.
 *
 *   heyloca.ai/mvpform          → form de captación del MVP. Al completarse,
 *                                 el visitante va a app.heyloca.ai/onboarding
 *                                 con las UTMs de MVP_FORM_REDIRECT_UTM.
 *   app.heyloca.ai/mvpfeedback  → form de feedback del MVP (otro form).
 *
 * Los IDs de los forms salen de env (sin ellos la página muestra un aviso y
 * no se rompe). El ID es el que aparece en la URL de "Share" del form:
 * https://tally.so/r/<ID>  o  https://tally.so/embed/<ID>.
 * Son NEXT_PUBLIC_ porque el embed se renderiza en el cliente.
 */

export const TALLY_MVP_FORM_ID = process.env.NEXT_PUBLIC_TALLY_MVP_FORM_ID?.trim() || "";
export const TALLY_MVP_FEEDBACK_FORM_ID =
  process.env.NEXT_PUBLIC_TALLY_MVP_FEEDBACK_FORM_ID?.trim() || "";

/**
 * UTMs con las que llega al onboarding quien completó el form del MVP.
 * Son fijas a propósito: identifican este canal en PostHog
 * ($initial_utm_* / first-touch `loca-utm`) sin depender de la config de Tally.
 */
export const MVP_FORM_REDIRECT_UTM = {
  utm_source: "tally",
  utm_medium: "form",
  utm_campaign: "mvpform",
} as const;

/** Opciones visuales del embed (las mismas que ofrece el snippet de Tally). */
const EMBED_FLAGS = {
  alignLeft: "1",
  hideTitle: "1",
  transparentBackground: "1",
  dynamicHeight: "1",
} as const;

/**
 * URL del iframe de Tally. `params` se agregan como query string y Tally los
 * toma como hidden fields si el form tiene un campo oculto con ese mismo
 * nombre (case-sensitive). Las claves vacías se omiten.
 */
export function tallyEmbedUrl(formId: string, params: Record<string, string | undefined> = {}): string {
  const url = new URL(`https://tally.so/embed/${encodeURIComponent(formId)}`);
  for (const [k, v] of Object.entries(EMBED_FLAGS)) url.searchParams.set(k, v);
  for (const [k, v] of Object.entries(params)) {
    if (v) url.searchParams.set(k, v);
  }
  return url.toString();
}
