// ─────────────────────────────────────────────────────────────
// Carruseles: qué imágenes se publican. Módulo PURO (sin red, testeable).
// Para publicar un carrusel TODAS las slides tienen que estar generadas y
// con URL pública (Instagram, Facebook y LinkedIn descargan la imagen de ahí).
// Si falta una, se corta con un error claro en vez de publicar un carrusel
// incompleto. Tope = CAROUSEL_LIMITS (hoy 2..10; Instagram admite 10).
// ─────────────────────────────────────────────────────────────
import { CAROUSEL_LIMITS } from "@/lib/ai/carousel-settings";
import type { ContentItem } from "@/lib/types";

export function isCarousel(content: Pick<ContentItem, "format">): boolean {
  return content.format === "carrusel";
}

/**
 * URLs públicas de las slides, ordenadas por `order`.
 * Lanza Error (en castellano) si el carrusel no está listo para publicarse.
 */
export function carouselImageUrls(content: ContentItem, red: string): string[] {
  const slides = [...(content.carouselSlides ?? [])].sort((a, b) => a.order - b.order);
  if (slides.length < CAROUSEL_LIMITS.min) {
    throw new Error(`El carrusel necesita al menos ${CAROUSEL_LIMITS.min} slides para publicarse en ${red}.`);
  }
  if (slides.length > CAROUSEL_LIMITS.max) {
    throw new Error(`El carrusel tiene ${slides.length} slides y ${red} admite hasta ${CAROUSEL_LIMITS.max}.`);
  }
  const missing = slides.filter((s) => s.imageStatus !== "generada" || !s.imageUrl || !s.imageUrl.startsWith("http"));
  if (missing.length) {
    const which = missing.map((s) => s.order + 1).join(", ");
    throw new Error(
      `El carrusel tiene ${missing.length} slide${missing.length > 1 ? "s" : ""} sin imagen (${which}). Regenerala${missing.length > 1 ? "s" : ""} antes de publicar en ${red}.`
    );
  }
  return slides.map((s) => s.imageUrl as string);
}
