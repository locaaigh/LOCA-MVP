import Image from "next/image";
import { COMPARISON, CTA_PRUEBA, FAQ, type Faq } from "@/lib/marketing/config";
import { Aparece, Inclina } from "./aparece";
import { Eva } from "./eva";
import { Icono } from "./icono";
import { ZonaTrama } from "./trama";
import { TrialLink } from "./trial-link";

const BOTON =
  "inline-flex items-center justify-center rounded-full px-8 py-4 text-center font-display text-[20px] font-bold leading-tight transition-colors duration-150";
export const BOTON_COLOR = {
  rosa: `${BOTON} bg-marca-rosa text-white hover:bg-marca-negro`,
  rosaSobreNegro: `${BOTON} bg-marca-rosa text-white hover:bg-white hover:text-marca-negro`,
  negro: `${BOTON} bg-marca-negro text-white hover:bg-white hover:text-marca-negro`,
} as const;

/** CTA principal + la letra chica que despeja la duda del precio. */
export function CtaPrueba({
  cta,
  segmento,
  color = "rosa",
  centrado = false,
}: {
  cta: string;
  segmento?: string;
  color?: keyof typeof BOTON_COLOR;
  centrado?: boolean;
}) {
  const nota = color === "rosa" ? "text-marca-negro/70" : color === "negro" ? "!text-[19px] font-bold text-white" : "text-marca-gris";
  return (
    <div className={centrado ? "flex flex-col items-center text-center" : ""}>
      <TrialLink cta={cta} segmento={segmento} className={`${BOTON_COLOR[color]} w-full sm:w-auto`}>{CTA_PRUEBA}</TrialLink>
      <p className={`mt-3 text-[16px] ${nota}`}>Después, desde USD 89 por mes. Cancelás cuando quieras.</p>
    </div>
  );
}

export function Titulo({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <Aparece as="h2" como="titulo" className={`font-display text-[clamp(2.1rem,5vw,3.6rem)] font-extrabold leading-[1.04] tracking-[-0.02em] ${className}`}>
      {children}
    </Aparece>
  );
}

/** Encabezado de las páginas internas. */
export function Portada({ titulo, children, cta }: { titulo: React.ReactNode; children: React.ReactNode; cta?: string }) {
  return (
    <section data-seccion="portada" className="relative">
      <ZonaTrama className="absolute right-0 top-0 hidden h-full w-[26%] lg:block" />
      <div className="relative mx-auto max-w-6xl px-5 pb-32 pt-16 sm:pt-24 lg:pb-40">
        <h1 className="max-w-[16ch] font-display text-[clamp(2.7rem,7vw,5.2rem)] font-extrabold leading-[1] tracking-[-0.03em] text-marca-rosa">{titulo}</h1>
        <p className="mt-6 max-w-[52ch] text-xl">{children}</p>
        {cta && <div className="mt-8"><CtaPrueba cta={cta} /></div>}
      </div>
    </section>
  );
}

export function Pieza({ img, alt, className = "", priority = false }: { img: string; alt: string; className?: string; priority?: boolean }) {
  return (
    <Aparece como="pieza"><Inclina><Image src={`/ejemplos/${img}.webp`} alt={alt} width={800} height={1000} priority={priority} sizes="(max-width: 640px) 80vw, 360px" className={`aspect-[4/5] w-full rounded-2xl object-cover ${className}`} /></Inclina></Aparece>
  );
}

export { Planes } from "./planes";

function Marca({ si, fuerte }: { si: boolean; fuerte?: boolean }) {
  return (
    <>
      <span className="sr-only">{si ? "Sí" : "No"}</span>
      <Icono nombre={si ? "si" : "no"} className={`mx-auto ${fuerte ? "h-7 w-7 text-white md:h-9 md:w-9" : si ? "h-5 w-5 text-marca-negro md:h-7 md:w-7" : "h-4 w-4 text-marca-gris md:h-5 md:w-5"}`} />
    </>
  );
}

/** Tres opciones lado a lado. Cada alternativa resuelve la mitad; LOCA, las dos. */
export function Comparativa() {
  const total = COMPARISON.rows.length;
  const suma = (i: number) => COMPARISON.rows.filter((r) => r.tiene[i]).length;
  const loca = "bg-marca-rosa text-white";
  return (
    <div>
      <table className="w-full table-fixed border-separate border-spacing-0 text-center">
        <caption className="sr-only">Qué incluye hacerlo vos, contratar una agencia o usar LOCA</caption>
        <colgroup><col className="w-[34%] md:w-[40%]" /><col /><col /><col /></colgroup>
        <thead>
          <tr className="font-display font-bold">
            <td />
            {COMPARISON.cols.map((c, i) => (
              <th key={c} scope="col" className={`px-1 py-5 align-middle leading-tight ${i === 2 ? `${loca} rounded-t-3xl text-[22px] font-extrabold md:text-4xl` : "text-[16px] md:text-2xl"}`}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {COMPARISON.rows.map((r, k) => (
            <tr key={r.que}>
              <th scope="row" className="border-t border-marca-negro/20 py-4 pr-2 text-left font-display text-[16px] font-semibold leading-tight md:text-xl">{r.que}</th>
              {r.tiene.map((t, i) => (
                <td key={i} className={`px-1 py-4 ${i === 2 ? `${loca} border-t border-white/30` : "border-t border-marca-negro/20"}`}>{i === 2 ? <Aparece como="pieza" orden={k + 1}><Marca si={t} fuerte /></Aparece> : <Marca si={t} />}</td>
              ))}
            </tr>
          ))}
          <tr className="font-display">
            <th scope="row" className="border-t-2 border-marca-negro py-5 pr-2 text-left text-[16px] font-semibold md:text-xl">Total</th>
            {COMPARISON.cols.map((c, i) => (
              <td key={c} className={`whitespace-nowrap px-0 py-5 text-[20px] font-extrabold leading-none md:text-5xl ${i === 2 ? `${loca} border-t-2 border-white` : "border-t-2 border-marca-negro"}`}>{suma(i)} de {total}</td>
            ))}
          </tr>
          <tr className="font-display">
            <th scope="row" className="py-5 pr-2 text-left text-[16px] font-semibold md:text-xl">Cuánto cuesta</th>
            {COMPARISON.costo.map((c, i) => (
              <td key={c} className={`px-1 py-5 font-extrabold leading-tight ${i === 2 ? `${loca} rounded-b-3xl text-[18px] md:text-[1.7rem]` : "text-[16px] md:text-[1.7rem]"}`}>{c}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="mt-4 text-[15px] text-marca-negro/70">Comparamos lo habitual en cada caso. El precio de agencia sale de lo que publican agencias argentinas de redes en 2026.</p>
    </div>
  );
}

/** `solo`: muestra únicamente las de `extra`, sin sumar las generales. */
export function Preguntas({ extra = [], solo = false, oscuro = false }: { extra?: Faq[]; solo?: boolean; oscuro?: boolean }) {
  return (
    <div id="preguntas" className={`border-t-2 ${oscuro ? "border-white" : "border-marca-negro"}`}>
      {[...extra, ...(solo ? [] : FAQ)].map((f) => (
        <details key={f.q} className={`group border-b py-5 ${oscuro ? "border-white/25" : "border-marca-negro/20"}`}>
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 font-display text-xl font-semibold [&::-webkit-details-marker]:hidden">
            {f.q}
            <Icono nombre="mas" className="mt-1.5 h-4 w-4 shrink-0 text-marca-rosa transition-transform group-open:rotate-45" />
          </summary>
          <p className="mt-3 max-w-[62ch]">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

/** Cierre rosa, firmado por Eva. */
export function Cierre({ titulo, segmento }: { titulo: string; segmento?: string }) {
  return (
    <section data-seccion="cierre" data-fondo="rosa" className="relative bg-marca-rosa text-white">
      <ZonaTrama className="absolute right-0 top-0 hidden h-full w-[36%] lg:block" />
      <ZonaTrama className="block h-[84px] w-full lg:hidden" />
      <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-12 lg:py-28">
        <h2 className="max-w-[12ch] font-display text-[clamp(2.8rem,8vw,6rem)] font-extrabold leading-[0.98] tracking-[-0.03em]">{titulo}</h2>
        <div className="mt-10"><CtaPrueba cta="cierre" segmento={segmento} color="negro" /></div>
        <p className="mt-12 font-[family-name:var(--font-firma)] text-2xl font-semibold italic">Saludos humano, <span className="font-black">Eva.</span></p>
      </div>
    </section>
  );
}

export function GloboEva({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex items-start gap-4 ${className}`}>
      <Eva quieta className="mt-1 w-12 shrink-0" />
      <Aparece as="p" como="titulo" orden={3} className="rounded-2xl rounded-tl-none border-2 border-marca-negro bg-white px-5 py-3.5 text-marca-negro">{children}</Aparece>
    </div>
  );
}
