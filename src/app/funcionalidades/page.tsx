import { Aparece } from "@/components/marketing/aparece";
import { Eva } from "@/components/marketing/eva";
import { JsonLd } from "@/components/marketing/json-ld";
import { Cierre, Pieza, Portada, Titulo } from "@/components/marketing/pieces";
import { MarketingShell } from "@/components/marketing/shell";
import { FEATURES } from "@/lib/marketing/config";
import { ldMigas, ldOrganizacion, ldServicio, meta } from "@/lib/marketing/seo";

export const metadata = meta({
  titulo: "Qué incluye LOCA: estrategia, posteos y publicación con IA",
  descripcion: "Estrategia, textos, imágenes, calendario, publicación en Instagram, Facebook y LinkedIn, cambios con Eva y resultados. Todo en los dos planes.",
  ruta: "/funcionalidades",
  imagen: "funcionalidades",
});

export default function FuncionalidadesPage() {
  return (
    <MarketingShell>
      <JsonLd datos={[ldOrganizacion(), ldServicio(), ldMigas([{ nombre: "LOCA", ruta: "/" }, { nombre: "Qué incluye", ruta: "/funcionalidades" }])]} />
      <Portada titulo="Todo lo que hace Eva. Y lo que no." cta="funcionalidades">
        Lo que entra en los dos planes, sin asteriscos.
      </Portada>
      <section data-seccion="que-incluye" data-fondo="negro" className="relative bg-marca-negro text-white">
        <div className="mx-auto max-w-6xl px-5 pb-32 pt-24 lg:pb-40">
          <h2 className="sr-only">Lo que incluye</h2>
          <dl>
            {FEATURES.map((f, i) => (
              <Aparece key={f.title} orden={i % 2} className="grid gap-2 border-b border-white/25 py-8 last:border-b-0 md:grid-cols-[1fr_1.3fr] md:items-baseline md:gap-12">
                <dt className="font-display text-[clamp(1.7rem,3.6vw,2.5rem)] font-bold leading-tight tracking-[-0.015em] text-marca-rosa">{f.title}</dt>
                <dd className="max-w-[50ch] text-xl">{f.desc}</dd>
              </Aparece>
            ))}
          </dl>
        </div>
      </section>
      <section data-seccion="piezas" className="relative">
        <div className="mx-auto max-w-6xl px-5 pb-36 pt-24 lg:pb-44 lg:pt-28">
          <Titulo className="max-w-[18ch]">Cada negocio, con su propia cara.</Titulo>
          <p className="mt-4 max-w-[52ch] text-xl">Eva no usa plantillas con tu nombre arriba. Cada marca tiene sus colores, su letra y su forma de hablar.</p>
          <div className="mt-12 grid grid-cols-2 gap-4 md:grid-cols-4">
            <Pieza img="alfajores-3" alt="Posteo de ejemplo para alfajores por encargo" />
            <Pieza img="muebles-1" alt="Posteo de ejemplo para muebles a medida" />
            <Pieza img="consorcios-2" alt="Posteo de ejemplo para un software de consorcios" />
            <Pieza img="nutricion-3" alt="Posteo de ejemplo para una nutricionista" />
          </div>
          <p className="mt-4 text-[16px] text-marca-negro/70">Piezas de ejemplo.</p>
        </div>
      </section>
      <section data-seccion="lo-que-no" data-fondo="negro" className="relative bg-marca-negro text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-32 pt-24 md:grid-cols-[auto_1fr] md:gap-20 lg:pb-40 lg:pt-28">
          <Eva reaccion="triste" className="w-40" />
          <div>
            <Titulo>Lo que todavía no hago.</Titulo>
            <p className="mt-5 max-w-[52ch] text-xl text-marca-gris">Reels, campañas pagas y responder mensajes. Prefiero decírtelo acá y no después de que te anotes.</p>
          </div>
        </div>
      </section>
      <Cierre titulo="Con esto ya tenés un mes." />
    </MarketingShell>
  );
}
