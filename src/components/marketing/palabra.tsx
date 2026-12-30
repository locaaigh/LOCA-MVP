"use client";

import { useEffect, useRef } from "react";
import { sinMovimiento } from "./puntero";

/**
 * Palabra tachada que estalla en píxeles y se vuelve a armar. Lo hace una vez al
 * cargar y cada vez que se le pasa el mouse. Vuelve pixel por pixel a su lugar exacto. En reposo es texto común con su
 * tachado: el mensaje nunca depende de la animación.
 */
export function PalabraPixel({ children, color = "#F50468" }: { children: string; color?: string }) {
  const caja = useRef<HTMLSpanElement>(null);
  const texto = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = caja.current!, t = texto.current!;
    if (sinMovimiento()) return;
    let raf = 0, ocupado = false, lienzo: HTMLCanvasElement | null = null;

    const estallar = () => {
      if (ocupado) return;
      ocupado = true;
      const r = t.getBoundingClientRect(), caj = el.getBoundingClientRect(), est = getComputedStyle(t);
      // El lienzo se ubica respecto de la caja, no del texto: medimos todo desde ahí.
      const dx = r.left - caj.left;
      const M = 150, L = Math.max(4, Math.round(parseFloat(est.fontSize) / 17));
      const w = Math.ceil(r.width + M * 2), h = Math.ceil(Math.max(r.height, caj.height) + M * 2);
      // Dónde cae la línea de base de verdad, para que los píxeles vuelvan justo sobre el texto.
      const sonda = document.createElement("i");
      Object.assign(sonda.style, { display: "inline-block", width: "0", height: "0", verticalAlign: "baseline" });
      t.appendChild(sonda);
      const base = sonda.getBoundingClientRect().top - caj.top;
      sonda.remove();
      // La palabra, dibujada aparte para saber dónde hay tinta.
      const m = document.createElement("canvas");
      m.width = w; m.height = h;
      const mc = m.getContext("2d", { willReadFrequently: true })!;
      mc.font = `${est.fontWeight} ${est.fontSize} ${est.fontFamily}`;
      if ("letterSpacing" in mc) (mc as unknown as { letterSpacing: string }).letterSpacing = est.letterSpacing;
      mc.textBaseline = "alphabetic";
      // Si el navegador no aplica el interletrado, se ajusta el ancho para que coincida.
      const ancho = mc.measureText(children).width;
      if (ancho > 0) mc.setTransform(r.width / ancho, 0, 0, 1, M + dx, 0);
      mc.fillText(children, ancho > 0 ? 0 : M + dx, M + base);
      const d = mc.getImageData(0, 0, w, h).data;
      type P = { x: number; y: number; ox: number; oy: number; vx: number; vy: number; s: number; v: number; sx: number; sy: number; a: number };
      const ps: P[] = [];
      for (let y = 0; y < h; y += L) for (let x = 0; x < w; x += L) {
        if (d[((y + (L >> 1)) * w + x + (L >> 1)) * 4 + 3] > 120) {
          const k = Math.max(0, Math.min(1, (x - M - dx) / r.width));
          // s: cuándo sale. v: cuándo empieza a volver, de izquierda a derecha.
          ps.push({ x, y, ox: 0, oy: 0, vx: (Math.random() - 0.5) * 420, vy: -120 - Math.random() * 380, s: k * 0.24 + Math.random() * 0.1, v: 0.78 + k * 0.22 + Math.random() * 0.08, sx: 0, sy: 0, a: 1 });
        }
      }
      lienzo = document.createElement("canvas");
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      lienzo.width = w * dpr; lienzo.height = h * dpr;
      Object.assign(lienzo.style, { position: "absolute", left: `${-M}px`, top: `${-M}px`, width: `${w}px`, height: `${h}px`, pointerEvents: "none", transition: "opacity .22s ease" });
      const c = lienzo.getContext("2d")!;
      c.scale(dpr, dpr);
      const VUELTA = 0.62, suave = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
      let t0 = 0, previo = 0;
      const cuadro = (n: number) => {
        if (!t0) { t0 = previo = n; el.appendChild(lienzo!); t.style.transition = "none"; t.style.opacity = "0"; }
        const dt = Math.min(0.04, (n - previo) / 1000), s = (n - t0) / 1000;
        previo = n;
        c.clearRect(0, 0, w, h);
        c.fillStyle = color;
        let enCasa = 0;
        for (const p of ps) {
          if (s < p.v) {
            // Sale volando con gravedad.
            if (s > p.s) { p.vy += 1150 * dt; p.ox += p.vx * dt; p.oy += p.vy * dt; }
            p.sx = p.ox; p.sy = p.oy; p.a = Math.max(0.15, 1 - Math.hypot(p.ox, p.oy) / 320);
          } else {
            // Vuelve en línea recta, desacelerando, hasta su lugar exacto.
            const k = suave(Math.min(1, (s - p.v) / VUELTA));
            p.ox = p.sx * (1 - k); p.oy = p.sy * (1 - k);
            p.a = Math.min(1, p.a + dt * 3);
            if (k >= 1) enCasa++;
          }
          c.globalAlpha = p.a;
          c.fillRect(p.x + p.ox, p.y + p.oy, L - 0.6, L - 0.6);
        }
        if (enCasa < ps.length) { raf = requestAnimationFrame(cuadro); return; }
        // Todo en su lugar: el texto real aparece debajo y los píxeles se desvanecen encima.
        t.style.transition = "opacity .22s ease";
        t.style.opacity = "1";
        const fuera = lienzo!;
        fuera.style.opacity = "0";
        lienzo = null;
        setTimeout(() => { fuera.remove(); t.style.transition = ""; t.style.opacity = ""; ocupado = false; }, 260);
      };
      raf = requestAnimationFrame(cuadro);
    };

    const entrar = (e: PointerEvent) => { if (e.pointerType === "mouse") estallar(); };
    el.addEventListener("pointerenter", entrar);
    el.addEventListener("click", estallar);
    const inicio = setTimeout(() => document.fonts.ready.then(estallar), 1300);
    return () => {
      clearTimeout(inicio);
      cancelAnimationFrame(raf);
      lienzo?.remove();
      t.style.opacity = "";
      el.removeEventListener("pointerenter", entrar);
      el.removeEventListener("click", estallar);
    };
  }, [children, color]);

  return <span ref={caja} className="relative inline-block"><span ref={texto}>{children}</span></span>;
}
