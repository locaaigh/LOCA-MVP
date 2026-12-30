"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Eva, type EstadoEva } from "./eva";
import { TrialLink } from "./trial-link";

const PIEZAS = [
  {
    img: "alfajores-1", negocio: "Marca de alfajores", cuando: "Lunes, 18 h",
    alt: "Posteo de alfajores de maicena con el texto Doce. Ni uno menos.",
    texto: "Salen por docena porque uno solo nunca alcanzó. Encargá con dos días de anticipación y los pasás a buscar recién hechos.",
    corto: "Uno solo nunca alcanzó. Por docena, con dos días de anticipación.",
    eva: "Este sale el lunes a la tarde. ¿Te cierra?",
  },
  {
    img: "muebles-3", negocio: "Mueblería a medida", cuando: "Jueves, 12 h",
    alt: "Posteo con muestras de madera y la pregunta Nogal, petiribí o paraíso",
    texto: "Tres maderas, tres precios, tres maneras de envejecer. Pasá por el local y llevate una muestra de cada una.",
    corto: "Tres maderas, tres precios. Pasá y llevate una muestra.",
    eva: "Otra. Acá invito a que pasen por el local.",
  },
  {
    img: "nutricion-1", negocio: "Nutricionista", cuando: "Lunes, 9 h",
    alt: "Posteo con un plato de milanesa y el texto La milanesa no es el problema",
    texto: "Nadie llega a la consulta por una milanesa. Llega por todo lo que se dice a sí mismo después de comerla. Empecemos por ahí.",
    corto: "Nadie llega a la consulta por una milanesa. Empecemos por la culpa.",
    eva: "Última. Esta me gusta, no te voy a mentir.",
  },
];

/** Prueba en vivo del único trabajo del cliente: aprobar. No llama a ninguna API. */
export function Aprobador({ titulo }: { titulo: string }) {
  const [i, setI] = useState(0);
  const [corto, setCorto] = useState(false);
  const [fase, setFase] = useState<"espera" | "cambiando" | "aprobada" | "cambiada">("espera");
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  // El "¡Listo!" usa una fuente que no se carga al inicio: se pide al acercarse.
  const cerca = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = cerca.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      obs.disconnect();
      void document.fonts.load(`40px ${getComputedStyle(el).getPropertyValue("--font-boldonse").split(",")[0]}`, "¡Listo!");
    }, { rootMargin: "600px" });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const fin = i >= PIEZAS.length;
  const p = PIEZAS[Math.min(i, PIEZAS.length - 1)];
  const ocupada = fase === "cambiando" || fase === "aprobada";

  const aprobar = () => {
    setFase("aprobada");
    timer.current = setTimeout(() => { setI((n) => n + 1); setCorto(false); setFase("espera"); }, 1900);
  };
  const cambiar = () => {
    setFase("cambiando");
    timer.current = setTimeout(() => { setCorto(true); setFase("cambiada"); }, 1700);
  };
  const reiniciar = () => { setI(0); setCorto(false); setFase("espera"); };

  const estado: EstadoEva = fase === "aprobada" ? "feliz" : fase === "cambiando" ? "trabajando" : fase === "cambiada" ? "guino" : "standby";
  const dice =
    fase === "aprobada" ? "Listo, agendado." : fase === "cambiando" ? "Lo acorto. Dame un segundo." : fase === "cambiada" ? "Más corto. ¿Ahora sí?" : p.eva;

  if (fin) {
    return (
      <div className="flex min-h-[540px] flex-col items-center justify-center text-center">
        <p className="font-grito text-[clamp(4.5rem,15vw,11rem)] leading-[1.25] text-marca-rosa">¡Listo!</p>
        <div className="mt-14 max-w-[40ch]">
          <p className="text-xl">Eso era todo tu trabajo. Con tu negocio es igual, y el primer mes es gratis.</p>
          <TrialLink cta="aprobador-fin" className="mt-6 inline-flex rounded-full bg-marca-rosa px-8 py-4 font-display text-[20px] font-bold text-white transition-colors hover:bg-white hover:text-marca-negro">
            Probar con mi negocio
          </TrialLink>
          <button type="button" data-medir="aprobador:ver-otra-vez" onClick={reiniciar} className="mt-5 block w-full text-marca-gris underline underline-offset-4 hover:text-white">Ver las piezas otra vez</button>
        </div>
      </div>
    );
  }

  return (
    <div ref={cerca} className="grid items-center gap-x-16 gap-y-4 lg:grid-cols-[auto_1fr]">
      <h2 className="font-display text-[clamp(1.7rem,5vw,3.2rem)] font-extrabold leading-[1.04] tracking-[-0.02em] lg:col-start-2 lg:self-end">{titulo}</h2>

      <div className="relative mx-auto lg:col-start-1 lg:row-span-2 lg:row-start-1">
        <Image
          key={p.img}
          src={`/ejemplos/${p.img}.webp`}
          alt={p.alt}
          width={800}
          height={1000}
          sizes="(max-width: 1024px) 60vw, 460px"
          className={`px-pieza aspect-[4/5] h-[min(38svh,330px)] w-auto rounded-2xl object-cover transition-all duration-500 lg:h-[min(66svh,580px)] ${fase === "aprobada" ? "scale-[0.97]" : ""}`}
        />
        <span
          aria-hidden
          className={`absolute bottom-3 left-3 rounded-full bg-marca-verde px-5 py-2 font-display text-[19px] font-bold text-white transition-all duration-500 ${fase === "aprobada" ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}
        >
          Aprobado
        </span>
      </div>

      <div className="lg:self-start">
        <p className="font-display text-[17px] font-bold">{p.negocio} <span className="font-medium text-marca-gris">· {p.cuando}</span></p>
        <p className={`mt-1 min-h-[4.2em] max-w-[52ch] text-[16px] leading-snug transition-opacity duration-300 lg:min-h-[3.4em] lg:text-[18px] ${fase === "cambiando" ? "opacity-30" : ""}`}>{corto ? p.corto : p.texto}</p>

        <div className="mt-4 flex items-center gap-5 lg:mt-8">
          <Eva estado={estado} className="w-[72px] shrink-0 lg:w-[88px]" />
          <p aria-live="polite" className="font-display text-[19px] font-bold leading-tight lg:text-2xl">{dice}</p>
        </div>

        <div className="mt-5 flex gap-3 lg:mt-8">
          <button type="button" disabled={ocupada} data-medir={`aprobador:aprobar-${i + 1}`} onClick={aprobar} className="flex-1 rounded-full bg-marca-verde px-5 py-3.5 font-display text-[19px] font-bold text-white transition-colors hover:bg-white hover:text-marca-negro disabled:pointer-events-none sm:flex-none sm:px-12">
            Aprobar
          </button>
          <button type="button" disabled={ocupada || corto} data-medir={`aprobador:mas-corto-${i + 1}`} onClick={cambiar} className="flex-1 whitespace-nowrap rounded-full border-2 border-white px-4 py-3 font-display text-[17px] font-bold text-white transition hover:bg-white hover:text-marca-negro disabled:pointer-events-none disabled:opacity-40 sm:flex-none sm:px-8 sm:text-[19px]">
            Hacelo más corto
          </button>
        </div>
        <p className="mt-3 text-[15px] text-marca-gris">Pieza {i + 1} de {PIEZAS.length}. Son ejemplos.</p>
      </div>
    </div>
  );
}
