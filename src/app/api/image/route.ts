import { NextRequest, NextResponse } from "next/server";
import { imageAgent, generateCarouselSlideImage } from "@/lib/ai/agents";
import { resolveContent, jsonError } from "@/lib/repository/resolve";
import type { RepoContext } from "@/lib/repository";
import { hasSupabaseAdminConfig } from "@/lib/supabase/admin";
import { uploadContentImage } from "@/lib/supabase/storage";
import { logAiUsage } from "@/lib/ai-usage";
import { logEvent } from "@/lib/events";
import { nowIso } from "@/lib/utils";
import type { ContentItem } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Pipeline completo (generación + QA + overlay) puede tardar 20 a 60 s; con
// OpenAI hasta 2 minutos. En Vercel Hobby el tope es 60 s; al pasar a Pro, subir a 120+.
export const maxDuration = 60;

/**
 * POST /api/image { businessId, contentId, concept? }
 * Genera la imagen de la pieza con la pipeline NUEVO-v2 (estilo por propósito,
 * referencias del cliente, ruteo de modelo, QA, resize exacto, overlay de texto).
 * Contrato de respuesta igual que antes ({ data: { imageUrl, prompt, provider, status, error? }, meta })
 * más `data.generation` (prompt final, modelo, intentos, QA, costo) y `data.warnings`.
 */
export async function POST(req: NextRequest) {
  try {
    const { businessId, contentId, concept, slideId } = (await req.json()) as {
      businessId: string;
      contentId: string;
      /** Concepto nuevo (regeneración con feedback visual). */
      concept?: string;
      /** Carrusel: slide a generar (una por request). */
      slideId?: string;
    };
    if (!businessId || !contentId)
      return NextResponse.json({ error: "Faltan businessId o contentId" }, { status: 400 });

    const resolved = await resolveContent(req, businessId, contentId);
    if ("error" in resolved) return jsonError(resolved);

    const { ctx, content, business } = resolved;

    // Carrusel: una slide por request (ver generateCarouselSlide).
    if (content.format === "carrusel" && content.carouselSlides?.length) {
      if (!slideId) {
        return NextResponse.json(
          { error: "Los carruseles se generan slide por slide: falta slideId" },
          { status: 400 }
        );
      }
      return generateCarouselSlide({ ctx, content, business, slideId, concept: concept?.trim() || undefined });
    }
    const result = await imageAgent.run({ business, content, conceptOverride: concept?.trim() || undefined });
    // NUEVO-v2 fix 1: los warnings de la generación se guardan EN la pieza (antes
    // se perdían). Así un fallo de overlay/resize queda visible en la UI.
    const generation = { ...result.data.generation, warnings: result.data.warnings };

    // Usuarios reales: subir a Storage y devolver URL liviana en vez del base64.
    if (
      ctx.isAuthenticated &&
      hasSupabaseAdminConfig() &&
      result.data.status === "generada" &&
      result.data.imageUrl.startsWith("data:image")
    ) {
      try {
        result.data.imageUrl = await uploadContentImage(ctx.userId, contentId, result.data.imageUrl);
      } catch (e) {
        // Si Storage falla devolvemos el base64 igual: la imagen no se pierde.
        console.warn("[LOCA] Upload a Storage falló:", e instanceof Error ? e.message : e);
      }
    }

    // Metadatos de generación en el jsonb de la pieza (prompt final + modelo + QA) …
    const patched: ContentItem = {
      ...content,
      imagePrompt: generation.prompt || content.imagePrompt,
      generation,
      imageProvider: result.data.provider,
      updatedAt: nowIso(),
    };
    await ctx.repo.upsertContent(ctx.userId, patched);
    // … y los campos de imagen en sus columnas (las escribe solo el servidor).
    await ctx.repo.setContentImage(ctx.userId, contentId, {
      imageUrl: result.data.status === "generada" ? result.data.imageUrl : undefined,
      imageStatus: result.data.status,
      imageError: result.data.error,
    });
    // NUEVO-v2 fix 4: generation va a su COLUMNA propia (server-only), para que el
    // sync del cliente —que reemplaza el `data` jsonb— no la borre (como las 301 filas).
    // No fatal: si la columna aún no existe (migración 0008 sin correr), la generación
    // ya quedó en el `data` jsonb vía upsertContent; solo se pierde la protección anti-sync
    // hasta correr la migración. Así el deploy no depende del timing de la migración.
    try {
      await ctx.repo.setContentGeneration(ctx.userId, contentId, generation);
    } catch (e) {
      console.warn("[LOCA] setContentGeneration falló (¿migración 0008 sin correr?):", e instanceof Error ? e.message : e);
    }

    await logAiUsage({ userId: ctx.userId, businessId, agent: "image", meta: result.meta });
    await logEvent({
      userId: ctx.userId,
      businessId,
      name: result.data.status === "generada" ? "image_generated" : "image_generation_failed",
      props: {
        contentId,
        provider: result.data.provider,
        model: generation.model,
        useCase: generation.useCase,
        family: generation.family,
        attempts: generation.attempts.length,
        overlayApplied: generation.overlayApplied,
        costUsd: generation.costUsd,
        error: result.data.error,
      },
      isAuthenticated: ctx.isAuthenticated,
    });
    // Eventos de la pipeline (QA fallido, suplente usado, regla sin rostro, etc.).
    for (const ev of generation.events) {
      await logEvent({ userId: ctx.userId, businessId, name: ev.name, props: { contentId, ...ev.props }, isAuthenticated: ctx.isAuthenticated });
    }

    return NextResponse.json(result);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Error generando imagen";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/**
 * Carrusel: genera la imagen de UNA slide y la persiste en la pieza.
 * Cada slide va en su propio request porque en Vercel Hobby una función tiene
 * 60 s y un carrusel entero (2 a 8 imágenes) no entra. El cliente dispara
 * una llamada por slide (lib/generators.ts) y mezcla cada respuesta por id.
 *
 * Persistencia: se relee la pieza justo antes de escribir y se reemplaza SOLO
 * esta slide (dos slides en paralelo no se pisan). La portada (order 0) es
 * también la imagen principal de la pieza (columnas image_*), así tarjetas,
 * export y métricas siguen funcionando sin saber de carruseles.
 */
async function generateCarouselSlide(args: {
  ctx: RepoContext;
  content: ContentItem;
  business: Parameters<typeof generateCarouselSlideImage>[0];
  slideId: string;
  concept?: string;
}) {
  const { ctx, content, business, slideId, concept } = args;
  const slide = (content.carouselSlides ?? []).find((s) => s.id === slideId);
  if (!slide) return NextResponse.json({ error: "Slide no encontrada" }, { status: 404 });

  const { slide: generated, result } = await generateCarouselSlideImage(business, content, slide, {
    conceptOverride: concept,
  });

  // Usuarios reales: subir a Storage (nombre con prefijo del contenido: la
  // limpieza al borrar la pieza/negocio lo encuentra por `${contentId}-`).
  let updated = generated;
  if (
    ctx.isAuthenticated &&
    hasSupabaseAdminConfig() &&
    updated.imageStatus === "generada" &&
    updated.imageUrl?.startsWith("data:image")
  ) {
    try {
      updated = { ...updated, imageUrl: await uploadContentImage(ctx.userId, `${content.id}-s${slide.order}`, updated.imageUrl) };
    } catch (e) {
      console.warn("[LOCA] Upload de slide a Storage falló:", e instanceof Error ? e.message : e);
    }
  }

  // Releer y reemplazar SOLO esta slide (otras slides pueden haber terminado mientras tanto).
  const fresh = (await ctx.repo.getContent(ctx.userId, content.businessId, content.id)) ?? content;
  const slides = (fresh.carouselSlides ?? content.carouselSlides ?? []).map((s) => (s.id === slideId ? updated : s));
  const isCover = slide.order === 0 || slides.findIndex((s) => s.id === slideId) === 0;
  const failed = slides.filter((s) => s.imageStatus === "error").length;
  const imageError = failed ? `${failed} slide${failed > 1 ? "s" : ""} sin imagen` : undefined;

  const patched: ContentItem = {
    ...fresh,
    carouselSlides: slides,
    ...(isCover ? { imagePrompt: updated.imagePrompt || fresh.imagePrompt, imageProvider: updated.imageProvider } : {}),
    updatedAt: nowIso(),
  };
  await ctx.repo.upsertContent(ctx.userId, patched);
  if (isCover) {
    await ctx.repo.setContentImage(ctx.userId, content.id, {
      imageUrl: updated.imageStatus === "generada" ? updated.imageUrl : undefined,
      imageStatus: updated.imageStatus,
      imageError: updated.imageError ?? imageError,
    });
    try {
      await ctx.repo.setContentGeneration(ctx.userId, content.id, updated.generation);
    } catch (e) {
      console.warn("[LOCA] setContentGeneration (portada) falló:", e instanceof Error ? e.message : e);
    }
  } else if (imageError || updated.imageStatus === "generada") {
    // Resumen de slides fallidas en la pieza (sin tocar la imagen principal).
    await ctx.repo.setContentImage(ctx.userId, content.id, { imageError });
  }

  await logAiUsage({ userId: ctx.userId, businessId: content.businessId, agent: "carousel-image", meta: result.meta });
  await logEvent({
    userId: ctx.userId,
    businessId: content.businessId,
    name: updated.imageStatus === "generada" ? "image_generated" : "image_generation_failed",
    props: {
      contentId: content.id,
      slideId,
      slideOrder: slide.order,
      provider: updated.generation?.provider,
      model: updated.generation?.model,
      useCase: updated.generation?.useCase,
      family: updated.generation?.family,
      attempts: updated.generation?.attempts.length,
      overlayApplied: updated.generation?.overlayApplied,
      costUsd: updated.generation?.costUsd,
      error: updated.imageError,
    },
    isAuthenticated: ctx.isAuthenticated,
  });
  for (const ev of updated.generation?.events ?? []) {
    await logEvent({ userId: ctx.userId, businessId: content.businessId, name: ev.name, props: { contentId: content.id, slideId, ...ev.props }, isAuthenticated: ctx.isAuthenticated });
  }

  const cover = slides[0];
  return NextResponse.json({
    data: {
      // Contrato compatible con el post simple (imagen principal = portada)…
      imageUrl: cover?.imageUrl || "",
      prompt: updated.imagePrompt,
      provider: updated.imageProvider ?? "mock",
      status: updated.imageStatus,
      error: updated.imageError,
      generation: updated.generation,
      warnings: updated.generation?.warnings ?? [],
      // … más la slide generada (el cliente la mezcla por id).
      slide: updated,
      slidesReady: slides.filter((s) => s.imageStatus === "generada").length,
      slidesTotal: slides.length,
    },
    meta: result.meta,
  });
}
