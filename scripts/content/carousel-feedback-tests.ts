// Pruebas unitarias (sin red) del feedback visual de carruseles.
// Correr: npm run test:carousel-feedback
import assert from "node:assert/strict";
import { carouselChanges, planCarouselFeedback, slideChangeUsed } from "../../src/lib/carousel-feedback";
import type { CarouselSlide, ContentItem } from "../../src/lib/types";

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (e) {
    console.error(`✗ ${name}\n   ${e instanceof Error ? e.message : e}`);
    process.exitCode = 1;
  }
}

const NOW = "2026-12-29T15:00:00.000Z";
function slide(order: number, over: Partial<CarouselSlide> = {}): CarouselSlide {
  return {
    id: `s${order}`,
    order,
    visualConcept: `concept ${order}`,
    imagePrompt: `prompt ${order}`,
    imageStatus: "generada",
    imageUrl: `https://cdn/x-${order}.jpg`,
    overlay: { treatment: "bold_oversized", zone: "center", headline: `Titular ${order}`, subheadline: `Bajada ${order}`, cta: order === 2 ? "Completá el formulario" : undefined },
    ...over,
  };
}
function carousel(slides: CarouselSlide[], over: Partial<ContentItem> = {}): ContentItem {
  return { id: "c1", format: "carrusel", status: "pending_review", visualConcept: "piece concept", imageUrl: "https://cdn/x-0.jpg", imageStatus: "generada", carouselSlides: slides, ...over } as unknown as ContentItem;
}

test("carouselChanges: sin camino elegido ambos disponibles; con slides usadas, solo por slide; con general, ninguno", () => {
  assert.deepEqual(carouselChanges(carousel([slide(0), slide(1), slide(2)])), { used: 0, total: 3, mode: undefined, canAll: true, canSlides: true });
  assert.deepEqual(carouselChanges(carousel([slide(0), slide(1, { visualChangeCount: 1 }), slide(2)])), { used: 1, total: 3, mode: "slides", canAll: false, canSlides: true });
  const all = carousel([slide(0, { visualChangeCount: 1 }), slide(1, { visualChangeCount: 1 })], { carouselFeedbackMode: "all" });
  assert.deepEqual(carouselChanges(all), { used: 2, total: 2, mode: "all", canAll: false, canSlides: false });
  assert.equal(slideChangeUsed(slide(0)), false);
  assert.equal(slideChangeUsed(slide(0, { visualChangeCount: 1 })), true);
});

test("feedback general (camino a): un prompt regenera TODAS las slides con su PROPIO concepto y agota el cambio", () => {
  const plan = planCarouselFeedback(carousel([slide(0), slide(1), slide(2)]), { scope: "all", tags: ["Colores incorrectos"], custom: "más azul", now: NOW });
  assert.equal(plan.error, undefined);
  assert.equal(plan.consumesChange, true);
  assert.deepEqual(plan.targets.map((t) => t.slideId), ["s0", "s1", "s2"]);
  assert.match(plan.targets[1].concept!, /^concept 1\. Adjust the visual concept: .*más azul\.$/);
  assert.notEqual(plan.targets[0].concept, plan.targets[1].concept);
  const slides = plan.content.carouselSlides!;
  assert.ok(slides.every((s) => s.visualChangeCount === 1 && s.imageStatus === "generando" && s.imageUrl === undefined));
  assert.equal(plan.content.visualChangeCount, 3);
  assert.equal(plan.content.carouselFeedbackMode, "all");
  assert.equal(plan.content.status, "needs_changes");
  assert.equal(plan.content.imageUrl, undefined); // portada en regeneración → sin imagen vieja
  assert.equal(plan.content.imageStatus, "generando");
});

test("caminos excluyentes: con slides ya cambiadas el general se bloquea; con el general usado no hay cambios por slide", () => {
  const porSlide = carousel([slide(0, { visualChangeCount: 1 }), slide(1), slide(2)]);
  assert.match(planCarouselFeedback(porSlide, { scope: "all", tags: ["Baja calidad"], now: NOW }).error!, /slides una por una/);
  assert.equal(planCarouselFeedback(porSlide, { scope: { slideId: "s1" }, tags: ["Baja calidad"], now: NOW }).error, undefined);
  const general = carousel([slide(0, { visualChangeCount: 1 }), slide(1, { visualChangeCount: 1 })], { carouselFeedbackMode: "all" });
  assert.match(planCarouselFeedback(general, { scope: "all", tags: ["Baja calidad"], now: NOW }).error!, /todo el carrusel/);
  assert.match(planCarouselFeedback(general, { scope: { slideId: "s1" }, tags: ["Baja calidad"], now: NOW }).error!, /no quedan cambios por slide/);
  // el texto sigue libre después del general
  const txt = planCarouselFeedback(general, { scope: { slideId: "s1" }, tags: [], text: { headline: "Otro titular", subheadline: "Bajada 1", cta: "" }, now: NOW });
  assert.equal(txt.error, undefined);
  assert.equal(txt.consumesChange, false);
  assert.match(planCarouselFeedback(porSlide, { scope: "all", tags: [], now: NOW }).error!, /Elegí qué cambiar/);
});

test("feedback a UNA slide: solo esa se regenera y consume solo su cambio (la pieza suma 1)", () => {
  const plan = planCarouselFeedback(carousel([slide(0), slide(1), slide(2)]), { scope: { slideId: "s1" }, tags: ["Producto equivocado"], now: NOW });
  assert.deepEqual(plan.targets.map((t) => t.slideId), ["s1"]);
  assert.match(plan.targets[0].concept!, /^concept 1\. Adjust/);
  const slides = plan.content.carouselSlides!;
  assert.equal(slides[0].imageStatus, "generada");
  assert.equal(slides[1].imageStatus, "generando");
  assert.equal(slides[1].visualChangeCount, 1);
  assert.equal(slides[2].visualChangeCount, undefined);
  assert.equal(plan.content.visualChangeCount, 1);
  assert.equal(plan.content.carouselFeedbackMode, "slides");
  assert.equal(plan.content.imageUrl, "https://cdn/x-0.jpg"); // la portada no se toca
  assert.equal(plan.content.imageStatus, "generada");
});

test("feedback a una slide que ya usó su cambio → error (6 slides = 6 cambios, uno por cada una)", () => {
  const six = Array.from({ length: 6 }, (_, i) => slide(i, { visualChangeCount: i === 3 ? 1 : 0 }));
  assert.match(planCarouselFeedback(carousel(six), { scope: { slideId: "s3" }, tags: ["Baja calidad"], now: NOW }).error!, /slide 4/);
  for (const i of [0, 1, 2, 4, 5]) {
    assert.equal(planCarouselFeedback(carousel(six), { scope: { slideId: `s${i}` }, tags: ["Baja calidad"], now: NOW }).error, undefined);
  }
});

test("corregir el texto de una slide NO consume el cambio y recompone solo esa slide sin concepto ajustado", () => {
  const plan = planCarouselFeedback(carousel([slide(0), slide(1), slide(2)]), {
    scope: { slideId: "s2" },
    tags: [],
    text: { headline: "Titular 2", subheadline: "Bajada 2", cta: "Agendá una reunión y expandite" },
    now: NOW,
  });
  assert.equal(plan.error, undefined);
  assert.equal(plan.consumesChange, false);
  assert.deepEqual(plan.editedTextFields, ["cta"]);
  assert.deepEqual(plan.targets, [{ slideId: "s2", concept: undefined }]);
  const s2 = plan.content.carouselSlides![2];
  assert.equal(s2.overlay?.cta, "Agendá una reunión y expandite");
  assert.equal(s2.visualChangeCount, undefined);
  assert.equal(s2.imageStatus, "generando");
  assert.deepEqual(plan.content.manuallyEditedFields, ["slide3.cta"]);
  assert.equal(plan.content.visualChangeCount, 0);
});

test("texto + feedback en la misma slide: consume el cambio y aplica el texto", () => {
  const plan = planCarouselFeedback(carousel([slide(0), slide(1)]), {
    scope: { slideId: "s0" },
    tags: ["Quiero algo más simple"],
    text: { headline: "Nuevo titular", subheadline: "", cta: "" },
    now: NOW,
  });
  assert.equal(plan.consumesChange, true);
  assert.deepEqual(plan.editedTextFields, ["headline", "subheadline"]);
  assert.equal(plan.content.carouselSlides![0].overlay?.headline, "Nuevo titular");
  assert.equal(plan.content.carouselSlides![0].overlay?.subheadline, undefined);
  assert.equal(plan.content.carouselSlides![0].visualChangeCount, 1);
});

test("sin feedback ni texto cambiado → error; slide inexistente → error", () => {
  const c = carousel([slide(0), slide(1)]);
  assert.match(planCarouselFeedback(c, { scope: { slideId: "s0" }, tags: [], text: { headline: "Titular 0", subheadline: "Bajada 0", cta: "" }, now: NOW }).error!, /corregí el texto/);
  assert.match(planCarouselFeedback(c, { scope: { slideId: "nope" }, tags: ["Baja calidad"], now: NOW }).error!, /no encontrada/);
});

console.log(`\n${passed} pruebas OK`);
