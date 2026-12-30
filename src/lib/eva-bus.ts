"use client";

import { useEffect, useState } from "react";
import type { EstadoEva } from "@/components/marketing/eva";

/**
 * Canal mínimo para que la Eva de la burbuja reaccione a lo que pasa en la app
 * (docs/BRAND-PRODUCTO.md §5): feliz al aprobar, triste si falló algo…
 * Es solo visual: no cambia ningún flujo.
 */
const EVENTO = "loca:eva";
const DURA = 2400;

export function evaReacciona(estado: EstadoEva): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<EstadoEva>(EVENTO, { detail: estado }));
}

/** Estado momentáneo pedido por la app; vuelve a `null` solo. */
export function useEvaReaccion(): EstadoEva | null {
  const [estado, setEstado] = useState<EstadoEva | null>(null);
  useEffect(() => {
    let reloj: ReturnType<typeof setTimeout> | undefined;
    const al = (e: Event) => {
      setEstado((e as CustomEvent<EstadoEva>).detail);
      clearTimeout(reloj);
      reloj = setTimeout(() => setEstado(null), DURA);
    };
    window.addEventListener(EVENTO, al);
    return () => { window.removeEventListener(EVENTO, al); clearTimeout(reloj); };
  }, []);
  return estado;
}
