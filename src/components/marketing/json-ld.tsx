/** Datos estructurados para buscadores y asistentes de IA. Solo lo que también se lee en la página. */
export function JsonLd({ datos }: { datos: object[] }) {
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": datos }).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
