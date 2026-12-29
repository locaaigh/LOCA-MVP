"use client";

import { useCallback } from "react";
import { TallyEmbed, TallyMissing, type TallySubmission } from "@/components/tally-embed";
import { TALLY_MVP_FEEDBACK_FORM_ID } from "@/lib/tally";
import { useStore } from "@/lib/store";
import { track } from "@/lib/analytics";

/**
 * Form de feedback del MVP. No exige sesión, pero si el usuario está logueado
 * se le pasan email / nombre / userId como hidden fields (el form de Tally
 * tiene que tener campos ocultos con esos mismos nombres para guardarlos).
 */
export function MvpFeedbackEmbed() {
  const user = useStore((s) => s.user);

  const onSubmitted = useCallback(
    (s: TallySubmission) => {
      track("mvp_feedback_submitted", { form_id: s.formId, respondent_id: s.respondentId });
    },
    []
  );

  if (!TALLY_MVP_FEEDBACK_FORM_ID) return <TallyMissing envName="NEXT_PUBLIC_TALLY_MVP_FEEDBACK_FORM_ID" />;

  const identified = user && !user.isDemo ? user : null;

  return (
    <TallyEmbed
      // Si el usuario se resuelve después del primer render, el key fuerza un
      // iframe nuevo con los hidden fields completos.
      key={identified?.id ?? "anon"}
      formId={TALLY_MVP_FEEDBACK_FORM_ID}
      title="Feedback del MVP de LOCA"
      params={{ email: identified?.email, name: identified?.name, userId: identified?.id }}
      onSubmitted={onSubmitted}
    />
  );
}
