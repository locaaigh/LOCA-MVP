"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, Modal, useToast } from "@/components/ui";
import { IMAGE_FORMAT_LABELS } from "@/lib/constants";
import type { PieceDetail, PieceSummary, RunSummary } from "@/app/api/admin/image-generations/route";

// ─────────────────────────────────────────────────────────────
// Backoffice: corridas de generación de imágenes.
// Lista de corridas (la más reciente primero, de cualquier negocio) → piezas
// de cada corrida → detalle con prompt final, modelo, intentos, QA y overlay.
// Es la ventana para diagnosticar "por qué salió así" sin adivinar.
// ─────────────────────────────────────────────────────────────

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString("es-AR")} ${d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}`;
}
function fmtUsd(n: number): string {
  return `US$ ${n.toFixed(n < 0.1 ? 3 : 2)}`;
}
function shortModel(model: string): string {
  if (!model) return "sin modelo";
  return model.replace("gpt-image-2.5-", "").replace("gemini-", "").replace("-image", "");
}

const OUTCOME_LABEL: Record<string, string> = {
  ok: "ok",
  provider_error: "error proveedor",
  qa_failed: "QA falló",
  moderation_blocked: "moderación",
  timeout: "timeout",
  invalid_dimensions: "medidas",
  fallback: "suplente",
};

function PiecePill({ ok, label, title }: { ok: boolean | null; label: string; title?: string }) {
  const cls =
    ok === null
      ? "bg-surface-muted text-muted-foreground"
      : ok
        ? "bg-lima-100 text-lima-700 dark:bg-lima-900/50 dark:text-lima-300"
        : "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300";
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${cls}`} title={title}>
      {label}
    </span>
  );
}

function PieceCard({ p, onOpen }: { p: PieceSummary; onOpen: () => void }) {
  const overlayState = !p.overlayExpected ? null : p.overlayApplied;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full gap-3 rounded-2xl border border-border bg-background p-3 text-left transition hover:border-loca-300 hover:bg-surface-subtle"
    >
      <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-surface-muted">
        {p.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[11px] text-muted-foreground">
            {p.imageStatus === "error" ? "error" : "sin imagen"}
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="truncate text-sm font-semibold text-foreground">{p.title || "(sin título)"}</div>
        <div className="text-xs text-muted-foreground">
          {p.channel} · {IMAGE_FORMAT_LABELS[p.aspect] ?? p.aspect} · {p.useCase} · {p.family}
          {p.variant ? ` / ${p.variant}` : ""}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={p.isMock ? "yellow" : "default"} className="px-2 py-0.5 text-[11px]">
            {p.isMock ? "MOCK" : shortModel(p.model)}
          </Badge>
          <PiecePill
            ok={p.attempts <= 1 ? true : false}
            label={`${p.attempts} intento${p.attempts === 1 ? "" : "s"}`}
            title={p.attemptOutcomes.map((o) => OUTCOME_LABEL[o] ?? o).join(" → ")}
          />
          <PiecePill
            ok={overlayState}
            label={!p.overlayExpected ? "sin texto" : p.overlayApplied ? "texto OK" : "TEXTO FALTA"}
            title={[
              !p.overlayExpected ? "La pieza no lleva texto encima" : p.overlayApplied ? "Overlay compuesto" : "La pieza lleva texto pero no se compuso",
              p.textReason ? `Motivo: ${p.textReason}` : "Sin registro de política (pieza anterior a la política de texto)",
              p.headlineSource === "hook" ? "Titular derivado del hook (el modelo no lo devolvió)" : null,
            ]
              .filter(Boolean)
              .join("\n")}
          />
          <PiecePill ok={p.qaPassed} label={p.qaPassed === null ? "sin QA" : p.qaPassed ? "QA ok" : `QA ✗ ${p.qaIssues}`} />
          {p.warnings > 0 && <PiecePill ok={false} label={`${p.warnings} aviso${p.warnings === 1 ? "" : "s"}`} />}
          <span className="text-[11px] text-muted-foreground">{fmtUsd(p.costUsd)}</span>
        </div>
      </div>
    </button>
  );
}

function RunCard({ run, onOpenPiece, onExport }: { run: RunSummary; onOpenPiece: (id: string) => void; onExport: () => void }) {
  const [open, setOpen] = useState(false);
  const textProblem = run.overlayExpected > 0 && run.overlayApplied < run.overlayExpected;
  return (
    <Card className="p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <button type="button" onClick={() => setOpen((v) => !v)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="text-lg leading-none text-muted-foreground">{open ? "▾" : "▸"}</span>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-foreground">
              {run.businessName}{" "}
              <span className="font-semibold text-muted-foreground">
                · {run.count} imagen{run.count === 1 ? "" : "es"}
              </span>
            </div>
            <div className="text-xs text-muted-foreground">
              {fmtDate(run.startedAt)}
              {run.endedAt !== run.startedAt ? ` → ${fmtDate(run.endedAt).split(" ")[1]}` : ""}
            </div>
          </div>
        </button>
        <div className="flex flex-wrap items-center gap-1.5">
          {Object.entries(run.models).map(([m, n]) => (
            <Badge key={m} tone="blue" className="px-2 py-0.5 text-[11px]">
              {shortModel(m)} ×{n}
            </Badge>
          ))}
          {run.overlayExpected > 0 && (
            <PiecePill ok={!textProblem} label={`texto ${run.overlayApplied}/${run.overlayExpected}`} title="Piezas con texto compuesto / piezas que llevan texto" />
          )}
          {run.qaFailed > 0 && <PiecePill ok={false} label={`QA ✗ ${run.qaFailed}`} />}
          {run.mock > 0 && <PiecePill ok={false} label={`mock ${run.mock}`} />}
          {run.errors > 0 && <PiecePill ok={false} label={`error ${run.errors}`} />}
          <span className="text-xs font-semibold text-muted-foreground">{fmtUsd(run.costUsd)}</span>
          <Button variant="outline" size="sm" onClick={onExport}>
            JSON
          </Button>
        </div>
      </div>
      {open && (
        <div className="grid gap-2 border-t border-border p-3 sm:grid-cols-2">
          {run.pieces.map((p) => (
            <PieceCard key={p.id} p={p} onOpen={() => onOpenPiece(p.id)} />
          ))}
        </div>
      )}
    </Card>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{title}</h4>
      {children}
    </div>
  );
}
function Pre({ children }: { children: string }) {
  return (
    <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-surface-subtle p-3 text-xs text-foreground-soft">
      {children}
    </pre>
  );
}

function PieceDetailView({ p }: { p: PieceDetail }) {
  const g = p.generation;
  return (
    <div className="space-y-4 text-sm">
      <div className="flex gap-4">
        {p.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.imageUrl} alt="" className="max-h-72 w-auto max-w-[45%] rounded-xl border border-border object-contain" />
        )}
        <div className="min-w-0 flex-1 space-y-1 text-xs text-muted-foreground">
          <div className="text-sm font-bold text-foreground">{p.title}</div>
          <div>
            {p.channel} · {p.format} · {IMAGE_FORMAT_LABELS[g.aspect] ?? g.aspect}
            {g.width && g.height ? ` · ${g.width}×${g.height}` : ""}
          </div>
          <div>
            caso <b>{g.useCase}</b> · familia <b>{g.family}</b>
            {g.variant ? ` / ${g.variant}` : ""}
            {g.treatment ? ` · tipografía ${g.treatment}` : ""}
            {g.purpose ? ` · propósito ${g.purpose}` : ""}
          </div>
          <div>
            modelo <b>{g.model}</b> ({g.provider}) · {fmtUsd(g.costUsd)} · referencias: producto {g.references?.product ?? 0}, persona{" "}
            {g.references?.person ?? 0}
          </div>
          <div>
            overlay: {p.overlay ? (g.overlayApplied ? "compuesto ✓" : "ESPERADO PERO NO COMPUESTO ✗") : "la pieza no lleva texto"}
            {g.isMock ? " · MOCK" : ""}
          </div>
          <div>{fmtDate(g.createdAt)}</div>
          {p.imageError && <div className="text-red-600 dark:text-red-300">error: {p.imageError}</div>}
        </div>
      </div>

      <Block title="¿Lleva texto? (política de texto)">
        {g.textDecision ?? p.textReason ? (
          <div className="rounded-xl border border-border bg-surface-subtle p-3 text-xs text-foreground-soft">
            <div>
              <b>{(g.textDecision?.needsText ?? p.overlayExpected) ? "Sí, lleva titular." : "No, sale sin texto."}</b>{" "}
              Regla: <span className="font-mono">{g.textDecision?.rule ?? p.textRule}</span>
              {g.textDecision?.source ? ` · origen: ${g.textDecision.source === "admin" ? "override del admin" : g.textDecision.source === "fixed" ? "regla fija" : "default de código"}` : ""}
              {g.textDecision?.headlineSource === "hook" ? " · titular derivado del hook" : g.textDecision?.headlineSource === "model" ? " · titular escrito por el modelo" : ""}
            </div>
            <div className="mt-1">{g.textDecision?.reason ?? p.textReason}</div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Sin registro: la pieza se generó antes de la política de texto.</p>
        )}
      </Block>

      {g.warnings && g.warnings.length > 0 && (
        <Block title="Avisos">
          <ul className="list-disc space-y-0.5 pl-5 text-xs text-amber-700 dark:text-amber-300">
            {g.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </Block>
      )}

      <Block title={`Intentos (${g.attempts?.length ?? 0})`}>
        <table className="w-full text-xs">
          <tbody>
            {(g.attempts ?? []).map((a, i) => (
              <tr key={i} className="border-b border-border last:border-0">
                <td className="py-1 pr-3 font-semibold">{i + 1}</td>
                <td className="py-1 pr-3">{a.model}</td>
                <td className="py-1 pr-3">
                  <PiecePill ok={a.outcome === "ok"} label={OUTCOME_LABEL[a.outcome] ?? a.outcome} />
                </td>
                <td className="py-1 pr-3 text-muted-foreground">{a.detail ?? ""}</td>
                <td className="py-1 text-right text-muted-foreground">{a.ms ? `${(a.ms / 1000).toFixed(1)}s` : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Block>

      {g.qa && (
        <Block title={`QA por visión · ${g.qa.passed ? "pasó" : "FALLÓ"}${g.qa.model ? ` · ${g.qa.model}` : ""}`}>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(g.qa.checks ?? {}).map(([k, v]) => (
              <PiecePill key={k} ok={v} label={k} />
            ))}
            {g.qa.samePerson && <PiecePill ok={g.qa.samePerson === "yes"} label={`misma persona: ${g.qa.samePerson}`} />}
          </div>
          {g.qa.issues?.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
              {g.qa.issues.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          )}
        </Block>
      )}

      {p.overlay && (
        <Block title={`Texto a componer (overlay · ${p.overlay.treatment} · zona ${p.overlay.zone})`}>
          <Pre>
            {[p.overlay.headline, p.overlay.subheadline, p.overlay.price, p.overlay.cta].filter(Boolean).join("\n")}
          </Pre>
        </Block>
      )}

      <Block title="Concepto (lo que escribió Eva)">
        <Pre>{g.concept || "—"}</Pre>
      </Block>
      <Block title="Prompt final (lo que recibió el modelo)">
        <Pre>{g.prompt || "—"}</Pre>
      </Block>
      <Block title="Copy de la pieza">
        <Pre>
          {[
            p.copy.hook && `HOOK: ${p.copy.hook}`,
            p.copy.caption && `CAPTION: ${p.copy.caption}`,
            p.copy.cta && `CTA: ${p.copy.cta}`,
            p.copy.hashtags?.length ? p.copy.hashtags.join(" ") : "",
          ]
            .filter(Boolean)
            .join("\n\n")}
        </Pre>
      </Block>
    </div>
  );
}

export default function ImageGenerationsAdminPage() {
  const { show, node } = useToast();
  const [runs, setRuns] = useState<RunSummary[] | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [migrationPending, setMigrationPending] = useState(false);
  const [piece, setPiece] = useState<PieceDetail | null>(null);

  useEffect(() => {
    fetch("/api/admin/image-generations")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((json) => {
        setRuns(json.runs ?? []);
        setTruncated(!!json.truncated);
        setMigrationPending(!!json.migrationPending);
      })
      .catch(() => show("No se pudieron cargar las generaciones."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function openPiece(id: string) {
    try {
      const res = await fetch(`/api/admin/image-generations?id=${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error(String(res.status));
      const json = await res.json();
      setPiece(json.piece);
    } catch {
      show("No se pudo cargar el detalle.");
    }
  }

  async function exportRun(run: RunSummary) {
    try {
      const res = await fetch(`/api/admin/image-generations?run=${encodeURIComponent(run.key)}`);
      if (!res.ok) throw new Error(String(res.status));
      const json = await res.json();
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      const slug = run.businessName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      a.download = `loca-generacion-${slug}-${run.endedAt.slice(0, 16).replace(/[:T]/g, "")}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      show("No se pudo exportar la corrida.");
    }
  }

  return (
    <div className="space-y-6">
      {node}
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">Generación de imágenes</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Cada corrida agrupa las imágenes que un negocio generó de corrido (más de 30 minutos entre dos
          imágenes abre otra corrida). La más reciente arriba, sin importar el negocio. Abrí una pieza
          para ver el prompt final, el modelo, los intentos, el QA y si el texto se compuso. El botón
          JSON descarga la corrida completa para analizarla afuera.
        </p>
      </div>

      {migrationPending && (
        <Card className="border-amber-300 bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
          Falta correr la migración <code>0008_content_generation.sql</code> en Supabase.
        </Card>
      )}

      {!runs ? (
        <Card className="py-12 text-center text-sm text-muted-foreground">Cargando…</Card>
      ) : runs.length === 0 ? (
        <Card className="py-12 text-center text-sm text-muted-foreground">
          Todavía no hay imágenes con registro de generación.
        </Card>
      ) : (
        <div className="space-y-3">
          {runs.map((run) => (
            <RunCard key={run.key} run={run} onOpenPiece={(id) => void openPiece(id)} onExport={() => void exportRun(run)} />
          ))}
          {truncated && (
            <p className="text-center text-xs text-muted-foreground">
              Se muestran las últimas 600 imágenes. Las corridas más viejas no aparecen.
            </p>
          )}
        </div>
      )}

      <Modal open={!!piece} onClose={() => setPiece(null)} title="Detalle de la generación">
        {piece && <PieceDetailView p={piece} />}
      </Modal>
    </div>
  );
}
