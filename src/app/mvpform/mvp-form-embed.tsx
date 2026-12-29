"use client";

import { useCallback } from "react";
import { TallyEmbed, TallyMissing, type TallySubmission } from "@/components/tally-embed";
import { MVP_FORM_REDIRECT_UTM, TALLY_MVP_FORM_ID } from "@/lib/tally";
import { appHref } from "@/lib/marketing/config";
import { track } from "@/lib/analytics";

/**
 * Form del MVP. Al completarse, manda al visitante a app.heyloca.ai/onboarding
 * con las UTMs fijas del canal (MVP_FORM_REDIRECT_UTM). En la app, esas UTMs
 * quedan como first-touch (lib/analytics) y se pegan al signup.
 */
export function MvpFormEmbed() {
  const onSubmitted = useCallback((s: TallySubmission) => {
    track("mvp_form_submitted", { form_id: s.formId, respondent_id: s.respondentId });
    const target = new URL(appHref("/onboarding"), window.location.origin);
    for (const [k, v] of Object.entries(MVP_FORM_REDIRECT_UTM)) target.searchParams.set(k, v);
    // Pequeña pausa para que se vea la pantalla de "gracias" de Tally y
    // PostHog alcance a despachar el evento antes de cambiar de origen.
    window.setTimeout(() => window.location.assign(target.toString()), 1200);
  }, []);

  if (!TALLY_MVP_FORM_ID) return <TallyMissing envName="NEXT_PUBLIC_TALLY_MVP_FORM_ID" />;

  return (
    <TallyEmbed formId={TALLY_MVP_FORM_ID} title="Formulario MVP de LOCA" onSubmitted={onSubmitted} />
  );
}
