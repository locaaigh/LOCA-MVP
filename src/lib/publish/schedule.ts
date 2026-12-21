// ─────────────────────────────────────────────────────────────
// Programación de publicación: cuándo "vence" una pieza aprobada.
// Módulo puro (sin red ni DB) para poder usarlo en el cron y en el cliente.
//
// Las piezas guardan scheduledDate ("yyyy-mm-dd") y scheduledTime ("HH:mm")
// en hora LOCAL del negocio. No hay campo de zona horaria en el onboarding,
// así que la zona se infiere del país del negocio (ver businessTimeZone) y,
// si el negocio tiene `timezone` (IANA) explícita, esa gana.
// ─────────────────────────────────────────────────────────────
import type { Business, ContentItem } from "@/lib/types";

/** Zona por defecto cuando el país no se reconoce (LOCA nace en Argentina). */
export const DEFAULT_TIME_ZONE = "America/Argentina/Buenos_Aires";

/**
 * Hasta cuánto tiempo después de la hora programada la pieza se publica sola.
 * Pasado este margen (ej: se aprobó una pieza con fecha de la semana pasada)
 * NO se publica automáticamente: queda para "Publicar ahora" o cambiar la fecha.
 * Protege contra publicar en masa piezas viejas al aprobar un lote.
 */
export const AUTO_PUBLISH_GRACE_MS = 6 * 60 * 60 * 1000;

/**
 * Demora máxima (minutos) entre la hora programada y la publicación real, según
 * la frecuencia del schedule en vercel.json. Es lo que la app le avisa al usuario.
 *  - Vercel Hobby: corre cada 15 min + jitter de hasta 15 min → 30.
 *  - Vercel Pro (schedule cada minuto): poner 0 y el aviso desaparece.
 * Cambiar este valor junto con el schedule de `publish-scheduled` en vercel.json.
 */
export const AUTO_PUBLISH_MAX_DELAY_MIN = 30;

/** Hora local por defecto si una pieza tiene fecha pero no hora. */
export const DEFAULT_PUBLISH_TIME = "10:00";

const COUNTRY_ZONES: Array<[RegExp, string]> = [
  [/argentin/i, "America/Argentina/Buenos_Aires"],
  [/uruguay/i, "America/Montevideo"],
  [/paraguay/i, "America/Asuncion"],
  [/chile/i, "America/Santiago"],
  [/bolivia/i, "America/La_Paz"],
  [/per[uú]\b/i, "America/Lima"],
  [/ecuador/i, "America/Guayaquil"],
  [/colombia/i, "America/Bogota"],
  [/venezuela/i, "America/Caracas"],
  [/brasil|brazil/i, "America/Sao_Paulo"],
  [/m[eé]xico|mexico/i, "America/Mexico_City"],
  [/espa[ñn]a|spain/i, "Europe/Madrid"],
  [/estados unidos|united states|\busa\b|ee\.?\s?uu/i, "America/New_York"],
];

function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Zona horaria IANA del negocio: `timezone` explícita si es válida; si no,
 * se infiere del país. Si el país es ambiguo ("España / Latinoamérica") o
 * desconocido, cae a DEFAULT_TIME_ZONE.
 */
export function businessTimeZone(business: Pick<Business, "country"> & { timezone?: string }): string {
  if (business.timezone && isValidTimeZone(business.timezone)) return business.timezone;
  const country = (business.country || "").trim();
  if (!country) return DEFAULT_TIME_ZONE;
  // Varios países/regiones ("España / Latinoamérica", "Argentina y Uruguay"): ambiguo.
  if (/[\/,]|\by\b|latinoam|latam/i.test(country)) return DEFAULT_TIME_ZONE;
  const matches = COUNTRY_ZONES.filter(([re]) => re.test(country)).map(([, tz]) => tz);
  const unique = [...new Set(matches)];
  return unique.length === 1 ? unique[0] : DEFAULT_TIME_ZONE;
}

/** Offset (ms) de `tz` respecto de UTC en el instante `utcMs`. */
function tzOffsetMs(tz: string, utcMs: number): number {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts: Record<string, number> = {};
  for (const p of fmt.formatToParts(new Date(utcMs))) {
    if (p.type !== "literal") parts[p.type] = Number(p.value);
  }
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/**
 * Convierte fecha+hora LOCAL de `tz` a un instante UTC (ms). Devuelve null si
 * la fecha/hora no se pueden parsear.
 */
export function localToUtcMs(dateIso: string, time: string, tz: string): number | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateIso || "");
  const tm = /^(\d{1,2}):(\d{2})/.exec(time || "");
  if (!dm || !tm) return null;
  const [y, mo, d] = [Number(dm[1]), Number(dm[2]), Number(dm[3])];
  const [h, mi] = [Number(tm[1]), Number(tm[2])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const naive = Date.UTC(y, mo - 1, d, h, mi, 0);
  // Dos pasadas para absorber cambios de horario (DST) cerca de la fecha.
  let guess = naive - tzOffsetMs(tz, naive);
  guess = naive - tzOffsetMs(tz, guess);
  return guess;
}

/** Instante UTC (ms) en el que la pieza debería publicarse, o null si no tiene fecha. */
export function scheduledAtUtcMs(
  content: Pick<ContentItem, "scheduledDate" | "scheduledTime">,
  business: Pick<Business, "country"> & { timezone?: string }
): number | null {
  if (!content.scheduledDate) return null;
  return localToUtcMs(content.scheduledDate, content.scheduledTime || DEFAULT_PUBLISH_TIME, businessTimeZone(business));
}

export type AutoPublishState =
  /** sin fecha/hora válidas: nunca se publica sola */
  | "not_scheduled"
  /** la hora todavía no llegó */
  | "pending"
  /** llegó la hora y está dentro del margen: el cron la publica */
  | "due"
  /** la hora pasó hace más del margen: queda para publicación manual */
  | "expired";

/** Estado de auto-publicación de una pieza respecto de `nowMs`. No mira si ya se publicó. */
export function autoPublishState(
  content: Pick<ContentItem, "scheduledDate" | "scheduledTime">,
  business: Pick<Business, "country"> & { timezone?: string },
  nowMs: number = Date.now()
): AutoPublishState {
  const at = scheduledAtUtcMs(content, business);
  if (at == null) return "not_scheduled";
  if (at > nowMs) return "pending";
  if (nowMs - at <= AUTO_PUBLISH_GRACE_MS) return "due";
  return "expired";
}

/** ¿Ya hubo un intento de publicación posterior a la hora programada? (evita reintentar en loop) */
export function attemptedAfterSchedule(
  content: Pick<ContentItem, "scheduledDate" | "scheduledTime" | "publishAttemptedAt">,
  business: Pick<Business, "country"> & { timezone?: string }
): boolean {
  if (!content.publishAttemptedAt) return false;
  const at = scheduledAtUtcMs(content, business);
  if (at == null) return false;
  const attempted = Date.parse(content.publishAttemptedAt);
  return Number.isFinite(attempted) && attempted >= at;
}
