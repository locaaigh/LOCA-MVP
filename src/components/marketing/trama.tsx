"use client";

import { useEffect, useRef } from "react";
import { escucharPuntero, golpes, puntero, sinMovimiento } from "./puntero";
import { RACIMOS } from "./trama-data";

type Fondo = "blanco" | "negro" | "rosa";

/** Dos colores por fondo, nunca más. El segundo es el acento. */
const COLORES: Record<Fondo, [string, string]> = {
  blanco: ["#1C1C1C", "#F50468"],
  negro: ["#F50468", "#FDE12D"],
  rosa: ["#FFFFFF", "#FDE12D"],
};
const ACENTO: Record<Fondo, number> = { blanco: 0.42, negro: 0.2, rosa: 0.2 };
const FONDO: Record<Fondo, string> = { blanco: "#FFFFFF", negro: "#1C1C1C", rosa: "#F50468" };

/** Lado del píxel, igual en toda la pantalla. Incluye 1 px de aire. */
const PX = 11;
/** Desde este ancho la trama acompaña el scroll; más angosto, queda anclada entre secciones. */
const ANCHO_LIBRE = 1024;
/** Cuánto baja la trama por cada píxel que scrollea la persona. */
const ARRASTRE = 0.4;
/** Radio en el que el mouse empuja y en el que un clic desordena. */
const R_MOUSE = 95, R_GOLPE = 330;

/** Ruido repetible entre 0 y 1. */
const azar = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

type Pixel = {
  dx: number; dy: number; umbral: number; rezago: number; a: number;
  // Desorden: cuánto se corrió de su lugar, a qué velocidad, hasta cuándo sigue suelto o ausente.
  ox: number; oy: number; vx: number; vy: number; suelto: number; ausente: number;
};
type Racimo = { id: number; x: number; y: number; ritmo: number; gota: number; vida: number; fase: number; px: Pixel[] };

function crearRacimo(id: number, cols: number, y: number): Racimo {
  const forma = RACIMOS[Math.floor(azar(id, 1) * RACIMOS.length)];
  const max = Math.max(...forma.map((p) => p[1]));
  return {
    id,
    // Reparto parejo con corrimiento al azar: ni filas ni huecos grandes.
    x: Math.floor((((id * 0.61803) % 1) * 0.97 + azar(id, 2) * 0.03) * cols),
    y,
    ritmo: 0.75 + azar(id, 4) * 0.6,
    gota: 0.1 + azar(id, 5) * 0.3,
    vida: 9 + azar(id, 6) * 10,
    fase: azar(id, 7),
    px: forma.map(([dx, dy], i) => ({
      dx, dy,
      umbral: 0.06 + azar(id * 31 + i, 8) * 0.88,
      // Los de abajo caen primero y arrastran al resto, como una gota.
      rezago: ((max - dy) / (max + 1)) * 0.75 + azar(id * 17 + i, 9) * 0.2,
      a: 0, ox: 0, oy: 0, vx: 0, vy: 0, suelto: 0, ausente: 0,
    })),
  };
}

/** Aparece en el primer 15% del ciclo y se desarma, píxel a píxel, en el último 25%. */
const presencia = (p: number) => Math.min(1, p / 0.15, (1 - p) / 0.25);

/** El color rota por tramos: a veces cambia el racimo, a veces un pedazo. */
function colorDe(r: Racimo, i: number, t: number, fondo: Fondo): string {
  const turno = Math.floor(t / (2.6 + azar(r.id, 11) * 4) + azar(r.id, 12) + (i % 3) * 0.14);
  return COLORES[fondo][azar(r.id * 7 + turno, Math.floor(i / 3)) < ACENTO[fondo] ? 1 : 0];
}

/**
 * Desorden de un píxel. El mouse lo corre, un clic lo hace volar (algunos
 * desaparecen un rato), el scroll rápido lo sacude; después vuelve a su lugar.
 * Coordenadas en pantalla. Devuelve false si está ausente.
 */
function desordenar(q: Pixel, x: number, y: number, ahora: number, dt: number, sacudon: number): boolean {
  for (const g of golpes) {
    if (ahora - g.en > 60) continue;
    const dx = x - g.x, dy = y - g.y, d = Math.hypot(dx, dy) || 1;
    if (d > R_GOLPE) continue;
    const f = (1 - d / R_GOLPE) ** 1.4 * 1500;
    q.vx += (dx / d) * f * (0.5 + Math.random()) + (Math.random() - 0.5) * 260;
    q.vy += (dy / d) * f * (0.5 + Math.random()) - 260 * Math.random();
    q.suelto = ahora + 650 + Math.random() * 900;
    if (Math.random() < 0.28) q.ausente = ahora + 900 + Math.random() * 1800;
  }
  if (puntero.activo) {
    const dx = x + q.ox - puntero.x, dy = y + q.oy - puntero.y, d = Math.hypot(dx, dy) || 1;
    if (d < R_MOUSE) {
      const f = (1 - d / R_MOUSE) * 2600 * dt;
      q.vx += (dx / d) * f;
      q.vy += (dy / d) * f;
    }
  }
  if (sacudon) q.vx += (Math.random() - 0.5) * sacudon;
  if (!q.vx && !q.vy && !q.ox && !q.oy) return ahora > q.ausente;

  if (ahora < q.suelto) {
    q.vy += 900 * dt; // cae
    q.vx *= 1 - 1.6 * dt;
  } else {
    q.vx += (-q.ox * 60 - q.vx * 11) * dt;
    q.vy += (-q.oy * 60 - q.vy * 11) * dt;
  }
  q.ox += q.vx * dt;
  q.oy += q.vy * dt;
  if (ahora > q.suelto && Math.abs(q.ox) + Math.abs(q.oy) < 0.4 && Math.abs(q.vx) + Math.abs(q.vy) < 4) q.ox = q.oy = q.vx = q.vy = 0;
  return ahora > q.ausente;
}

function preparar(lienzo: HTMLCanvasElement, w: number, h: number) {
  // Siempre entero: con zoom del navegador, una escala partida deja juntas visibles entre píxeles.
  const dpr = Math.min(3, Math.ceil(window.devicePixelRatio || 1));
  lienzo.width = w * dpr;
  lienzo.height = h * dpr;
  lienzo.style.width = `${w}px`;
  lienzo.style.height = `${h}px`;
  const ctx = lienzo.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

const fondoDe = (el: HTMLElement) => (el.dataset.fondo as Fondo) || "blanco";
const buscarSecciones = () => [...document.querySelectorAll<HTMLElement>(".marca main > section, .marca footer")];

type Motor = { dibujar: (t: number, dt: number, ahora: number) => void; limpiar: () => void };

/** Pantallas anchas: una capa fija que baja con el scroll y toma el color de cada sección. */
function tramaConScroll(capa: HTMLElement, quieto: boolean): Motor {
  const lienzo = document.createElement("canvas");
  lienzo.className = "fixed left-0 top-0 z-10";
  capa.appendChild(lienzo);
  const ancho = document.documentElement.clientWidth, alto = window.innerHeight;
  const ctx = preparar(lienzo, ancho, alto);
  const filas = Math.ceil(alto / PX), cols = Math.floor(ancho / PX), vuelta = filas + 14;
  const racimos = Array.from({ length: Math.round((cols * filas) / 62) }, (_, id) => crearRacimo(id, cols, azar(id, 3) * (filas + 12)));
  const costado = (ancho - 1152) / 2 + 4;
  let scrollPrevio = window.scrollY;

  const dibujar: Motor["dibujar"] = (t, dt, ahora) => {
    const suave = quieto ? 1 : Math.min(1, dt * 7);
    const secciones = buscarSecciones()
      .map((el) => { const r = el.getBoundingClientRect(); return { desde: r.top, hasta: r.bottom, fondo: fondoDe(el) }; })
      .filter((s) => s.hasta > 0 && s.desde < alto);
    const zonas = [...document.querySelectorAll<HTMLElement>("[data-zona-trama]")]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.bottom > 0 && r.top < alto);
    const bajada = (window.scrollY * ARRASTRE) / PX;
    const salto = Math.abs(window.scrollY - scrollPrevio);
    scrollPrevio = window.scrollY;
    const sacudon = quieto || salto < 45 ? 0 : Math.min(320, salto * 2.2);

    ctx.clearRect(0, 0, ancho, alto);
    for (const r of racimos) {
      const ciclo = t / r.vida + r.fase;
      const hay = quieto ? 1 : presencia(ciclo - Math.floor(ciclo));
      const recorrido = r.y + bajada * r.ritmo + (quieto ? 0 : t * r.gota);
      r.px.forEach((q, i) => {
        const y = (((recorrido - q.rezago) % vuelta) + vuelta) % vuelta;
        const X = (r.x + q.dx) * PX, Y = (Math.floor(y) - 7 + q.dy) * PX;
        const cx = X + PX / 2, cy = Y + PX / 2;
        const s = secciones.find((z) => cy >= z.desde && cy < z.hasta);
        const libre = s && (
          (costado > PX && (X + PX <= costado || X >= ancho - costado)) ||
          zonas.some((z) => cx > z.left && cx < z.right && cy > z.top && cy < z.bottom)
        );
        if (!s || !libre) { q.a = 0; q.ox = q.oy = q.vx = q.vy = 0; return; }
        const presente = quieto || desordenar(q, cx, cy, ahora, dt, sacudon);
        q.a += ((presente && hay > q.umbral ? 1 : 0) - q.a) * suave;
        if (q.a < 0.03) return;
        // Ya volando, el color es el de la sección sobre la que pasa.
        const py = cy + q.oy;
        const debajo = q.oy ? secciones.find((z) => py >= z.desde && py < z.hasta) ?? s : s;
        ctx.globalAlpha = q.a;
        ctx.fillStyle = colorDe(r, i, quieto ? 0 : t, debajo.fondo);
        ctx.fillRect(X + q.ox, Y + q.oy, PX - 1, PX - 1);
      });
    }
    ctx.globalAlpha = 1;
  };
  return { dibujar, limpiar: () => lienzo.remove() };
}

const CONTENIDO = "h1,h2,h3,p,a,button,img,li,dt,dd,table,details,form,[role=img],[data-tope-trama]";

/** Mide el aire libre arriba y abajo de cada sección, para no pisar contenido. */
function medirSecciones() {
  return buscarSecciones().map((el) => {
    const r = el.getBoundingClientRect();
    let arriba = r.bottom, abajo = r.top;
    el.querySelectorAll<HTMLElement>(CONTENIDO).forEach((n) => {
      const c = n.getBoundingClientRect();
      if (!c.width || !c.height || n.closest("[aria-hidden=true],.sr-only")) return;
      arriba = Math.min(arriba, c.top);
      abajo = Math.max(abajo, c.bottom);
    });
    return { r, fondo: fondoDe(el), aireArriba: arriba - r.top, aireAbajo: r.bottom - abajo };
  });
}

/** Ondulación suave y repetible, entre 0 y 1. */
function onda(x: number, semilla: number): number {
  const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f);
  return azar(i, semilla) * (1 - k) + azar(i + 1, semilla) * k;
}

/**
 * Encuentro entre dos secciones. No hay una línea recta: el contorno ondula, se
 * mete en las dos, se deshilacha en píxeles y se mueve muy lento. El corte real
 * queda siempre tapado.
 */
function bordes(capa: HTMLElement, quieto: boolean): { dibujar: (t: number) => void; limpiar: () => void } {
  const base = capa.getBoundingClientRect().top;
  const ancho = document.documentElement.clientWidth;
  const cols = Math.ceil(ancho / PX), angosto = ancho < ANCHO_LIBRE;
  const m = medirSecciones();
  const cabe = (aire: number, max: number) => Math.max(1, Math.min(max, Math.floor((aire - 10) / PX)));
  const lista = m.flatMap((s, n) => {
    const antes = m[n - 1];
    if (!antes || antes.fondo === s.fondo) return [];
    const sube = cabe(antes.aireAbajo, angosto ? 9 : 14), baja = cabe(s.aireArriba, angosto ? 5 : 8);
    const lienzo = document.createElement("canvas");
    lienzo.className = "absolute left-0 z-[5]";
    lienzo.style.top = `${Math.round(s.r.top - base) - sube * PX}px`;
    capa.appendChild(lienzo);
    return [{ lienzo, ctx: preparar(lienzo, ancho, (sube + baja) * PX), sube, baja, nuevo: FONDO[s.fondo], viejo: FONDO[antes.fondo], n, previo: "" }];
  });

  const dibujar = (t: number) => {
    const H = window.innerHeight;
    for (const b of lista) {
      const alto = (b.sube + b.baja) * PX, top = b.lienzo.getBoundingClientRect().top;
      if (top > H || top < -alto) continue;
      const avance = Math.round(Math.min(1, Math.max(0, (H - top) / (H * 0.85))) * 50) / 50;
      const tiempo = quieto ? 0 : Math.floor(t * 5) / 5;
      const clave = `${avance}|${tiempo}`;
      if (clave === b.previo) continue;
      b.previo = clave;
      b.ctx.clearRect(0, 0, ancho, alto);
      for (let x = 0; x < cols; x++) {
        // Dos ondas, una larga y una corta, que se corren a distinta velocidad.
        const o = onda(x / 13 + tiempo * 0.05, b.n * 7 + 1) * 0.68 + onda(x / 4.5 - tiempo * 0.08, b.n * 7 + 2) * 0.32;
        const altura = -b.baja + 1 + Math.min(1, o * 1.15) * (b.sube + b.baja - 2.5) * (0.45 + avance * 0.55);
        for (let y = 0; y < b.sube + b.baja; y++) {
          const nivel = b.sube - y; // positivo arriba del corte
          const lleno = y === b.sube + b.baja - 1 || azar(x + b.n * 97, y + 3) < 0.5 + (altura - nivel) / (angosto ? 4.2 : 8);
          if (lleno) b.ctx.fillStyle = b.nuevo;
          // La primera fila de arriba también se pinta: la sección rara vez cae en un píxel
          // entero y, si no, asoma una línea de su color a todo el ancho.
          else if (nivel <= 1) b.ctx.fillStyle = b.viejo;
          else continue;
          b.ctx.fillRect(x * PX, y * PX, PX, PX);
        }
      }
    }
  };
  return { dibujar, limpiar: () => lista.forEach((b) => b.lienzo.remove()) };
}

/** Celular: un lienzo por cada encuentro entre secciones, anclado a la página. */
function tramaAnclada(capa: HTMLElement, quieto: boolean): Motor {
  const base = capa.getBoundingClientRect().top;
  const ancho = document.documentElement.clientWidth;
  const cols = Math.ceil(ancho / PX);
  const medidas = medirSecciones();

  const bandas = medidas.flatMap((m, n) => {
    const antes = medidas[n - 1];
    const cabe = (aire: number) => Math.max(0, Math.min(7, Math.floor((aire - 12) / PX)));
    const abajo = cabe(m.aireArriba), arriba = antes ? cabe(antes.aireAbajo) : 0;
    // Sin lugar, o entre dos fondos iguales, no va trama.
    if (arriba + abajo < 3 || (antes && antes.fondo === m.fondo)) return [];
    const filas = arriba + abajo, alto = filas * PX;
    const lienzo = document.createElement("canvas");
    lienzo.className = "absolute left-0 z-10";
    lienzo.style.top = `${Math.round(m.r.top - base) - arriba * PX}px`;
    capa.appendChild(lienzo);
    const ctx = preparar(lienzo, ancho, alto);
    const semilla = (n + 1) * 1000;
    const racimos = Array.from({ length: Math.max(6, Math.round((cols * filas) / 17)) }, (_, k) => {
      const id = semilla + k;
      // Se amontonan sobre el borde y se abren hacia los costados.
      const y = arriba + (azar(id, 3) + azar(id, 13) - 1) * filas * 0.75 - 2;
      return crearRacimo(id, cols, y);
    });
    return [{ lienzo, ctx, racimos, filas, arriba, alto, fondos: [antes?.fondo ?? m.fondo, m.fondo] as [Fondo, Fondo] }];
  });

  const dibujar: Motor["dibujar"] = (t, dt, ahora) => {
    const suave = quieto ? 1 : Math.min(1, dt * 7);
    for (const b of bandas) {
      const r0 = b.lienzo.getBoundingClientRect();
      if (r0.bottom < 0 || r0.top > window.innerHeight) continue;
      b.ctx.clearRect(0, 0, ancho, b.alto);
      for (const r of b.racimos) {
        const ciclo = t / r.vida + r.fase;
        const p = ciclo - Math.floor(ciclo);
        const hay = quieto ? 1 : presencia(p);
        // Gotea unos casilleros, cruza el borde, se desarma y vuelve a su lugar.
        const y = r.y + (quieto ? 0 : p * r.vida * r.gota);
        r.px.forEach((q, i) => {
          const fila = Math.floor(y - q.rezago) + q.dy;
          const adentro = fila >= 0 && fila < b.filas;
          const X = (r.x + q.dx) * PX, Y = fila * PX;
          const presente = quieto || desordenar(q, r0.left + X, r0.top + Y, ahora, dt, 0);
          q.a = !adentro ? 0 : q.a + ((presente && hay > q.umbral ? 1 : 0) - q.a) * suave;
          if (q.a < 0.03) return;
          b.ctx.globalAlpha = q.a;
          b.ctx.fillStyle = colorDe(r, i, quieto ? 0 : t, b.fondos[(Y + q.oy) / PX < b.arriba ? 0 : 1]);
          b.ctx.fillRect(X + q.ox, Y + q.oy, PX - 1, PX - 1);
        });
      }
      b.ctx.globalAlpha = 1;
    }
  };
  return { dibujar, limpiar: () => bandas.forEach((b) => b.lienzo.remove()) };
}

/**
 * Trama de píxeles de toda la página. Va una sola vez, en MarketingShell.
 * Cada sección avisa su fondo con data-fondo ("negro" o "rosa"; si falta, blanco).
 */
export function Trama() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const capa = ref.current;
    if (!capa) return;
    const quieto = sinMovimiento();
    const dejarPuntero = escucharPuntero();
    let trama: Motor | null = null;
    let orillas: ReturnType<typeof bordes> | null = null;
    let raf = 0, pintado = 0, previo = performance.now(), t = Math.random() * 100;
    let claveTrama = "", claveBordes = "", vivo = true, espera: ReturnType<typeof setTimeout>;

    const armar = () => {
      const libre = window.innerWidth >= ANCHO_LIBRE;
      const alto = capa.parentElement!.offsetHeight;
      const pagina = `${window.innerWidth}:${alto}`;
      // En celular la barra del navegador cambia el alto: solo importa el de la página.
      const clave = libre ? `${window.innerWidth}x${window.innerHeight}` : pagina;
      if (clave !== claveTrama) {
        claveTrama = clave;
        trama?.limpiar();
        trama = libre ? tramaConScroll(capa, quieto) : tramaAnclada(capa, quieto);
      }
      if (pagina !== claveBordes) {
        claveBordes = pagina;
        orillas?.limpiar();
        orillas = bordes(capa, quieto);
      }
    };

    const cuadro = (ahora: number) => {
      raf = requestAnimationFrame(cuadro);
      if (document.hidden || ahora - pintado < 15) return;
      pintado = ahora;
      const dt = Math.min(0.05, (ahora - previo) / 1000);
      previo = ahora;
      if (!quieto) t += dt;
      trama?.dibujar(t, dt, ahora);
      orillas?.dibujar(t);
    };

    const rearmar = () => { clearTimeout(espera); espera = setTimeout(armar, 120); };
    armar();
    document.fonts?.ready.then(() => { if (!vivo) return; claveTrama = claveBordes = ""; armar(); });
    const obs = new ResizeObserver(rearmar);
    obs.observe(capa.parentElement!);
    window.addEventListener("resize", rearmar);
    raf = requestAnimationFrame(cuadro);
    return () => {
      vivo = false;
      cancelAnimationFrame(raf);
      clearTimeout(espera);
      obs.disconnect();
      window.removeEventListener("resize", rearmar);
      dejarPuntero();
      trama?.limpiar();
      orillas?.limpiar();
    };
  }, []);

  return <div ref={ref} aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 h-0 select-none" />;
}

/** Espacio libre para la trama. No poner texto adentro. */
export function ZonaTrama({ className = "" }: { className?: string }) {
  return <div aria-hidden data-zona-trama className={`pointer-events-none ${className}`} />;
}
