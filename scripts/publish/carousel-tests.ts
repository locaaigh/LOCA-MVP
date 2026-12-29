// Pruebas unitarias (sin red) de la publicación de carruseles.
// Correr: npm run test:carousel-publish
import assert from "node:assert/strict";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { carouselImageUrls, isCarousel } from "../../src/lib/publish/carousel-media";
import { buildCarouselPdf } from "../../src/lib/publish/carousel-pdf";
import { CAROUSEL_LIMITS } from "../../src/lib/ai/carousel-settings";
import type { CarouselSlide, ContentItem } from "../../src/lib/types";

let passed = 0;
function test(name: string, fn: () => void | Promise<void>): Promise<void> {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed++;
      console.log(`✓ ${name}`);
    })
    .catch((e) => {
      console.error(`✗ ${name}\n   ${e instanceof Error ? e.message : e}`);
      process.exitCode = 1;
    });
}

function slide(order: number, over: Partial<CarouselSlide> = {}): CarouselSlide {
  return {
    id: `s${order}`,
    order,
    visualConcept: "x",
    imagePrompt: "x",
    imageStatus: "generada",
    imageUrl: `https://cdn.example/slide-${order}.jpg`,
    ...over,
  };
}
function carousel(slides: CarouselSlide[]): ContentItem {
  return { id: "c1", format: "carrusel", title: "Seis pasos", carouselSlides: slides } as unknown as ContentItem;
}

(async () => {
  await test("isCarousel por formato", () => {
    assert.equal(isCarousel({ format: "carrusel" }), true);
    assert.equal(isCarousel({ format: "post_estatico" }), false);
  });

  await test("carouselImageUrls devuelve las URLs ordenadas por order", () => {
    const urls = carouselImageUrls(carousel([slide(2), slide(0), slide(1)]), "Instagram");
    assert.deepEqual(urls, ["https://cdn.example/slide-0.jpg", "https://cdn.example/slide-1.jpg", "https://cdn.example/slide-2.jpg"]);
  });

  await test("carouselImageUrls admite hasta el máximo (10)", () => {
    const ten = Array.from({ length: CAROUSEL_LIMITS.max }, (_, i) => slide(i));
    assert.equal(carouselImageUrls(carousel(ten), "Instagram").length, 10);
    const eleven = [...ten, slide(10)];
    assert.throws(() => carouselImageUrls(carousel(eleven), "Instagram"), /admite hasta 10/);
  });

  await test("carouselImageUrls rechaza menos de 2 slides", () => {
    assert.throws(() => carouselImageUrls(carousel([slide(0)]), "Facebook"), /al menos 2 slides/);
    assert.throws(() => carouselImageUrls(carousel([]), "Facebook"), /al menos 2 slides/);
  });

  await test("carouselImageUrls corta si una slide no tiene imagen (y dice cuál)", () => {
    const c = carousel([slide(0), slide(1, { imageStatus: "error", imageUrl: undefined, imageError: "Error 504" }), slide(2)]);
    assert.throws(() => carouselImageUrls(c, "LinkedIn"), /1 slide sin imagen \(2\)/);
    const c2 = carousel([slide(0), slide(1, { imageStatus: "generando" }), slide(2, { imageUrl: "data:image/jpeg;base64,xx" })]);
    assert.throws(() => carouselImageUrls(c2, "LinkedIn"), /2 slides sin imagen \(2, 3\)/);
  });

  await test("buildCarouselPdf: una página por slide, al tamaño de la imagen (JPEG y PNG)", async () => {
    const jpg = await sharp({ create: { width: 108, height: 135, channels: 3, background: "#123456" } }).jpeg().toBuffer();
    const png = await sharp({ create: { width: 108, height: 135, channels: 4, background: "#654321" } }).png().toBuffer();
    const bytes = await buildCarouselPdf([new Uint8Array(jpg), new Uint8Array(png), new Uint8Array(jpg)], { title: "Seis pasos" });
    assert.equal(bytes[0], 0x25); // %PDF
    const doc = await PDFDocument.load(bytes);
    assert.equal(doc.getPageCount(), 3);
    assert.deepEqual(doc.getPage(0).getSize(), { width: 108, height: 135 });
    assert.equal(doc.getTitle(), "Seis pasos");
  });

  await test("buildCarouselPdf rechaza bytes que no son imagen", async () => {
    await assert.rejects(buildCarouselPdf([new Uint8Array([1, 2, 3, 4, 5])]), /no es JPEG ni PNG/);
  });

  console.log(`\n${passed} pruebas OK`);
})();
