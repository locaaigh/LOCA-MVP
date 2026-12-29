// ─────────────────────────────────────────────────────────────
// Carrusel → PDF (una página por slide, al tamaño de la imagen). Es lo que
// LinkedIn muestra como carrusel deslizable (Documents API); las imágenes
// múltiples en LinkedIn salen como collage, no como carrusel.
// ─────────────────────────────────────────────────────────────
import { PDFDocument } from "pdf-lib";

function isPng(bytes: Uint8Array): boolean {
  return bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
}
function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/** Arma el PDF a partir de los bytes de cada slide (JPEG o PNG), en orden. */
export async function buildCarouselPdf(images: Uint8Array[], opts?: { title?: string }): Promise<Uint8Array> {
  if (images.length < 1) throw new Error("No hay slides para armar el PDF del carrusel");
  const pdf = await PDFDocument.create();
  if (opts?.title) pdf.setTitle(opts.title);
  pdf.setProducer("LOCA");
  for (let i = 0; i < images.length; i++) {
    const bytes = images[i];
    const img = isPng(bytes) ? await pdf.embedPng(bytes) : isJpeg(bytes) ? await pdf.embedJpg(bytes) : null;
    if (!img) throw new Error(`La slide ${i + 1} no es JPEG ni PNG; no se puede armar el PDF del carrusel`);
    const page = pdf.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
  }
  return pdf.save();
}

/** Descarga las slides (en paralelo) y arma el PDF. */
export async function buildCarouselPdfFromUrls(urls: string[], opts?: { title?: string }): Promise<Uint8Array> {
  const images = await Promise.all(
    urls.map(async (url, i) => {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(`No se pudo descargar la slide ${i + 1} del carrusel (HTTP ${res.status})`);
      return new Uint8Array(await res.arrayBuffer());
    })
  );
  return buildCarouselPdf(images, opts);
}
