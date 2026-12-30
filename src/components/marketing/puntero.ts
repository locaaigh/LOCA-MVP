"use client";

// Posición del mouse compartida por todos los efectos: un solo listener.
export const puntero = { x: -9999, y: -9999, activo: false };
/** Golpes recientes (clics): los usan los píxeles para desordenarse. */
export const golpes: { x: number; y: number; en: number }[] = [];

const INTERACTIVO = "a,button,input,select,textarea,summary,label,[role=button],[role=radio]";
let usos = 0;

const mover = (e: PointerEvent) => {
  if (e.pointerType !== "mouse") return;
  puntero.x = e.clientX;
  puntero.y = e.clientY;
  puntero.activo = true;
};
const salir = () => { puntero.activo = false; puntero.x = puntero.y = -9999; };
const tocar = (e: PointerEvent) => {
  if ((e.target as Element | null)?.closest?.(INTERACTIVO)) return;
  golpes.push({ x: e.clientX, y: e.clientY, en: performance.now() });
  if (golpes.length > 6) golpes.shift();
};

export function escucharPuntero(): () => void {
  if (usos++ === 0) {
    window.addEventListener("pointermove", mover, { passive: true });
    window.addEventListener("click", tocar as EventListener);
    document.documentElement.addEventListener("pointerleave", salir);
  }
  return () => {
    if (--usos > 0) return;
    window.removeEventListener("pointermove", mover);
    window.removeEventListener("click", tocar as EventListener);
    document.documentElement.removeEventListener("pointerleave", salir);
  };
}

export const sinMovimiento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
