"use client";

import { useState } from "react";
import Link from "next/link";
import { NAV_LINKS, appHref } from "@/lib/marketing/config";
import { Icono } from "./icono";
import { LocaLogo } from "./logo";
import { TrialLink } from "./trial-link";

/** Menú de la web. En las landings va en versión mínima: logo, precio y prueba. */
export function SiteNav({ minimo = false, segmento }: { minimo?: boolean; segmento?: string }) {
  const [open, setOpen] = useState(false);
  const link = "font-display text-[17px] font-medium hover:underline decoration-marca-rosa decoration-[3px] underline-offset-8";
  return (
    <header data-seccion="menu" className="sticky top-0 z-40 border-b border-marca-negro/10 bg-white">
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" aria-label="LOCA, inicio">
          <LocaLogo className="h-8 w-auto text-marca-rosa" />
        </Link>
        <div className="flex items-center gap-7">
          <nav className="hidden items-center gap-7 md:flex">
            {minimo ? (
              <a href="#precio" className={link}>Precio</a>
            ) : (
              <>
                {NAV_LINKS.map((l) => (
                  <Link key={l.href} href={l.href} className={link}>{l.label}</Link>
                ))}
                <a href={appHref("/login")} className={link}>Entrar</a>
              </>
            )}
          </nav>
          <TrialLink
            cta={minimo ? "nav-landing" : "nav"}
            segmento={segmento}
            className="whitespace-nowrap rounded-full bg-marca-negro px-5 py-2.5 font-display text-[16px] font-semibold text-white transition-colors hover:bg-marca-rosa"
          >
            Probar gratis
          </TrialLink>
          {!minimo && (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={open}
              className="-ml-3 p-2 md:hidden"
            >
              <Icono nombre={open ? "no" : "menu"} className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
      {open && !minimo && (
        <nav className="flex flex-col border-t border-marca-negro/10 px-5 py-3 md:hidden">
          {NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="py-3 font-display text-xl font-semibold">{l.label}</Link>
          ))}
          <a href={appHref("/login")} className="py-3 font-display text-xl font-semibold">Entrar</a>
        </nav>
      )}
    </header>
  );
}
