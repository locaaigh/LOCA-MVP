"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, useToast } from "@/components/ui";
import { AlertTriangle, CheckCircle2, Clock, Play, RefreshCw } from "lucide-react";
import type { AutoPublishStatus, JobView, UpcomingPiece } from "@/app/api/admin/auto-publish/route";
import type { ScheduledRunSummary } from "@/lib/publish/run-scheduled";

// ─────────────────────────────────────────────────────────────
// Backoffice: publicaciones automáticas (Vercel Schedules).
// Plan actual y sus límites, consumo de corridas del mes, última corrida de
// cada cron (y si dejó de correr), piezas aprobadas por salir, historial.
// Fuente: cron_runs (migración 0015) + vercel.json + lib/cron/plan.ts.
// ─────────────────────────────────────────────────────────────

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${d.toLocaleDateString("es-AR")} ${d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}`;
}
function fmtAgo(min: number | null): string {
  if (min == null) return "nunca";
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `hace ${h} h ${min % 60} min`;
  return `hace ${Math.floor(h / 24)} días`;
}
function fmtLocal(p: UpcomingPiece): string {
  if (!p.scheduledDate) return "sin fecha";
  const [y, m, d] = p.scheduledDate.split("-");
  return `${d}/${m}/${y.slice(2)}${p.scheduledTime ? ` · ${p.scheduledTime} hs` : ""}`;
}
function fmtMs(ms: number): string {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

const JOB_STATUS: Record<JobView["status"], { label: string; cls: string }> = {
  ok: { label: "Corriendo", cls: "bg-lima-100 text-lima-700 dark:bg-lima-900/50 dark:text-lima-300" },
  late: { label: "No está corriendo", cls: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300" },
  error: { label: "Última corrida con error", cls: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200" },
  never: { label: "Sin corridas registradas", cls: "bg-surface-muted text-muted-foreground" },
};

const PIECE_STATE: Record<UpcomingPiece["state"], { label: string; tone: "lima" | "green" | "default" }> = {
  due: { label: "Por salir ahora", tone: "lima" },
  already_attempted: { label: "Ya intentada", tone: "default" },
  pending: { label: "Programada", tone: "green" },
  expired: { label: "Vencida (manual)", tone: "default" },
  not_scheduled: { label: "Sin fecha", tone: "default" },
};

function Pill({ label, cls }: { label: string; cls: string }) {
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${cls}`}>{label}</span>;
}

function Alert({ tone, children }: { tone: "warn" | "error" | "info"; children: React.ReactNode }) {
  const cls =
    tone === "error"
      ? "border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
      : tone === "warn"
        ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        : "border-accent-subtle-ring bg-accent-subtle-bg text-foreground";
  return (
    <div className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${cls}`}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

export default function AutoPublishAdminPage() {
  const { show, node } = useToast();
  const [data, setData] = useState<AutoPublishStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [dry, setDry] = useState<ScheduledRunSummary | null>(null);
  const [dryRunning, setDryRunning] = useState(false);

  async function reload() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auto-publish");
      if (!res.ok) throw new Error(String(res.status));
      setData(await res.json());
    } catch {
      show("No se pudo cargar el estado.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runDry() {
    setDryRunning(true);
    try {
      const res = await fetch("/api/admin/auto-publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "dry-run" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setDry(json);
      show("Simulación lista (no se publicó nada).");
    } catch (e) {
      show(e instanceof Error ? e.message : "Error");
    } finally {
      setDryRunning(false);
    }
  }

  if (!data) return <p className="text-sm text-muted-foreground">{loading ? "Cargando…" : "Sin datos."}</p>;
  const { plan, month, jobs } = data;
  const publishJob = jobs.find((j) => j.id === "publish-scheduled");

  return (
    <div className="space-y-6">
      {node}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-foreground">Publicaciones automáticas</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Estado de los crons de Vercel, consumo del mes y qué piezas aprobadas están por salir.
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={reload} disabled={loading}>
            <RefreshCw className="h-3.5 w-3.5" /> Actualizar
          </Button>
          <Button size="sm" variant="primary" onClick={runDry} disabled={dryRunning}>
            <Play className="h-3.5 w-3.5" /> {dryRunning ? "Simulando…" : "Simular corrida"}
          </Button>
        </div>
      </div>

      {!data.tableReady && (
        <Alert tone="warn">
          Falta la migración <code>0015_cron_runs.sql</code> en Supabase. Los crons funcionan igual, pero no queda registro
          de las corridas: no se puede saber cuándo corrió por última vez ni cuánto se consumió del tope.
        </Alert>
      )}
      {plan.warnings.map((w) => (
        <Alert key={w} tone="error">
          {w}
        </Alert>
      ))}
      {publishJob?.status === "late" && (
        <Alert tone="error">
          La publicación programada no corre desde {fmtAgo(publishJob.sinceLastMin)} (lo normal es cada{" "}
          {publishJob.maxGapMin} min como mucho). Posibles causas: se alcanzó el tope mensual de corridas del plan, el
          schedule no está activo en Vercel, o <code>CRON_SECRET</code> cambió. Mientras tanto no se publica nada solo.
        </Alert>
      )}
      {month.status === "over" && (
        <Alert tone="error">
          Se alcanzó el tope de {month.cap} corridas del mes. Vercel saltea las corridas hasta el mes que viene: las
          piezas aprobadas no van a salir solas. Publicarlas con "Publicar ahora" o pasar a Pro.
        </Alert>
      )}
      {month.status === "warn" && (
        <Alert tone="warn">
          Consumo alto: {month.runs} de {month.cap} corridas ({month.pct}%), proyección a fin de mes {month.projected}.
        </Alert>
      )}

      {/* Plan y consumo */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Plan de Vercel</p>
          <p className="mt-1 text-xl font-black text-foreground">{plan.label}</p>
          <dl className="mt-3 space-y-1.5 text-sm">
            <Row k="Costo fijo" v={plan.monthlyUsd ? `US$ ${plan.monthlyUsd}/mes` : "gratis"} />
            <Row k="Frecuencia mínima" v={`cada ${plan.minIntervalMin} min, jitter ${plan.jitterMin} min`} />
            <Row k="Tope de corridas/mes" v={plan.runsPerMonth ? String(plan.runsPerMonth) : "sin tope publicado"} />
            <Row k="Demora máx. de una pieza" v={`${plan.maxPublishDelayMin} min después de su hora`} />
            <Row k="Margen para publicar sola" v={`hasta ${plan.graceHours} h después de la hora`} />
          </dl>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Para cambiar de plan: <code>CRON_PLAN</code> en <code>src/lib/cron/plan.ts</code> + frecuencia en{" "}
            <code>vercel.json</code>.
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Corridas este mes (desde el {new Date(month.since).toLocaleDateString("es-AR")})
          </p>
          <p className="mt-1 text-xl font-black text-foreground">
            {data.tableReady ? month.runs : "—"}
            {month.cap ? <span className="text-base font-semibold text-muted-foreground"> / {month.cap}</span> : null}
          </p>
          {month.cap && data.tableReady ? (
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className={`h-full ${month.status === "over" ? "bg-red-500" : month.status === "warn" ? "bg-amber-500" : "bg-loca-500"}`}
                style={{ width: `${Math.min(100, month.pct ?? 0)}%` }}
              />
            </div>
          ) : null}
          <dl className="mt-3 space-y-1.5 text-sm">
            <Row k="Proyección a fin de mes" v={data.tableReady ? String(month.projected) : "—"} />
            <Row k="Esperado según schedules" v={`${month.expected} / mes`} />
            {Object.entries(month.byJob).map(([job, n]) => (
              <Row key={job} k={`· ${job}`} v={String(n)} />
            ))}
            <Row k="Día del mes" v={`${Math.floor(month.daysElapsed)} de ${month.daysInMonth}`} />
          </dl>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Se cuentan las corridas registradas por nuestros crons (mes calendario). Vercel no expone su contador; si
            saltea corridas por tope, acá se ve como "No está corriendo".
          </p>
        </Card>
      </div>

      {/* Jobs */}
      <div className="grid gap-4 sm:grid-cols-2">
        {jobs.map((j) => {
          const st = JOB_STATUS[j.status];
          const s = j.lastRun?.summary as Record<string, unknown> | null | undefined;
          return (
            <Card key={j.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-base font-bold text-foreground">{j.label}</p>
                  <p className="text-xs text-muted-foreground">{j.description}</p>
                </div>
                <Pill label={st.label} cls={st.cls} />
              </div>
              <dl className="mt-3 space-y-1.5 text-sm">
                <Row k="Schedule" v={`${j.schedule}${j.intervalMin ? ` (cada ${j.intervalMin >= 1440 ? `${j.intervalMin / 1440} día` : `${j.intervalMin} min`})` : ""}`} />
                <Row k="Última corrida" v={`${fmtDate(j.lastRun?.startedAt)} · ${fmtAgo(j.sinceLastMin)}`} />
                {j.lastRun && <Row k="Duración" v={fmtMs(j.lastRun.durationMs)} />}
                {j.lastRun && !j.lastRun.ok && <Row k="Error" v={j.lastRun.error || "—"} />}
                {j.id === "publish-scheduled" && s && (
                  <Row
                    k="Resultado"
                    v={`${(s.checked as number) ?? 0} candidatas · ${(s.due as number) ?? 0} vencidas · ${((s.published as unknown[]) ?? []).length} publicadas · ${((s.failed as unknown[]) ?? []).length} fallidas`}
                  />
                )}
                {j.id === "meta-refresh-tokens" && s && (
                  <Row
                    k="Resultado"
                    v={["meta", "instagram", "linkedin"]
                      .map((k) => {
                        const v = s[k] as { checked?: number; refreshed?: number; failed?: number } | null;
                        return v ? `${k}: ${v.refreshed ?? 0}/${v.checked ?? 0} renovados${v.failed ? `, ${v.failed} fallidos` : ""}` : `${k}: —`;
                      })
                      .join(" · ")}
                  />
                )}
                <Row k="Corridas/mes esperadas" v={String(j.expectedRunsPerMonth)} />
              </dl>
            </Card>
          );
        })}
      </div>

      {/* Simulación */}
      {dry && (
        <Card className="p-4">
          <p className="text-base font-bold text-foreground">Simulación (no publicó nada)</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {dry.checked} candidatas · {dry.due} publicaría ahora · {dry.skipped.pending} todavía no es la hora ·{" "}
            {dry.skipped.expired} vencidas · {dry.skipped.alreadyAttempted} ya intentadas
          </p>
          {dry.wouldPublish?.length ? (
            <ul className="mt-2 space-y-1 text-sm">
              {dry.wouldPublish.map((p) => (
                <li key={p.contentId}>
                  <span className="font-semibold">{p.business}</span> · {p.title} · {p.scheduledDate} {p.scheduledTime} ({p.timeZone})
                </li>
              ))}
            </ul>
          ) : null}
        </Card>
      )}

      {/* Piezas por salir */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-base font-bold text-foreground">Piezas aprobadas y su estado</p>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {Object.entries(data.upcomingCounts).map(([k, n]) => (
              <Badge key={k} tone={PIECE_STATE[k as UpcomingPiece["state"]]?.tone ?? "default"}>
                {PIECE_STATE[k as UpcomingPiece["state"]]?.label ?? k}: {n}
              </Badge>
            ))}
          </div>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Aprobadas con fecha hasta dentro de 7 días, sin publicar. "Vencida" = la hora pasó hace más de {plan.graceHours} h: no sale sola.
        </p>
        {data.upcoming.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No hay piezas aprobadas pendientes.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-1.5 pr-3">Negocio</th>
                  <th className="py-1.5 pr-3">Pieza</th>
                  <th className="py-1.5 pr-3">Red</th>
                  <th className="py-1.5 pr-3">Hora local</th>
                  <th className="py-1.5 pr-3">Zona</th>
                  <th className="py-1.5 pr-3">Sale (tu hora)</th>
                  <th className="py-1.5">Estado</th>
                </tr>
              </thead>
              <tbody>
                {data.upcoming.map((p) => (
                  <tr key={p.contentId} className="border-t border-border">
                    <td className="py-1.5 pr-3 font-semibold text-foreground">{p.business}</td>
                    <td className="max-w-[220px] truncate py-1.5 pr-3" title={p.title}>{p.title}</td>
                    <td className="py-1.5 pr-3">{p.channel}</td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">{fmtLocal(p)}</td>
                    <td className="py-1.5 pr-3 text-muted-foreground">{p.timeZone.split("/").pop()?.replace("_", " ")}</td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">{fmtDate(p.scheduledAtUtc)}</td>
                    <td className="py-1.5">
                      <Badge tone={PIECE_STATE[p.state].tone}>{PIECE_STATE[p.state].label}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Publicadas / fallidas por el cron */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-4">
          <p className="flex items-center gap-1.5 text-base font-bold text-foreground">
            <CheckCircle2 className="h-4 w-4 text-lima-600" /> Publicadas por el cron
          </p>
          {data.recentPublished.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Todavía ninguna.</p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-xs">
              {data.recentPublished.map((p) => (
                <li key={`${p.contentId}-${p.at}`}>
                  <span className="text-muted-foreground">{fmtDate(p.at)}</span> · <span className="font-semibold">{p.business}</span> · {p.title} ·{" "}
                  {p.platforms.join(", ")}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-4">
          <p className="flex items-center gap-1.5 text-base font-bold text-foreground">
            <AlertTriangle className="h-4 w-4 text-amber-600" /> Fallidas por el cron
          </p>
          {data.recentFailed.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Ninguna.</p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-xs">
              {data.recentFailed.map((f) => (
                <li key={`${f.contentId}-${f.at}`}>
                  <span className="text-muted-foreground">{fmtDate(f.at)}</span> · <span className="font-semibold">{f.business}</span> · {f.title}
                  <br />
                  <span className="text-red-700 dark:text-red-300">{f.error}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Historial */}
      <Card className="p-4">
        <p className="flex items-center gap-1.5 text-base font-bold text-foreground">
          <Clock className="h-4 w-4 text-loca-500" /> Últimas corridas de publicación
        </p>
        {data.recentRuns.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Sin corridas registradas.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-1.5 pr-3">Cuándo</th>
                  <th className="py-1.5 pr-3">Origen</th>
                  <th className="py-1.5 pr-3">Duración</th>
                  <th className="py-1.5 pr-3">Candidatas</th>
                  <th className="py-1.5 pr-3">Vencidas</th>
                  <th className="py-1.5 pr-3">Publicadas</th>
                  <th className="py-1.5 pr-3">Fallidas</th>
                  <th className="py-1.5">Estado</th>
                </tr>
              </thead>
              <tbody>
                {data.recentRuns.map((r) => {
                  const s = r.summary as unknown as ScheduledRunSummary | null;
                  return (
                    <tr key={r.id} className="border-t border-border">
                      <td className="py-1.5 pr-3 whitespace-nowrap">{fmtDate(r.startedAt)}</td>
                      <td className="py-1.5 pr-3">{r.trigger === "schedule" ? "Vercel" : "simulación"}</td>
                      <td className="py-1.5 pr-3">{fmtMs(r.durationMs)}</td>
                      <td className="py-1.5 pr-3">{s?.checked ?? "—"}</td>
                      <td className="py-1.5 pr-3">{s?.due ?? "—"}</td>
                      <td className="py-1.5 pr-3">{s?.published?.length ?? "—"}</td>
                      <td className="py-1.5 pr-3">{s?.failed?.length ?? "—"}</td>
                      <td className="py-1.5">{r.ok ? <Pill label="ok" cls={JOB_STATUS.ok.cls} /> : <Pill label={r.error || "error"} cls={JOB_STATUS.late.cls} />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="text-right font-semibold text-foreground">{v}</dd>
    </div>
  );
}
