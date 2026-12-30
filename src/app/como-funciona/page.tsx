import { Aparece } from "@/components/marketing/aparece";
import { Aprobador } from "@/components/marketing/aprobador";
import { Eva } from "@/components/marketing/eva";
import { JsonLd } from "@/components/marketing/json-ld";
import { MesArmado } from "@/components/marketing/mes-armado";
import { Cierre, Portada, Titulo } from "@/components/marketing/pieces";
import { MarketingShell } from "@/components/marketing/shell";
import { STEPS } from "@/lib/marketing/config";
import { SITIO, ldMigas, ldOrganizacion, meta } from "@/lib/marketing/seo";

export const metadata = meta({
  titulo: "Cómo funciona el marketing con IA de LOCA, paso a paso",
  descripcion: "Le contás a Eva de tu negocio, arma tu mes en unos 20 minutos y vos aprobás. Publica en Instagram, Facebook y LinkedIn. Mirá el recorrido completo.",
  ruta: "/como-funciona",
  imagen: "como-funciona",
});

const DETALLE: Record<string, string[]> = {
  "1": ["Pegás el link de tu web y la lee.", "O subís un resumen de tu negocio, aunque lo haya escrito otra IA.", "O contestás las preguntas una por una."],
  "2": ["Primero te muestra la estrategia. La podés editar parte por parte.", "Después arma las piezas: texto, imagen, día y hora.", "Suma las fechas especiales de tu rubro."],
  "3": ["Conectás tus cuentas de Instagram, Facebook y LinkedIn.", "Aprobás, editás o pedís un cambio con tus palabras.", "Lo aprobado sale solo y después ves cómo le fue."],
};

const pasos = { "@type": "HowTo", name: "Cómo armar un mes de redes con LOCA", totalTime: "PT20M", url: `${SITIO}/como-funciona`, step: STEPS.map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.title, text: `${s.desc} ${DETALLE[s.n].join(" ")}` })) };

export default function ComoFuncionaPage() {
  return (
    <MarketingShell>
      <JsonLd datos={[ldOrganizacion(), pasos, ldMigas([{ nombre: "LOCA", ruta: "/" }, { nombre: "Cómo funciona", ruta: "/como-funciona" }])]} />
      <Portada titulo="Hablás una vez. Aprobás el resto." cta="como-funciona">
        Sin formularios eternos ni llamadas de presentación. Así es el recorrido completo.
      </Portada>
      <section data-seccion="pasos" data-fondo="negro" className="relative bg-marca-negro text-white">
        <div className="mx-auto max-w-6xl px-5 pb-32 pt-20 lg:pb-40">
          <h2 className="sr-only">Los tres pasos</h2>
          <ol>
            {STEPS.map((s) => (
              <li key={s.n} className="border-b border-white/25 py-14 last:border-b-0">
                <Aparece className="grid items-center gap-8 md:grid-cols-[200px_1fr] md:gap-16">
                  <Eva reaccion={s.estado === "standby" ? "guino" : s.estado} className="w-32" />
                  <div>
                    <h3 className="font-display text-[clamp(1.9rem,4vw,2.8rem)] font-extrabold leading-tight tracking-[-0.015em]">{s.n}. {s.title}</h3>
                    <p className="mt-3 max-w-[58ch] text-xl">{s.desc}</p>
                    <ul className="mt-5 space-y-1.5 text-marca-gris">{DETALLE[s.n].map((d) => <li key={d}>{d}</li>)}</ul>
                  </div>
                </Aparece>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section data-seccion="mes-armado" className="relative">
        <div className="mx-auto max-w-6xl px-5 pb-36 pt-24 lg:pb-44 lg:pt-28">
          <Titulo>Los 20 minutos, acelerados.</Titulo>
          <div className="mt-14"><MesArmado /></div>
        </div>
      </section>
      <section data-seccion="aprobador" data-fondo="negro" className="relative flex min-h-[calc(100svh-72px)] items-center bg-marca-negro py-6 text-white">
        <div className="mx-auto w-full max-w-6xl px-5"><Aprobador titulo="Y esto es lo que hacés vos." /></div>
      </section>
      <Cierre titulo="Contame de tu negocio." />
    </MarketingShell>
  );
}
