"use client";

import { useEffect, useRef } from "react";
import { sinMovimiento } from "./puntero";

/**
 * Muestra su contenido al llegar. El HTML sale siempre visible: solo se oculta
 * si ya hay JavaScript y el bloque está más abajo de la pantalla. Así lo leen los
 * buscadores y nada queda escondido si un efecto falla.
 */
export function Aparece({
  children,
  como = "sube",
  orden = 0,
  as: Tag = "div",
  className = "",
}: {
  children: React.ReactNode;
  como?: "sube" | "titulo" | "pieza";
  orden?: number;
  as?: "div" | "li" | "figure" | "h2" | "p";
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || sinMovimiento() || el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
    const espera = como === "sube" ? "sube-espera" : "px-espera";
    const entra = como === "sube" ? "sube" : como === "titulo" ? "px-titulo" : "px-pieza";
    el.classList.add(espera);
    let t: ReturnType<typeof setTimeout>;
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      obs.disconnect();
      if (como === "sube") {
        el.style.setProperty("--orden", String(orden));
        el.classList.add(entra);
        requestAnimationFrame(() => el.classList.remove(espera));
      } else {
        t = setTimeout(() => {
          el.classList.remove(espera);
          el.classList.add(entra);
          // La máscara se saca al terminar: no recorta sombras ni foco.
          setTimeout(() => el.classList.remove(entra), 760);
        }, orden * 110);
      }
    }, { rootMargin: "0px 0px -8% 0px" });
    obs.observe(el);
    return () => { obs.disconnect(); clearTimeout(t); el.classList.remove(espera, entra); };
  }, [como, orden]);
  const T = Tag as "div";
  return <T ref={ref as React.Ref<HTMLDivElement>} className={className}>{children}</T>;
}

/** Inclina su contenido hacia el mouse. Solo con mouse, no en celular. */
export function Inclina({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const mover = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || sinMovimiento()) return;
    const r = ref.current!.getBoundingClientRect();
    ref.current!.style.setProperty("--ry", `${(((e.clientX - r.left) / r.width - 0.5) * 14).toFixed(1)}deg`);
    ref.current!.style.setProperty("--rx", `${((0.5 - (e.clientY - r.top) / r.height) * 11).toFixed(1)}deg`);
  };
  const salir = () => { ref.current?.style.setProperty("--rx", "0deg"); ref.current?.style.setProperty("--ry", "0deg"); };
  return <div ref={ref} onPointerMove={mover} onPointerLeave={salir} className={`inclina ${className}`}>{children}</div>;
}
