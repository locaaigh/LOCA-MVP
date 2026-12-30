"use client";

import { useEffect } from "react";
import { medir, medirPrueba, prepararMedicion, sumarPagina } from "./medicion";

/**
 * Escucha toda la página desde un solo lugar:
 * - secciones que se vieron de verdad (medio segundo en pantalla) y cuánto tiempo;
 * - profundidad de scroll;
 * - clics: pruebas gratis, links y elementos con data-medir="elemento:accion";
 * - preguntas abiertas.
 * Va una sola vez, en MarketingShell. Las secciones se nombran con data-seccion.
 */
export function Medidor({ segmento }: { segmento?: string }) {
  useEffect(() => {
    prepararMedicion();
    sumarPagina(window.location.pathname);
    const inicio = performance.now();
    const base = segmento ? { segmento } : {};
    const secciones = [...document.querySelectorAll<HTMLElement>("[data-seccion]")].filter((s) => s.closest("main"));
    const orden = new Map(secciones.map((s, i) => [s, i + 1]));
    const tiempos: Record<string, number> = {}, vistas = new Set<string>(), desde = new Map<string, number>();
    let maximo = 0, cerrado = false, relojes = new Map<string, ReturnType<typeof setTimeout>>();

    const profundidad = () => {
      const alto = document.documentElement.scrollHeight - window.innerHeight;
      return alto > 0 ? Math.min(100, Math.round((window.scrollY / alto) * 100)) : 100;
    };
    const segundos = () => Math.round((performance.now() - inicio) / 1000);
    const lugar = (el: Element) => {
      const s = el.closest<HTMLElement>("[data-seccion]");
      return { seccion: s?.dataset.seccion ?? "otra", seccion_orden: s ? orden.get(s) : undefined };
    };

    const obs = new IntersectionObserver((es) => es.forEach((e) => {
      const n = (e.target as HTMLElement).dataset.seccion!;
      // Cuenta como vista si ocupa media pantalla, o si entra entera.
      const enPantalla = e.isIntersecting && (e.intersectionRect.height > window.innerHeight * 0.45 || e.intersectionRatio > 0.9);
      if (enPantalla && !desde.has(n)) {
        desde.set(n, performance.now());
        if (!vistas.has(n)) relojes.set(n, setTimeout(() => {
          vistas.add(n);
          medir("web_seccion_vista", { ...base, seccion: n, seccion_orden: orden.get(e.target as HTMLElement), segundos_en_pagina: segundos() });
        }, 500));
      } else if (!enPantalla && desde.has(n)) {
        tiempos[n] = (tiempos[n] ?? 0) + performance.now() - desde.get(n)!;
        desde.delete(n);
        clearTimeout(relojes.get(n));
      }
    }), { threshold: [0, 0.1, 0.2, 0.3, 0.45, 0.6, 0.75, 0.9, 1] });
    secciones.forEach((s) => obs.observe(s));

    const alScroll = () => {
      const p = profundidad();
      for (const hito of [25, 50, 75, 100]) if (p >= hito && maximo < hito) medir("web_scroll", { ...base, porcentaje: hito, segundos_en_pagina: segundos() });
      maximo = Math.max(maximo, p);
    };

    const alClic = (e: MouseEvent) => {
      if (e.type === "auxclick" && e.button !== 1) return;
      const el = (e.target as Element).closest<HTMLElement>("[data-prueba],[data-medir],a,button");
      if (!el) return;
      const comun = { ...base, ...lugar(el), texto: el.textContent?.trim().slice(0, 80) || el.getAttribute("aria-label") || "", scroll_pct: profundidad(), segundos_en_pagina: segundos(), secciones_vistas: vistas.size };
      const d = el.dataset;
      if (d.prueba) return medirPrueba({ ...comun, cta: d.prueba, plan: d.plan, ciclo: d.ciclo, segmento: d.segmento ?? segmento });
      if (d.medir) { const [elemento, accion] = d.medir.split(":"); return medir("web_interaccion", { ...comun, elemento, accion }); }
      const href = el.getAttribute("href");
      if (href) medir("web_click", { ...comun, destino: href, tipo: href.startsWith("mailto:") ? "mail" : /\/login/.test(href) ? "entrar" : /\/demo/.test(href) ? "demo" : "link" }, true);
    };
    const alAbrir = (e: Event) => {
      const t = e.target as HTMLDetailsElement;
      if (t.tagName === "DETAILS" && t.open) medir("web_pregunta_abierta", { ...base, pregunta: t.querySelector("summary")?.textContent?.trim() });
    };

    // Resumen al irse: hasta dónde llegó y cuántos segundos estuvo en cada sección.
    const cerrar = () => {
      if (cerrado) return;
      cerrado = true;
      desde.forEach((t, n) => { tiempos[n] = (tiempos[n] ?? 0) + performance.now() - t; });
      const porSeccion = Object.fromEntries(Object.entries(tiempos).map(([n, ms]) => [n, Math.round(ms / 1000)]));
      const masVista = Object.entries(porSeccion).sort((a, b) => b[1] - a[1])[0]?.[0];
      medir("web_visita_fin", { ...base, pagina: ruta, segundos: segundos(), scroll_maximo: maximo, secciones_vistas: vistas.size, ultima_seccion: [...vistas].pop(), seccion_mas_vista: masVista, segundos_por_seccion: porSeccion }, true);
    };
    const ruta = window.location.pathname;

    alScroll();
    window.addEventListener("scroll", alScroll, { passive: true });
    document.addEventListener("click", alClic, true);
    document.addEventListener("auxclick", alClic, true);
    document.addEventListener("toggle", alAbrir, true);
    window.addEventListener("pagehide", cerrar);
    return () => {
      // En desarrollo React monta dos veces: un cierre inmediato no es una visita.
      if (performance.now() - inicio > 400) cerrar();
      obs.disconnect();
      relojes.forEach((r) => clearTimeout(r));
      relojes = new Map();
      window.removeEventListener("scroll", alScroll);
      document.removeEventListener("click", alClic, true);
      document.removeEventListener("auxclick", alClic, true);
      document.removeEventListener("toggle", alAbrir, true);
      window.removeEventListener("pagehide", cerrar);
    };
  }, [segmento]);
  return null;
}
