"use client";

import { useEffect, useRef } from "react";
import Script from "next/script";
import { tallyEmbedUrl } from "@/lib/tally";

const EMBED_SCRIPT = "https://tally.so/widgets/embed.js";

declare global {
  interface Window {
    Tally?: { loadEmbeds: () => void };
  }
}

/** Payload de `Tally.FormSubmitted` (postMessage del iframe al padre). */
export type TallySubmission = {
  id: string;
  respondentId: string;
  formId: string;
  formName: string;
  createdAt: string;
  fields?: Array<{ id: string; title: string; type: string; answer: { value: unknown; raw: unknown } }>;
};

type Props = {
  formId: string;
  /** Título accesible del iframe. */
  title: string;
  /** Hidden fields → query string del embed (ver tallyEmbedUrl). */
  params?: Record<string, string | undefined>;
  /** Alto inicial; con dynamicHeight el script de Tally lo ajusta al contenido. */
  initialHeight?: number;
  onSubmitted?: (submission: TallySubmission) => void;
};

/**
 * Iframe de Tally con el widget oficial (embed.js): alto dinámico, carga lazy y
 * reenvío de los query params de la página al form.
 *
 * El evento de envío se escucha acá, en el padre, vía postMessage. Así la página
 * decide qué hacer al completar (redirigir, trackear) sin depender de
 * "Redirect on completion" de Tally, que no documenta si al estar embebido
 * navega el iframe o la ventana.
 */
export function TallyEmbed({ formId, title, params, initialHeight = 500, onSubmitted }: Props) {
  const onSubmittedRef = useRef(onSubmitted);
  onSubmittedRef.current = onSubmitted;

  // El script puede estar cargado de una navegación anterior (client-side):
  // en ese caso onLoad de <Script> no vuelve a disparar.
  useEffect(() => {
    window.Tally?.loadEmbeds();
  }, [formId]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== "https://tally.so") return;
      if (typeof e.data !== "string" || !e.data.includes("Tally.FormSubmitted")) return;
      let parsed: { event?: string; payload?: TallySubmission };
      try {
        parsed = JSON.parse(e.data);
      } catch {
        return;
      }
      if (parsed.event !== "Tally.FormSubmitted" || !parsed.payload) return;
      // Varias instancias en la misma página: cada una atiende solo su form.
      if (parsed.payload.formId && parsed.payload.formId !== formId) return;
      onSubmittedRef.current?.(parsed.payload);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [formId]);

  return (
    <>
      <Script src={EMBED_SCRIPT} strategy="afterInteractive" onLoad={() => window.Tally?.loadEmbeds()} />
      <iframe
        key={formId}
        data-tally-src={tallyEmbedUrl(formId, params)}
        loading="lazy"
        width="100%"
        height={initialHeight}
        frameBorder="0"
        marginHeight={0}
        marginWidth={0}
        title={title}
      />
    </>
  );
}

/** Aviso cuando el ID del form no está configurado (env faltante). */
export function TallyMissing({ envName }: { envName: string }) {
  return (
    <div className="loca-card rounded-2xl p-6 text-center text-sm text-muted-foreground-2">
      El formulario todavía no está configurado.
      <span className="mt-1 block font-mono text-xs opacity-70">{envName}</span>
    </div>
  );
}
