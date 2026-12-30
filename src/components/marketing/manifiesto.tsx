"use client";

import { useEffect, useRef } from "react";
import { sinMovimiento } from "./puntero";

/** Frase que se enciende palabra por palabra con el scroll. Sin JavaScript se ve completa. */
export function Manifiesto({ frase, remate }: { frase: string; remate: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const palabras = frase.split(" ");

  useEffect(() => {
    const el = ref.current!;
    if (sinMovimiento()) return;
    const w = [...el.querySelectorAll<HTMLElement>("[data-p]")];
    const fin = el.querySelector<HTMLElement>("[data-fin]")!;
    let raf = 0;
    const pintar = () => {
      raf = 0;
      const r = el.parentElement!.getBoundingClientRect(), H = window.innerHeight;
      // Con lugar para fijarse usa el recorrido; en celular, la entrada en pantalla.
      const largo = r.height - H;
      const k = largo > 80 ? (H * 0.35 - r.top) / (largo + H * 0.2) : (H * 0.82 - r.top) / (H * 0.62);
      w.forEach((p, i) => { p.style.opacity = String(Math.min(1, Math.max(0.3, (k * (w.length + 2) - i) * 0.9))); });
      const f = Math.min(1, Math.max(0, (k - 0.86) * 9));
      fin.style.opacity = String(f);
      fin.style.transform = `translateY(${(1 - f) * 18}px)`;
    };
    const pedir = () => { if (!raf) raf = requestAnimationFrame(pintar); };
    pintar();
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", pedir);
      [...w, fin].forEach((p) => p.removeAttribute("style"));
    };
  }, []);

  return (
    <div ref={ref}>
      <p className="max-w-[15ch] font-display text-[clamp(2.5rem,7vw,5.4rem)] font-extrabold leading-[1.02] tracking-[-0.025em] text-marca-rosa">
        {palabras.map((p, i) => <span key={i} data-p>{p}{i < palabras.length - 1 ? " " : ""}</span>)}
      </p>
      <p data-fin className="mt-8 font-display text-[clamp(1.4rem,3vw,2rem)] font-bold">{remate}</p>
    </div>
  );
}
