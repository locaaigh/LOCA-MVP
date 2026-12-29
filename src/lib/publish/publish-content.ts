// ─────────────────────────────────────────────────────────────
// Publicación real de una pieza en sus redes (crosspost) y persistencia del
// resultado. Lo usan el botón "Publicar ahora" (/api/integrations/meta/publish)
// y el cron de publicación programada (/api/cron/publish-scheduled), así los
// dos caminos se comportan igual. Ver PLAN-v2 item 11 / A.
// ─────────────────────────────────────────────────────────────
import { getConnection, type ConnectionRow } from "@/lib/connections/repository";
import { decryptToken } from "@/lib/connections/crypto";
import { publishToInstagram, publishToFacebook, publishCarouselToInstagram, publishCarouselToFacebook } from "@/lib/meta/publish";
import {
  publishToInstagram as publishToInstagramDirect,
  publishCarouselToInstagram as publishCarouselToInstagramDirect,
} from "@/lib/instagram/publish";
import { publishToLinkedIn, publishDocumentToLinkedIn } from "@/lib/linkedin/publish";
import { carouselImageUrls, isCarousel } from "./carousel-media";
import { buildCarouselPdfFromUrls } from "./carousel-pdf";
import { logEvent } from "@/lib/events";
import type { DataRepository } from "@/lib/repository/types";
import type { Business, Channel, ContentItem, ContentPublishRecord } from "@/lib/types";

export type PublishTrigger = "manual" | "scheduled";

/**
 * Plataformas destino de una pieza (crosspost): el canal principal + las
 * distributionPlatforms. Si no hay explícitas, infiere Instagram → +Facebook
 * cuando el negocio también usa Facebook. Espeja contentPlatforms() del cliente
 * para que "lo que se ve" sea "lo que se publica".
 */
export function targetPlatforms(content: ContentItem, business: Business): Channel[] {
  const out: Channel[] = [content.channel];
  const add = (p: Channel) => {
    if (!out.includes(p)) out.push(p);
  };
  (content.distributionPlatforms || []).forEach(add);
  if (!content.distributionPlatforms?.length) {
    const usesFacebook = (business.marketingChannels || []).some((c) => /face/i.test(c));
    if (/insta/i.test(content.channel) && usesFacebook) add("Facebook");
  }
  return out;
}

function requireImage(content: ContentItem, red: string): string {
  if (!content.imageUrl || !content.imageUrl.startsWith("http")) {
    throw new Error(`La pieza necesita una imagen generada (URL pública) para publicarse en ${red}.`);
  }
  return content.imageUrl;
}

type OneResult = { mediaId: string; permalink?: string };
type Connections = { fb: ConnectionRow | null; ig: ConnectionRow | null; li: ConnectionRow | null };

/**
 * Publica la pieza en UNA plataforma. Lanza Error si no se puede.
 * Carruseles (issue #80): Instagram = post CAROUSEL con todas las slides;
 * Facebook = post multi-foto; LinkedIn = documento PDF (carrusel deslizable).
 * Si falta alguna slide, `carouselImageUrls` corta antes de tocar la red.
 */
async function publishOnePlatform(
  platform: Channel,
  content: ContentItem,
  caption: string,
  conns: Connections
): Promise<OneResult> {
  const carousel = isCarousel(content);
  const usingFacebook = !!(conns.fb && conns.fb.status === "active" && conns.fb.page_access_token_enc);

  if (platform === "Instagram") {
    // Preferimos la cuenta de IG vinculada a la página (conexión de Meta).
    if (usingFacebook && conns.fb!.ig_user_id) {
      const pageToken = decryptToken(conns.fb!.page_access_token_enc!);
      if (carousel) {
        return publishCarouselToInstagram(conns.fb!.ig_user_id, pageToken, { imageUrls: carouselImageUrls(content, "Instagram"), caption });
      }
      return publishToInstagram(conns.fb!.ig_user_id, pageToken, {
        imageUrl: requireImage(content, "Instagram"),
        caption,
      });
    }
    // Fallback: conexión de Instagram Login (negocios sin página de FB).
    if (conns.ig && conns.ig.status === "active" && conns.ig.account_id) {
      const igToken = decryptToken(conns.ig.user_access_token_enc);
      if (carousel) {
        return publishCarouselToInstagramDirect(conns.ig.account_id, igToken, { imageUrls: carouselImageUrls(content, "Instagram"), caption });
      }
      return publishToInstagramDirect(conns.ig.account_id, igToken, {
        imageUrl: requireImage(content, "Instagram"),
        caption,
      });
    }
    throw new Error("No hay una cuenta de Instagram conectada. Conectala en Configuración.");
  }

  if (platform === "Facebook") {
    if (!usingFacebook || !conns.fb!.account_id) {
      throw new Error("No hay una página de Facebook conectada. Conectá Facebook en Configuración.");
    }
    const pageToken = decryptToken(conns.fb!.page_access_token_enc!);
    if (carousel) {
      return publishCarouselToFacebook(conns.fb!.account_id, pageToken, { message: caption, imageUrls: carouselImageUrls(content, "Facebook") });
    }
    return publishToFacebook(conns.fb!.account_id, pageToken, {
      message: caption,
      imageUrl: content.imageUrl,
    });
  }

  if (platform === "LinkedIn") {
    if (!conns.li || conns.li.status !== "active" || !conns.li.account_id) {
      throw new Error("No hay una conexión de LinkedIn activa con una página. Conectá LinkedIn en Configuración.");
    }
    const liToken = decryptToken(conns.li.user_access_token_enc);
    const orgUrn = `urn:li:organization:${conns.li.account_id}`;
    if (carousel) {
      const urls = carouselImageUrls(content, "LinkedIn");
      const pdf = await buildCarouselPdfFromUrls(urls, { title: content.title });
      return publishDocumentToLinkedIn(orgUrn, liToken, { pdf, title: content.title || "Carrusel", caption });
    }
    return publishToLinkedIn(orgUrn, liToken, {
      imageUrl: requireImage(content, "LinkedIn"),
      caption,
    });
  }

  // TikTok u otras: sin integración de publicación todavía.
  throw new Error(`La publicación automática en ${platform} todavía no está disponible.`);
}

export type PublishOutcome = {
  results: ContentPublishRecord[];
  published: Channel[];
  failed: Array<{ platform: Channel; error: string }>;
  /** Pieza ya persistida con el resultado. */
  content: ContentItem;
  /** Primera plataforma exitosa (principal), si hubo. */
  primary?: ContentPublishRecord;
};

/**
 * Publica una pieza en TODAS sus plataformas destino (o solo en `platforms`)
 * y persiste el resultado en la pieza: detalle por plataforma + campos
 * "singular" de la principal para compatibilidad con lo existente.
 * Un fallo en una red no corta a las demás. No lanza por errores de
 * publicación (van en `failed`); sí lanza si falla la persistencia.
 */
export async function publishContent(args: {
  userId: string;
  business: Business;
  content: ContentItem;
  repo: DataRepository;
  /** Si se pasa, publica SOLO ahí (reintento puntual). */
  platforms?: Channel[];
  trigger: PublishTrigger;
}): Promise<PublishOutcome> {
  const { userId, business, content, repo, trigger } = args;
  const businessId = business.id;
  const contentId = content.id;

  // Caption final: solo el caption (sin hashtags — item 19).
  const caption = content.caption;

  // Conexiones del negocio (una lectura por proveedor).
  const [fb, ig, li] = await Promise.all([
    getConnection(userId, businessId, "facebook"),
    getConnection(userId, businessId, "instagram"),
    getConnection(userId, businessId, "linkedin"),
  ]);
  const conns: Connections = { fb, ig, li };

  const targets = args.platforms?.length ? args.platforms : targetPlatforms(content, business);

  const nowIso = new Date().toISOString();
  const results: ContentPublishRecord[] = [];
  for (const platform of targets) {
    try {
      const r = await publishOnePlatform(platform, content, caption, conns);
      results.push({ platform, status: "published", mediaId: r.mediaId, url: r.permalink, at: nowIso });
      await logEvent({
        userId,
        businessId,
        name: "content_published",
        props: { contentId, platform, mediaId: r.mediaId, trigger },
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Error publicando";
      results.push({ platform, status: "error", error: msg, at: nowIso });
      await logEvent({
        userId,
        businessId,
        name: "content_publish_failed",
        props: { contentId, platform, error: msg, trigger },
      });
    }
  }

  const ok = results.filter((r) => r.status === "published");
  const failed = results.filter((r) => r.status === "error");
  const primary = ok[0]; // plataforma principal = primera exitosa

  const updated: ContentItem = {
    ...content,
    status: ok.length > 0 ? "published" : content.status,
    publishedAt: primary ? nowIso : content.publishedAt,
    publishAttemptedAt: nowIso,
    publishedPlatform: primary ? primary.platform : content.publishedPlatform,
    publishedMediaId: primary ? primary.mediaId : content.publishedMediaId,
    publishedUrl: primary ? primary.url : content.publishedUrl,
    publishError: failed.length > 0 ? failed.map((f) => `${f.platform}: ${f.error}`).join(" · ") : undefined,
    publishResults: results,
    updatedAt: nowIso,
  };
  await repo.upsertContent(userId, updated);

  return {
    results,
    published: ok.map((r) => r.platform),
    failed: failed.map((f) => ({ platform: f.platform, error: f.error || "Error publicando" })),
    content: updated,
    primary,
  };
}
