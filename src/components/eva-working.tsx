"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Eva } from "@/components/marketing/eva";

// Mensajes por defecto mientras Eva genera una imagen (item 12).
export const EVA_IMAGE_MESSAGES = [
  "Estoy buscando referencias…",
  "Estoy prompteando…",
  "Estoy diseñando…",
  "Estoy corrigiendo…",
  "Me está gustando…",
];

/**
 * Overlay "Eva está trabajando": Eva en estado `trabajando` con mensajes que
 * van rotando (docs/BRAND-PRODUCTO.md §5). Reemplaza el placeholder genérico "LOCA" mientras
 * se genera una imagen. Reutilizable (preview de contenido, popup de progreso).
 */
export function EvaWorking({
  messages = EVA_IMAGE_MESSAGES,
  brandColor = "#ec4899",
  className,
  intervalMs = 2200,
}: {
  messages?: string[];
  brandColor?: string;
  className?: string;
  intervalMs?: number;
}) {
  const [i, setI] = useState(0);

  useEffect(() => {
    if (messages.length <= 1) return;
    const id = setInterval(() => setI((v) => (v + 1) % messages.length), intervalMs);
    return () => clearInterval(id);
  }, [messages.length, intervalMs]);

  // brandColor se acepta por compatibilidad: la marca del cliente es contenido
  // suyo y no tiñe la interfaz (docs/BRAND-PRODUCTO.md §2).
  void brandColor;
  return (
    <div className={cn("absolute inset-0 overflow-hidden bg-card/95", className)} aria-live="polite">
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 text-center">
        <Eva estado="trabajando" className="w-20" />
        <p key={i} className="eva-working-msg font-display text-[16px] font-bold text-foreground">
          {messages[i]}
        </p>
      </div>
      <style>{`
        @keyframes evaWorkingMsg {
          0% { opacity: 0; transform: translateY(6px); }
          18% { opacity: 1; transform: translateY(0); }
          82% { opacity: 1; transform: translateY(0); }
          100% { opacity: 0; transform: translateY(-6px); }
        }
        .eva-working-msg { animation: evaWorkingMsg ${intervalMs}ms ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .eva-working-msg { animation: none; } }
      `}</style>
    </div>
  );
}
