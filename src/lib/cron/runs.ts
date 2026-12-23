// ─────────────────────────────────────────────────────────────
// Registro de corridas de los crons en `cron_runs` (migración 0015).
// SOLO server. Escribe con service role; tolera que la tabla no exista.
// ─────────────────────────────────────────────────────────────
import { getSupabaseAdmin, hasSupabaseAdminConfig } from "@/lib/supabase/admin";
import type { CronJobId } from "./plan";

export type CronTrigger = "schedule" | "admin_dry";

export interface CronRun {
  id: number;
  job: CronJobId;
  trigger: CronTrigger;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  ok: boolean;
  summary: Record<string, unknown> | null;
  error: string | null;
}

type Row = {
  id: number;
  job: string;
  trigger: string;
  started_at: string;
  finished_at: string;
  duration_ms: number;
  ok: boolean;
  summary: Record<string, unknown> | null;
  error: string | null;
};

function fromRow(r: Row): CronRun {
  return {
    id: r.id,
    job: r.job as CronJobId,
    trigger: r.trigger as CronTrigger,
    startedAt: r.started_at,
    finishedAt: r.finished_at,
    durationMs: r.duration_ms,
    ok: r.ok,
    summary: r.summary,
    error: r.error,
  };
}

/** Deja constancia de una corrida. Nunca lanza: un fallo acá no debe romper el cron. */
export async function recordCronRun(run: {
  job: CronJobId;
  trigger: CronTrigger;
  startedAt: Date;
  ok: boolean;
  summary?: Record<string, unknown>;
  error?: string;
}): Promise<void> {
  if (!hasSupabaseAdminConfig()) return;
  try {
    const finished = new Date();
    const { error } = await getSupabaseAdmin().from("cron_runs").insert({
      job: run.job,
      trigger: run.trigger,
      started_at: run.startedAt.toISOString(),
      finished_at: finished.toISOString(),
      duration_ms: finished.getTime() - run.startedAt.getTime(),
      ok: run.ok,
      summary: run.summary ?? null,
      error: run.error ?? null,
    });
    if (error) console.warn("[cron_runs] no se pudo registrar:", error.message);
  } catch (e) {
    console.warn("[cron_runs] no se pudo registrar:", e instanceof Error ? e.message : e);
  }
}

/** ¿Existe la tabla? (para que el backoffice avise si falta la migración). */
export async function cronRunsTableExists(): Promise<boolean> {
  if (!hasSupabaseAdminConfig()) return false;
  const { error } = await getSupabaseAdmin().from("cron_runs").select("id").limit(1);
  return !error;
}

/** Últimas corridas de un job (más reciente primero). */
export async function listCronRuns(job: CronJobId, limit = 30): Promise<CronRun[]> {
  if (!hasSupabaseAdminConfig()) return [];
  const { data, error } = await getSupabaseAdmin()
    .from("cron_runs")
    .select("*")
    .eq("job", job)
    .order("started_at", { ascending: false })
    .limit(limit);
  if (error) return [];
  return (data as Row[]).map(fromRow);
}

/** Última corrida disparada por Vercel (sin contar simulaciones del admin). */
export async function lastScheduledRun(job: CronJobId): Promise<CronRun | null> {
  if (!hasSupabaseAdminConfig()) return null;
  const { data, error } = await getSupabaseAdmin()
    .from("cron_runs")
    .select("*")
    .eq("job", job)
    .eq("trigger", "schedule")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return fromRow(data as Row);
}

/** Corridas disparadas por Vercel desde `since` (todas los jobs): consumo del tope del plan. */
export async function countScheduledRunsSince(since: Date): Promise<Record<string, number>> {
  if (!hasSupabaseAdminConfig()) return {};
  const { data, error } = await getSupabaseAdmin()
    .from("cron_runs")
    .select("job")
    .eq("trigger", "schedule")
    .gte("started_at", since.toISOString())
    .limit(20000);
  if (error) return {};
  const out: Record<string, number> = {};
  for (const r of data as Array<{ job: string }>) out[r.job] = (out[r.job] || 0) + 1;
  return out;
}
