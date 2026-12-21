import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/supabase/server";
import { resolveContent, jsonError } from "@/lib/repository/resolve";
import { logEvent } from "@/lib/events";
import { publishContent } from "@/lib/publish/publish-content";
import type { Channel } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type PublishBody = {
  businessId: string;
  contentId: string;
  /** Si se pasa, publica SOLO en esa plataforma (reintento puntual). Si no, se
   *  publica en todas las plataformas destino de la pieza (crosspost). */
  platform?: "instagram" | "facebook" | "linkedin";
};

const PLATFORM_BY_KEY: Record<NonNullable<PublishBody["platform"]>, Channel> = {
  instagram: "Instagram",
  facebook: "Facebook",
  linkedin: "LinkedIn",
};

/**
 * "Publicar ahora": publica una pieza en TODAS sus plataformas destino
 * (crosspost) y registra el resultado de cada una. La lógica vive en
 * lib/publish/publish-content.ts (compartida con el cron de programadas).
 * Ver PLAN-v2 item 11 / A.
 */
export async function POST(req: NextRequest) {
  let businessId = "";
  let contentId = "";
  try {
    const userId = await getSessionUserId();
    if (!userId) {
      return NextResponse.json({ error: "Necesitás una cuenta para publicar" }, { status: 401 });
    }

    const body = (await req.json()) as PublishBody;
    businessId = body.businessId;
    contentId = body.contentId;
    if (!businessId || !contentId) {
      return NextResponse.json({ error: "Faltan businessId o contentId" }, { status: 400 });
    }

    const resolved = await resolveContent(req, businessId, contentId);
    if ("error" in resolved) return jsonError(resolved);
    const { ctx, business, content } = resolved;

    const outcome = await publishContent({
      userId,
      business,
      content,
      repo: ctx.repo,
      platforms: body.platform ? [PLATFORM_BY_KEY[body.platform] ?? "Instagram"] : undefined,
      trigger: "manual",
    });

    // Si NO se pudo publicar en ninguna plataforma, es un error.
    if (!outcome.primary) {
      return NextResponse.json(
        {
          error: outcome.failed.map((f) => `${f.platform}: ${f.error}`).join(" · ") || "No se pudo publicar",
          results: outcome.results,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      results: outcome.results,
      published: outcome.published,
      failed: outcome.failed,
      // Compatibilidad con el shape previo (plataforma principal).
      platform: outcome.primary.platform,
      mediaId: outcome.primary.mediaId,
      permalink: outcome.primary.url,
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Error publicando";
    console.error("[meta/publish]", msg);
    await logEvent({
      userId: await getSessionUserId(),
      businessId: businessId || null,
      name: "content_publish_failed",
      props: { contentId: contentId || null, error: msg, trigger: "manual" },
    });
    try {
      if (businessId && contentId) {
        const resolved = await resolveContent(req, businessId, contentId);
        if (!("error" in resolved)) {
          await resolved.ctx.repo.upsertContent(resolved.ctx.userId, {
            ...resolved.content,
            publishError: msg,
            publishAttemptedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }
      }
    } catch {
      /* no bloquear la respuesta de error por un fallo al registrar */
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
