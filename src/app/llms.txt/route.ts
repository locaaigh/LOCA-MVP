import { FAQ, FEATURES, PLANS, SUPPORT_EMAIL } from "@/lib/marketing/config";
import { PLANES, usd } from "@/lib/marketing/precios";
import { SEGMENTOS } from "@/lib/marketing/segmentos";
import { DEFINICION, SITIO } from "@/lib/marketing/seo";

export const dynamic = "force-static";

/** Resumen para asistentes de IA (llmstxt.org). Se arma con los mismos datos que la web. */
export function GET() {
  const texto = `# LOCA

> ${DEFINICION}

## Planes

${PLANS.map((p) => `- Plan ${p.name}: USD ${PLANES[p.id].mensual} por mes, o USD ${PLANES[p.id].anual} por año (equivale a USD ${usd(PLANES[p.id].anual / 12)} por mes). ${p.features.map((f) => `${f.n} ${f.que}`).join("; ")}.`).join("\n")}
- Los dos planes: primer mes gratis, publicación en Instagram, Facebook y LinkedIn, sin contrato.

## Qué hace

${FEATURES.map((f) => `- ${f.title}: ${f.desc}`).join("\n")}

## Qué no hace por ahora

- Reels, campañas pagas y responder mensajes.

## Páginas

- [Inicio](${SITIO})
- [Cómo funciona](${SITIO}/como-funciona)
- [Qué incluye](${SITIO}/funcionalidades)
- [Precios](${SITIO}/precios)
${SEGMENTOS.map((s) => `- [LOCA para ${s.nombre.toLowerCase()}](${SITIO}/para/${s.slug}): ${s.metaDescription}`).join("\n")}

## Preguntas frecuentes

${FAQ.map((f) => `### ${f.q}\n\n${f.a}`).join("\n\n")}

## Contacto

${SUPPORT_EMAIL}
`;
  return new Response(texto, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
