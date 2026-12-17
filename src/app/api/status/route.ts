import { NextResponse } from "next/server";
import { getAiRuntimeStatus } from "@/lib/ai/providers";
import { getAiDiagnostics, probeProviders } from "@/lib/ai/runtime-status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Estado del runtime de IA.
 *
 * Campos legacy (los usa la UI): hasTextAI, hasImageAI, textProvider, textModel,
 * imageProvider, imageModel, hasOpenAI, hasSharp. `textModel` e `imageModel`
 * reportan lo que corre de verdad: el modelo del agente de contenido y el
 * primario de la ruta fotográfica según el modo de ruteo vigente.
 *
 * `text`, `image`: diagnóstico completo (modelo por agente, ruteo de imagen
 * por caso, flags de QA, sharp). Ver lib/ai/runtime-status.ts.
 *
 * `?probe=1`: además verifica en vivo que cada key responda (lista modelos,
 * sin costo). Ninguna API expone saldo; esto es lo más cerca que se puede.
 */
export async function GET(req: Request) {
  const status = getAiRuntimeStatus();
  const diag = await getAiDiagnostics();
  const probe = new URL(req.url).searchParams.get("probe");
  const providers = probe === "1" || probe === "true" ? await probeProviders() : undefined;

  const contentModel = diag.text.agents.content?.model;
  const photoPrimary = diag.image.routing.routes.photo_style?.primary;
  const imageProvider = photoPrimary?.split(":")[0] ?? status.imageProvider;
  const imageModel = photoPrimary?.split(":")[1]?.replace(/\s*\(.*\)$/, "") ?? status.imageModel;

  return NextResponse.json({
    ...status,
    textModel: status.hasTextAI && contentModel ? contentModel : status.textModel,
    imageProvider: status.hasImageAI ? imageProvider : status.imageProvider,
    imageModel: status.hasImageAI ? imageModel : status.imageModel,
    hasOpenAI: status.hasTextAI || status.hasImageAI,
    hasSharp: diag.image.hasSharp,
    text: diag.text,
    image: diag.image,
    ...(providers ? { providers } : {}),
  });
}
