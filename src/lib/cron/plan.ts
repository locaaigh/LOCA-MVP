// ─────────────────────────────────────────────────────────────
// Plan de Vercel y schedules configurados. Módulo PURO (lo importa también el
// cliente): sin red, sin DB, sin env.
//
// ÚNICO switch al cambiar de plan: CRON_PLAN. Junto con la frecuencia en
// vercel.json determina la demora máxima que la app le avisa al usuario
// ("puede demorar hasta N min") y los límites que muestra el backoffice.
// ─────────────────────────────────────────────────────────────
import vercelConfig from "../../../vercel.json";

export type CronPlan = "hobby" | "pro";

/** Plan de Vercel actual. Cambiar a "pro" al pagar (y bajar la frecuencia en vercel.json). */
export const CRON_PLAN: CronPlan = "hobby";

export interface PlanLimits {
  label: string;
  /** Tope de corridas de schedules por período de facturación (null = sin tope publicado). */
  runsPerMonth: number | null;
  /** Frecuencia mínima permitida (minutos). */
  minIntervalMin: number;
  /** Jitter que Vercel agrega a cada corrida (minutos). */
  jitterMin: number;
  /** Costo mensual fijo del plan (USD). */
  monthlyUsd: number;
}

export const PLAN_LIMITS: Record<CronPlan, PlanLimits> = {
  hobby: { label: "Hobby (gratuito)", runsPerMonth: 5000, minIntervalMin: 15, jitterMin: 15, monthlyUsd: 0 },
  pro: { label: "Pro", runsPerMonth: null, minIntervalMin: 1, jitterMin: 1, monthlyUsd: 20 },
};

export type CronJobId = "publish-scheduled" | "meta-refresh-tokens";

export interface CronJob {
  id: CronJobId;
  label: string;
  description: string;
  path: string;
  /** Expresión cron tal como está en vercel.json. */
  schedule: string;
  /** Intervalo entre corridas (minutos), derivado de la expresión; null si no se pudo leer. */
  intervalMin: number | null;
}

type VercelSchedules = Record<string, { schedule: string; path: string; requestMethod?: string }>;

const JOB_META: Record<CronJobId, { label: string; description: string }> = {
  "publish-scheduled": {
    label: "Publicación programada",
    description: "Publica las piezas aprobadas cuya fecha y hora ya pasaron.",
  },
  "meta-refresh-tokens": {
    label: "Renovación de tokens",
    description: "Renueva los tokens de Meta, Instagram y LinkedIn que vencen en menos de 14 días.",
  },
};

/**
 * Intervalo en minutos de una expresión cron de 5 campos, para las formas
 * que usamos: "* * * * *" (1), "*\/N * * * *" (N), "0 *\/N * * *" (N·60),
 * "M H * * *" (1440). Cualquier otra → null.
 */
export function cronIntervalMinutes(expr: string): number | null {
  const f = expr.trim().split(/\s+/);
  if (f.length !== 5) return null;
  const [min, hour, dom, mon, dow] = f;
  if (dom !== "*" || mon !== "*" || dow !== "*") return null;
  if (hour === "*") {
    if (min === "*") return 1;
    const m = /^\*\/(\d+)$/.exec(min);
    return m ? Number(m[1]) : null;
  }
  if (/^\d+$/.test(min)) {
    if (/^\d+$/.test(hour)) return 1440;
    const h = /^\*\/(\d+)$/.exec(hour);
    return h ? Number(h[1]) * 60 : null;
  }
  return null;
}

/** Jobs definidos en vercel.json (en el orden del archivo). */
export function cronJobs(): CronJob[] {
  const schedules = ((vercelConfig as { schedules?: VercelSchedules }).schedules ?? {}) as VercelSchedules;
  return (Object.keys(schedules) as CronJobId[])
    .filter((id) => id in JOB_META)
    .map((id) => ({
      id,
      ...JOB_META[id],
      path: schedules[id].path,
      schedule: schedules[id].schedule,
      intervalMin: cronIntervalMinutes(schedules[id].schedule),
    }));
}

/** Corridas por mes (30 días) que genera un job con ese intervalo. */
export function runsPerMonth(intervalMin: number | null): number {
  if (!intervalMin || intervalMin <= 0) return 0;
  return Math.ceil((30 * 24 * 60) / intervalMin);
}

/** Corridas por mes de TODOS los jobs configurados (lo que consume del tope del plan). */
export function expectedRunsPerMonth(): number {
  return cronJobs().reduce((acc, j) => acc + runsPerMonth(j.intervalMin), 0);
}

/**
 * Demora máxima (minutos) entre la hora programada de una pieza y su
 * publicación: intervalo del job + jitter del plan. Es lo que la app avisa.
 */
export function maxPublishDelayMinutes(plan: CronPlan = CRON_PLAN): number {
  const job = cronJobs().find((j) => j.id === "publish-scheduled");
  const interval = job?.intervalMin ?? PLAN_LIMITS[plan].minIntervalMin;
  return interval + PLAN_LIMITS[plan].jitterMin;
}

/** Inconsistencias entre el plan declarado y vercel.json (Vercel rechazaría el deploy o no corre). */
export function planWarnings(plan: CronPlan = CRON_PLAN): string[] {
  const out: string[] = [];
  const limits = PLAN_LIMITS[plan];
  for (const j of cronJobs()) {
    if (j.intervalMin == null) out.push(`No se pudo leer la frecuencia de "${j.id}" (${j.schedule}).`);
    else if (j.intervalMin < limits.minIntervalMin)
      out.push(`"${j.id}" corre cada ${j.intervalMin} min pero el plan ${limits.label} permite como mínimo cada ${limits.minIntervalMin} min.`);
  }
  if (limits.runsPerMonth != null && expectedRunsPerMonth() > limits.runsPerMonth)
    out.push(`Los schedules suman ${expectedRunsPerMonth()} corridas/mes y el plan permite ${limits.runsPerMonth}: Vercel va a saltear corridas.`);
  return out;
}
