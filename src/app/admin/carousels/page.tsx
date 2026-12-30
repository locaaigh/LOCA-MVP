"use client";

import { useEffect, useState } from "react";
import { Button, Card, useToast } from "@/components/ui";
import { RotateCcw } from "lucide-react";
import type { CarouselSettings } from "@/lib/ai/carousel-settings";

// ─────────────────────────────────────────────────────────────
// Backoffice: carruseles. Encendido/apagado (el calendario los propone o no),
// slides sugeridas y máximo por carrusel. Se guarda en app_settings
// (migración 0016) y aplica sin redeploy a los próximos calendarios/piezas.
// ─────────────────────────────────────────────────────────────

interface Payload {
  settings: CarouselSettings;
  defaults: CarouselSettings;
  limits: { min: number; max: number };
  overridden: boolean;
  updatedByEmail: string | null;
  updatedAt: string | null;
}

export default function CarouselsAdminPage() {
  const { show, node } = useToast();
  const [data, setData] = useState<Payload | null>(null);
  const [saving, setSaving] = useState(false);

  async function reload() {
    const res = await fetch("/api/admin/carousels");
    if (!res.ok) throw new Error(String(res.status));
    setData(await res.json());
  }
  useEffect(() => {
    reload().catch(() => show("No se pudo cargar la configuración."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function patch(body: Record<string, unknown>) {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/carousels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      await reload();
      show("Guardado ✓");
    } catch (e) {
      show(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  }

  if (!data) return <p className="text-sm text-muted-foreground">Cargando…</p>;
  const { settings, defaults, limits } = data;
  const range = Array.from({ length: limits.max - limits.min + 1 }, (_, i) => limits.min + i);

  return (
    <div className="space-y-6">
      {node}
      <div>
        <h1 className="text-2xl font-black text-foreground">Carruseles</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Si están encendidos, el calendario puede proponer carruseles (educativo, listas, paso a paso) y cada uno se
          genera con una imagen por slide. Aplica a los próximos calendarios; las piezas ya generadas no cambian.
        </p>
      </div>

      <Card className="space-y-5 p-5">
        <label className="flex items-start justify-between gap-4">
          <div>
            <p className="font-semibold text-foreground">Carruseles encendidos</p>
            <p className="text-xs text-muted-foreground">
              Apagados, el calendario los convierte en post estático. Encendelos para probar con un negocio y revisá el
              resultado en "Generación de imágenes".
            </p>
          </div>
          <input
            type="checkbox"
            className="mt-1 h-5 w-5 accent-marca-rosa"
            checked={settings.enabled}
            disabled={saving}
            onChange={(e) => patch({ enabled: e.target.checked })}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="loca-label">Slides sugeridas</span>
            <select
              className="loca-input mt-1"
              value={settings.defaultSlides}
              disabled={saving}
              onChange={(e) => patch({ defaultSlides: Number(e.target.value) })}
            >
              {range
                .filter((n) => n <= settings.maxSlides)
                .map((n) => (
                  <option key={n} value={n}>
                    {n} slides{n === defaults.defaultSlides ? " (default)" : ""}
                  </option>
                ))}
            </select>
            <p className="mt-1 text-[11px] text-muted-foreground">Eva elige la cantidad según el contenido (una slide por paso o ítem, más portada y cierre). Este valor es la referencia cuando el tema no fija cantidad.</p>
          </label>
          <label className="block">
            <span className="loca-label">Máximo por carrusel</span>
            <select
              className="loca-input mt-1"
              value={settings.maxSlides}
              disabled={saving}
              onChange={(e) => patch({ maxSlides: Number(e.target.value), defaultSlides: Math.min(settings.defaultSlides, Number(e.target.value)) })}
            >
              {range.map((n) => (
                <option key={n} value={n}>
                  {n} slides{n === defaults.maxSlides ? " (default)" : ""}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Tope duro {limits.min} a {limits.max} (Instagram publica hasta 10 imágenes por carrusel). Cada slide es una imagen generada: más slides, más costo.
            </p>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
          <span>
            {data.overridden
              ? `Editado por ${data.updatedByEmail || "admin"}${data.updatedAt ? ` el ${new Date(data.updatedAt).toLocaleString("es-AR")}` : ""}`
              : "Sin cambios: se usan los defaults de código."}
          </span>
          {data.overridden && (
            <Button size="sm" variant="outline" disabled={saving} onClick={() => patch({ reset: true })}>
              <RotateCcw className="h-3.5 w-3.5" /> Restaurar default
            </Button>
          )}
        </div>
      </Card>

      <Card className="p-5 text-sm text-muted-foreground">
        <p className="font-semibold text-foreground">Qué pasa hoy con un carrusel</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Eva escribe el copy y decide cuántas slides lleva el tema (ej: "6 pasos" = 6 + portada + cierre, dentro del máximo); por slide, el concepto visual y el titular (portada → puntos → cierre con CTA).</li>
          <li>Cada slide se genera como imagen propia (mismo estilo y referencias). La portada es la imagen principal.</li>
          <li>En la pieza se puede regenerar una slide sin tocar las demás. El export pack incluye todas las slides.</li>
          <li>Se publican solos (botón y programación): Instagram como carrusel, Facebook como post multi-foto y LinkedIn como documento PDF deslizable. Todas las slides tienen que tener imagen; si falta una, la publicación avisa cuál.</li>
        </ul>
      </Card>
    </div>
  );
}
