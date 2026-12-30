"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { useMonthContentGenerating } from "@/lib/generators";
import { signOutSupabase } from "@/lib/auth/session";
import { syncFieldConfigOverrides } from "@/lib/onboarding/field-config-client";
import { hasSupabaseClientConfig } from "@/lib/supabase/client";
import { Logo } from "@/components/brand";
import { Eva } from "@/components/marketing/eva";
import { ThemeToggle } from "@/components/theme-toggle";
import { EvaChatBubble } from "@/components/eva-chat";
import { StrategyJobTracker } from "@/components/strategy-job-tracker";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Sparkles,
  CalendarDays,
  Clapperboard,
  Megaphone,
  BarChart3,
  Settings,
  LogOut,
  Plus,
  ChevronDown,
  Loader2,
  MoreHorizontal,
} from "lucide-react";

const NAV = [
  { href: "/dashboard", label: "Dashboard", short: "Inicio", icon: LayoutDashboard },
  { href: "/strategy", label: "Estrategia", short: "Estrategia", icon: Sparkles },
  { href: "/content", label: "Estudio de contenidos", short: "Contenidos", icon: Clapperboard },
  { href: "/calendar", label: "Calendario", short: "Calendario", icon: CalendarDays },
  { href: "/metrics", label: "Métricas", short: "Métricas", icon: BarChart3 },
  { href: "/ads", label: "Ads", short: "Ads", icon: Megaphone },
  { href: "/settings", label: "Configuración", short: "Config", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const hydrated = useStore((s) => s.hydrated);
  const user = useStore((s) => s.user);
  const businesses = useStore((s) => s.businesses);
  const activeId = useStore((s) => s.activeBusinessId);
  const setActive = useStore((s) => s.setActiveBusiness);
  const logout = useStore((s) => s.logout);
  const strategyGenerating = useStore((s) => {
    const id = s.activeBusinessId;
    if (!id) return false;
    const biz = s.businesses.find((b) => b.id === id);
    return biz?.strategyJob?.status === "generating";
  });
  const contentGenerating = useMonthContentGenerating(activeId);

  useEffect(() => {
    if (hydrated && !user) router.replace("/login");
  }, [hydrated, user, router]);

  // Config del backoffice (campos obligatorios/críticos): toda la app (settings,
  // strategy) usa los mismos flags que el onboarding. Falla en silencio.
  useEffect(() => {
    syncFieldConfigOverrides();
  }, []);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-subtle text-sm text-muted-foreground">
        Cargando…
      </div>
    );
  }
  if (!user) return null;

  const active = businesses.find((b) => b.id === activeId);
  // En las pantallas de revisión hay una barra sticky de aprobación abajo:
  // elevamos la burbuja de Eva para que no la tape (mobile).
  const isReviewPage =
    pathname.startsWith("/strategy") ||
    pathname.startsWith("/calendar") ||
    pathname.startsWith("/content");

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-background px-4 py-7 md:sticky md:top-0 md:flex md:h-screen md:overflow-y-auto">
        <Link href="/dashboard" className="px-2">
          <Logo className="text-2xl" />
        </Link>

        {/* Business switcher */}
        <div className="relative mt-7">
          <label className="px-1 text-[15px] font-semibold text-muted-foreground">
            Negocio
          </label>
          <div className="relative mt-2">
            <select
              value={activeId || ""}
              onChange={(e) => setActive(e.target.value)}
              aria-label="Cambiar de negocio"
              className="w-full appearance-none rounded-xl border-2 border-border bg-background px-4 py-2.5 pr-9 font-display text-[16px] font-semibold text-foreground outline-none transition-colors hover:border-border-strong focus:border-marca-rosa"
            >
              {businesses.length === 0 && <option value="">Sin negocios</option>}
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name || "Negocio sin nombre"} {b.isDemo ? "· demo" : ""}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          </div>
          <Link
            href="/onboarding"
            className="mt-3 inline-flex items-center gap-1.5 px-1 text-[15px] font-semibold text-foreground underline decoration-marca-rosa decoration-2 underline-offset-4 transition hover:decoration-foreground"
          >
            <Plus className="h-3.5 w-3.5" /> Crear nuevo negocio
          </Link>
        </div>

        <p className="mb-2 mt-8 px-3 text-[15px] font-semibold text-muted-foreground">Menú</p>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  // Navegación activa: negrita y marca rosa de 3 px al costado (docs/BRAND-PRODUCTO.md §4)
                  "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 font-display text-[16px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-foreground",
                  isActive
                    ? "bg-surface-muted font-bold text-foreground"
                    : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                )}
              >
                {isActive && (
                  <span className="absolute -left-4 top-1/2 h-6 w-[3px] -translate-y-1/2 bg-marca-rosa" aria-hidden="true" />
                )}
                <item.icon className={cn("h-[18px] w-[18px] shrink-0", isActive ? "text-marca-rosa" : "text-faint group-hover:text-foreground")} />
                {item.label}
                {item.href === "/strategy" && strategyGenerating && (
                  <Loader2 className="ml-auto h-4 w-4 animate-spin text-marca-rosa" />
                )}
                {item.href === "/content" && contentGenerating && (
                  <Loader2 className="ml-auto h-4 w-4 animate-spin text-marca-rosa" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mt-3 border-t border-border pt-3">
          <ThemeToggle className="mb-2" />
          <div className="truncate px-3 text-[14px] text-muted-foreground">{user.email}</div>
          <button
            onClick={async () => {
              if (hasSupabaseClientConfig()) {
                await signOutSupabase();
              }
              logout();
              router.replace("/login");
            }}
            className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 font-display text-[16px] font-semibold text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground"
          >
            <LogOut className="h-4.5 w-4.5 text-faint" /> Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Mobile: header arriba, bottom tab bar abajo */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-border bg-background px-4 py-3 md:hidden">
          <Logo className="text-xl" />
          <div className="flex min-w-0 items-center gap-2">
            <ThemeToggle />
            <select
              value={activeId || ""}
              onChange={(e) => setActive(e.target.value)}
              aria-label="Cambiar de negocio"
              className="min-w-0 max-w-[45vw] truncate rounded-lg border-2 border-border bg-background px-3 py-1.5 text-[15px] font-semibold text-foreground"
            >
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name || "Negocio"}
                </option>
              ))}
            </select>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-7 pb-24 sm:px-10 sm:py-9 md:pb-9">
          {!active && pathname !== "/settings" ? (
            <NoBusiness />
          ) : (
            <div className="mx-auto max-w-6xl">{children}</div>
          )}
        </main>
      </div>

      <MobileTabBar
        pathname={pathname}
        strategyGenerating={strategyGenerating}
        contentGenerating={contentGenerating}
      />
      <EvaChatBubble raised={isReviewPage} />
      <StrategyJobTracker />
    </div>
  );
}

// Bottom tab bar (mobile): 4 secciones + "Más" (sheet con el resto).
function MobileTabBar({
  pathname,
  strategyGenerating,
  contentGenerating,
}: {
  pathname: string;
  strategyGenerating: boolean;
  contentGenerating: boolean;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const primary = NAV.slice(0, 4);
  const more = NAV.slice(4);
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const moreActive = more.some((m) => isActive(m.href));

  return (
    <>
      {moreOpen && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setMoreOpen(false)}>
          <div className="absolute inset-0 bg-overlay/30" />
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-border bg-card p-4 pb-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" />
            {more.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-4 py-3.5 font-display text-[16px] font-semibold",
                  isActive(item.href) ? "bg-surface-muted font-bold text-foreground" : "text-foreground-muted hover:bg-surface-subtle"
                )}
              >
                <item.icon className="h-5 w-5" />
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}

      <nav
        className="fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t border-border bg-background md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {primary.map((item) => {
          const active = isActive(item.href);
          const busy =
            (item.href === "/strategy" && strategyGenerating) ||
            (item.href === "/content" && contentGenerating);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[12px] font-semibold focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-foreground",
                active ? "text-foreground" : "text-muted-foreground"
              )}
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin text-marca-rosa" /> : <item.icon className={cn("h-5 w-5", active && "text-marca-rosa")} />}
              {item.short}
            </Link>
          );
        })}
        <button
          onClick={() => setMoreOpen((v) => !v)}
          aria-label="Más secciones"
          className={cn(
            "flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[12px] font-semibold focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-foreground",
            moreActive || moreOpen ? "text-foreground" : "text-muted-foreground"
          )}
        >
          <MoreHorizontal className="h-5 w-5" />
          Más
        </button>
      </nav>
    </>
  );
}

function NoBusiness() {
  return (
    <div className="mx-auto mt-10 max-w-md p-6 text-center">
      <Eva reaccion="guino" className="mx-auto w-28" />
      <h2 className="mt-6 font-display text-[28px] font-extrabold leading-[1.1] text-foreground">Todavía no tenés un negocio</h2>
      <p className="mt-3 text-[17px] text-muted-foreground">
        Contale a Eva sobre tu negocio y ella arma todo por vos.
      </p>
      <Link
        href="/onboarding"
        className="mt-7 inline-flex h-[3.25rem] items-center rounded-full bg-marca-rosa px-7 font-display text-[19px] font-bold text-white transition-colors hover:bg-foreground hover:text-background"
      >
        Empezar con Eva
      </Link>
    </div>
  );
}
