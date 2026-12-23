import { NextRequest, NextResponse } from "next/server";
import { hasSupabaseAdminConfig } from "@/lib/supabase/admin";
import { runScheduledPublish } from "@/lib/publish/run-scheduled";
import { recordCronRun } from "@/lib/cron/runs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Publicación programada (Vercel Schedules, ver vercel.json). Agnóstico de la
 * frecuencia: en Hobby corre cada 15 min (con jitter de hasta 15 min), en Pro
 * puede correr cada minuto; cada corrida publica lo que venció y nada más.
 * La lógica vive en lib/publish/run-scheduled.ts; cada corrida queda
 * registrada en cron_runs (se ve en /admin/auto-publish).
 *
 * Auth: Vercel manda "Authorization: Bearer {CRON_SECRET}" automáticamente.
 * `?dry=1` lista lo que publicaría sin publicar (diagnóstico).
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

  const dryRun = req.nextUrl.searchParams.get("dry") === "1";
  const startedAt = new Date();
  try {
    const summary = await runScheduledPublish({ dryRun, now: startedAt });
    if (summary.failed.length) console.warn("[cron/publish-scheduled] fallidas", summary.failed);
    console.log(
      `[cron/publish-scheduled] candidatas=${summary.checked} vencidas=${summary.due} publicadas=${summary.published.length} fallidas=${summary.failed.length} diferidas=${summary.deferred}${dryRun ? " (dry)" : ""}`
    );
    if (!dryRun) {
      await recordCronRun({ job: "publish-scheduled", trigger: "schedule", startedAt, ok: true, summary: { ...summary } });
    }
    return NextResponse.json(summary);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Error en publicación programada";
    console.error("[cron/publish-scheduled]", msg);
    if (!dryRun) {
      await recordCronRun({ job: "publish-scheduled", trigger: "schedule", startedAt, ok: false, error: msg });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
