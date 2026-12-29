// ─────────────────────────────────────────────────────────────
// Carruseles: configuración (defaults en código + override del admin).
// Módulo PURO (lo importa también el cliente y los tests).
//
//  - enabled:       si el calendario puede proponer carruseles. Apagado por
//                   defecto hasta validar generación + publicación.
//  - defaultSlides: cantidad SUGERIDA. Eva elige la cantidad según el
//                   contenido (una slide por paso/ítem + portada + cierre); este
//                   valor es la referencia cuando el tema no fija cantidad.
//  - maxSlides:     tope por carrusel (Instagram admite 10 imágenes por post).
// Se edita en /admin/carousels sin redeploy (tabla app_settings, clave "carousel").
// ─────────────────────────────────────────────────────────────

export const CAROUSEL_SETTINGS_KEY = "carousel";

/** Límites duros: debajo de 2 no es carrusel; 10 es el máximo que publica Instagram (decisión 29-12-2026). */
export const CAROUSEL_LIMITS = { min: 2, max: 10 } as const;

export interface CarouselSettings {
  enabled: boolean;
  defaultSlides: number;
  maxSlides: number;
}

export const DEFAULT_CAROUSEL_SETTINGS: CarouselSettings = {
  enabled: false,
  defaultSlides: 5,
  maxSlides: 10,
};

function clampInt(v: unknown, fallback: number): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(CAROUSEL_LIMITS.min, Math.min(CAROUSEL_LIMITS.max, n));
}

/** Normaliza un valor guardado (parcial o inválido) a settings válidos. */
export function normalizeCarouselSettings(raw: unknown): CarouselSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof CarouselSettings, unknown>>;
  const maxSlides = clampInt(r.maxSlides, DEFAULT_CAROUSEL_SETTINGS.maxSlides);
  const defaultSlides = Math.min(clampInt(r.defaultSlides, DEFAULT_CAROUSEL_SETTINGS.defaultSlides), maxSlides);
  return { enabled: r.enabled === true, defaultSlides, maxSlides };
}

export interface SlideBudget {
  /** Referencia para Eva cuando el tema no fija cantidad (default del admin o pedido explícito). */
  suggested: number;
  /** Tope duro: nunca se generan más slides que esto. */
  max: number;
}

/**
 * Presupuesto de slides para un carrusel: Eva elige la cantidad según el
 * contenido, entre CAROUSEL_LIMITS.min y `max`; `suggested` orienta cuando el
 * tema no fija cantidad (sin pedido → default del admin; siempre ≤ máximo).
 */
export function slideBudget(settings: CarouselSettings, requested?: number): SlideBudget {
  const n = requested == null || !(requested > 0) ? settings.defaultSlides : clampInt(requested, settings.defaultSlides);
  return { suggested: Math.min(n, settings.maxSlides), max: settings.maxSlides };
}
