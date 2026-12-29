"use client";

import { useSyncExternalStore } from "react";
import { api } from "./api";
import { syncRepositoryToServer } from "./repository/client-sync";
import { useStore } from "./store";
import { mockStrategy, mockCalendar, mockContent } from "./ai/mock";
import { brandedPlaceholder } from "./placeholder";
import type { Business, CalendarItem, CarouselSlide, Channel, ContentItem, GoogleAdsStrategy, MetaAdsStrategy } from "./types";

// Modo demo: simula el tiempo de generación (todo corre con mock, sin server).
const demoDelay = (ms: number) => new Promise((r) => setTimeout(r, ms));

function withCrosspost(content: ContentItem, business: Business): ContentItem {
  if (content.platformsEdited || content.distributionPlatforms?.length) return content;
  const usesFacebook = (business.marketingChannels || []).some((c) => /face/i.test(c));
  const platforms: Channel[] = [content.channel];
  if (/insta/i.test(content.channel) && usesFacebook && !platforms.includes("Facebook")) {
    platforms.push("Facebook");
  }
  return platforms.length > 1 ? { ...content, distributionPlatforms: platforms } : content;
}

/** Pool simple: corre tareas con un máximo de `limit` en paralelo. */
function createLimiter(limit: number) {
  let active = 0;
  const queue: (() => void)[] = [];
  const next = () => {
    active--;
    queue.shift()?.();
  };
  return function run<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const start = () => {
        active++;
        task().then(resolve, reject).finally(next);
      };
      if (active < limit) start();
      else queue.push(start);
    });
  };
}

// Máximo de imágenes generándose a la vez (no saturar el rate limit de Gemini).
const IMAGE_CONCURRENCY = 2;

/** Errores por los que vale la pena reintentar una slide una vez (timeout/504 de Vercel, red caída). */
export function isRetryable(e: unknown): boolean {
  const msg = (e instanceof Error ? e.message : String(e ?? "")).toLowerCase();
  return /504|502|503|timeout|timed out|gateway|failed to fetch|network|load failed|aborted/.test(msg);
}

/** Evita duplicar batch al aprobar estrategia y al montar /content?generate=1. */
const contentGenInFlight = new Set<string>();
const contentGenListeners = new Set<() => void>();

function markContentGen(businessId: string, generating: boolean) {
  if (generating) contentGenInFlight.add(businessId);
  else contentGenInFlight.delete(businessId);
  contentGenListeners.forEach((l) => l());
}

function subscribeContentGen(cb: () => void) {
  contentGenListeners.add(cb);
  return () => {
    contentGenListeners.delete(cb);
  };
}

export function isMonthContentGenerating(businessId?: string | null): boolean {
  const id = businessId ?? useStore.getState().activeBusinessId;
  if (!id) return false;
  return contentGenInFlight.has(id);
}

/** Versión reactiva: re-renderiza cuando arranca/termina el batch de contenidos. */
export function useMonthContentGenerating(businessId?: string | null): boolean {
  return useSyncExternalStore(
    subscribeContentGen,
    () => (businessId ? contentGenInFlight.has(businessId) : false),
    () => false
  );
}

export function useGenerators() {
  const store = useStore();

  type ProgressFn = (done: number, total: number, phase?: "contenido" | "imagen") => void;

  async function generateContentWithImage(
    business: Business,
    item: CalendarItem
  ) {
    const content = await generateContentOnly(business, item);
    try {
      await generateImage(content, business, { skipSync: true });
    } catch (e) {
      console.warn("[LOCA] Imagen no generada:", e instanceof Error ? e.message : e);
    }
    return content;
  }

  /** Genera solo el texto de la pieza (rápido) y la deja con imagen pendiente. */
  async function generateContentOnly(
    business: Business,
    item: CalendarItem,
    opts?: { skipSync?: boolean }
  ) {
    if (business.isDemo) {
      const strategy = store.strategies[business.id] || mockStrategy(business);
      const base = mockContent(business, strategy, item);
      const content = withCrosspost(
        { ...base, imageStatus: "pendiente", imageUrl: undefined, imageProvider: undefined, imageError: undefined } as ContentItem,
        business
      );
      store.upsertContent(content);
      store.updateCalendarItem({ ...item, status: "generado" });
      await demoDelay(120);
      return content;
    }
    // En el batch se sincroniza una sola vez al inicio; cada pieza va con
    // skipSync (la ruta /api/content ya persiste la pieza en el servidor).
    const res = await api.content(
      business.id,
      item.id,
      opts?.skipSync ? { skipSync: true } : { businessId: business.id }
    );
    const content = withCrosspost(res.data, business);
    store.upsertContent(content);
    store.updateCalendarItem({ ...item, status: "generado" });
    return content;
  }

  async function generateStrategy(business: Business, feedback?: string) {
    if (business.isDemo) {
      await demoDelay(800);
      const data = mockStrategy(business);
      store.setStrategy(business.id, { ...data, status: "pending_review" });
      store.setFlow(business.id, { strategy: "pending_review" });
      return { provider: "mock" as const };
    }
    const res = await api.strategy(business.id, feedback);
    store.setStrategy(business.id, { ...res.data, status: "pending_review" });
    store.setFlow(business.id, { strategy: "pending_review" });
    return res.meta;
  }

  async function generateCalendar(business: Business, count: number, feedback?: string) {
    if (business.isDemo) {
      let strategy = store.strategies[business.id];
      if (!strategy) {
        strategy = mockStrategy(business);
        store.setStrategy(business.id, { ...strategy, status: "pending_review" });
      }
      await demoDelay(600);
      const cal = mockCalendar(business, strategy, count);
      store.setCalendar(business.id, cal);
      store.setFlow(business.id, { calendar: "pending_review" });
      return { provider: "mock" as const };
    }
    let strategy = store.strategies[business.id];
    if (!strategy) {
      const s = await api.strategy(business.id);
      store.setStrategy(business.id, { ...s.data, status: "pending_review" });
      strategy = s.data;
    }
    const res = await api.calendar(business.id, count, feedback);
    store.setCalendar(business.id, res.data);
    store.setFlow(business.id, { calendar: "pending_review" });
    return res.meta;
  }

  async function generateContentForItem(business: Business, item: CalendarItem) {
    if (!store.strategies[business.id]) throw new Error("Generá la estrategia primero");
    return generateContentWithImage(business, item);
  }

  async function generateMonthContents(
    business: Business,
    count = 16,
    onProgress?: ProgressFn
  ) {
    if (contentGenInFlight.has(business.id)) return 0;
    markContentGen(business.id, true);
    try {
    const st = () => useStore.getState();

    let strategy = st().strategies[business.id];
    if (!strategy) {
      if (business.isDemo) {
        strategy = mockStrategy(business);
        st().setStrategy(business.id, { ...strategy, status: "pending_review" });
      } else {
        const s = await api.strategy(business.id);
        st().setStrategy(business.id, { ...s.data, status: "pending_review" });
        strategy = s.data;
      }
    }

    let cal = st().calendars[business.id] || [];
    if (!cal.length) {
      if (business.isDemo) {
        cal = mockCalendar(business, strategy, count);
        st().setCalendar(business.id, cal);
        st().setFlow(business.id, { calendar: "approved" });
      } else {
        const res = await api.calendar(business.id, count);
        st().setCalendar(business.id, res.data);
        st().setFlow(business.id, { calendar: "approved" });
        cal = res.data;
      }
    }

    const existing = new Set(
      st().contents.filter((c) => c.businessId === business.id).map((c) => c.calendarItemId)
    );
    const pending = cal.filter((it) => !existing.has(it.id));
    await generateBatch(business, pending, onProgress);
    st().setFlow(business.id, { content: "pending_review" });
    // Flush final: un solo sync para dejar estados de calendario + flow en el
    // servidor (durante el batch cada pieza fue con skipSync).
    if (!business.isDemo) {
      try {
        await syncRepositoryToServer({ businessId: business.id });
      } catch {
        /* no bloquear: los contenidos ya están persistidos server-side */
      }
    }
    return pending.length;
    } finally {
      markContentGen(business.id, false);
    }
  }

  async function generateAllContent(
    business: Business,
    onProgress?: ProgressFn
  ) {
    if (!store.strategies[business.id]) throw new Error("Generá la estrategia primero");
    const items = store.calendars[business.id] || [];
    const existingItemIds = new Set(
      store.contents.filter((c) => c.businessId === business.id).map((c) => c.calendarItemId)
    );
    const pending = items.filter((it) => !existingItemIds.has(it.id));
    await generateBatch(business, pending, onProgress);
    if (!business.isDemo) {
      try {
        await syncRepositoryToServer({ businessId: business.id });
      } catch {
        /* no bloquear: los contenidos ya están persistidos server-side */
      }
    }
    return pending.length;
  }

  /**
   * Batch asincrónico: los textos se generan en secuencia (son rápidos y
   * aparecen enseguida en pantalla); las imágenes se disparan en paralelo
   * con límite de concurrencia y van llegando de a poco, sin bloquear nada.
   */
  async function generateBatch(
    business: Business,
    pending: CalendarItem[],
    onProgress?: ProgressFn
  ) {
    if (!pending.length) return;
    const limiter = createLimiter(IMAGE_CONCURRENCY);
    const imageTasks: Promise<void>[] = [];
    let imagesDone = 0;

    // Un solo sync (acotado al negocio) antes del batch: deja negocio +
    // estrategia + calendario en el servidor. Después cada pieza usa skipSync,
    // evitando reenviar toda la cuenta 12 veces (era O(n²)).
    if (!business.isDemo) {
      try {
        await syncRepositoryToServer({ businessId: business.id, includeBusiness: business });
      } catch {
        /* si falla el sync inicial, cada pieza igual persiste server-side */
      }
    }

    for (let i = 0; i < pending.length; i++) {
      onProgress?.(i + 1, pending.length, "contenido");
      try {
        const content = await generateContentOnly(business, pending[i], { skipSync: true });
        imageTasks.push(
          limiter(async () => {
            try {
              // skipSync: /api/content ya persistió la pieza en el servidor.
              await generateImage(content, business, { skipSync: true });
            } catch (e) {
              console.warn(
                "[LOCA] Imagen no generada:",
                e instanceof Error ? e.message : e
              );
            } finally {
              imagesDone++;
              onProgress?.(imagesDone, pending.length, "imagen");
            }
          })
        );
      } catch {
        /* continúa con la siguiente pieza */
      }
    }

    // Textos listos: esperamos las imágenes que quedan (van llegando en vivo).
    onProgress?.(imagesDone, pending.length, "imagen");
    await Promise.allSettled(imageTasks);
  }

  /** Mezcla UNA slide (por id) en la pieza del store, sin pisar las demás. */
  function patchSlide(contentId: string, slide: CarouselSlide) {
    const current = useStore.getState().contents.find((c) => c.id === contentId);
    if (!current?.carouselSlides) return;
    store.updateContent(contentId, {
      carouselSlides: current.carouselSlides.map((s) => (s.id === slide.id ? slide : s)),
    });
  }

  /**
   * Carrusel: una llamada a /api/image por slide (en Vercel Hobby cada función
   * tiene 60 s), con límite de paralelismo. La portada es la imagen principal.
   */
  async function generateCarouselSlides(
    content: ContentItem,
    business: Business,
    opts?: {
      skipSync?: boolean;
      /** Concepto ajustado para TODAS las slides (legacy). Preferir conceptFor. */
      concept?: string;
      /** Concepto ajustado por slide (feedback visual): cada slide parte de su propio concepto. */
      conceptFor?: (slide: CarouselSlide) => string | undefined;
      /** Solo estas slides (feedback a una, reintento). Sin esto, todas. */
      slideIds?: string[];
      onSlide?: (done: number, total: number) => void;
    }
  ) {
    const all = [...(content.carouselSlides ?? [])].sort((a, b) => a.order - b.order);
    const only = opts?.slideIds ? new Set(opts.slideIds) : null;
    const slides = only ? all.filter((s) => only.has(s.id)) : all;
    const targetIds = new Set(slides.map((s) => s.id));
    // Mientras se regenera, la slide se ve "Eva trabajando" (sin la imagen vieja).
    const marked = all.map((s) => (targetIds.has(s.id) ? { ...s, imageUrl: undefined, imageStatus: "generando" as const, imageError: undefined } : s));
    store.updateContent(content.id, {
      ...(targetIds.has(all[0]?.id) ? { imageUrl: undefined, imageStatus: "generando" as const, imageError: undefined } : {}),
      carouselSlides: marked,
    });
    const syncContent: ContentItem = { ...content, carouselSlides: marked };
    if (business.isDemo) {
      await demoDelay(500);
      const done = slides.map((s) => ({
        ...s,
        imageStatus: "generada" as const,
        imageUrl: brandedPlaceholder({ format: content.imageFormat, label: business.name, concept: s.overlay?.headline || s.visualConcept }),
        imageProvider: "mock" as const,
      }));
      store.updateContent(content.id, { imageStatus: "generada", imageUrl: done[0].imageUrl, imageProvider: "mock", carouselSlides: done });
      return { imageUrl: done[0].imageUrl, prompt: content.imagePrompt, provider: "mock" as const, status: "generada" as const };
    }
    const limiter = createLimiter(IMAGE_CONCURRENCY);
    let done = 0;
    let firstSync = !opts?.skipSync;
    const results = await Promise.all(
      slides.map((slide) =>
        limiter(async () => {
          const concept = opts?.conceptFor ? opts.conceptFor(slide) : opts?.concept;
          try {
            // El primer request lleva el sync (si corresponde); los demás ya encuentran la pieza en el servidor.
            const syncOpts = firstSync ? { includeBusiness: business, includeContent: syncContent } : { skipSync: true as const };
            firstSync = false;
            const res = await requestSlide(business, content.id, syncOpts, concept, slide);
            if (res.data.slide) patchSlide(content.id, res.data.slide);
            if (slide.order === 0 && res.data.status === "generada") {
              store.updateContent(content.id, { imageUrl: res.data.imageUrl, imageProvider: res.data.provider });
            }
            return res.data.slide ?? { ...slide, imageStatus: "error" as const, imageError: "Sin respuesta" };
          } catch (e) {
            const msg = e instanceof Error ? e.message : "Error";
            const failed: CarouselSlide = { ...slide, imageStatus: "error", imageError: msg };
            patchSlide(content.id, failed);
            return failed;
          } finally {
            done++;
            opts?.onSlide?.(done, slides.length);
          }
        })
      )
    );
    const current = useStore.getState().contents.find((c) => c.id === content.id);
    const finalSlides = current?.carouselSlides ?? results;
    const cover = finalSlides.find((s) => s.order === 0) ?? finalSlides[0];
    const failed = finalSlides.filter((s) => s.imageStatus === "error").length;
    const imageError = failed ? `${failed} slide${failed > 1 ? "s" : ""} sin imagen` : undefined;
    store.updateContent(content.id, {
      imageStatus: cover?.imageStatus === "generada" ? "generada" : "error",
      imageError: cover?.imageStatus === "generada" ? imageError : cover?.imageError || imageError,
    });
    if (cover?.imageStatus !== "generada") {
      throw new Error(cover?.imageError || "No se pudo generar la portada del carrusel");
    }
    return { imageUrl: cover.imageUrl || "", prompt: cover.imagePrompt, provider: (cover.imageProvider ?? "mock") as "openai" | "gemini" | "mock", status: "generada" as const, warning: imageError };
  }

  /**
   * Pide UNA slide a /api/image con un reintento automático si el request
   * falla (504 de Vercel, red). Sebi 28-12: carruseles con slides "vacías"
   * por un 504 aislado.
   */
  async function requestSlide(
    business: Business,
    contentId: string,
    syncOpts: Parameters<typeof api.image>[2],
    concept: string | undefined,
    slide: CarouselSlide
  ) {
    try {
      return await api.image(business.id, contentId, syncOpts, concept, slide.id);
    } catch (e) {
      if (!isRetryable(e)) throw e;
      await new Promise((r) => setTimeout(r, 1500));
      return api.image(business.id, contentId, { skipSync: true }, concept, slide.id);
    }
  }

  /** Regenera UNA slide de un carrusel (las demás quedan como están). */
  async function generateCarouselSlide(content: ContentItem, business: Business, slideId: string, concept?: string) {
    const slide = content.carouselSlides?.find((s) => s.id === slideId);
    if (!slide) throw new Error("Slide no encontrada");
    patchSlide(content.id, { ...slide, imageUrl: undefined, imageStatus: "generando", imageError: undefined });
    if (slide.order === 0) store.updateContent(content.id, { imageUrl: undefined, imageStatus: "generando", imageError: undefined });
    if (business.isDemo) {
      await demoDelay(400);
      const url = brandedPlaceholder({ format: content.imageFormat, label: business.name, concept: slide.overlay?.headline || slide.visualConcept });
      patchSlide(content.id, { ...slide, imageStatus: "generada", imageUrl: url, imageProvider: "mock" });
      if (slide.order === 0) store.updateContent(content.id, { imageUrl: url, imageStatus: "generada" });
      return;
    }
    try {
      const res = await requestSlide(business, content.id, { includeBusiness: business, includeContent: content }, concept, slide);
      if (res.data.slide) patchSlide(content.id, res.data.slide);
      if (slide.order === 0 && res.data.status === "generada") {
        store.updateContent(content.id, { imageUrl: res.data.imageUrl, imageStatus: "generada", imageProvider: res.data.provider, imageError: undefined });
      }
      if (res.data.status === "error") throw new Error(res.data.error || "No se pudo generar la slide");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error";
      patchSlide(content.id, { ...slide, imageStatus: "error", imageError: msg });
      throw e;
    }
  }

  async function generateImage(
    content: ContentItem,
    business: Business,
    opts?: { skipSync?: boolean; concept?: string }
  ) {
    if (content.format === "carrusel" && content.carouselSlides?.length) {
      return generateCarouselSlides(content, business, opts);
    }
    store.updateContent(content.id, { imageStatus: "generando" });
    if (business.isDemo) {
      await demoDelay(500);
      const url = brandedPlaceholder({
        format: content.imageFormat,
        label: business.name,
        concept: content.visualConcept,
      });
      store.updateContent(content.id, {
        imageStatus: "generada",
        imageUrl: url,
        imageProvider: "mock",
        imageError: undefined,
      });
      return { imageUrl: url, prompt: content.imagePrompt, provider: "mock" as const, status: "generada" as const };
    }
    try {
      const res = await api.image(
        business.id,
        content.id,
        opts?.skipSync ? { skipSync: true } : { includeBusiness: business, includeContent: content },
        opts?.concept
      );
      const patch = {
        imageUrl: res.data.imageUrl,
        imageProvider: res.data.provider,
        imageStatus: res.data.status,
        imageError: res.data.error,
      };
      try {
        store.updateContent(content.id, patch);
      } catch (e) {
        const quota =
          e instanceof DOMException && e.name === "QuotaExceededError"
            ? "La imagen es muy pesada para guardar en el navegador. Regenerala o usá menos piezas a la vez."
            : null;
        store.updateContent(content.id, {
          imageStatus: "error",
          imageError: quota || "No se pudo guardar la imagen en el dispositivo",
        });
        throw new Error(quota || "No se pudo guardar la imagen");
      }
      if (res.data.status === "error") {
        throw new Error(res.data.error || res.meta?.warning || "No se pudo generar la imagen");
      }
      return res.data;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Error";
      store.updateContent(content.id, { imageStatus: "error", imageError: msg });
      throw e;
    }
  }

  async function applyFeedback(business: Business, content: ContentItem, feedback: string) {
    const res = await api.feedback(business.id, content.id, feedback);
    store.upsertContent(res.data);
    return res;
  }

  async function generateAds(business: Business, platform: "meta" | "google") {
    const res = platform === "meta" ? await api.metaAds(business.id) : await api.googleAds(business.id);
    store.setAdStrategy({
      id: `ad_${platform}_${business.id}`,
      businessId: business.id,
      platform,
      meta: platform === "meta" ? (res.data as MetaAdsStrategy) : undefined,
      google: platform === "google" ? (res.data as GoogleAdsStrategy) : undefined,
      createdAt: new Date().toISOString(),
    });
    return res.meta;
  }

  return {
    generateStrategy,
    generateCalendar,
    generateMonthContents,
    generateContentForItem,
    generateAllContent,
    generateImage,
    generateCarouselSlide,
    generateCarouselSlides,
    applyFeedback,
    generateAds,
  };
}
