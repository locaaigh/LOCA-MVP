import Link from "next/link";
import { Eva } from "@/components/marketing/eva";
import { JsonLd } from "@/components/marketing/json-ld";
import { Cierre, Comparativa, Planes, Portada, Preguntas, Titulo } from "@/components/marketing/pieces";
import { MarketingShell } from "@/components/marketing/shell";
import { FAQ } from "@/lib/marketing/config";
import { ldFaq, ldMigas, ldOrganizacion, ldServicio, meta } from "@/lib/marketing/seo";

export const metadata = meta({
  titulo: "Precios: marketing con IA desde USD 89 por mes | LOCA",
  descripcion: "Plan Pro a USD 89 por mes y Full a USD 139, o la mitad pagando el año. Estrategia, piezas y publicación en redes incluidas. El primer mes es gratis.",
  ruta: "/precios",
  imagen: "precios",
});

export default function PreciosPage() {
  return (
    <MarketingShell>
      <JsonLd datos={[ldOrganizacion(), ldServicio(), ldFaq(FAQ), ldMigas([{ nombre: "LOCA", ruta: "/" }, { nombre: "Precios", ruta: "/precios" }])]} />
      <Portada titulo="El primer mes no se paga.">
        Probás con tu negocio, con todo incluido. Si te sirve, seguís desde USD 89 por mes. Si no, cancelás y listo.
      </Portada>
      <section data-seccion="planes" id="precio" data-fondo="negro" className="relative bg-marca-negro text-white">
        <div className="mx-auto max-w-6xl px-5 pb-32 pt-24 lg:pb-40">
          <Titulo>Elegí cuánto querés publicar.</Titulo>
          <div className="mt-12"><Planes oscuro /></div>
          <p className="mt-10 text-marca-gris">
            ¿Manejás varias marcas o sos una agencia?{" "}
            <Link href="/contacto" className="font-semibold text-white underline decoration-marca-rosa decoration-2 underline-offset-4">Escribinos</Link>.
          </p>
        </div>
      </section>
      <section data-seccion="comparativa" className="relative">
        <div className="mx-auto max-w-6xl px-5 pb-36 pt-24 lg:pb-44 lg:pt-28">
          <Titulo className="max-w-[18ch]">Contra qué nos estás comparando.</Titulo>
          <div className="mt-12"><Comparativa /></div>
        </div>
      </section>
      <section data-seccion="preguntas" data-fondo="negro" className="relative bg-marca-negro text-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 pb-32 pt-24 lg:grid-cols-[1fr_1.6fr] lg:pb-40 lg:pt-28">
          <div>
            <Titulo>La letra chica, en grande.</Titulo>
            <Eva reaccion="guino" escucha="preguntas" className="ml-2 mt-16 w-32" />
          </div>
          <Preguntas oscuro />
        </div>
      </section>
      <Cierre titulo="Probá. Total, es gratis." />
    </MarketingShell>
  );
}
