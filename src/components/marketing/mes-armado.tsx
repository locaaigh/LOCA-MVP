"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { STEPS } from "@/lib/marketing/config";
import type { PlanId } from "@/lib/marketing/precios";
import { Eva, type EstadoEva } from "./eva";
import { Icono, type NombreIcono } from "./icono";
import { sinMovimiento } from "./puntero";

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie"];
const FOTOS = ["alfajores-1", "muebles-2", "nutricion-1", "consorcios-1", "alfajores-2", "muebles-3", "nutricion-3", "consorcios-3", "alfajores-3", "muebles-1", "nutricion-2", "consorcios-2"];
const REDES: { icono: NombreIcono; nombre: string }[] = [
  { icono: "instagram", nombre: "Instagram" },
  { icono: "facebook", nombre: "Facebook" },
  { icono: "linkedin", nombre: "LinkedIn" },
];

type Celda = { posteo: boolean; carrusel: boolean; historia: boolean; foto: string };

/** Cuatro semanas tipo. Las cantidades salen de los planes publicados. */
function armarMes(plan: PlanId): Celda[] {
  let n = 0;
  return Array.from({ length: 20 }, (_, i) => {
    const dia = i % 5, semana = Math.floor(i / 5);
    const posteo = plan === "full" || dia % 2 === 0;
    const carrusel = dia === 2 && (plan === "full" || semana % 2 === 1);
    return { posteo, carrusel, historia: plan === "full" || dia % 2 === 1, foto: FOTOS[(posteo ? n++ : 0) % FOTOS.length] };
  });
}

// Guion en segundos reales. Cada paso tiene su escena.
const T = {
  tipeo: [0.25, 1.2], respuestas: [1.35, 1.65, 1.95], estrategia: [2.2, 2.45, 2.7, 2.95],
  mes: 3.4, piezas: [3.6, 8.2], boton: 8.7, cursor: [8.95, 9.75], clic: 9.85, vuelo: [10.05, 11.15], fin: 12.2,
} as const;
const WEB = "www.tunegocio.com.ar";
const RESPUESTAS = [["Rubro", "Alfajores caseros"], ["Vendés por", "WhatsApp y encargos"], ["Tono", "Cercano, con humor"]];
const ESTRATEGIA = [["Objetivo", "Más encargos para las fechas especiales"], ["Pilares", "Cómo se hacen, temporada y regalos"], ["A quién", "Gente del barrio que quiere quedar bien"]];

/** De segundos reales al reloj de 20 minutos: alta rápida, el mes, y la aprobación. */
function reloj(s: number) {
  if (s <= T.mes) return (s / T.mes) * 4;
  if (s <= T.boton) return 4 + ((s - T.mes) / (T.boton - T.mes)) * 14;
  return Math.min(20, 18 + ((s - T.boton) / (T.fin - T.boton)) * 2);
}

type Vuelo = { x0: number; y0: number; x1: number; y1: number; d: number };

/** Los 20 minutos, acelerados: el alta, el mes que se arma y la aprobación que lo publica. */
export function MesArmado() {
  const [plan, setPlan] = useState<PlanId>("pro");
  const [s, setS] = useState<number>(T.fin);
  const [corre, setCorre] = useState<{ n: number; desde: number }>({ n: 0, desde: 0 });
  const caja = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const grilla = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLSpanElement>(null);
  const redes = useRef<(HTMLSpanElement | null)[]>([]);
  const arranco = useRef(false);
  const [vuelos, setVuelos] = useState<Vuelo[]>([]);
  const [volando, setVolando] = useState(false);
  const [puntero, setPuntero] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);

  useEffect(() => {
    if (sinMovimiento()) return;
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !arranco.current) { arranco.current = true; setCorre({ n: 1, desde: 0 }); }
    }, { threshold: 0.5 });
    obs.observe(caja.current!);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!corre.n) return;
    let raf = 0;
    const t0 = performance.now() - corre.desde * 1000;
    setVuelos([]); setVolando(false);
    const paso = (n: number) => {
      const k = Math.min(T.fin, (n - t0) / 1000);
      setS(k);
      if (k < T.fin) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [corre]);

  // Posiciones reales para el cursor y para los píxeles que viajan a cada red.
  const enVuelo = corre.n > 0 && s >= T.vuelo[0];
  const conCursor = corre.n > 0 && s >= T.cursor[0] && s < T.fin;
  useLayoutEffect(() => {
    if (!conCursor || puntero || !panel.current || !boton.current) return;
    const p = panel.current.getBoundingClientRect(), b = boton.current.getBoundingClientRect();
    setPuntero({ x0: p.width - 40, y0: b.top - p.top - 150, x1: b.left - p.left + b.width * 0.62, y1: b.top - p.top + b.height * 0.55 });
  }, [conCursor, puntero]);
  useLayoutEffect(() => {
    if (!enVuelo || vuelos.length || !panel.current || !grilla.current) return;
    const p = panel.current.getBoundingClientRect();
    const celdas = [...grilla.current.querySelectorAll<HTMLElement>("[data-pieza]")];
    const destinos = redes.current.map((r) => r!.getBoundingClientRect());
    const v: Vuelo[] = [];
    celdas.forEach((c, i) => {
      const r = c.getBoundingClientRect(), dst = destinos[i % 3];
      for (let j = 0; j < 2; j++) v.push({
        x0: r.left - p.left + r.width * (0.25 + Math.random() * 0.5), y0: r.top - p.top + r.height * (0.25 + Math.random() * 0.5),
        x1: dst.left - p.left + dst.width / 2 - 4, y1: dst.top - p.top + dst.height / 2 - 4, d: Math.random() * 0.35,
      });
    });
    setVuelos(v);
    requestAnimationFrame(() => requestAnimationFrame(() => setVolando(true)));
  }, [enVuelo, vuelos.length]);
  useEffect(() => { if (!conCursor) setPuntero(null); }, [conCursor]);

  const minuto = reloj(s);
  const mes = armarMes(plan);
  const animado = corre.n > 0;
  const listas = animado ? Math.floor(Math.max(0, Math.min(1, (s - T.piezas[0]) / (T.piezas[1] - T.piezas[0]))) * 20) : 20;
  const escena = !animado || s >= T.mes ? 1 : 0;
  const etapa = minuto >= 18 ? 2 : minuto >= 4 ? 1 : 0;
  const aprobado = !animado || s >= T.clic;
  const enRedes = !animado || s >= T.vuelo[1];
  const estado: EstadoEva = !animado || s >= T.fin ? "standby" : s >= T.clic ? "feliz" : s > 0.3 ? "trabajando" : "standby";
  const posteos = mes.filter((c) => c.posteo).length, carruseles = mes.filter((c) => c.carrusel).length, historias = mes.filter((c) => c.historia).length;
  const tipeado = WEB.slice(0, Math.round(Math.max(0, Math.min(1, (s - T.tipeo[0]) / (T.tipeo[1] - T.tipeo[0]))) * WEB.length));

  // Cambiar de plan repite solo el armado del mes, no el alta.
  const elegir = (p: PlanId) => { setPlan(p); if (!sinMovimiento()) setCorre((c) => ({ n: c.n + 1, desde: T.mes })); };

  return (
    <div ref={caja} className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
      <div className="flex flex-col">
        <div className="flex items-center gap-6">
          <Eva estado={estado} className="w-24 shrink-0 lg:w-28" />
          <p aria-hidden className="font-display text-[clamp(3rem,7vw,5rem)] font-extrabold leading-none tracking-[-0.03em] [font-variant-numeric:tabular-nums]">
            {String(Math.floor(minuto)).padStart(2, "0")}:{String(Math.floor((minuto % 1) * 60)).padStart(2, "0")}
          </p>
        </div>
        <ol className="mt-10 space-y-7">
          {STEPS.map((st, i) => (
            <li key={st.n} className={`transition-opacity duration-500 ${animado && s < T.fin && i !== etapa ? "opacity-35" : ""}`}>
              <h3 className="font-display text-2xl font-bold">{st.n}. {st.title}</h3>
              <p className="mt-1.5 max-w-[44ch]">{st.desc}</p>
            </li>
          ))}
        </ol>
      </div>

      <div ref={panel} className="relative">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div role="radiogroup" aria-label="Ver el mes de cada plan" className="inline-flex rounded-full border-2 border-marca-negro p-1">
            {(["pro", "full"] as const).map((p) => (
              <button key={p} type="button" role="radio" data-medir={`mes-armado:plan-${p}`} aria-checked={plan === p} onClick={() => elegir(p)} className={`rounded-full px-5 py-2 font-display text-[17px] font-bold transition-colors ${plan === p ? "bg-marca-negro text-white" : "hover:bg-marca-negro/10"}`}>
                Plan {p === "pro" ? "Pro" : "Full"}
              </button>
            ))}
          </div>
          {animado && s >= T.fin && (
            <button type="button" data-medir="mes-armado:ver-de-nuevo" onClick={() => setCorre((c) => ({ n: c.n + 1, desde: 0 }))} className="font-semibold underline decoration-marca-rosa decoration-2 underline-offset-4">Ver de nuevo</button>
          )}
        </div>

        <div className="relative mt-6" aria-hidden>
          {/* Paso 1: el alta y la estrategia, en el mismo lugar donde después aparece el mes. */}
          <div className={`absolute inset-0 z-10 flex flex-col gap-5 overflow-hidden rounded-2xl bg-white p-1 transition-opacity duration-500 sm:gap-7 ${escena === 0 ? "opacity-100" : "pointer-events-none opacity-0"}`}>
            <div>
              <p className="font-display text-[15px] font-semibold text-marca-negro/70">Tu web</p>
              <p className="mt-1.5 flex h-11 items-center rounded-xl border-2 border-marca-negro px-4 font-display text-lg font-semibold">
                {tipeado}<span className={`ml-0.5 inline-block h-6 w-[3px] bg-marca-rosa ${s < T.tipeo[1] + 0.1 ? "animate-pulse" : "opacity-0"}`} />
              </p>
              <ul className="mt-3 space-y-1.5">
                {RESPUESTAS.map(([k, v], i) => s >= T.respuestas[i] && (
                  <li key={k} className={`pieza-entra flex gap-3 text-[15px] sm:text-[17px] ${i === 1 ? "max-sm:hidden" : ""}`}><span className="w-24 shrink-0 text-marca-negro/70">{k}</span><span className="font-semibold">{v}</span></li>
                ))}
              </ul>
            </div>
            {s >= T.estrategia[0] && (
              <div className="pieza-entra rounded-2xl bg-marca-negro p-4 text-white sm:p-5">
                <p className="font-display text-xl font-bold">Tu estrategia</p>
                <ul className="mt-2.5 space-y-2">
                  {ESTRATEGIA.map(([k, v], i) => s >= T.estrategia[i + 1] && (
                    <li key={k} className={`pieza-entra flex gap-3 text-[15px] sm:text-[17px] ${i === 2 ? "max-sm:hidden" : ""}`}>
                      <i className="mt-2 h-2.5 w-2.5 shrink-0 bg-marca-rosa" />
                      <span><b className="font-semibold">{k}:</b> {v}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Paso 2: el mes. */}
          <div ref={grilla} className={`grid grid-cols-5 gap-1.5 transition-opacity duration-500 sm:gap-2.5 ${escena === 1 ? "opacity-100" : "opacity-0"}`}>
            {DIAS.map((d) => <p key={d} className="text-center font-display text-[15px] font-semibold text-marca-negro/70">{d}</p>)}
            {mes.map((c, i) => {
              const visible = i < listas;
              return (
                <div key={i} data-pieza={visible && c.posteo ? "" : undefined} className={`relative aspect-[4/5] overflow-hidden rounded-lg lg:aspect-[4/3] sm:rounded-xl ${c.posteo ? "bg-marca-negro/[0.06]" : "border-2 border-dashed border-marca-negro/20"}`}>
                  {visible && c.posteo && (
                    <Image key={`${plan}-${corre.n}`} src={`/ejemplos/${c.foto}.webp`} alt="" fill sizes="130px" className={`object-cover object-top ${animado ? "px-pieza" : ""}`} />
                  )}
                  {visible && c.carrusel && (
                    <span className="absolute right-1.5 top-1.5 block h-4 w-4 sm:h-5 sm:w-5">
                      <i className="absolute right-0 top-0 h-3/4 w-3/4 border-2 border-white" /><i className="absolute bottom-0 left-0 h-3/4 w-3/4 bg-white" />
                    </span>
                  )}
                  {visible && c.historia && (c.posteo
                    ? <span className="absolute bottom-1.5 left-1.5 h-2.5 w-2.5 bg-marca-amarillo sm:h-3 sm:w-3" />
                    : <span className="absolute inset-0 flex items-center justify-center"><i className="h-2.5 w-2.5 bg-marca-rosa sm:h-3 sm:w-3" /></span>)}
                </div>
              );
            })}
          </div>
        </div>

        {/* Paso 3: aprobás y sale a las redes. */}
        <div className="mt-5 flex min-h-[56px] flex-wrap items-center justify-between gap-x-4 gap-y-3" aria-hidden>
          <span ref={boton} className={`inline-flex items-center gap-2 rounded-full px-6 py-3 font-display text-[18px] font-bold text-white transition-all duration-300 ${aprobado ? "bg-marca-verde" : "bg-marca-rosa"} ${animado && s < T.boton ? "translate-y-2 opacity-0" : "opacity-100"} ${animado && s >= T.clic - 0.08 && s < T.clic + 0.1 ? "scale-90" : ""}`}>
            {aprobado ? <><Icono nombre="si" className="h-4 w-4" />Mes aprobado</> : "Aprobar el mes"}
          </span>
          <span className={`flex items-center gap-4 transition-opacity duration-300 ${animado && s < T.clic ? "opacity-0" : "opacity-100"}`}>
            {REDES.map((r, i) => (
              <span key={r.icono} ref={(e) => { redes.current[i] = e; }} className={`flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-300 ${enRedes ? "scale-100 bg-marca-negro text-white" : "scale-90 bg-marca-negro/[0.08] text-marca-negro/40"}`}>
                <Icono nombre={r.icono} className="h-6 w-6" />
                <span className="sr-only">{r.nombre}</span>
              </span>
            ))}
          </span>
        </div>

        <p className="mt-4 font-display text-xl font-bold" aria-live="polite">
          {posteos} posteos por mes, {carruseles} son carruseles. Y {historias} historias. {enRedes && <span className="text-marca-negro/70">Programados en Instagram, Facebook y LinkedIn.</span>}
        </p>
        <p className="mt-1 text-[16px] text-marca-negro/70">Ejemplo de cuatro semanas. El cuadradito marca una historia y los dos cuadrados, un carrusel.</p>

        {/* Cursor que aprueba y píxeles que viajan a cada red. */}
        {puntero && (
          <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute left-0 top-0 z-30 h-8 w-8 drop-shadow-md" style={{ transform: `translate(${s >= T.cursor[0] + 0.05 ? puntero.x1 : puntero.x0}px, ${s >= T.cursor[0] + 0.05 ? puntero.y1 : puntero.y0}px) scale(${s >= T.clic - 0.08 && s < T.clic + 0.1 ? 0.85 : 1})`, transition: `transform ${s >= T.clic - 0.08 ? 0.12 : T.cursor[1] - T.cursor[0]}s cubic-bezier(.3,.7,.2,1)`, opacity: s >= T.vuelo[1] + 0.4 ? 0 : 1 }}>
            <path d="M3 2l7.5 19 2.6-7.9L21 10.5z" fill="#1C1C1C" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        )}
        {enVuelo && s < T.fin && vuelos.map((v, i) => (
          <i key={i} className="pointer-events-none absolute left-0 top-0 z-20 h-2 w-2 bg-marca-rosa" style={{ transform: `translate(${volando ? v.x1 : v.x0}px, ${volando ? v.y1 : v.y0}px)`, opacity: volando && s > T.vuelo[1] + 0.05 ? 0 : 1, transition: `transform ${T.vuelo[1] - T.vuelo[0] - 0.35}s cubic-bezier(.5,0,.3,1) ${v.d}s, opacity .2s` }} />
        ))}
      </div>
    </div>
  );
}
