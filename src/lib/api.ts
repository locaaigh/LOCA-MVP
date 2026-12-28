"use client";

import type { CarouselSlide,
  AiMeta,
  CalendarItem,
  ContentItem,
  GoogleAdsStrategy,
  ImageFormat,
  MetaAdsStrategy,
  ProductDescriptionSuggestion,
  ProductService,
  Strategy,
  WebsiteAnalysis,
} from "./types";
import {
  locaUserHeaders,
  syncRepositoryToServer,
  type SyncOptions,
} from "./repository/client-sync";
import { useAiUsageStore } from "./ai-usage-store";

async function aiPost<T>(
  url: string,
  body: unknown,
  syncOpts?: SyncOptions & { skipSync?: boolean }
): Promise<R<T>> {
  // skipSync: en batch, /api/content ya persistió la pieza en el servidor;
  // repetir el sync completo por cada imagen es innecesario y pesado.
  if (!syncOpts?.skipSync) await syncRepositoryToServer(syncOpts);
  const business = syncOpts?.includeBusiness;
  return post<R<T>>(url, body, business);
}

async function post<T>(
  url: string,
  body: unknown,
  business?: import("./types").Business
): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...locaUserHeaders(business) },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.error || `Error ${res.status}`);
  }
  const json = await res.json();
  const meta = json && typeof json === "object" ? (json as { meta?: AiMeta }).meta : undefined;
  if (meta?.usage) {
    useAiUsageStore.getState().push({
      agent: url.replace(/^\/api\//, ""),
      provider: meta.provider,
      model: meta.model,
      inputTokens: meta.usage.inputTokens,
      outputTokens: meta.usage.outputTokens,
      costUsd: meta.usage.costUsd,
    });
  }
  return json;
}

type R<T> = { data: T; meta: AiMeta };

export const api = {
  status: () =>
    fetch("/api/status").then(
      (r) =>
        r.json() as Promise<{
          hasTextAI: boolean;
          hasImageAI: boolean;
          textProvider: string;
          textModel: string;
          imageProvider: string;
          imageModel: string;
          // legacy
          hasOpenAI?: boolean;
        }>
    ),

  strategy: (businessId: string, feedback?: string) =>
    aiPost<Strategy>("/api/strategy", { businessId, feedback }, { businessId }),

  calendar: (businessId: string, count: number, feedback?: string) =>
    aiPost<CalendarItem[]>("/api/calendar", { businessId, count, feedback }, { businessId }),

  // syncOpts override: en el batch mensual se sincroniza una vez al inicio y
  // cada pieza va con skipSync (la ruta ya persiste la pieza en el servidor).
  content: (
    businessId: string,
    calendarItemId: string,
    syncOpts?: SyncOptions & { skipSync?: boolean }
  ) =>
    aiPost<ContentItem>(
      "/api/content",
      { businessId, calendarItemId },
      syncOpts ?? { businessId }
    ),

  feedback: (businessId: string, contentId: string, feedback: string) =>
    aiPost<ContentItem>("/api/content/feedback", { businessId, contentId, feedback }, { businessId }),

  image: (
    businessId: string,
    contentId: string,
    syncOpts?: SyncOptions & { skipSync?: boolean },
    // NUEVO-v2 fix 3: concepto nuevo (feedback visual) — va por acá, no pegado al prompt.
    concept?: string,
    // Carrusel: slide a generar (una por request).
    slideId?: string
  ) =>
    aiPost<{
      imageUrl: string;
      prompt: string;
      provider: "openai" | "gemini" | "mock";
      status: "generada" | "error";
      error?: string;
      /** Solo carruseles: la slide generada (mezclar por id) y el avance. */
      slide?: CarouselSlide;
      slidesReady?: number;
      slidesTotal?: number;
    }>("/api/image", { businessId, contentId, ...(concept ? { concept } : {}), ...(slideId ? { slideId } : {}) }, syncOpts),

  metaAds: (businessId: string) =>
    aiPost<MetaAdsStrategy>("/api/ads", { businessId, platform: "meta" }),

  googleAds: (businessId: string) =>
    aiPost<GoogleAdsStrategy>("/api/ads", { businessId, platform: "google" }),

  extractWebsite: (url: string, businessId?: string) =>
    post<R<WebsiteAnalysis>>("/api/extract", { url, businessId }),

  deleteBusiness: (businessId: string) =>
    fetch(`/api/business?id=${encodeURIComponent(businessId)}`, {
      method: "DELETE",
      headers: locaUserHeaders(),
    }),

  deleteContent: (contentId: string) =>
    fetch(`/api/content/delete?id=${encodeURIComponent(contentId)}`, {
      method: "DELETE",
      headers: locaUserHeaders(),
    }),

  productDescription: (businessId: string, draft: ProductService, business?: import("./types").Business) =>
    aiPost<ProductDescriptionSuggestion>(
      "/api/product-description",
      { businessId, draft },
      business ? { includeBusiness: business } : undefined
    ),

  // Publicación real en redes (crosspost). Sin `platform`, publica en TODAS las
  // plataformas destino de la pieza y devuelve el resultado por plataforma.
  // Ver PLAN-v2 item 11 / A.
  publishMeta: (businessId: string, contentId: string, platform?: "instagram" | "facebook" | "linkedin") =>
    post<{
      ok: boolean;
      results: import("./types").ContentPublishRecord[];
      published: string[];
      failed: { platform: string; error?: string }[];
      // Compatibilidad: plataforma principal (primera exitosa).
      platform: string;
      mediaId: string;
      permalink?: string;
    }>("/api/integrations/meta/publish", { businessId, contentId, platform }),

  // Métricas multi-plataforma del negocio (IG / FB / LinkedIn) para /metrics.
  // Orquesta los adapters server-side y devuelve el detalle por plataforma + el
  // resumen general. Tolera fallas por plataforma (status por sección).
  metrics: (businessId: string, period: "7d" | "30d" = "30d") => {
    const qs = new URLSearchParams({ businessId, period });
    return fetch(`/api/metrics?${qs.toString()}`, { headers: locaUserHeaders() }).then(
      async (r) => {
        if (!r.ok) {
          const e = await r.json().catch(() => ({}));
          throw new Error(e.error || `Error ${r.status}`);
        }
        return r.json() as Promise<import("./metrics/types").MetricsResponse>;
      }
    );
  },

  // Métricas reales de redes. Sin mediaId: insights de cuenta (IG + página FB).
  // Con mediaId: insights de una publicación. `platform` (canal donde se
  // publicó la pieza) define si el mediaId es un post de FB o un media de IG.
  // Elige la conexión activa por proveedor (Meta o Instagram Login) del lado
  // del servidor.
  metaInsights: (businessId: string, mediaId?: string, platform?: "facebook" | "instagram") => {
    const qs = new URLSearchParams({ businessId });
    if (mediaId) qs.set("mediaId", mediaId);
    if (platform) qs.set("platform", platform);
    return fetch(`/api/integrations/meta/insights?${qs.toString()}`).then(async (r) => {
      if (!r.ok) {
        const e = await r.json().catch(() => ({}));
        throw new Error(e.error || `Error ${r.status}`);
      }
      return r.json() as Promise<{
        media?: Record<string, number>;
        instagram?: Record<string, number> | null;
        facebook?: Record<string, number> | null;
        errors?: { instagram?: string; facebook?: string };
      }>;
    });
  },
};
