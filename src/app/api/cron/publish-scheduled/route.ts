import { NextRequest, NextResponse } from "next/server";
import { hasSupabaseAdminConfig } from "@/lib/supabase/admin";
import { supabaseRepository } from "@/lib/repository/supabase-repo";
import { publishContent } from "@/lib/publish/publish-content";
import { attemptedAfterSchedule, autoPublishState } from "@/lib/publish/schedule";
import { isPublished } from "@/lib/content-status";
import type { Business } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Máximo de piezas por corrida (cada publicación en IG puede tardar varios segundos). */
const MAX_PER_RUN = 8;
/** Tiempo máximo de la corrida antes de dejar el resto para la próxima. */
const TIME_BUDGET_MS = 45_000;

/**
 * Publicación programada (Vercel Schedules, ver vercel.json). Agnóstico de la
 * frecuencia: en Hobby corre cada 15 min (con jitter de hasta 15 min), en Pro
 * puede correr cada minuto; cada corrida publica lo que venció y nada más.
 *
 * Reglas (acordadas con Sebi, Semana 2):
 *  - Solo piezas que el usuario APROBÓ (status "aprobado"). Nada pendiente.
 *  - Fecha+hora de la pieza en hora local del negocio (inferida del país).
 *  - Si la hora pasó hace más de AUTO_PUBLISH_GRACE_MS no se publica sola
 *    (queda para "Publicar ahora" o cambiar la fecha).
 *  - Una sola corrida intenta cada pieza: si falla, queda el error en la pieza
 *    (alerta + "Reintentar publicación") y no se reintenta en loop.
 *
 * Auth: Vercel manda "Authorization: Bearer {CRON_SECRET}" automáticamente.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET no configurado" }, { status: 503 });
  }
  if (req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (!hasSupabaseAdminConfig()) {
    return NextResponse.json({ skipped: true, reason: "Supabase sin configurar" });
  }

  // `?dry=1` lista lo que publicaría sin publicar (diagnóstico).
  const dryRun = req.nextUrl.searchParams.get("dry") === "1";
  const startedAt = Date.now();
  const now = new Date();
  const summary = {
    checked: 0,
    due: 0,
    published: [] as Array<{ contentId: string; businessId: string; platforms: string[] }>,
    failed: [] as Array<{ contentId: string; businessId: string; error: string }>,
    skipped: { pending: 0, expired: 0, notScheduled: 0, alreadyPublished: 0, alreadyAttempted: 0 },
    deferred: 0,
    dryRun,
  };

  try {
    // Candidatas: aprobadas, con fecha ≤ mañana (margen por zonas horarias),
    // sin publicación registrada. El filtro fino (hora local, margen) va acá.
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const candidates = await supabaseRepository.listApprovedForAutoPublish({ dateUpTo: tomorrow, limit: 200 });
    summary.checked = candidates.length;

    // Negocio por id (una lectura por negocio, no por pieza).
    const businesses = new Map<string, Business | null>();
    const bizOf = async (userId: string, businessId: string) => {
      const key = `${userId}/${businessId}`;
      if (!businesses.has(key)) businesses.set(key, await supabaseRepository.getBusiness(userId, businessId));
      return businesses.get(key) ?? null;
    };

    const due: Array<{ userId: string; business: Business; content: (typeof candidates)[number]["content"]; at: number }> = [];
    for (const { userId, content } of candidates) {
      if (isPublished(content)) {
        summary.skipped.alreadyPublished++;
        continue;
      }
      const business = await bizOf(userId, content.businessId);
      if (!business) {
        summary.skipped.notScheduled++;
        continue;
      }
      const state = autoPublishState(content, business, now.getTime());
      if (state === "pending") summary.skipped.pending++;
      else if (state === "expired") summary.skipped.expired++;
      else if (state === "not_scheduled") summary.skipped.notScheduled++;
      else if (attemptedAfterSchedule(content, business)) summary.skipped.alreadyAttempted++;
      else {
        const at = Date.parse(`${content.scheduledDate}T${content.scheduledTime || "00:00"}`) || 0;
        due.push({ userId, business, content, at });
      }
    }
    summary.due = due.length;
    due.sort((a, b) => a.at - b.at);

    if (dryRun) {
      return NextResponse.json({
        ...summary,
        wouldPublish: due.map((d) => ({
          contentId: d.content.id,
          businessId: d.business.id,
          business: d.business.name,
          scheduledDate: d.content.scheduledDate,
          scheduledTime: d.content.scheduledTime,
        })),
      });
    }

    let processed = 0;
    for (const { userId, business, content } of due) {
      if (processed >= MAX_PER_RUN || Date.now() - startedAt > TIME_BUDGET_MS) {
        summary.deferred++;
        continue;
      }
      processed++;
      // Reclamar la pieza antes de publicar: si dos corridas se solapan, la
      // segunda la ve con publishAttemptedAt posterior a la hora y la saltea.
      const claimedAt = new Date().toISOString();
      await supabaseRepository.upsertContent(userId, {
        ...content,
        publishAttemptedAt: claimedAt,
        updatedAt: claimedAt,
      });
      try {
        const outcome = await publishContent({
          userId,
          business,
          content: { ...content, publishAttemptedAt: claimedAt },
          repo: supabaseRepository,
          trigger: "scheduled",
        });
        if (outcome.primary) {
          summary.published.push({ contentId: content.id, businessId: business.id, platforms: outcome.published });
        } else {
          summary.failed.push({
            contentId: content.id,
            businessId: business.id,
            error: outcome.failed.map((f) => `${f.platform}: ${f.error}`).join(" · ") || "No se pudo publicar",
          });
        }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Error publicando";
        summary.failed.push({ contentId: content.id, businessId: business.id, error: msg });
        try {
          await supabaseRepository.upsertContent(userId, {
            ...content,
            publishError: msg,
            publishAttemptedAt: claimedAt,
            updatedAt: new Date().toISOString(),
          });
        } catch {
          /* no cortar la corrida por un fallo al registrar */
        }
      }
    }

    if (summary.failed.length) console.warn("[cron/publish-scheduled] fallidas", summary.failed);
    console.log(
      `[cron/publish-scheduled] candidatas=${summary.checked} vencidas=${summary.due} publicadas=${summary.published.length} fallidas=${summary.failed.length} diferidas=${summary.deferred}`
    );
    return NextResponse.json(summary);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Error en publicación programada";
    console.error("[cron/publish-scheduled]", msg);
    return NextResponse.json({ error: msg, ...summary }, { status: 500 });
  }
}
