// ─────────────────────────────────────────────────────────────
// Diagnóstico del runtime de IA: lo que de verdad corre en este entorno.
//
// `getAiRuntimeStatus()` (providers/index.ts) mira el proveedor "default"
// legacy y reporta el modelo de la variable vieja, que NO es el que usan los
// agentes (models.ts) ni el pipeline de imagen (image/routing.ts). Este
// módulo expone el ruteo real, para /api/status y la página /status.
//
// Nota sobre saldos: ninguna de las tres APIs (Anthropic, Gemini, OpenAI)
// expone el crédito restante por API. Lo que sí se puede verificar en vivo es
// que la key sea válida y el proveedor responda (`probeProviders`).
// ─────────────────────────────────────────────────────────────
import { AGENT_MODELS, getAgentConfig, type AgentId } from "./models";
import { DEFAULT_ROUTES, routeFor, routingMode, type ImageModelRef, type RoutingMode } from "./image/routing";
import { imageProvidersAvailable, getTextProvider } from "./providers";
import { hasSharp } from "./image/raster";
import type { ImageUseCase } from "./types";
import type { Effort } from "./providers/types";

export interface AgentStatus {
  model: string;
  effort: Effort;
  /** true si el modelo o el esfuerzo vienen de una variable AI_MODEL_* / AI_EFFORT_*. */
  overridden: boolean;
}

export interface ImageRouteStatus {
  primary: string;
  fallback: string;
}

export interface ProviderProbe {
  configured: boolean;
  reachable: boolean | null;
  ms?: number;
  error?: string;
}

export interface AiDiagnostics {
  text: {
    provider: string;
    agents: Record<AgentId, AgentStatus>;
  };
  image: {
    routing: {
      mode: RoutingMode;
      /** Valor crudo de AI_IMAGE_ROUTING (null = no definida; el default es matrix). */
      envValue: string | null;
      available: { openai: boolean; gemini: boolean };
      routes: Record<ImageUseCase, ImageRouteStatus>;
    };
    qa: { enabled: boolean; faceStrict: boolean; consentRequired: boolean };
    hasSharp: boolean;
  };
  providers?: { anthropic: ProviderProbe; gemini: ProviderProbe; openai: ProviderProbe };
}

function refLabel(r: ImageModelRef): string {
  const tier = r.provider === "gemini" ? r.sizeTier : r.quality;
  return `${r.provider}:${r.model}${tier ? ` (${tier})` : ""}`;
}

function envKey(agentId: string): string {
  return agentId.toUpperCase().replace(/-/g, "_");
}

export function textAgentsStatus(): Record<AgentId, AgentStatus> {
  const out = {} as Record<AgentId, AgentStatus>;
  for (const id of Object.keys(AGENT_MODELS) as AgentId[]) {
    const cfg = getAgentConfig(id);
    const overridden = !!(process.env[`AI_MODEL_${envKey(id)}`]?.trim() || process.env[`AI_EFFORT_${envKey(id)}`]?.trim());
    out[id] = { model: cfg.model, effort: cfg.effort, overridden };
  }
  return out;
}

export function imageRoutesStatus(): Record<ImageUseCase, ImageRouteStatus> {
  const available = imageProvidersAvailable();
  const out = {} as Record<ImageUseCase, ImageRouteStatus>;
  for (const useCase of Object.keys(DEFAULT_ROUTES) as ImageUseCase[]) {
    const r = routeFor(useCase, available);
    out[useCase] = { primary: refLabel(r.primary), fallback: refLabel(r.fallback) };
  }
  return out;
}

export async function getAiDiagnostics(): Promise<AiDiagnostics> {
  const sharpOk = await hasSharp().catch(() => false);
  return {
    text: {
      provider: getTextProvider()?.id ?? "none",
      agents: textAgentsStatus(),
    },
    image: {
      routing: {
        mode: routingMode(),
        envValue: process.env.AI_IMAGE_ROUTING?.trim() || null,
        available: imageProvidersAvailable(),
        routes: imageRoutesStatus(),
      },
      qa: {
        enabled: (process.env.AI_IMAGE_QA || "on").toLowerCase() !== "off",
        faceStrict: (process.env.AI_IMAGE_FACE_STRICT || "true").toLowerCase() !== "false",
        consentRequired: (process.env.AI_IMAGE_CONSENT_REQUIRED || "true").toLowerCase() !== "false",
      },
      hasSharp: sharpOk,
    },
  };
}

// ── Probes en vivo (gratis: listan modelos, no generan nada) ──

async function probe(url: string, headers: Record<string, string>, timeoutMs: number): Promise<ProviderProbe> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  const start = Date.now();
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal, cache: "no-store" });
    const ms = Date.now() - start;
    if (res.ok) return { configured: true, reachable: true, ms };
    let detail = `HTTP ${res.status}`;
    try {
      const j = (await res.json()) as { error?: { message?: string } };
      if (j?.error?.message) detail += ` · ${j.error.message.slice(0, 80)}`;
    } catch {
      /* sin cuerpo JSON */
    }
    return { configured: true, reachable: false, ms, error: detail };
  } catch (e) {
    return {
      configured: true,
      reachable: false,
      ms: Date.now() - start,
      error: e instanceof Error && e.name === "AbortError" ? "timeout" : e instanceof Error ? e.message.slice(0, 80) : "error",
    };
  } finally {
    clearTimeout(t);
  }
}

const NOT_CONFIGURED: ProviderProbe = { configured: false, reachable: null };

export async function probeProviders(timeoutMs = 4000): Promise<NonNullable<AiDiagnostics["providers"]>> {
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;
  const [anthropic, gemini, openai] = await Promise.all([
    anthropicKey
      ? probe("https://api.anthropic.com/v1/models?limit=1", { "x-api-key": anthropicKey, "anthropic-version": "2023-06-01" }, timeoutMs)
      : NOT_CONFIGURED,
    geminiKey
      ? probe(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=1&key=${encodeURIComponent(geminiKey)}`, {}, timeoutMs)
      : NOT_CONFIGURED,
    openaiKey ? probe("https://api.openai.com/v1/models", { Authorization: `Bearer ${openaiKey}` }, timeoutMs) : NOT_CONFIGURED,
  ]);
  return { anthropic, gemini, openai };
}
