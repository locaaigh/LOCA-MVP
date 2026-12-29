// ─────────────────────────────────────────────────────────────
// Redes donde se publica una pieza. Módulo PURO (cliente, servidor y tests).
//
// Una pieza tiene `channel` (principal) + `distributionPlatforms` (extras).
// Si el usuario no eligió nada, se infiere Instagram → +Facebook cuando el
// negocio usa Facebook. Desde Revisión (29-12-2026) el usuario puede agregar
// o quitar redes entre las configuradas en su negocio; al editar se marca
// `platformsEdited` y la inferencia deja de aplicarse (si quitó Facebook, no
// vuelve solo). Nunca puede quedar sin ninguna red.
// ─────────────────────────────────────────────────────────────
import type { Business, Channel, ContentItem } from "./types";

export const PUBLISHABLE_CHANNELS: Channel[] = ["Instagram", "Facebook", "TikTok", "LinkedIn"];

/** Nombre libre del onboarding ("instagram", "Facebook ", "Tik Tok") → Channel, o null si no es publicable. */
export function toChannel(name: string): Channel | null {
  const n = (name || "").toLowerCase();
  if (n.includes("insta")) return "Instagram";
  if (n.includes("face")) return "Facebook";
  if (n.includes("tiktok") || n.includes("tik tok")) return "TikTok";
  if (n.includes("linkedin")) return "LinkedIn";
  return null;
}

function uniq(list: Channel[]): Channel[] {
  const out: Channel[] = [];
  for (const c of list) if (!out.includes(c)) out.push(c);
  return out;
}

/** Redes efectivas de una pieza (principal + extras, con la inferencia salvo que se hayan editado). */
export function contentTargets(
  content: Pick<ContentItem, "channel" | "distributionPlatforms" | "platformsEdited">,
  business: Pick<Business, "marketingChannels">
): Channel[] {
  const out: Channel[] = [content.channel, ...(content.distributionPlatforms || [])];
  if (!content.platformsEdited && !content.distributionPlatforms?.length) {
    const usesFacebook = (business.marketingChannels || []).some((c) => /face/i.test(c));
    if (/insta/i.test(content.channel) && usesFacebook) out.push("Facebook");
  }
  return uniq(out);
}

/**
 * Redes que el usuario puede elegir para una pieza: las que publica el negocio
 * (`publishChannels`, o `marketingChannels` publicables) más las que la pieza
 * ya tiene (para no "perder" una red al abrir el editor). Orden fijo.
 */
export function businessPlatformOptions(
  business: Pick<Business, "marketingChannels" | "publishChannels">,
  content?: Pick<ContentItem, "channel" | "distributionPlatforms" | "platformsEdited">
): Channel[] {
  const fromBusiness = business.publishChannels?.length
    ? business.publishChannels
    : (business.marketingChannels || []).map(toChannel).filter((c): c is Channel => !!c);
  const current = content ? contentTargets(content, business) : [];
  const set = new Set<Channel>([...fromBusiness, ...current]);
  return PUBLISHABLE_CHANNELS.filter((c) => set.has(c));
}

export type PlatformSelection =
  | { ok: true; patch: Pick<ContentItem, "channel" | "distributionPlatforms" | "platformsEdited"> }
  | { ok: false; error: string };

/**
 * Aplica la selección del usuario. Regla: al menos una red. El canal principal
 * se conserva si sigue elegido; si no, pasa a ser la primera elegida.
 */
export function applyPlatformSelection(content: Pick<ContentItem, "channel">, selected: Channel[]): PlatformSelection {
  const chosen = uniq(selected.filter((c) => PUBLISHABLE_CHANNELS.includes(c)));
  if (chosen.length === 0) return { ok: false, error: "La pieza tiene que publicarse en al menos una red." };
  const channel = chosen.includes(content.channel) ? content.channel : chosen[0];
  return {
    ok: true,
    patch: { channel, distributionPlatforms: chosen.filter((c) => c !== channel), platformsEdited: true },
  };
}

/** ¿Cambió la selección respecto de lo que la pieza publica hoy? */
export function platformsChanged(
  content: Pick<ContentItem, "channel" | "distributionPlatforms" | "platformsEdited">,
  business: Pick<Business, "marketingChannels">,
  selected: Channel[]
): boolean {
  const now = [...contentTargets(content, business)].sort().join("|");
  const next = [...uniq(selected)].sort().join("|");
  return now !== next;
}
