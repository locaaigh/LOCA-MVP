import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin";
import { hasSupabaseAdminConfig } from "@/lib/supabase/admin";
import { supabaseRepository } from "@/lib/repository/supabase-repo";
import {
  CRON_PLAN,
  PLAN_LIMITS,
  cronJobs,
  expectedRunsPerMonth,
  maxPublishDelayMinutes,
  planWarnings,
  runsPerMonth,
  type CronJob,
} from "@/lib/cron/plan";
import {
  countScheduledRunsSince,
  cronRunsTableExists,
  lastScheduledRun,
  listCronRuns,
  type CronRun,
} from "@/lib/cron/runs";
import { runScheduledPublish, type ScheduledRunSummary } from "@/lib/publish/run-scheduled";
import { recordCronRun } from "@/lib/cron/runs";
import {
  AUTO_PUBLISH_GRACE_MS,
  autoPublishState,
  attemptedAfterSchedule,
  businessTimeZone,
  scheduledAtUtcMs,
  type AutoPublishState,
} from "@/lib/publish/schedule";
import { isPublished } from "@/lib/content-status";
import type { Business } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// 404 (no 403) para no-admins: no confirmamos que la ruta existe.
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

export type JobStatus = "ok" | "late" | "error" | "never";

export interface JobView extends CronJob {
  expectedRunsPerMonth: number;
  /** Demora máxima entre corridas que consideramos normal (intervalo + jitter). */
  maxGapMin: number;
  lastRun: CronRun | null;
  status: JobStatus;
  /** Minutos desde la última corrida. */
  sinceLastMin: number | null;
}

export interface UpcomingPiece {
  contentId: string;
  businessId: string;
  business: string;
  title: string;
  channel: string;
  scheduledDate?: string;
  scheduledTime?: string;
  timeZone: string;
  scheduledAtUtc: string | null;
  state: AutoPublishState | "already_attempted";
}

export interface AutoPublishStatus {
  generatedAt: string;
  plan: {
    id: string;
    label: string;
    runsPerMonth: number | null;
    minIntervalMin: number;
    jitterMin: number;
    monthlyUsd: number;
    maxPublishDelayMin: number;
    graceHours: number;
    warnings: string[];
  };
  tableReady: boolean;
  month: {
    since: string;
    daysElapsed: number;
    daysInMonth: number;
    /** Corridas registradas este mes (disparadas por Vercel). */
    runs: number;
    byJob: Record<string, number>;
    /** Lo que deberían sumar los schedules en un mes de 30 días. */
    expected: number;
    cap: number | null;
    pct: number | null;
    projected: number;
    status: "ok" | "warn" | "over" | "unknown";
  };
  jobs: JobView[];
  recentRuns: CronRun[];
  upcoming: UpcomingPiece[];
  upcomingCounts: Record<string, number>;
  recentPublished: Array<{ at: string; business: string; title: string; platforms: string[]; contentId: string }>;
  recentFailed: Array<{ at: string; business: string; title: string; error: string; contentId: string }>;
}

function minutesBetween(a: number, b: number): number {
  return Math.round(Math.abs(a - b) / 60_000);
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) return notFound();
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: "Supabase sin configurar" }, { status: 503 });

  const now = new Date();
  const limits = PLAN_LIMITS[CRON_PLAN];
  const tableReady = await cronRunsTableExists();

  // ── Jobs: última corrida y estado ──
  const jobs: JobView[] = [];
  for (const job of cronJobs()) {
    const lastRun = tableReady ? await lastScheduledRun(job.id) : null;
    const maxGapMin = (job.intervalMin ?? limits.minIntervalMin) + limits.jitterMin;
    const sinceLastMin = lastRun ? minutesBetween(now.getTime(), Date.parse(lastRun.startedAt)) : null;
    let status: JobStatus = "never";
    if (lastRun) {
      if (sinceLastMin != null && sinceLastMin > maxGapMin * 2) status = "late";
      else if (!lastRun.ok) status = "error";
      else status = "ok";
    }
    jobs.push({ ...job, expectedRunsPerMonth: runsPerMonth(job.intervalMin), maxGapMin, lastRun, status, sinceLastMin });
  }

  // ── Consumo del mes (calendario; Vercel factura por su propio ciclo, aprox.) ──
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  const daysElapsed = Math.max(1 / 24, (now.getTime() - since.getTime()) / 86_400_000);
  const byJob = tableReady ? await countScheduledRunsSince(since) : {};
  const runs = Object.values(byJob).reduce((a, b) => a + b, 0);
  const projected = Math.round((runs / daysElapsed) * daysInMonth);
  const cap = limits.runsPerMonth;
  const pct = cap ? Math.round((runs / cap) * 100) : null;
  let monthStatus: AutoPublishStatus["month"]["status"] = "ok";
  if (!tableReady) monthStatus = "unknown";
  else if (cap && runs >= cap) monthStatus = "over";
  else if (cap && (pct! >= 80 || projected > cap)) monthStatus = "warn";

  // ── Piezas aprobadas por salir (próximos 7 días) y vencidas ──
  const in7 = new Date(now.getTime() + 7 * 86_400_000).toISOString().slice(0, 10);
  const candidates = await supabaseRepository.listApprovedForAutoPublish({ dateUpTo: in7, limit: 300 });
  const bizCache = new Map<string, Business | null>();
  const upcoming: UpcomingPiece[] = [];
  const upcomingCounts: Record<string, number> = {};
  for (const { userId, content } of candidates) {
    if (isPublished(content)) continue;
    const key = `${userId}/${content.businessId}`;
    if (!bizCache.has(key)) bizCache.set(key, await supabaseRepository.getBusiness(userId, content.businessId));
    const business = bizCache.get(key);
    if (!business) continue;
    let state: UpcomingPiece["state"] = autoPublishState(content, business, now.getTime());
    if (state === "due" && attemptedAfterSchedule(content, business)) state = "already_attempted";
    upcomingCounts[state] = (upcomingCounts[state] || 0) + 1;
    const at = scheduledAtUtcMs(content, business);
    upcoming.push({
      contentId: content.id,
      businessId: business.id,
      business: business.name,
      title: content.title,
      channel: content.channel,
      scheduledDate: content.scheduledDate,
      scheduledTime: content.scheduledTime,
      timeZone: businessTimeZone(business),
      scheduledAtUtc: at != null ? new Date(at).toISOString() : null,
      state,
    });
  }
  const order: Record<string, number> = { due: 0, already_attempted: 1, pending: 2, expired: 3, not_scheduled: 4 };
  upcoming.sort(
    (a, b) => order[a.state] - order[b.state] || (a.scheduledAtUtc || "").localeCompare(b.scheduledAtUtc || "")
  );

  // ── Historial de corridas de publicación y lo que salió / falló ──
  const recentRuns = tableReady ? await listCronRuns("publish-scheduled", 40) : [];
  const recentPublished: AutoPublishStatus["recentPublished"] = [];
  const recentFailed: AutoPublishStatus["recentFailed"] = [];
  for (const r of recentRuns) {
    const s = r.summary as unknown as ScheduledRunSummary | null;
    if (!s) continue;
    for (const p of s.published ?? []) {
      if (recentPublished.length < 20)
        recentPublished.push({ at: r.startedAt, business: p.business, title: p.title, platforms: p.platforms, contentId: p.contentId });
    }
    for (const f of s.failed ?? []) {
      if (recentFailed.length < 20)
        recentFailed.push({ at: r.startedAt, business: f.business, title: f.title, error: f.error, contentId: f.contentId });
    }
  }

  const body: AutoPublishStatus = {
    generatedAt: now.toISOString(),
    plan: {
      id: CRON_PLAN,
      label: limits.label,
      runsPerMonth: limits.runsPerMonth,
      minIntervalMin: limits.minIntervalMin,
      jitterMin: limits.jitterMin,
      monthlyUsd: limits.monthlyUsd,
      maxPublishDelayMin: maxPublishDelayMinutes(),
      graceHours: AUTO_PUBLISH_GRACE_MS / 3_600_000,
      warnings: planWarnings(),
    },
    tableReady,
    month: {
      since: since.toISOString(),
      daysElapsed: Math.round(daysElapsed * 10) / 10,
      daysInMonth,
      runs,
      byJob,
      expected: expectedRunsPerMonth(),
      cap,
      pct,
      projected,
      status: monthStatus,
    },
    jobs,
    recentRuns,
    upcoming: upcoming.slice(0, 80),
    upcomingCounts,
    recentPublished,
    recentFailed,
  };
  return NextResponse.json(body);
}

/** Simulación: corre la lógica del cron en modo dry-run (no publica nada). */
export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return notFound();
  if (!hasSupabaseAdminConfig()) return NextResponse.json({ error: "Supabase sin configurar" }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { action?: string };
  if (body.action !== "dry-run") return NextResponse.json({ error: "Acción inválida" }, { status: 400 });

  const startedAt = new Date();
  try {
    const summary = await runScheduledPublish({ dryRun: true, now: startedAt });
    await recordCronRun({
      job: "publish-scheduled",
      trigger: "admin_dry",
      startedAt,
      ok: true,
      summary: { ...summary, by: session.email },
    });
    return NextResponse.json(summary);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Error en la simulación";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
