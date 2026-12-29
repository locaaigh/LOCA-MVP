// ─────────────────────────────────────────────────────────────
// Feedback visual de carruseles. Módulo PURO (lo usa el modal y los tests).
//
// Regla (Alan, 29-12-2026): cada imagen del carrusel tiene su propio cambio
// incluido. Un feedback GENERAL se aplica a todas las slides que todavía
// tienen su cambio y consume el de cada una; un feedback a UNA slide consume
// solo el de esa. Corregir el texto de una slide (titular, bajada, CTA) no
// consume el cambio: el texto lo compone el código, no el modelo de imagen,
// así que se vuelve a componer la slide con el texto nuevo.
// ─────────────────────────────────────────────────────────────
import { visualFeedbackConcept } from "./feedback";
import type { CarouselSlide, ContentItem } from "./types";
import type { OverlaySpec } from "./ai/types";

export const SLIDE_CHANGES_INCLUDED = 1;

export function slideChangeUsed(slide: Pick<CarouselSlide, "visualChangeCount">): boolean {
  return (slide.visualChangeCount || 0) >= SLIDE_CHANGES_INCLUDED;
}

export function orderedSlides(content: Pick<ContentItem, "carouselSlides">): CarouselSlide[] {
  return [...(content.carouselSlides ?? [])].sort((a, b) => a.order - b.order);
}

/** Cuántas slides ya usaron su cambio y cuántas hay. */
export function carouselChanges(content: Pick<ContentItem, "carouselSlides">): { used: number; total: number } {
  const slides = content.carouselSlides ?? [];
  return { used: slides.filter(slideChangeUsed).length, total: slides.length };
}

export type SlideTextEdit = Pick<OverlaySpec, "headline" | "subheadline" | "cta">;

export interface CarouselFeedbackInput {
  /** "all" = feedback general; o el id de la slide. */
  scope: "all" | { slideId: string };
  tags: string[];
  custom?: string;
  /** Solo con scope de una slide: texto corregido del overlay (no consume el cambio). */
  text?: SlideTextEdit;
  now: string;
}

export interface CarouselFeedbackPlan {
  /** Pieza con las slides marcadas (feedback, cupo, "generando" sin imagen vieja) lista para guardar. */
  content: ContentItem;
  /** Slides a regenerar, con el concepto ajustado de CADA una (no el de la portada). */
  targets: Array<{ slideId: string; concept?: string }>;
  /** Si el pedido consume el cambio incluido (feedback) o es solo texto. */
  consumesChange: boolean;
  /** Campos de overlay editados a mano (para manuallyEditedFields). */
  editedTextFields: string[];
  error?: string;
}

function hasFeedback(input: CarouselFeedbackInput): boolean {
  return input.tags.length > 0 || !!input.custom?.trim();
}

function textChanged(slide: CarouselSlide, text?: SlideTextEdit): string[] {
  if (!text || !slide.overlay) return [];
  const out: string[] = [];
  const norm = (v?: string) => (v || "").trim();
  if (norm(text.headline) && norm(text.headline) !== norm(slide.overlay.headline)) out.push("headline");
  if (norm(text.subheadline) !== norm(slide.overlay.subheadline)) out.push("subheadline");
  if (norm(text.cta) !== norm(slide.overlay.cta)) out.push("cta");
  return out;
}

/**
 * Arma el plan: qué slides se regeneran, con qué concepto, y cómo queda la
 * pieza. No toca red ni store. Devuelve `error` si no hay nada que hacer.
 */
export function planCarouselFeedback(content: ContentItem, input: CarouselFeedbackInput): CarouselFeedbackPlan {
  const slides = orderedSlides(content);
  const feedback = hasFeedback(input);
  const custom = input.custom?.trim() || undefined;
  const base = (s: CarouselSlide) => s.visualConcept || s.imagePrompt || content.visualConcept;

  if (input.scope === "all") {
    if (!feedback) return fail(content, "Elegí qué cambiar o dejanos un comentario.");
    const targets = slides.filter((s) => !slideChangeUsed(s));
    if (!targets.length) return fail(content, "Ya usaste el cambio incluido de todas las slides.");
    const ids = new Set(targets.map((s) => s.id));
    const next = slides.map((s) => (ids.has(s.id) ? markRequested(s, input, custom) : s));
    return {
      content: patchContent(content, next, input.now),
      targets: targets.map((s) => ({ slideId: s.id, concept: visualFeedbackConcept(base(s), input.tags, custom) })),
      consumesChange: true,
      editedTextFields: [],
    };
  }

  const scope = input.scope;
  const slide = slides.find((s) => s.id === scope.slideId);
  if (!slide) return fail(content, "Slide no encontrada.");
  const edited = textChanged(slide, input.text);
  if (!feedback && !edited.length) return fail(content, "Elegí qué cambiar, dejá un comentario o corregí el texto.");
  if (feedback && slideChangeUsed(slide)) return fail(content, `Ya usaste el cambio incluido de la slide ${slide.order + 1}.`);

  let updated: CarouselSlide = edited.length
    ? {
        ...slide,
        overlay: {
          ...(slide.overlay as OverlaySpec),
          headline: (input.text?.headline || slide.overlay?.headline || "").trim(),
          subheadline: input.text?.subheadline?.trim() || undefined,
          cta: input.text?.cta?.trim() || undefined,
        },
      }
    : slide;
  updated = feedback ? markRequested(updated, input, custom) : { ...updated, imageUrl: undefined, imageStatus: "generando", imageError: undefined };
  const next = slides.map((s) => (s.id === slide.id ? updated : s));
  return {
    content: patchContent(content, next, input.now, edited.map((f) => `slide${slide.order + 1}.${f}`)),
    targets: [{ slideId: slide.id, concept: feedback ? visualFeedbackConcept(base(slide), input.tags, custom) : undefined }],
    consumesChange: feedback,
    editedTextFields: edited,
  };
}

function markRequested(s: CarouselSlide, input: CarouselFeedbackInput, custom?: string): CarouselSlide {
  return {
    ...s,
    imageUrl: undefined, // sin imagen vieja → se ve "Eva trabajando"
    imageStatus: "generando",
    imageError: undefined,
    selectedVisualFeedbackTags: input.tags,
    customVisualFeedback: custom,
    visualChangeRequestedAt: input.now,
    visualChangeCount: (s.visualChangeCount || 0) + 1,
  };
}

function patchContent(content: ContentItem, slides: CarouselSlide[], now: string, editedFields: string[] = []): ContentItem {
  const cover = slides.find((s) => s.order === 0) ?? slides[0];
  const coverRegenerating = cover?.imageStatus === "generando";
  const used = slides.filter(slideChangeUsed).length;
  return {
    ...content,
    carouselSlides: slides,
    ...(coverRegenerating ? { imageUrl: undefined, imageStatus: "generando" as const, imageError: undefined } : {}),
    // El contador de la pieza = slides que usaron su cambio (firstPass y
    // "cambios usados" siguen funcionando sin saber de carruseles).
    visualChangeCount: used,
    visualChangeRequestedAt: now,
    status: "needs_changes",
    manuallyEditedFields: editedFields.length
      ? Array.from(new Set([...(content.manuallyEditedFields || []), ...editedFields]))
      : content.manuallyEditedFields,
    lastManualEditAt: editedFields.length ? now : content.lastManualEditAt,
  };
}

function fail(content: ContentItem, error: string): CarouselFeedbackPlan {
  return { content, targets: [], consumesChange: false, editedTextFields: [], error };
}
