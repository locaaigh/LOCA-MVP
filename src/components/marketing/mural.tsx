"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { sinMovimiento } from "./puntero";

const PIEZAS = ["alfajores-1", "muebles-2", "nutricion-1", "consorcios-1", "muebles-3", "alfajores-3", "nutricion-3", "consorcios-3", "muebles-1", "alfajores-2", "nutricion-2", "consorcios-2"];
const ORDEN = [4, 1, 3, 5, 0, 2];

/** Mural de la portada: las piezas se van reemplazando, armadas en píxeles. */
export function Mural() {
  const [estado, setEstado] = useState(() => PIEZAS.slice(0, 6).map((img) => ({ img, antes: "", n: 0 })));
  const paso = useRef(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (sinMovimiento()) return;
    let reloj: ReturnType<typeof setInterval>;
    const cambiar = () => {
      const k = paso.current++;
      setEstado((e) => {
        const lugar = ORDEN[k % 6], img = PIEZAS[(k + 6) % PIEZAS.length];
        if (e.some((x) => x.img === img)) return e;
        return e.map((x, i) => (i === lugar ? { img, antes: x.img, n: x.n + 1 } : x));
      });
    };
    const obs = new IntersectionObserver(([e]) => {
      clearInterval(reloj);
      if (e.isIntersecting) reloj = setInterval(cambiar, 1700);
    });
    obs.observe(ref.current!);
    return () => { obs.disconnect(); clearInterval(reloj); };
  }, []);

  return (
    <div ref={ref} className="grid grid-cols-3 gap-2.5">
      {estado.map((e, i) => (
        <div key={i} className="relative aspect-[4/5] overflow-hidden rounded-xl bg-marca-negro/5">
          {e.antes && <Image src={`/ejemplos/${e.antes}.webp`} alt="" fill sizes="150px" className="object-cover" />}
          <Image key={e.n} src={`/ejemplos/${e.img}.webp`} alt="" fill loading={i < 3 ? "eager" : "lazy"} sizes="150px" className={`object-cover ${e.n ? "px-pieza" : ""}`} />
        </div>
      ))}
    </div>
  );
}
