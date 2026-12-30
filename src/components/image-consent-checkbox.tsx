"use client";

import { useId } from "react";
import Link from "next/link";
import { IMAGE_CONSENT_TEXT_VERSION } from "@/lib/constants";
import type { ImageConsent } from "@/lib/ai/types";

/**
 * Consentimiento de uso de imagen (foto del profesional / marca personal).
 *
 * El pipeline de imagen (lib/ai/image/references.ts) solo usa las fotos de la
 * persona como referencia si `business.imageConsent.accepted` es true; si no,
 * genera sin rostro y avisa. Este checkbox es la única forma de darlo.
 * Se guarda con fecha y versión del texto, para poder probar qué aceptó.
 */
export function ImageConsentCheckbox({
  value,
  onChange,
}: {
  value?: ImageConsent;
  onChange: (consent: ImageConsent) => void;
}) {
  const id = useId();
  const checked = value?.accepted === true;
  return (
    <label
      htmlFor={id}
      id="imageConsent"
      className="flex scroll-mt-24 cursor-pointer items-start gap-3 rounded-2xl border border-border bg-surface-subtle p-3 text-sm text-muted-foreground-2"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) =>
          onChange({ accepted: e.target.checked, at: new Date().toISOString(), textVersion: IMAGE_CONSENT_TEXT_VERSION })
        }
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-border-strong text-marca-rosa accent-marca-rosa focus:ring-accent-subtle-ring"
      />
      <span>
        <strong className="text-foreground-soft">Autorizo a LOCA a usar mis fotos</strong> como referencia para generar el
        contenido de mi marca. Mis fotos no se comparten con terceros ni se usan para otros negocios, y puedo retirar esta
        autorización cuando quiera desde acá. Más detalle en la{" "}
        <Link href="/legal/privacy" target="_blank" className="font-semibold text-foreground underline decoration-marca-rosa decoration-2 underline-offset-4 hover:decoration-foreground">
          Política de Privacidad
        </Link>
        .
      </span>
    </label>
  );
}
