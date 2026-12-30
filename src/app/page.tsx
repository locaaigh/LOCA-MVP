import { Aparece } from "@/components/marketing/aparece";
import { Aprobador } from "@/components/marketing/aprobador";
import { Eva } from "@/components/marketing/eva";
import { JsonLd } from "@/components/marketing/json-ld";
import { ListaSegmentos } from "@/components/marketing/lista-segmentos";
import { Manifiesto } from "@/components/marketing/manifiesto";
import { MesArmado } from "@/components/marketing/mes-armado";
import { Mural } from "@/components/marketing/mural";
import { PalabraPixel } from "@/components/marketing/palabra";
import { Cierre, Comparativa, CtaPrueba, Planes, Preguntas, Titulo } from "@/components/marketing/pieces";
import { MarketingShell } from "@/components/marketing/shell";
import { Tachado } from "@/components/marketing/tachado";
import { ZonaTrama } from "@/components/marketing/trama";
import { FAQ, NO_TENEMOS, QUE_HACEMOS } from "@/lib/marketing/config";
import { SEGMENTOS } from "@/lib/marketing/segmentos";
import { ldFaq, ldOrganizacion, ldServicio, ldWeb, meta } from "@/lib/marketing/seo";

export const metadata = meta({
  titulo: "Agencia de marketing con IA para tu negocio | LOCA",
  descripcion: "Eva, la IA de LOCA, arma tu estrategia, escribe, diseña y publica en Instagram, Facebook y LinkedIn. Vos aprobás. Primer mes gratis, después desde USD 89.",
  ruta: "/",
});

// Regla de la web: dos secciones seguidas nunca comparten fondo.
export default function Home() {
  return (
    <MarketingShell>
      <JsonLd datos={[ldOrganizacion(), ldWeb(), ldServicio(), ldFaq(FAQ)]} />

      {/* Portada · blanco */}
      <section data-seccion="portada" className="relative">
        <ZonaTrama className="block h-[84px] w-full min-[1240px]:hidden" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-40 pt-8 lg:grid-cols-[1.1fr_0.9fr] lg:pb-44 lg:pt-24">
          <div>
            <h1 className="font-display text-[clamp(3.1rem,8.4vw,6.4rem)] font-extrabold leading-[0.96] tracking-[-0.035em] text-marca-rosa">
              Una agencia sin <Tachado><PalabraPixel>personas</PalabraPixel></Tachado> excusas.
            </h1>
            <p className="mt-7 max-w-[44ch] text-xl">
              LOCA es una agencia de marketing con inteligencia artificial. Eva arma tu estrategia, escribe, diseña y publica en tus redes. Vos aprobás.
            </p>
            <div className="mt-8"><CtaPrueba cta="hero" /></div>
          </div>
          <div className="relative mx-auto w-full max-w-[460px]">
            <div className="rounded-[2rem] border-2 border-marca-negro bg-white p-3">
              <Mural />
              <p className="px-2 pb-0.5 pt-2.5 text-right text-[15px] text-marca-negro/70">Piezas de ejemplo.</p>
            </div>
            <Eva reaccion="trabajando" capas="trabajando" className="!absolute -bottom-[84px] left-3 w-[90px] sm:-bottom-12 sm:-left-10 sm:w-[140px]" />
          </div>
        </div>
      </section>

      {/* Qué hacemos · rosa */}
      <section id="que-hacemos" data-seccion="que-hacemos" data-fondo="rosa" className="relative bg-marca-rosa text-white">
        <div className="mx-auto max-w-6xl px-5 pb-32 pt-24 lg:pb-40 lg:pt-28">
          <Titulo className="max-w-[20ch]">Resolvemos las redes de tu negocio. Un mes entero, en unos 20 minutos.</Titulo>
          <div className="mt-14 grid gap-10 md:grid-cols-3 md:gap-12">
            {QUE_HACEMOS.map((q, i) => (
              <Aparece key={q.titulo} orden={i}>
                <h3 className="font-display text-[19px] font-bold">{q.titulo}</h3>
                <p className="mt-2 max-w-[26ch] text-2xl font-semibold leading-snug">{q.texto}</p>
              </Aparece>
            ))}
          </div>
        </div>
      </section>

      {/* El mes, en vivo · blanco */}
      <section id="como-funciona" data-seccion="mes-armado" className="relative">
        <div className="mx-auto max-w-6xl px-5 pb-36 pt-24 lg:pb-44 lg:pt-28">
          <Titulo className="max-w-[16ch]">Mirá cómo se arma tu mes.</Titulo>
          <div className="mt-14"><MesArmado /></div>
          <div className="mt-14"><CtaPrueba cta="mes-armado" /></div>
        </div>
      </section>

      {/* Manifiesto · negro */}
      <section data-seccion="manifiesto" data-fondo="negro" className="relative bg-marca-negro text-white lg:h-[190vh]">
        <ZonaTrama className="absolute right-0 top-0 hidden h-full w-[34%] lg:block" />
        <ZonaTrama className="block h-[84px] w-full lg:hidden" />
        <div className="relative mx-auto max-w-6xl px-5 pb-28 pt-12 lg:sticky lg:top-[72px] lg:flex lg:h-[calc(100svh-72px)] lg:items-center lg:py-0">
          <Manifiesto frase="No duermo, no me tomo vacaciones y nunca llego tarde a una reunión." remate="Principalmente porque no hay reuniones." />
        </div>
      </section>

      {/* Lo que no tenemos · blanco */}
      <section data-seccion="no-tenemos" className="relative">
        <div className="mx-auto max-w-6xl px-5 pb-36 pt-24 lg:pb-44 lg:pt-32">
          <Titulo className="max-w-[18ch]">Tenemos todo lo de una agencia. Menos esto.</Titulo>
          <ul className="mt-12">
            {NO_TENEMOS.map((n, i) => (
              <Aparece as="li" key={n.problema} orden={i % 3} className="grid items-baseline gap-2 border-b border-marca-negro/20 py-6 last:border-b-0 md:grid-cols-[1.25fr_1fr] md:gap-10">
                <span className="font-display text-[clamp(1.6rem,4vw,2.7rem)] font-bold leading-tight tracking-[-0.015em]"><Tachado linea="rosa">{n.problema}</Tachado></span>
                <span className="text-xl">{n.aca}</span>
              </Aparece>
            ))}
          </ul>
        </div>
      </section>

      {/* Aprobador · negro. Entra completo en una pantalla. */}
      <section id="probar" data-seccion="aprobador" data-fondo="negro" className="relative flex min-h-[calc(100svh-72px)] scroll-mt-[72px] items-center bg-marca-negro py-6 text-white">
        <div className="mx-auto w-full max-w-6xl px-5"><Aprobador titulo="Este es tu trabajo. Probalo." /></div>
      </section>

      {/* Segmentos · rosa */}
      <section data-seccion="segmentos" data-fondo="rosa" className="relative bg-marca-rosa text-white">
        <div className="mx-auto max-w-6xl px-5 pb-32 pt-24 lg:pb-40 lg:pt-28">
          <Titulo>¿Cuál sos?</Titulo>
          <p className="mt-4 max-w-[40ch] text-xl">Tocá el tuyo y mirá qué haría Eva con un negocio como el tuyo.</p>
          <div className="mt-10">
            <ListaSegmentos filas={SEGMENTOS.map((s) => ({ slug: s.slug, nombre: s.nombre, gancho: s.gancho }))} />
          </div>
        </div>
      </section>

      {/* Comparativa · blanco */}
      <section data-seccion="comparativa" className="relative">
        <div className="mx-auto max-w-6xl px-5 pb-36 pt-24 lg:pb-44 lg:pt-32">
          <Titulo className="max-w-[20ch]">Las otras opciones resuelven la mitad.</Titulo>
          <div className="mt-12"><Comparativa /></div>
        </div>
      </section>

      {/* Planes · negro */}
      <section id="precio" data-seccion="planes" data-fondo="negro" className="relative scroll-mt-16 bg-marca-negro text-white">
        <div className="mx-auto max-w-6xl px-5 pb-32 pt-24 lg:pb-40 lg:pt-28">
          <Titulo>Un mes gratis. Dos planes. Cero “a cotizar”.</Titulo>
          <div className="mt-12"><Planes oscuro /></div>
        </div>
      </section>

      {/* Preguntas · blanco */}
      <section data-seccion="preguntas" className="relative">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 pb-36 pt-24 lg:grid-cols-[1fr_1.6fr] lg:pb-44 lg:pt-32">
          <div>
            <Titulo>Preguntá tranqui.</Titulo>
            <Eva reaccion="no-comprende" capas="no-comprende" escucha="preguntas" className="ml-4 mt-20 w-36" />
          </div>
          <Preguntas />
        </div>
      </section>

      <Cierre titulo="En 20 minutos armo tu mes." />
    </MarketingShell>
  );
}
