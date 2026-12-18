"use client";

import { useEffect, useState } from "react";
import { Card, useToast } from "@/components/ui";
import { RotateCcw } from "lucide-react";

// ─────────────────────────────────────────────────────────────
// Backoffice: política de texto sobre las imágenes, por propósito.
// Defaults en código (lib/ai/image/text-policy.ts) + overrides en Supabase.
// Lo que se elige acá decide si una pieza sale con titular compuesto por
// código o sin texto; la decisión queda registrada en cada pieza y se ve en
// "Generación de imágenes".
// ─────────────────────────────────────────────────────────────

interface Row {
  purpose: string;
  label: string;
  defaultMode: string;
  mode: string;
  overridden: boolean;
  updatedByEmail: string | null;
  updatedAt: string | null;
}
interface Mode {
  id: string;
  label: string;
  help: string;
}

export default function TextPolicyAdminPage() {
  const { show, node } = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [modes, setModes] = useState<Mode[]>([]);
  const [saving, setSaving] = useState<string | null>(null);

  async function reload() {
    const res = await fetch("/api/admin/text-policy");
    if (!res.ok) throw new Error(String(res.status));
    const json = await res.json();
    setRows(json.rows);
    setModes(json.modes);
  }

  useEffect(() => {
    reload().catch(() => show("No se pudo cargar la política."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function patch(purpose: string, body: Record<string, unknown>) {
    setSaving(purpose);
    try {
      const res = await fetch("/api/admin/text-policy", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purpose, ...body }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      await reload();
      show("Guardado ✓");
    } catch (e) {
      show(e instanceof Error ? e.message : "Error guardando");
    } finally {
      setSaving(null);
    }
  }

  const modeLabel = (id: string) => modes.find((m) => m.id === id)?.label ?? id;

  // Efecto de un modo para cada tipo de negocio (misma regla que decideText).
  const withText = (mode: string, hasProductPhotos: boolean) => mode === "always" || (mode === "by_business" && !hasProductPhotos);
  const effectLine = (mode: string) =>
    mode === "always"
      ? "Todos los negocios: CON texto"
      : mode === "never"
        ? "Todos los negocios: SIN texto"
        : "Servicios y profesionales: CON texto · Negocios con fotos de producto: SIN texto";
  const summary = (hasProductPhotos: boolean) => {
    const yes = (rows ?? []).filter((r) => withText(r.mode, hasProductPhotos)).map((r) => r.label.toLowerCase());
    const no = (rows ?? []).filter((r) => !withText(r.mode, hasProductPhotos)).map((r) => r.label.toLowerCase());
    return { yes, no };
  };

  return (
    <div className="space-y-6">
      {node}
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">Política de texto en imágenes</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Por cada propósito de pieza, si la imagen lleva un <strong>titular compuesto por código</strong> (con la
          fuente y los colores del brand kit) o sale <strong>sin texto</strong>. Se aplica al generar el calendario y
          la pieza; cada pieza guarda la regla y el motivo, y los ves en &quot;Generación de imágenes&quot;. Los
          cambios impactan sin deploy (hasta 1 minuto por caché) y solo en lo que se genere de ahí en adelante.
        </p>
      </div>

      <Card className="overflow-x-auto p-0">
        <h3 className="border-b border-border px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Qué significa cada modo
        </h3>
        <table className="w-full min-w-[560px] text-xs">
          <tbody>
            {modes.map((m) => (
              <tr key={m.id} className="border-b border-border align-top last:border-0">
                <td className="whitespace-nowrap px-4 py-2 font-bold text-foreground">{m.label}</td>
                <td className="px-4 py-2 text-foreground-soft">{m.help}</td>
              </tr>
            ))}
            <tr className="align-top">
              <td className="whitespace-nowrap px-4 py-2 font-bold text-foreground">Stories</td>
              <td className="px-4 py-2 text-foreground-soft">
                Siempre con texto, sin importar el propósito. Es una regla fija del formato, no se edita.
              </td>
            </tr>
          </tbody>
        </table>
      </Card>

      {rows && (
        <Card className="space-y-2 border-loca-200 bg-loca-50/40 p-4 text-sm dark:border-loca-900 dark:bg-loca-950/30">
          <p className="text-[11px] font-bold uppercase tracking-wider text-accent">Con la política actual (se recalcula al cambiar un selector)</p>
          {[
            { title: "Un negocio de SERVICIOS o un profesional (sin fotos de producto)", ...summary(false) },
            { title: "Un negocio con FOTOS DE PRODUCTO", ...summary(true) },
          ].map((s) => (
            <p key={s.title} className="text-foreground-soft">
              <strong className="text-foreground">{s.title}</strong> sale con texto en:{" "}
              <span className="font-semibold">{s.yes.length ? s.yes.join(", ") : "ninguno"}</span>. Sin texto en:{" "}
              <span className="font-semibold">{s.no.length ? s.no.join(", ") : "ninguno"}</span>. Stories: siempre con texto.
            </p>
          ))}
        </Card>
      )}

      {!rows ? (
        <Card className="py-12 text-center text-sm text-muted-foreground">Cargando…</Card>
      ) : (
        <Card className="space-y-1 p-0">
          <h2 className="border-b border-border px-5 py-3 text-xs font-bold uppercase tracking-wider text-accent">
            Por propósito de la pieza
          </h2>
          {rows.map((r) => (
            <div
              key={r.purpose}
              className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-border px-5 py-3 last:border-b-0"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">{r.label}</p>
                  <span className="font-mono text-[11px] text-faint">{r.purpose}</span>
                  {r.overridden && (
                    <button
                      onClick={() => void patch(r.purpose, { reset: true })}
                      disabled={saving !== null}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-faint transition hover:text-foreground-muted disabled:opacity-50"
                      title={`Default: ${modeLabel(r.defaultMode)}`}
                    >
                      <RotateCcw className="h-3 w-3" /> Restaurar default
                    </button>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{effectLine(r.mode)}</p>
                <p className="mt-0.5 text-[11px] text-faint">
                  Default: {modeLabel(r.defaultMode)}
                  {r.overridden && r.updatedByEmail
                    ? ` · cambiado por ${r.updatedByEmail}${r.updatedAt ? ` el ${new Date(r.updatedAt).toLocaleDateString("es-AR")}` : ""}`
                    : ""}
                </p>
              </div>
              <select
                value={r.mode}
                disabled={saving !== null}
                onChange={(e) => void patch(r.purpose, { mode: e.target.value })}
                className={`rounded-xl border px-3 py-1.5 text-sm font-semibold text-foreground disabled:opacity-50 ${
                  r.overridden ? "border-loca-400 bg-loca-50 dark:bg-loca-950/40" : "border-border bg-background"
                }`}
                title={modes.find((m) => m.id === r.mode)?.help}
              >
                {modes.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
