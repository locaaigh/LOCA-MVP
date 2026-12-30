"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { sinMovimiento } from "./puntero";

const ROSA = "#F50468";
const usarAntesDePintar = typeof window === "undefined" ? useEffect : useLayoutEffect;

// Cada página monta su propia capa: esto avisa a la que llega que el telón estaba bajo.
let telonBajo = false;

/**
 * Capa de efectos de toda la web:
 * - chispas de píxeles al tocar un botón;
 * - cortina de píxeles al pasar de una página a otra.
 * Si algo falla o la persona pidió menos movimiento, la navegación es la normal.
 */
export function Efectos() {
  const ref = useRef<HTMLCanvasElement>(null);
  const cortina = useRef<HTMLCanvasElement>(null);
  const router = useRouter();

  usarAntesDePintar(() => {
    if (sinMovimiento()) return;
    const lienzo = ref.current!, telon = cortina.current!;
    const ctx = lienzo.getContext("2d")!, tela = telon.getContext("2d")!;
    let raf = 0, previo = 0, vivo = true, porAbrir = false;
    type P = { x: number; y: number; vx: number; vy: number; vida: number; c: string; l: number };
    let chispas: P[] = [];

    const cuadro = (ahora: number) => {
      const dt = Math.min(0.04, (ahora - previo) / 1000 || 0.016);
      previo = ahora;
      ctx.clearRect(0, 0, lienzo.width, lienzo.height);
      chispas = chispas.filter((p) => (p.vida -= dt) > 0);
      for (const p of chispas) {
        p.vy += 1100 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.globalAlpha = Math.min(1, p.vida * 3);
        ctx.fillStyle = p.c;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.l, p.l);
      }
      raf = chispas.length ? requestAnimationFrame(cuadro) : 0;
    };
    const chispear = (caja: DOMRect, x: number, y: number, n: number, colores: string[]) => {
      if (lienzo.width !== window.innerWidth || lienzo.height !== window.innerHeight) {
        lienzo.width = window.innerWidth;
        lienzo.height = window.innerHeight;
      }
      for (let i = 0; i < n; i++) {
        // Salen del contorno del botón, hacia afuera.
        const arriba = Math.random() < 0.7;
        const px = arriba ? caja.left + Math.random() * caja.width : Math.random() < 0.5 ? caja.left : caja.right;
        const py = arriba ? caja.top : caja.top + Math.random() * caja.height;
        chispas.push({ x: px, y: py, vx: (px - x) * 2.2 + (Math.random() - 0.5) * 220, vy: -180 - Math.random() * 340, vida: 0.5 + Math.random() * 0.5, c: colores[i % colores.length], l: Math.random() < 0.5 ? 10 : 6 });
      }
      if (!raf) { previo = performance.now(); raf = requestAnimationFrame(cuadro); }
    };
    const coloresDe = (el: Element) => {
      const f = el.closest<HTMLElement>("[data-fondo]")?.dataset.fondo;
      return f === "rosa" ? ["#FFFFFF", "#FDE12D"] : f === "negro" ? [ROSA, "#FDE12D"] : [ROSA, "#1C1C1C"];
    };

    // ── Cortina ──
    const L = 44;
    let celdas: [number, number, number][] = [], animando = 0, salvavidas: ReturnType<typeof setTimeout>;
    const barrer = (cubrir: boolean, alTerminar?: () => void) => {
      cancelAnimationFrame(animando);
      const W = (telon.width = window.innerWidth), H = (telon.height = window.innerHeight);
      const c = Math.ceil(W / L), f = Math.ceil(H / L);
      celdas = [];
      // De abajo hacia arriba, con desorden.
      for (let y = 0; y < f; y++) for (let x = 0; x < c; x++) celdas.push([x, y, (cubrir ? 1 - y / f : y / f) * 0.55 + Math.random() * 0.45]);
      telon.style.display = "block";
      const t0 = performance.now(), dura = cubrir ? 300 : 420;
      const paso = (n: number) => {
        const k = Math.min(1, (n - t0) / dura);
        tela.clearRect(0, 0, W, H);
        tela.fillStyle = ROSA;
        for (const [x, y, u] of celdas) if (cubrir ? u <= k : u > k) tela.fillRect(x * L, y * L, L, L);
        if (k < 1) animando = requestAnimationFrame(paso);
        else { if (!cubrir) telon.style.display = "none"; alTerminar?.(); }
      };
      animando = requestAnimationFrame(paso);
    };
    if (telonBajo) {
      // Página recién llegada: primero tapada, después se abre.
      telonBajo = false;
      porAbrir = true;
      telon.width = window.innerWidth;
      telon.height = window.innerHeight;
      telon.style.display = "block";
      tela.fillStyle = ROSA;
      tela.fillRect(0, 0, telon.width, telon.height);
      setTimeout(() => { if (vivo) { porAbrir = false; barrer(false); } }, 90);
    }

    const clic = (e: MouseEvent) => {
      const b = (e.target as Element).closest?.("a,button");
      if (b?.matches(".rounded-full")) chispear(b.getBoundingClientRect(), e.clientX, e.clientY, 34, coloresDe(b));
      const a = (e.target as Element).closest?.("a");
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
      const u = new URL(a.href, window.location.href);
      const propia = /^\/($|precios|como-funciona|funcionalidades|contacto|para\/)/.test(u.pathname);
      if (u.origin !== window.location.origin || !propia || u.pathname === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      barrer(true, () => { telonBajo = true; router.push(u.pathname + u.search + u.hash); });
      // Si la página nueva tarda, no dejamos a nadie mirando un telón.
      salvavidas = setTimeout(() => { if (vivo) { telonBajo = false; barrer(false); } }, 4000);
    };
    const entrar = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const b = (e.target as Element).closest?.("a.rounded-full,button.rounded-full");
      if (!b || b.contains(e.relatedTarget as Node | null)) return;
      chispear(b.getBoundingClientRect(), e.clientX, e.clientY, 9, coloresDe(b));
    };
    document.addEventListener("click", clic, true);
    document.addEventListener("pointerover", entrar);
    return () => {
      vivo = false;
      // Si se desmonta antes de abrir, la próxima capa se encarga.
      if (porAbrir) telonBajo = true;
      telon.style.display = "none";
      document.removeEventListener("click", clic, true);
      document.removeEventListener("pointerover", entrar);
      cancelAnimationFrame(raf);
      cancelAnimationFrame(animando);
      clearTimeout(salvavidas);
    };
  }, [router]);

  return (
    <>
      <canvas ref={ref} aria-hidden className="pointer-events-none fixed left-0 top-0 z-[45]" />
      <canvas ref={cortina} aria-hidden className="fixed left-0 top-0 z-[60] hidden" />
    </>
  );
}
