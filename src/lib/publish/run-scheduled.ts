// ─────────────────────────────────────────────────────────────
// Corrida de publicación programada. La dispara el cron
// (/api/cron/publish-scheduled) y, en modo simulación, el backoffice.
//
// Reglas (acordadas con Sebi, Semana 2):
//  - Solo piezas que el usuario APROBÓ (status "aprobado"). Nada pendiente.
//  - Fecha+hora de la pieza en hora local del negocio (inferida del país).
//  - Si la hora pasó hace más de AUTO_PUBLISH_GRACE_MS no se publica sola
//    (queda para "Publicar ahora" o cambiar la fecha).
//  - Una sola corrida intenta cada pieza: si falla, queda el error en la pieza
//    (alerta + "Reintentar publicación") y no se reintenta en loop.
// ─────────────────────────────────────────────────────────────
import { supabaseRepository } from "@/lib/repository/supabase-repo";
import { publishContent } from "@/lib/publish/publish-content";
import { attemptedAfterSchedule, autoPublishState, businessTimeZone } from "@/lib/publish/schedule";
import { isPublished } from "@/lib/content-status";
import type { Business, ContentItem } from "@/lib/types";

/** Máximo de piezas por corrida (cada publicación en IG puede tardar varios segundos). */
export const MAX_PER_RUN = 8;
/** Tiempo máximo de la corrida antes de dejar el resto para la próxima. */
const TIME_BUDGET_MS = 45_000;

export interface ScheduledRunSummary {
  checked: number;
  due: number;
  published: Array<{ contentId: string; businessId: string; business: string; title: string; platforms: string[] }>;
  failed: Array<{ contentId: string; businessId: string; business: string; title: string; error: string }>;
  skipped: { pending: number; expired: number; notScheduled: number; alreadyPublished: number; alreadyAttempted: number };
  deferred: number;
  dryRun: boolean;
  /** Solo en dryRun: lo que publicaría. */
  wouldPublish?: Array<{
    contentId: string;
    businessId: string;
    business: string;
    title: string;
    scheduledDate?: string;
    scheduledTime?: string;
    timeZone: string;
  }>;
}

type Due = { userId: string; business: Business; content: ContentItem; at: number };

export async function runScheduledPublish(opts: { dryRun: boolean; now?: Date }): Promise<ScheduledRunSummary> {
  const { dryRun } = opts;
  const now = opts.now ?? new Date();
  const startedAt = Date.now();
  const summary: ScheduledRunSummary = {
    checked: 0,
    due: 0,
    published: [],
    failed: [],
    skipped: { pending: 0, expired: 0, notScheduled: 0, alreadyPublished: 0, alreadyAttempted: 0 },
    deferred: 0,
    dryRun,
  };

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

  const due: Due[] = [];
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
    summary.wouldPublish = due.map((d) => ({
      contentId: d.content.id,
      businessId: d.business.id,
      business: d.business.name,
      title: d.content.title,
      scheduledDate: d.content.scheduledDate,
      scheduledTime: d.content.scheduledTime,
      timeZone: businessTimeZone(d.business),
    }));
    return summary;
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
    const base = { contentId: content.id, businessId: business.id, business: business.name, title: content.title };
    try {
      const outcome = await publishContent({
        userId,
        business,
        content: { ...content, publishAttemptedAt: claimedAt },
        repo: supabaseRepository,
        trigger: "scheduled",
      });
      if (outcome.primary) {
        summary.published.push({ ...base, platforms: outcome.published });
      } else {
        summary.failed.push({
          ...base,
          error: outcome.failed.map((f) => `${f.platform}: ${f.error}`).join(" · ") || "No se pudo publicar",
        });
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Error publicando";
      summary.failed.push({ ...base, error: msg });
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

  return summary;
}
