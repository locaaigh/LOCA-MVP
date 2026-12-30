"use client";

import posthog from "posthog-js";
import { analyticsEnabled, getFirstTouchUtm } from "@/lib/analytics";

/**
 * Medición de las landings. Todos los eventos empiezan con `web_` y llevan
 * página, sección y entorno. Catálogo en docs/MEDICION-WEB.md.
 * Sin clave de PostHog no hace nada; un error acá nunca afecta a la página.
 */
export type EventoWeb =
  | "web_prueba_click"
  | "web_click"
  | "web_seccion_vista"
  | "web_scroll"
  | "web_interaccion"
  | "web_pregunta_abierta"
  | "web_contacto"
  | "web_visita_fin";

type Datos = Record<string, unknown>;

export function medir(nombre: EventoWeb, datos: Datos = {}, alInstante = false, persona?: { $set: Datos; $set_once: Datos }): void {
  if (!analyticsEnabled()) return;
  try {
    posthog.capture(nombre, { pagina: window.location.pathname, ...datos }, { ...persona, ...(alInstante ? { transport: "sendBeacon", send_instantly: true } : {}) });
  } catch {
    /* medir nunca rompe la web */
  }
}

// ── Recorrido de la visita: qué páginas vio, en orden, antes de decidir ──
const RECORRIDO = "loca-recorrido";
export function recorrido(): string[] {
  try { return JSON.parse(sessionStorage.getItem(RECORRIDO) ?? "[]") as string[]; } catch { return []; }
}
export function sumarPagina(ruta: string): void {
  try {
    const r = recorrido();
    if (r[r.length - 1] !== ruta) sessionStorage.setItem(RECORRIDO, JSON.stringify([...r, ruta].slice(-30)));
  } catch { /* storage bloqueado */ }
}

/** Datos que acompañan a todos los eventos de este navegador. */
export function prepararMedicion(): void {
  if (!analyticsEnabled()) return;
  try {
    const q = new URLSearchParams(window.location.search);
    // heyloca.ai/?interno=1 marca este navegador como del equipo; ?interno=0 lo desmarca.
    if (q.has("interno")) localStorage.setItem("loca-interno", q.get("interno") === "0" ? "0" : "1");
    posthog.register({
      entorno: /(^|\.)heyloca\.ai$/.test(window.location.hostname) ? "produccion" : "prueba",
      interno: localStorage.getItem("loca-interno") === "1",
    });
    posthog.register_once({ primera_pagina: window.location.pathname, primer_referente: document.referrer || "directo" }, "");
  } catch { /* ídem */ }
}

/**
 * Click en "probar gratis": el evento más importante de la web. Guarda el origen
 * también en la persona, así el registro y el pago quedan atados a este botón
 * aunque pasen en app.heyloca.ai.
 */
export function medirPrueba(datos: Datos & { cta: string }): void {
  if (!analyticsEnabled()) return;
  try {
    const camino = recorrido(), pagina = window.location.pathname;
    const utm = getFirstTouchUtm() ?? {};
    const todo = { ...datos, pagina, recorrido: camino.join(" > "), paginas_vistas: new Set(camino).size, primera_pagina: camino[0] ?? pagina, utm_source: utm.utm_source, utm_medium: utm.utm_medium, utm_campaign: utm.utm_campaign };
    const persona = (prefijo: string) => ({ [`${prefijo}_cta`]: datos.cta, [`${prefijo}_pagina`]: pagina, [`${prefijo}_seccion`]: datos.seccion, [`${prefijo}_plan`]: datos.plan, [`${prefijo}_ciclo`]: datos.ciclo, [`${prefijo}_segmento`]: datos.segmento });
    const $set = persona("ultima_prueba");
    const $set_once = { ...persona("primera_prueba"), recorrido_hasta_prueba: todo.recorrido, web_primera_pagina: todo.primera_pagina };
    // setPersonProperties activa el perfil de una visita anónima; el evento repite los
    // datos porque sale en el acto y la página está por cambiar.
    posthog.setPersonProperties($set, $set_once);
    medir("web_prueba_click", todo, true, { $set, $set_once });
  } catch { /* ídem */ }
}
