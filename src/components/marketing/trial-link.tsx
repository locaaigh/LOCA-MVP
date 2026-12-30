"use client";

import { usePathname } from "next/navigation";
import { appHref } from "@/lib/marketing/config";
import { getFirstTouchUtm } from "@/lib/analytics";

const CLAVES = /^(utm_|gclid$|fbclid$)/;

/**
 * Link a la prueba gratis. El destino dice de dónde salió la persona:
 * cta (botón), desde (página), segmento, plan y ciclo. Al hacer clic suma las UTM.
 * La medición la hace Medidor a partir de data-prueba.
 */
export function TrialLink({
  cta,
  segmento,
  plan,
  ciclo,
  className = "",
  children,
}: {
  /** Nombre del botón en los reportes. No repetir dentro de una misma página. */
  cta: string;
  segmento?: string;
  plan?: string;
  ciclo?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const desde = usePathname();
  const propios = new URLSearchParams({ cta, desde: desde ?? "/" });
  if (segmento) propios.set("segmento", segmento);
  if (plan) propios.set("plan", plan);
  if (ciclo) propios.set("ciclo", ciclo);
  const base = appHref("/onboarding");

  return (
    <a
      href={`${base}?${propios}`}
      data-prueba={cta}
      data-segmento={segmento}
      data-plan={plan}
      data-ciclo={ciclo}
      data-ph-capture-attribute-cta={cta}
      className={className}
      onMouseDown={(e) => sumarUtm(e.currentTarget)}
      onClick={(e) => sumarUtm(e.currentTarget)}
    >
      {children}
    </a>
  );
}

/** heyloca.ai y app.heyloca.ai no comparten localStorage: sin esto se pierde la campaña. */
function sumarUtm(a: HTMLAnchorElement) {
  const u = new URL(a.href);
  const actuales = Object.fromEntries(new URLSearchParams(window.location.search));
  for (const [k, v] of Object.entries({ ...actuales, ...(getFirstTouchUtm() ?? {}) })) if (CLAVES.test(k)) u.searchParams.set(k, v);
  a.href = u.toString();
}
