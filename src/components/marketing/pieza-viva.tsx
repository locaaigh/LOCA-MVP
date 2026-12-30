"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Inclina } from "./aparece";
import { sinMovimiento } from "./puntero";

/** Posteo de ejemplo que va cambiando, en la portada de cada landing. */
export function PiezaViva({ piezas }: { piezas: { img: string; alt: string }[] }) {
  const [i, setI] = useState(0);
  const [antes, setAntes] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (sinMovimiento()) return;
    let reloj: ReturnType<typeof setInterval>;
    const obs = new IntersectionObserver(([e]) => {
      clearInterval(reloj);
      if (e.isIntersecting) reloj = setInterval(() => setI((n) => { setAntes(n); return (n + 1) % piezas.length; }), 3200);
    });
    obs.observe(ref.current!);
    return () => { obs.disconnect(); clearInterval(reloj); };
  }, [piezas.length]);
  return (
    <Inclina>
      <div ref={ref} className="relative aspect-[4/5] overflow-hidden rounded-2xl">
        {antes !== null && <Image src={`/ejemplos/${piezas[antes].img}.webp`} alt="" fill sizes="340px" className="object-cover" />}
        <Image key={i} src={`/ejemplos/${piezas[i].img}.webp`} alt={piezas[i].alt} fill priority={antes === null} sizes="340px" className={`object-cover ${antes !== null ? "px-pieza" : ""}`} />
      </div>
    </Inclina>
  );
}
