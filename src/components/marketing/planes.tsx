"use client";

import { useState } from "react";
import { INCLUIDO, PLANS, type Plan } from "@/lib/marketing/config";
import { DESCUENTO_ANUAL, PLANES, usd, type Ciclo } from "@/lib/marketing/precios";
import { Aparece } from "./aparece";
import { TrialLink } from "./trial-link";

const BOTON = "inline-flex w-full items-center justify-center rounded-full px-8 py-4 text-center font-display text-[20px] font-bold leading-tight transition-colors duration-150";

/** Los dos planes con el selector mensual/anual. Los botones llevan al alta con el plan elegido. */
export function Planes({ segmento, destacado, oscuro = false }: { segmento?: string; destacado?: Plan["id"]; oscuro?: boolean }) {
  const [ciclo, setCiclo] = useState<Ciclo>("mensual");
  const anual = ciclo === "anual";
  // La tarjeta fuerte contrasta con el fondo de la sección.
  const llena = oscuro ? "bg-white text-marca-negro" : "bg-marca-negro text-white";
  const vacia = oscuro ? "border-2 border-white text-white" : "border-2 border-marca-negro bg-white text-marca-negro";
  const claro = "text-marca-negro/70", sobreNegro = "text-marca-gris";

  return (
    <div>
      <div role="radiogroup" aria-label="Forma de pago" className={`mb-7 inline-flex rounded-full border-2 p-1 ${oscuro ? "border-white" : "border-marca-negro"}`}>
        {(["mensual", "anual"] as const).map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={ciclo === c}
            onClick={() => setCiclo(c)}
            data-medir={`planes:ver-${c}`}
            className={`rounded-full px-5 py-2.5 font-display text-[18px] font-bold transition-colors sm:px-7 ${ciclo === c ? (oscuro ? "bg-white text-marca-negro" : "bg-marca-negro text-white") : oscuro ? "hover:bg-white/15" : "hover:bg-marca-negro/10"}`}
          >
            {c === "mensual" ? "Mensual" : `Anual, ${DESCUENTO_ANUAL}% OFF`}
          </button>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {PLANS.map((p, i) => {
          const fuerte = p.id === (destacado ?? "pro");
          const precio = PLANES[p.id];
          const suave = fuerte === oscuro ? claro : sobreNegro;
          const boton = fuerte
            ? `bg-marca-rosa text-white ${oscuro ? "hover:bg-marca-negro" : "hover:bg-white hover:text-marca-negro"}`
            : oscuro ? "border-2 border-white hover:bg-white hover:text-marca-negro" : "border-2 border-marca-negro hover:bg-marca-negro hover:text-white";
          return (
            <Aparece key={p.id} orden={i} className="flex">
              <div className={`flex w-full flex-col rounded-3xl p-7 sm:p-9 ${fuerte ? llena : vacia}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-display text-3xl font-extrabold">{p.name}</h3>
                  {destacado && fuerte && <span className={`font-display text-[16px] font-semibold ${suave}`}>El que te recomendamos</span>}
                </div>
                <p className={`mt-1 ${suave}`}>{p.tagline}</p>
                <p className="mt-7 font-display text-[clamp(2.6rem,6vw,3.6rem)] font-extrabold leading-none tracking-[-0.02em]">Mes 1 gratis</p>
                <p key={ciclo} className="px-titulo mt-2 font-display text-xl font-medium">
                  después, {anual && <><s className={suave}><span className="sr-only">antes </span>USD {precio.mensual}</s> </>}
                  <strong className="font-extrabold">USD {usd(anual ? precio.anual / 12 : precio.mensual)}</strong> por mes
                </p>
                <p className={`mt-1 min-h-[1.6em] text-[16px] ${suave}`}>{anual ? `En un solo pago de USD ${precio.anual} por año.` : "Se cobra todos los meses."}</p>
                <ul className="mt-7 flex-1 space-y-3">
                  {p.features.map((f) => (
                    <li key={f.que} className="flex items-baseline gap-4">
                      <span className="w-7 shrink-0 font-display text-3xl font-extrabold leading-none text-marca-rosa">{f.n}</span>
                      <span>{f.que}</span>
                    </li>
                  ))}
                </ul>
                <TrialLink cta={`plan-${p.id}-${ciclo}`} plan={p.id} ciclo={ciclo} segmento={segmento} className={`mt-9 ${BOTON} ${boton}`}>Probar {p.name} gratis</TrialLink>
              </div>
            </Aparece>
          );
        })}
      </div>

      <p className="mt-8 font-display text-xl font-bold">En los dos planes:</p>
      <ul className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2">
        {INCLUIDO.map((i) => <li key={i}>{i}</li>)}
      </ul>
    </div>
  );
}
