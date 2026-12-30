"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FORMAS, type Forma } from "./eva-formas";
import { escucharPuntero, puntero, sinMovimiento as prefiereQuieto } from "./puntero";

export type EstadoEva = "standby" | "trabajando" | "feliz" | "sorprendida" | "no-comprende" | "guino" | "triste";

// Orden pensado para que los colores vecinos mezclen limpio y no hagan marrón.
const CINCO = ["#FDE12D", "#4D8B31", "#1282A2", "#610345", "#FF7F11"];
const CAPAS: Record<EstadoEva, { colores: string[]; opacidad: number[] }> = {
  standby: { colores: CINCO, opacidad: [0, 0, 0, 0, 0] },
  trabajando: { colores: CINCO, opacidad: [0.45, 0.4, 0.42, 0.3, 0.42] },
  feliz: { colores: Array(5).fill("#4D8B31"), opacidad: [0.45, 0.32, 0.42, 0.28, 0.38] },
  sorprendida: { colores: Array(5).fill("#FDE12D"), opacidad: [0.45, 0.36, 0.42, 0.34, 0.4] },
  "no-comprende": { colores: Array(5).fill("#FF7F11"), opacidad: [0.4, 0.26, 0.34, 0.22, 0.3] },
  guino: { colores: Array(5).fill("#1282A2"), opacidad: [0.36, 0.24, 0.32, 0.2, 0.28] },
  triste: { colores: Array(5).fill("#610345"), opacidad: [0.34, 0.22, 0.3, 0.18, 0.26] },
};

const NOMBRE: Record<EstadoEva, string> = {
  standby: "Eva",
  trabajando: "Eva trabajando",
  feliz: "Eva contenta",
  sorprendida: "Eva sorprendida",
  "no-comprende": "Eva no entendió",
  guino: "Eva guiñando un ojo",
  triste: "Eva decepcionada",
};

const DURA = 2400;

/** Curva cerrada y suave que pasa por todos los puntos [x0, y0, x1, y1, …]. */
function trazo(p: ArrayLike<number>): string {
  const n = p.length / 2;
  const x = (i: number) => p[((i + n) % n) * 2];
  const y = (i: number) => p[((i + n) % n) * 2 + 1];
  const f = (v: number) => v.toFixed(1);
  let d = `M${f(x(0))} ${f(y(0))}`;
  for (let i = 0; i < n; i++) {
    d += `C${f(x(i) + (x(i + 1) - x(i - 1)) / 6)} ${f(y(i) + (y(i + 1) - y(i - 1)) / 6)} ${f(x(i + 1) - (x(i + 2) - x(i)) / 6)} ${f(y(i + 1) - (y(i + 2) - y(i)) / 6)} ${f(x(i + 1))} ${f(y(i + 1))}`;
  }
  return `${d}Z`;
}

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const plano = (f: Forma) => [...f.cuerpo, ...f.izq, ...f.der];
const NC = FORMAS.standby.cuerpo.length;
const NO = FORMAS.standby.izq.length;

/** Contorno de una capa de color: gira alrededor de Eva en su propio sector. */
function capa(i: number, t: number): number[] {
  const orbita = (i / 5) * Math.PI * 2 - Math.PI / 2 + t * 0.3;
  const cx = Math.cos(orbita) * 46;
  const cy = Math.sin(orbita) * 36;
  const r: number[] = [];
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    const R = 1 + 0.12 * Math.sin(2 * a + i * 1.7 + t * 0.9) + 0.08 * Math.sin(3 * a - i * 2.3 - t * 0.65);
    r.push(cx + Math.cos(a) * 93 * R, cy + Math.sin(a) * 73 * R);
  }
  return r;
}

/**
 * Eva. Descansa en stand by y reacciona: se deforma hasta el estado pedido y vuelve.
 *
 * - `reaccion`: lo que hace cuando la persona llega a esa parte de la página.
 * - `estado`: la sostiene en un estado mientras dure (p. ej. mientras trabaja).
 * - `capas`: deja girando los colores de ese estado también en reposo.
 * - `escucha`: id de un bloque de preguntas; reacciona cada vez que se abre una.
 * - `quieta`: para avatares chicos, sin saludo ni reacción.
 */
export function Eva({
  estado = "standby",
  reaccion,
  capas,
  escucha,
  retraso = 350,
  quieta = false,
  className = "w-32",
}: {
  estado?: EstadoEva;
  reaccion?: EstadoEva;
  capas?: EstadoEva;
  escucha?: string;
  retraso?: number;
  quieta?: boolean;
  className?: string;
}) {
  const caja = useRef<HTMLSpanElement>(null);
  const grupo = useRef<SVGGElement>(null);
  const ojos = useRef<SVGGElement>(null);
  const pCuerpo = useRef<SVGPathElement>(null);
  const pIzq = useRef<SVGPathElement>(null);
  const pDer = useRef<SVGPathElement>(null);
  const pExtra = useRef<SVGPathElement>(null);
  const pCapas = useRef<(SVGPathElement | null)[]>([]);
  const [momento, setMomento] = useState<EstadoEva | null>(null);
  const [saluda, setSaluda] = useState(false);
  const reloj = useRef<ReturnType<typeof setTimeout>>();
  const relojSaludo = useRef<ReturnType<typeof setTimeout>>();

  const pose = momento ?? estado;
  const colores = momento ?? (estado === "standby" && capas ? capas : estado);
  const meta = useRef({ pose, colores, empujon: 0 });
  meta.current.pose = pose;
  meta.current.colores = colores;

  const reaccionar = useCallback((e: EstadoEva, ms = DURA) => {
    clearTimeout(reloj.current);
    setMomento(e);
    reloj.current = setTimeout(() => setMomento(null), ms);
  }, []);

  useEffect(() => () => { clearTimeout(reloj.current); clearTimeout(relojSaludo.current); }, []);

  // Motor: resortes sobre los puntos del contorno. Solo corre si Eva está en pantalla.
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const sinMovimiento = prefiereQuieto();
    const dejarPuntero = escucharPuntero();
    let mx = 0, my = 0, cuenta = 0, centro = el.getBoundingClientRect();
    const pos = plano(FORMAS[meta.current.pose]);
    const vel = new Float32Array(pos.length);
    const color = CAPAS[meta.current.colores].colores.map(rgb);
    const opac = [...CAPAS[meta.current.colores].opacidad];
    let extra = 0, giro = 0, vGiro = 0, salto = 0, vSalto = 0;
    let parpadeo = 2 + Math.random() * 3;
    let previo = 0, raf = 0, visible = false, t = Math.random() * 20;

    const cuadro = (ahora: number) => {
      const dt = Math.min(0.033, (ahora - previo) / 1000 || 0.016);
      previo = ahora;
      t += dt;
      const { pose: p, colores: c } = meta.current;
      const destino = plano(FORMAS[p]);
      for (let i = 0; i < pos.length; i++) {
        if (sinMovimiento) { pos[i] = destino[i]; continue; }
        vel[i] += ((destino[i] - pos[i]) * 70 - vel[i] * 12.5) * dt;
        pos[i] += vel[i] * dt;
      }
      // Respiración apenas perceptible: nunca queda congelada.
      const cuerpo = pos.slice(0, NC);
      if (!sinMovimiento) {
        for (let i = 0; i < NC; i += 2) {
          const a = (i / NC) * Math.PI * 2;
          const k = 1 + 0.013 * Math.sin(2 * a + t * 1.5) + 0.009 * Math.sin(3 * a - t * 1.1);
          cuerpo[i] *= k;
          cuerpo[i + 1] *= k;
        }
      }
      parpadeo -= dt;
      if (parpadeo < -0.16) parpadeo = 2.5 + Math.random() * 3.5;
      const cierre = !sinMovimiento && parpadeo < 0 && p === "standby" ? Math.max(0.08, Math.abs(parpadeo + 0.08) / 0.08) : 1;
      const ojo = (desde: number) => {
        const o = pos.slice(desde, desde + NO);
        if (cierre < 1) {
          let cy = 0;
          for (let i = 1; i < NO; i += 2) cy += o[i];
          cy /= NO / 2;
          for (let i = 1; i < NO; i += 2) o[i] = cy + (o[i] - cy) * cierre;
        }
        return trazo(o);
      };
      pCuerpo.current?.setAttribute("d", trazo(cuerpo));
      pIzq.current?.setAttribute("d", ojo(NC));
      pDer.current?.setAttribute("d", ojo(NC + NO));
      extra += ((p === "guino" ? 1 : 0) - extra) * Math.min(1, dt * 9);
      pExtra.current?.setAttribute("opacity", extra.toFixed(2));

      // La mirada sigue al mouse. Con los ojos cerrados o sonriendo, apenas.
      if (!sinMovimiento) {
        if (cuenta++ % 6 === 0) centro = el.getBoundingClientRect();
        const abiertos = p === "standby" || p === "trabajando" || p === "sorprendida";
        const dx = puntero.x - (centro.left + centro.width / 2), dy = puntero.y - (centro.top + centro.height / 2);
        const cerca = puntero.activo ? 1 : 0, d = Math.hypot(dx, dy) || 1, f = Math.min(1, d / 260) * cerca * (abiertos ? 1 : 0.35);
        mx += ((dx / d) * 13 * f - mx) * Math.min(1, dt * 9);
        my += ((dy / d) * 10 * f - my) * Math.min(1, dt * 9);
        ojos.current?.setAttribute("transform", `translate(${mx.toFixed(1)} ${my.toFixed(1)})`);
      }

      const k = sinMovimiento ? 1 : Math.min(1, dt * 3.2);
      pCapas.current.forEach((nodo, i) => {
        const ob = rgb(CAPAS[c].colores[i]);
        // En reposo no cambia de color, solo se apaga.
        if (c !== "standby") for (let j = 0; j < 3; j++) color[i][j] += (ob[j] - color[i][j]) * k;
        opac[i] += (CAPAS[c].opacidad[i] - opac[i]) * k;
        nodo?.setAttribute("fill", `rgb(${color[i].map(Math.round).join(",")})`);
        nodo?.setAttribute("opacity", opac[i].toFixed(3));
        if (opac[i] > 0.01) nodo?.setAttribute("d", trazo(capa(i, sinMovimiento ? 0 : t)));
      });

      if (meta.current.empujon) { vGiro += 95; vSalto -= 170; meta.current.empujon = 0; }
      vGiro += (-giro * 90 - vGiro * 7) * dt;
      giro += vGiro * dt;
      vSalto += (-salto * 110 - vSalto * 9) * dt;
      salto += vSalto * dt;
      grupo.current?.setAttribute("transform", sinMovimiento ? "" : `translate(0 ${salto.toFixed(1)}) rotate(${giro.toFixed(2)})`);
      raf = visible ? requestAnimationFrame(cuadro) : 0;
    };

    const obs = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) { previo = performance.now(); raf = requestAnimationFrame(cuadro); }
    });
    obs.observe(el);
    return () => { obs.disconnect(); cancelAnimationFrame(raf); dejarPuntero(); };
  }, []);

  // Reacción al llegar a la sección. Se repite si la persona se va y vuelve.
  useEffect(() => {
    const el = caja.current;
    if (!el || !reaccion) return;
    let espera: ReturnType<typeof setTimeout>;
    const obs = new IntersectionObserver(([e]) => {
      clearTimeout(espera);
      if (e.isIntersecting) espera = setTimeout(() => reaccionar(reaccion), retraso);
    }, { threshold: 0.75 });
    obs.observe(el);
    return () => { obs.disconnect(); clearTimeout(espera); };
  }, [reaccion, retraso, reaccionar]);

  // Reacción a las preguntas que se abren.
  useEffect(() => {
    const bloque = escucha ? document.getElementById(escucha) : null;
    if (!bloque) return;
    const gestos: EstadoEva[] = ["sorprendida", "guino", "feliz"];
    let n = 0;
    const alAbrir = (e: Event) => {
      if ((e.target as HTMLDetailsElement).open) reaccionar(gestos[n++ % gestos.length], 1900);
    };
    bloque.addEventListener("toggle", alAbrir, true);
    return () => bloque.removeEventListener("toggle", alAbrir, true);
  }, [escucha, reaccionar]);

  const saludar = () => {
    if (quieta) return;
    clearTimeout(relojSaludo.current);
    setSaluda(true);
    meta.current.empujon = 1;
    if (estado === "standby") reaccionar("guino", 1800);
    relojSaludo.current = setTimeout(() => setSaluda(false), 2600);
  };

  const inicial = FORMAS[estado];
  return (
    <span
      ref={caja}
      role="img"
      aria-label={NOMBRE[pose]}
      onPointerEnter={saludar}
      className={`relative inline-block ${className}`}
    >
      {!quieta && (
        <span
          aria-hidden
          className={`pointer-events-none absolute bottom-full left-[55%] z-20 mb-3 whitespace-nowrap rounded-2xl rounded-bl-none border-2 border-marca-negro bg-white px-4 py-2 font-display text-[17px] font-bold leading-tight text-marca-negro transition duration-200 ${saluda ? "translate-y-0 scale-100 opacity-100" : "translate-y-2 scale-90 opacity-0"} origin-bottom-left`}
        >
          Hola, soy Eva
        </span>
      )}
      <svg viewBox="-124 -97 248 194" className="block w-full overflow-visible" aria-hidden>
        {CINCO.map((c, i) => (
          <path key={c} ref={(n) => { pCapas.current[i] = n; }} fill={c} opacity={0} />
        ))}
        <g ref={grupo}>
          <path ref={pCuerpo} fill="#F50468" d={trazo(inicial.cuerpo)} />
          <g ref={ojos}>
          <path ref={pIzq} fill="#fff" d={trazo(inicial.izq)} />
          <path ref={pDer} fill="#fff" d={trazo(inicial.der)} />
          <path ref={pExtra} fill="#fff" d={trazo(FORMAS.guino.extra!)} opacity={estado === "guino" ? 1 : 0} />
          </g>
        </g>
      </svg>
    </span>
  );
}
