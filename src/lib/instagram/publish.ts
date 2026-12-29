// ─────────────────────────────────────────────────────────────
// Publicación en Instagram vía graph.instagram.com (Instagram Login).
// Mismo flujo de contenedor que Meta (media → media_publish) pero contra
// el host de Instagram y con el token del usuario (no hay Page token).
// Carrusel: contenedores hijo (is_carousel_item) + contenedor CAROUSEL.
// ─────────────────────────────────────────────────────────────
import { igGet, igPost } from "./graph";

export type PublishResult = {
  /** ID del media creado en Instagram */
  mediaId: string;
  platform: "instagram";
  /** Permalink público del post (para "ver contenido"). Best-effort. */
  permalink?: string;
};

const CONTAINER_POLL_MS = 1500;
const CONTAINER_MAX_TRIES = 10;

function requirePublicUrl(url: string) {
  if (!url.startsWith("http")) {
    throw new Error("Instagram requiere una URL pública de imagen (no data URL)");
  }
}

/** Espera a que un contenedor termine de procesarse (FINISHED). */
async function waitForContainer(containerId: string, accessToken: string) {
  for (let i = 0; i < CONTAINER_MAX_TRIES; i++) {
    const status = await igGet<{ status_code?: string }>(`/${containerId}`, accessToken, { fields: "status_code" });
    if (status.status_code === "FINISHED") return;
    if (status.status_code === "ERROR") {
      throw new Error("Instagram no pudo procesar la imagen (contenedor en error)");
    }
    await new Promise((r) => setTimeout(r, CONTAINER_POLL_MS));
  }
}

/** media_publish + permalink best-effort. */
async function publishContainer(igUserId: string, accessToken: string, containerId: string): Promise<PublishResult> {
  const published = await igPost<{ id: string }>(`/${igUserId}/media_publish`, accessToken, { creation_id: containerId });
  let permalink: string | undefined;
  try {
    const info = await igGet<{ permalink?: string }>(`/${published.id}`, accessToken, { fields: "permalink" });
    permalink = info.permalink;
  } catch {
    /* noop */
  }
  return { mediaId: published.id, platform: "instagram", permalink };
}

/**
 * Publica una imagen en el feed de Instagram (cuenta profesional).
 * Flujo de dos pasos: crear contenedor → esperar procesamiento → publicar.
 * La imagen debe ser una URL pública (JPEG); IG no acepta data URLs.
 */
export async function publishToInstagram(
  igUserId: string,
  accessToken: string,
  input: { imageUrl: string; caption: string }
): Promise<PublishResult> {
  requirePublicUrl(input.imageUrl);
  const container = await igPost<{ id: string }>(`/${igUserId}/media`, accessToken, {
    image_url: input.imageUrl,
    caption: input.caption,
  });
  await waitForContainer(container.id, accessToken);
  return publishContainer(igUserId, accessToken, container.id);
}

/**
 * Publica un carrusel: un contenedor por imagen (en paralelo,
 * `is_carousel_item=true`) → contenedor CAROUSEL con `children` → publicar.
 * `imageUrls` ya viene validado (2..10, públicas) por lib/publish/carousel-media.
 */
export async function publishCarouselToInstagram(
  igUserId: string,
  accessToken: string,
  input: { imageUrls: string[]; caption: string }
): Promise<PublishResult> {
  input.imageUrls.forEach(requirePublicUrl);
  const children = await Promise.all(
    input.imageUrls.map((url) => igPost<{ id: string }>(`/${igUserId}/media`, accessToken, { image_url: url, is_carousel_item: "true" }))
  );
  await Promise.all(children.map((c) => waitForContainer(c.id, accessToken)));
  const carousel = await igPost<{ id: string }>(`/${igUserId}/media`, accessToken, {
    media_type: "CAROUSEL",
    children: children.map((c) => c.id).join(","),
    caption: input.caption,
  });
  await waitForContainer(carousel.id, accessToken);
  return publishContainer(igUserId, accessToken, carousel.id);
}
