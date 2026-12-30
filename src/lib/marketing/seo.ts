import type { Metadata } from "next";
import type { Faq } from "./config";
import { PLANES, type PlanId } from "./precios";

export const SITIO = process.env.NEXT_PUBLIC_MARKETING_ORIGIN?.replace(/\/$/, "") || "https://www.heyloca.ai";

/** Qué es LOCA, en una definición que se puede citar sola. */
export const DEFINICION =
  "LOCA es una agencia de marketing que funciona con inteligencia artificial, para emprendimientos, pymes, startups y profesionales de Argentina. Eva, su IA, arma la estrategia, escribe, diseña y publica en Instagram, Facebook y LinkedIn. La persona solo aprueba.";

/** Metadatos completos de una página: título, descripción, dirección oficial y tarjeta para compartir. */
export function meta({ titulo, descripcion, ruta, imagen = "home" }: { titulo: string; descripcion: string; ruta: string; imagen?: string }): Metadata {
  const url = `${SITIO}${ruta === "/" ? "" : ruta}`;
  const foto = { url: `${SITIO}/og/${imagen}.png`, width: 1200, height: 630, alt: titulo };
  return {
    metadataBase: new URL(SITIO),
    title: titulo,
    description: descripcion,
    alternates: { canonical: url },
    openGraph: { type: "website", locale: "es_AR", siteName: "LOCA", title: titulo, description: descripcion, url, images: [foto] },
    twitter: { card: "summary_large_image", title: titulo, description: descripcion, images: [foto.url] },
    robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } as Metadata["robots"],
  };
}

const ID = { org: `${SITIO}/#organizacion`, web: `${SITIO}/#web`, servicio: `${SITIO}/#servicio` };

export const ldOrganizacion = () => ({ "@type": "Organization", "@id": ID.org, name: "LOCA", alternateName: ["LOCA!", "heyloca", "Hey LOCA"], url: SITIO, logo: `${SITIO}/brand/logo-rosa.png`, description: DEFINICION, email: "soporte@heyloca.ai", areaServed: { "@type": "Country", name: "Argentina" } });

export const ldWeb = () => ({ "@type": "WebSite", "@id": ID.web, url: SITIO, name: "LOCA", inLanguage: "es-AR", publisher: { "@id": ID.org } });

export const ldServicio = () => ({
  "@type": "Service",
  "@id": ID.servicio,
  name: "LOCA, agencia de marketing con inteligencia artificial",
  serviceType: "Gestión de redes sociales con inteligencia artificial",
  description: DEFINICION,
  provider: { "@id": ID.org },
  areaServed: { "@type": "Country", name: "Argentina" },
  offers: (Object.keys(PLANES) as PlanId[]).flatMap((p) =>
    (["mensual", "anual"] as const).map((c) => ({
      "@type": "Offer",
      name: `Plan ${PLANES[p].nombre} ${c}`,
      price: PLANES[p][c],
      priceCurrency: "USD",
      url: `${SITIO}/precios`,
      priceSpecification: { "@type": "UnitPriceSpecification", price: PLANES[p][c], priceCurrency: "USD", unitCode: c === "mensual" ? "MON" : "ANN" },
      description: "Primer mes gratis.",
    }))
  ),
});

export const ldFaq = (faqs: Faq[]) => ({ "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) });

export const ldMigas = (pasos: { nombre: string; ruta: string }[]) => ({
  "@type": "BreadcrumbList",
  itemListElement: pasos.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.nombre, item: `${SITIO}${p.ruta === "/" ? "" : p.ruta}` })),
});
