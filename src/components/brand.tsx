import { cn } from "@/lib/utils";
import { LocaLogo } from "@/components/marketing/logo";
import { Eva } from "@/components/marketing/eva";

// Alturas del logo según el tamaño de texto que pasaban las pantallas del MVP.
const ALTO: Record<string, string> = { "text-xl": "h-6", "text-2xl": "h-7", "text-3xl": "h-9" };

/** Logo oficial en SVG (docs/BRAND.md §2). Rosa sobre blanco o negro; blanco sobre rosa. */
export function Logo({ className = "", light }: { className?: string; light?: boolean }) {
  const alto = className.split(/\s+/).map((c) => ALTO[c] ?? c).join(" ");
  return (
    <LocaLogo
      className={cn("inline-block w-auto", light ? "text-white" : "text-marca-rosa", alto.includes("h-") ? alto : cn("h-7", alto))}
    />
  );
}

/** Eva como avatar: quieta, sin saludo ni manchas (docs/BRAND.md §7, menos de 64 px). */
export function EvaAvatar({ size = 40 }: { size?: number }) {
  return (
    <span className="inline-block shrink-0 align-middle" style={{ width: size }} aria-hidden="true">
      <Eva quieta={size < 64} className="w-full" />
    </span>
  );
}
