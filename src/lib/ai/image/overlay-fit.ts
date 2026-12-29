// ─────────────────────────────────────────────────────────────
// Overlay de texto: helpers PUROS (sin Satori) para que el texto entre en la
// imagen. Bug visto el 28-12-2026 (Sebi): con titular + bajada + CTA largos,
// Satori encoge los bloques (flex-shrink) y el texto queda uno sobre otro;
// y el CTA se cortaba con "…" a los 37 caracteres.
//  - fitOverlayScale: estima la altura del texto y devuelve un factor ≤ 1
//    para reducir las fuentes hasta que entren (mínimo 0.55).
//  - ctaForOverlay: qué CTA va sobre la imagen (sin truncar con "…").
// ─────────────────────────────────────────────────────────────
import type { OverlaySpec } from "../types";

export interface FitInput {
  spec: OverlaySpec;
  /** Ancho útil para el texto (px): ancho de imagen menos padding lateral, por la fracción de la zona (62% en zona izquierda). */
  textWidth: number;
  /** Alto útil (px): alto de imagen menos padding vertical y safe areas. */
  textHeight: number;
  /** Tamaños base en px (a escala 1). */
  sizes: { headline: number; subheadline: number; cta: number; price: number };
  /** Ancho medio de carácter en em por bloque (negrita mayúscula ≈ 0.66, regular ≈ 0.52). */
  charWidthEm?: { headline?: number; subheadline?: number; cta?: number };
}

export const OVERLAY_MIN_SCALE = 0.55;

/** Líneas que ocupa un texto a un tamaño dado (estimación por ancho medio de carácter; mínimo 1). */
export function estimateLines(text: string, fontPx: number, widthPx: number, charWidthEm: number): number {
  const t = text.trim();
  if (!t || fontPx <= 0 || widthPx <= 0) return 0;
  const charsPerLine = Math.max(1, Math.floor(widthPx / (fontPx * charWidthEm)));
  // Palabras no se parten: aproximamos con un 8% extra de ancho perdido al final de cada línea.
  return Math.max(1, Math.ceil((t.length * 1.08) / charsPerLine));
}

/** Altura estimada (px) de todo el overlay a una escala dada. */
export function estimateOverlayHeight(input: FitInput, scale: number): number {
  const { spec, textWidth, sizes } = input;
  const cw = { headline: 0.66, subheadline: 0.52, cta: 0.56, ...input.charWidthEm };
  const headlinePx = sizes.headline * scale;
  const subPx = sizes.subheadline * scale;
  const ctaPx = sizes.cta * scale;
  const pricePx = sizes.price * scale;
  const upper = spec.treatment === "bold_oversized";
  let h = 0;
  if (spec.price && spec.treatment === "promo") h += pricePx * 1.1 + pricePx * 0.3 + headlinePx * 0.3; // pill + padding + margen
  h += estimateLines(upper ? spec.headline.toUpperCase() : spec.headline, headlinePx, textWidth, cw.headline) * headlinePx * 1.05;
  if (spec.subheadline) h += subPx * 0.7 + estimateLines(spec.subheadline, subPx, textWidth * 0.92, cw.subheadline) * subPx * 1.3;
  if (spec.price && spec.treatment !== "promo") h += pricePx * 1.2 + pricePx * 0.3;
  if (spec.cta) h += ctaPx * 1.25 + estimateLines(spec.cta, ctaPx, textWidth * 0.9, cw.cta) * ctaPx * 1.3 + ctaPx; // margen + pill
  return h;
}

/**
 * Factor de escala (≤ 1) para que el overlay entre en `textHeight`.
 * Baja de a 5% hasta OVERLAY_MIN_SCALE; si ni así entra, devuelve el mínimo
 * (y los bloques no se encogen: flexShrink 0, el texto se desborda hacia abajo
 * en vez de pisarse).
 */
export function fitOverlayScale(input: FitInput): number {
  let scale = 1;
  while (scale > OVERLAY_MIN_SCALE && estimateOverlayHeight(input, scale) > input.textHeight) {
    scale = Math.round((scale - 0.05) * 100) / 100;
  }
  return Math.max(OVERLAY_MIN_SCALE, scale);
}

/** Tope de caracteres de un CTA sobre la imagen; más largo, va solo en el caption. */
export const OVERLAY_CTA_MAX_CHARS = 48;

/**
 * CTA que va sobre la imagen. Sin "…": o entra entero o no va.
 *  - Slides de carrusel: SOLO el CTA propio de la slide (las del medio no
 *    llevan; antes heredaban el CTA del caption, truncado).
 *  - Piezas simples: el del overlay, o el CTA del caption si es corto.
 */
export function ctaForOverlay(args: { own?: string | null; fallback?: string | null; isCarouselSlide: boolean }): string | undefined {
  const clean = (s?: string | null) => (s || "").replace(/[👉🎉💛✨🔥💬📲✅]/g, "").replace(/\s+/g, " ").trim();
  const own = clean(args.own);
  if (own) return own.length <= OVERLAY_CTA_MAX_CHARS ? own : undefined;
  if (args.isCarouselSlide) return undefined;
  const fb = clean(args.fallback);
  return fb && fb.length <= OVERLAY_CTA_MAX_CHARS ? fb : undefined;
}
