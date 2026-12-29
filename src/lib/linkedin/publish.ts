// ─────────────────────────────────────────────────────────────
// Publicación en una página de empresa de LinkedIn (Posts API versionada).
// Flujo con imagen: initializeUpload → PUT del binario → crear el post.
// Carrusel: mismo flujo con la Documents API (un PDF con una página por
// slide); LinkedIn lo muestra como carrusel deslizable.
// ─────────────────────────────────────────────────────────────
import { liPostJson } from "./client";

export type PublishResult = {
  mediaId: string;
  platform: "linkedin";
  permalink?: string;
};

type InitUpload = {
  value?: { uploadUrl?: string; image?: string; document?: string };
};

type PostContent = { media: { id: string; title?: string } };

/** Sube un binario a la uploadUrl que devolvió initializeUpload. */
async function putUpload(uploadUrl: string, accessToken: string, bytes: Uint8Array, contentType: string, what: string) {
  const put = await fetch(uploadUrl, {
    method: "PUT",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": contentType },
    body: bytes,
    cache: "no-store",
  });
  if (!put.ok) throw new Error(`Falló la subida de ${what} a LinkedIn (HTTP ${put.status})`);
}

/** Crea el post de la organización con el media ya subido. Devuelve el URN del post. */
async function createPost(orgUrn: string, accessToken: string, caption: string, content: PostContent): Promise<PublishResult> {
  const post = await liPostJson<Record<string, unknown>>("/rest/posts", accessToken, {
    author: orgUrn,
    commentary: caption,
    visibility: "PUBLIC",
    distribution: {
      feedDistribution: "MAIN_FEED",
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    content,
    lifecycleState: "PUBLISHED",
    isReshareDisabledByAuthor: false,
  });
  const postUrn = post.restliId || "";
  const permalink = postUrn ? `https://www.linkedin.com/feed/update/${encodeURIComponent(postUrn)}` : undefined;
  return { mediaId: postUrn, platform: "linkedin", permalink };
}

/**
 * Publica un post con imagen en la página de empresa (orgUrn = urn:li:organization:{id}).
 * El token es el del usuario que administra la org (w_organization_social).
 */
export async function publishToLinkedIn(
  orgUrn: string,
  accessToken: string,
  input: { imageUrl: string; caption: string }
): Promise<PublishResult> {
  if (!input.imageUrl?.startsWith("http")) {
    throw new Error("LinkedIn requiere una URL pública de imagen para publicar");
  }

  // 1. Inicializar la subida de la imagen (owner = la organización).
  const init = await liPostJson<InitUpload>("/rest/images?action=initializeUpload", accessToken, {
    initializeUploadRequest: { owner: orgUrn },
  });
  const uploadUrl = init.data.value?.uploadUrl;
  const imageUrn = init.data.value?.image;
  if (!uploadUrl || !imageUrn) {
    throw new Error("LinkedIn no devolvió la URL de subida de imagen");
  }

  // 2. Descargar el binario de la imagen y subirlo a la uploadUrl.
  const imgRes = await fetch(input.imageUrl, { cache: "no-store" });
  if (!imgRes.ok) throw new Error("No se pudo descargar la imagen para subir a LinkedIn");
  const bytes = new Uint8Array(await imgRes.arrayBuffer());
  await putUpload(uploadUrl, accessToken, bytes, imgRes.headers.get("content-type") || "image/jpeg", "la imagen");

  // 3. Crear el post con la imagen ya subida.
  return createPost(orgUrn, accessToken, input.caption, { media: { id: imageUrn } });
}

/**
 * Publica un carrusel como documento PDF (Documents API): initializeUpload →
 * PUT del PDF → post con `content.media.id = urn:li:document:…`.
 * El PDF lo arma `lib/publish/carousel-pdf.ts` (una página por slide).
 */
export async function publishDocumentToLinkedIn(
  orgUrn: string,
  accessToken: string,
  input: { pdf: Uint8Array; title: string; caption: string }
): Promise<PublishResult> {
  const init = await liPostJson<InitUpload>("/rest/documents?action=initializeUpload", accessToken, {
    initializeUploadRequest: { owner: orgUrn },
  });
  const uploadUrl = init.data.value?.uploadUrl;
  const documentUrn = init.data.value?.document;
  if (!uploadUrl || !documentUrn) {
    throw new Error("LinkedIn no devolvió la URL de subida del documento");
  }
  await putUpload(uploadUrl, accessToken, input.pdf, "application/pdf", "el PDF del carrusel");
  return createPost(orgUrn, accessToken, input.caption, { media: { id: documentUrn, title: input.title } });
}
