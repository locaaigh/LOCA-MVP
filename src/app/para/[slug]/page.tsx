import { notFound } from "next/navigation";
import { Aparece } from "@/components/marketing/aparece";
import { Eva } from "@/components/marketing/eva";
import { JsonLd } from "@/components/marketing/json-ld";
import { PiezaViva } from "@/components/marketing/pieza-viva";
import { Cierre, CtaPrueba, GloboEva, Pieza, Planes, Preguntas, Titulo } from "@/components/marketing/pieces";
import { MarketingShell } from "@/components/marketing/shell";
import { Tachado } from "@/components/marketing/tachado";
import { ZonaTrama } from "@/components/marketing/trama";
import { FAQ, PLANS } from "@/lib/marketing/config";
import { SEGMENTOS, getSegmento } from "@/lib/marketing/segmentos";
import { ldFaq, ldMigas, ldOrganizacion, ldServicio, meta } from "@/lib/marketing/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return SEGMENTOS.map((s) => ({ slug: s.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }) {
  const s = getSegmento(params.slug);
  return s ? meta({ titulo: s.metaTitle, descripcion: s.metaDescription, ruta: `/para/${s.slug}`, imagen: s.slug }) : {};
}

const TONO = {
  rosa: { seccion: "bg-marca-rosa text-white", titulo: "text-white", linea: "negro", boton: "negro" },
  negro: { seccion: "bg-marca-negro text-white", titulo: "text-marca-rosa", linea: "rosa", boton: "rosaSobreNegro" },
} as const;

export default function SegmentoPage({ params }: { params: { slug: string } }) {
  const s = getSegmento(params.slug);
  if (!s) notFound();
  const t = TONO[s.fondo];
  const plan = PLANS.find((p) => p.id === s.plan)!;
  // Las preguntas propias primero; de las generales, las que frenan la decisión.
  const generales = FAQ.filter((f) => /Cuánto|publicaciones|gratis de verdad|sin que yo|redes publica|cancelo/.test(f.q));

  return (
    <MarketingShell menu="minimo" segmento={s.slug}>
      <JsonLd datos={[ldOrganizacion(), ldServicio(), ldFaq([...s.faq, ...generales]), ldMigas([{ nombre: "LOCA", ruta: "/" }, { nombre: s.nombre, ruta: `/para/${s.slug}` }])]} />

      {/* Portada */}
      <section data-seccion="portada" data-fondo={s.fondo} className={`relative ${t.seccion}`}>
        <ZonaTrama className="block h-[84px] w-full lg:h-24" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-32 pt-8 lg:grid-cols-[1.25fr_0.75fr] lg:pb-40 lg:pt-6">
          <div>
            <p className="font-display text-xl font-bold">Marketing con IA para {s.nombre.toLowerCase()}</p>
            <h1 className={`mt-4 font-display text-[clamp(2.7rem,6.8vw,5.2rem)] font-extrabold leading-[1] tracking-[-0.03em] ${t.titulo}`}>
              {s.h1} <Tachado linea={t.linea} className="tachado-largo text-white">{s.h1Tachado}</Tachado>
            </h1>
            <p className="mt-7 max-w-[42ch] text-2xl leading-snug">{s.sub}</p>
            <div className="mt-8"><CtaPrueba cta="hero-landing" segmento={s.slug} color={t.boton} /></div>
          </div>
          <div className="relative mx-auto w-full max-w-[350px] rounded-3xl bg-white p-3 text-marca-negro">
            <PiezaViva piezas={s.caso.piezas.map(({ img, alt }) => ({ img, alt }))} />
            <p className="px-2 pb-1 pt-3 text-right text-[15px] text-marca-negro/70">Piezas de ejemplo.</p>
            {/* Eva es rosa: sobre la portada rosa no se vería. */}
            {s.fondo === "negro" && <Eva reaccion={s.eva} className="!absolute -bottom-12 -left-3 w-24 sm:-left-16 sm:w-32" />}
          </div>
        </div>
      </section>

      {/* Dolores · blanco */}
      <section data-seccion="dolores" className="relative">
        <div className="mx-auto max-w-6xl px-5 pb-36 pt-24 lg:pb-44 lg:pt-28">
          <Titulo>¿Te suena?</Titulo>
          <ul className="mt-10">
            {s.dolores.map((d) => (
              <li key={d.frase} className="grid items-center gap-6 border-b border-marca-negro/20 py-9 last:border-b-0 md:grid-cols-[1.1fr_1fr] md:gap-14">
                <Aparece as="p" className="font-display text-[clamp(1.5rem,3vw,2.1rem)] font-bold leading-tight">“{d.frase}”</Aparece>
                <GloboEva>{d.eva}</GloboEva>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Caso de ejemplo · negro */}
      <section data-seccion="caso" data-fondo="negro" className="relative bg-marca-negro text-white">
        <div className="mx-auto max-w-6xl px-5 pb-32 pt-24 lg:pb-40 lg:pt-28">
          <Titulo className="max-w-[18ch]">Así sería con {s.caso.negocio}.</Titulo>
          <p className="mt-4 text-marca-gris">Es un ejemplo, no un cliente. Sirve para mostrarte cómo trabaja Eva.</p>

          <div className="mt-12 grid gap-8 md:grid-cols-2 md:gap-14">
            <Aparece>
              <h3 className="font-display text-xl font-bold">{s.caso.rubro}</h3>
              <p className="mt-2 text-marca-gris">{s.caso.situacion}</p>
            </Aparece>
            <Aparece orden={1}>
              <h3 className="font-display text-xl font-bold">Lo que le contaría a Eva</h3>
              <p className="mt-2 text-marca-gris">{s.caso.pedido}</p>
            </Aparece>
          </div>

          <h3 className="mt-20 font-display text-3xl font-bold">La semana que arma Eva</h3>
          <ol className="mt-6 grid gap-px overflow-hidden rounded-2xl bg-white/25 md:grid-cols-5">
            {s.caso.semana.map((d, i) => (
              <li key={d.dia} className="bg-marca-negro p-5 md:min-h-[190px]">
                <Aparece orden={i * 1.6} className="flex items-baseline gap-4 md:block">
                  <p className="w-11 shrink-0 font-display text-2xl font-extrabold text-marca-rosa">{d.dia}</p>
                  <div className="md:mt-5">
                    <p className="font-display text-lg font-semibold leading-snug">{d.pieza}</p>
                    <p className="mt-1 text-[16px] text-marca-gris">{d.tipo}</p>
                  </div>
                </Aparece>
              </li>
            ))}
          </ol>
          {s.plan === "full" && <p className="mt-4 text-marca-gris">Además, una historia por día.</p>}

          <h3 className="mt-20 font-display text-3xl font-bold">Tres de esas piezas</h3>
          <div className="-mx-5 mt-6 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-3 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
            {s.caso.piezas.map((p) => (
              <figure key={p.img} className="w-[78vw] max-w-[340px] shrink-0 snap-center md:w-auto md:max-w-none">
                <Pieza img={p.img} alt={p.alt} />
                <figcaption className="mt-4 text-[17px] leading-snug text-marca-gris">{p.texto}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* En qué te serviría · blanco */}
      <section data-seccion="en-que-serviria" className="relative">
        <div className="mx-auto max-w-6xl px-5 pb-36 pt-24 lg:pb-44 lg:pt-28">
          <Titulo className="max-w-[16ch]">En qué te serviría a vos.</Titulo>
          <ul className="mt-12 space-y-10">
            {s.serviria.map((c, i) => (
              <Aparece as="li" key={c.antes} orden={i} className="grid gap-2 md:grid-cols-[0.8fr_1.2fr] md:items-baseline md:gap-12">
                <p className="text-lg text-marca-negro/70"><Tachado linea="rosa" className="tachado-largo">{c.antes}</Tachado></p>
                <p className="font-display text-[clamp(1.5rem,3vw,2.1rem)] font-bold leading-tight">{c.ahora}</p>
              </Aparece>
            ))}
          </ul>
          <div className="mt-14"><CtaPrueba cta="medio-landing" segmento={s.slug} /></div>
        </div>
      </section>

      {/* Precio · negro */}
      <section id="precio" data-seccion="planes" data-fondo="negro" className="relative scroll-mt-16 bg-marca-negro text-white">
        <div className="mx-auto max-w-6xl px-5 pb-32 pt-24 lg:pb-40 lg:pt-28">
          <Titulo className="max-w-[18ch]">Para vos, el {plan.name}.</Titulo>
          <p className="mt-4 max-w-[54ch] text-xl text-marca-gris">{s.planPorque}</p>
          <div className="mt-12"><Planes segmento={s.slug} destacado={s.plan} oscuro /></div>
        </div>
      </section>

      {/* Preguntas · blanco */}
      <section data-seccion="preguntas" className="relative">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 pb-36 pt-24 lg:grid-cols-[1fr_1.6fr] lg:pb-44 lg:pt-28">
          <div>
            <Titulo>Antes de que preguntes.</Titulo>
            <Eva reaccion="guino" escucha="preguntas" className="ml-2 mt-16 w-32" />
          </div>
          <Preguntas extra={[...s.faq, ...generales]} solo />
        </div>
      </section>

      <Cierre titulo={s.cierre} segmento={s.slug} />
    </MarketingShell>
  );
}
