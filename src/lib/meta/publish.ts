// ─────────────────────────────────────────────────────────────
// Publicación en Instagram (contenedor + media_publish) y en el
// feed de una página de Facebook, con el Page access token.
// Carruseles: Instagram = contenedores hijo (is_carousel_item) + contenedor
// CAROUSEL; Facebook = fotos sin publicar (published=false) + post del feed
// con attached_media.
// ─────────────────────────────────────────────────────────────
import { graphGet, graphPost } from "./graph";

export type PublishResult = {
  /** ID del post/media creado en Meta */
  mediaId: string;
  platform: "instagram" | "facebook";
  /** Permalink público del post (para "ver contenido"). Best-effort. */
  permalink?: string;
};

const CONTAINER_POLL_MS = 1500;
const CONTAINER_MAX_TRIES = 10;

function requirePublicUrl(url: string, red = "Instagram") {
  if (!url.startsWith("http")) {
    throw new Error(`${red} requiere una URL pública de imagen (no data URL)`);
  }
}

/** Espera a que un contenedor de IG termine de procesarse (FINISHED). */
async function waitForContainer(containerId: string, pageAccessToken: string) {
  for (let i = 0; i < CONTAINER_MAX_TRIES; i++) {
    const status = await graphGet<{ status_code?: string }>(`/${containerId}`, pageAccessToken, { fields: "status_code" });
    if (status.status_code === "FINISHED") return;
    if (status.status_code === "ERROR") {
      throw new Error("Instagram no pudo procesar la imagen (contenedor en error)");
    }
    await new Promise((r) => setTimeout(r, CONTAINER_POLL_MS));
  }
}

/** media_publish + permalink best-effort. */
async function publishContainer(igUserId: string, pageAccessToken: string, containerId: string): Promise<PublishResult> {
  const published = await graphPost<{ id: string }>(`/${igUserId}/media_publish`, pageAccessToken, { creation_id: containerId });
  let permalink: string | undefined;
  try {
    const info = await graphGet<{ permalink?: string }>(`/${published.id}`, pageAccessToken, { fields: "permalink" });
    permalink = info.permalink;
  } catch {
    /* noop */
  }
  return { mediaId: published.id, platform: "instagram", permalink };
}

/**
 * Publica una imagen en el feed de Instagram (cuenta Business).
 * Flujo de dos pasos: crear contenedor → esperar procesamiento → publicar.
 * La imagen debe ser una URL pública (JPEG); IG no acepta data URLs.
 */
export async function publishToInstagram(
  igUserId: string,
  pageAccessToken: string,
  input: { imageUrl: string; caption: string }
): Promise<PublishResult> {
  requirePublicUrl(input.imageUrl);
  const container = await graphPost<{ id: string }>(`/${igUserId}/media`, pageAccessToken, {
    image_url: input.imageUrl,
    caption: input.caption,
  });
  await waitForContainer(container.id, pageAccessToken);
  return publishContainer(igUserId, pageAccessToken, container.id);
}

/**
 * Publica un carrusel en Instagram: un contenedor por imagen (en paralelo,
 * `is_carousel_item=true`) → contenedor CAROUSEL con `children` → publicar.
 * `imageUrls` ya viene validado (2..10, públicas) por lib/publish/carousel-media.
 */
export async function publishCarouselToInstagram(
  igUserId: string,
  pageAccessToken: string,
  input: { imageUrls: string[]; caption: string }
): Promise<PublishResult> {
  input.imageUrls.forEach((u) => requirePublicUrl(u));
  const children = await Promise.all(
    input.imageUrls.map((url) =>
      graphPost<{ id: string }>(`/${igUserId}/media`, pageAccessToken, { image_url: url, is_carousel_item: "true" })
    )
  );
  await Promise.all(children.map((c) => waitForContainer(c.id, pageAccessToken)));
  const carousel = await graphPost<{ id: string }>(`/${igUserId}/media`, pageAccessToken, {
    media_type: "CAROUSEL",
    children: children.map((c) => c.id).join(","),
    caption: input.caption,
  });
  await waitForContainer(carousel.id, pageAccessToken);
  return publishContainer(igUserId, pageAccessToken, carousel.id);
}

/**
 * Publica en el feed de una página de Facebook.
 * Con imagen usa /photos (crea el post con foto); sin imagen, /feed.
 */
export async function publishToFacebook(
  pageId: string,
  pageAccessToken: string,
  input: { message: string; imageUrl?: string }
): Promise<PublishResult> {
  if (input.imageUrl?.startsWith("http")) {
    const res = await graphPost<{ post_id?: string; id: string }>(
      `/${pageId}/photos`,
      pageAccessToken,
      { url: input.imageUrl, message: input.message }
    );
    const postId = res.post_id || res.id;
    return { mediaId: postId, platform: "facebook", permalink: await fbPermalink(postId, pageAccessToken) };
  }
  const res = await graphPost<{ id: string }>(`/${pageId}/feed`, pageAccessToken, {
    message: input.message,
  });
  return { mediaId: res.id, platform: "facebook", permalink: await fbPermalink(res.id, pageAccessToken) };
}

/**
 * Publica un carrusel (post multi-foto) en una página de Facebook: sube cada
 * foto con `published=false` (en paralelo) y crea un post del feed con
 * `attached_media[i]={"media_fbid":…}`.
 */
export async function publishCarouselToFacebook(
  pageId: string,
  pageAccessToken: string,
  input: { message: string; imageUrls: string[] }
): Promise<PublishResult> {
  input.imageUrls.forEach((u) => requirePublicUrl(u, "Facebook"));
  const photos = await Promise.all(
    input.imageUrls.map((url) =>
      graphPost<{ id: string }>(`/${pageId}/photos`, pageAccessToken, { url, published: "false" })
    )
  );
  const params: Record<string, string> = { message: input.message };
  photos.forEach((p, i) => {
    params[`attached_media[${i}]`] = JSON.stringify({ media_fbid: p.id });
  });
  const res = await graphPost<{ id: string }>(`/${pageId}/feed`, pageAccessToken, params);
  return { mediaId: res.id, platform: "facebook", permalink: await fbPermalink(res.id, pageAccessToken) };
}

// Permalink de un post de página de Facebook (best-effort).
async function fbPermalink(postId: string, token: string): Promise<string | undefined> {
  try {
    const info = await graphGet<{ permalink_url?: string }>(`/${postId}`, token, { fields: "permalink_url" });
    if (info.permalink_url) {
      return info.permalink_url.startsWith("http") ? info.permalink_url : `https://www.facebook.com${info.permalink_url}`;
    }
  } catch {
    /* noop */
  }
  return `https://www.facebook.com/${postId}`;
}
