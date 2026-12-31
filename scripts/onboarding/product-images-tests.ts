// ─────────────────────────────────────────────────────────────
// Fotos reales de producto desde la web (website-catalog.ts).
// Fixture: HTML tipo Tiendanube (JSON-LD Product + <img> lazy con alt).
//
//   npx tsx scripts/onboarding/product-images-tests.ts
// ─────────────────────────────────────────────────────────────
import assert from "node:assert/strict";
import { emptyBusiness } from "../../src/lib/business-defaults";
import { applyAnalysisToBusiness } from "../../src/lib/onboarding/apply-analysis";
import { buildBasicAnalysis } from "../../src/lib/ai/website";
import {
  attachProductImages,
  catalogHints,
  extractCatalog,
  imageVariantKey,
  matchProductImages,
  mergeCatalog,
  nameScore,
} from "../../src/lib/ai/website-catalog";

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

const CDN = "//cdn.example.com/stores/001/products";
const HOME = `
<html><head>
<script type="application/ld+json">{"@context":"https://schema.org/","@type":"WebPage","name":"Inicio"}</script>
<script type="application/ld+json">{"@context":"https://schema.org/","@type":"Product","name":"Torta Juana",
 "image":"https:${CDN}/juana1-abc-480-0.webp","description":"La tradicional","offers":{"@type":"Offer","price":"115000","priceCurrency":"ARS"}}</script>
<script type="application/ld+json">{"@graph":[{"@type":"Product","name":"Rogel","image":["https:${CDN}/rogel1-def-480-0.webp"],"offers":[{"price":99000}]}]}</script>
<script type="application/ld+json">esto no es json</script>
</head><body>
<img src="https://www.facebook.com/tr?id=1&ev=PageView" width="1" height="1"/>
<img src="${CDN}/../themes/logo-123-320-0.webp" alt="Mi Tienda" class="logo-img"/>
<img alt="Torta Juana - comprar online" src="${CDN}/../themes/empty-placeholder.png" data-srcset="${CDN}/juana1-abc-240-0.webp 240w, ${CDN}/juana1-abc-1024-1024.webp 1024w"/>
<img alt="Torta Juana - comprar online" src="${CDN}/juana1-abc-50-0.webp" class="blur-up"/>
<img alt="Torta Juana - comprar online" data-srcset="${CDN}/juana4-ghi-480-0.webp 480w, ${CDN}/juana4-ghi-1024-1024.webp 1024w"/>
<img alt="Marquisse - comprar online" data-src="${CDN}/marquisse1-jkl-640-0.webp"/>
<img alt="Mousse de Chocolate - comprar online" data-src="${CDN}/moussechocolate1-mno-640-0.webp"/>
<img alt="Cheesecake de Frutos rojos Congelado" data-src="${CDN}/cheesecakefrutosrojos1-pqr-640-0.webp"/>
<img alt="" data-src="${CDN}/havanette2-stu-640-0.webp"/>
<img alt="Envío a todo el país en 24 horas con nuestro servicio premium de logística" data-src="${CDN}/../themes/slide-1-1024-1024.webp"/>
<img src="${CDN}/icono-whatsapp.svg" alt="WhatsApp"/>
</body></html>`;

const BASE = "https://www.mitienda.com.ar/";
const catalog = extractCatalog(HOME, BASE);

test("JSON-LD Product: nombre, imagen absoluta, precio; ignora WebPage y JSON roto", () => {
  assert.deepEqual(
    catalog.products.map((p) => p.name),
    ["Torta Juana", "Rogel"]
  );
  assert.equal(catalog.products[0].images[0], `https:${CDN}/juana1-abc-480-0.webp`);
  assert.equal(catalog.products[0].price, 115000);
  assert.equal(catalog.products[0].currency, "ARS");
  assert.equal(catalog.products[1].price, 99000);
});

test("<img>: lazy-load (data-srcset mayor), sin pixel/logo/placeholder/svg, una entrada por imagen real", () => {
  const urls = catalog.images.map((i) => i.url);
  assert.ok(urls.every((u) => u.startsWith("https://cdn.example.com/")), "URLs absolutas");
  assert.ok(!urls.some((u) => /facebook|logo|placeholder|\.svg/.test(u)), "sin basura");
  // juana1 aparece 3 veces (srcset, blur-up 50px, srcset) → una sola, la de 1024.
  const juana1 = urls.filter((u) => u.includes("juana1"));
  assert.deepEqual(juana1, [`https:${CDN}/juana1-abc-1024-1024.webp`]);
  assert.ok(urls.some((u) => u.includes("juana4-ghi-1024-1024")), "segunda vista");
  assert.ok(urls.some((u) => u.includes("havanette2")), "imagen sin alt se conserva (sirve por nombre de archivo)");
});

test("imageVariantKey: mismas fotos en distinto tamaño comparten clave", () => {
  assert.equal(imageVariantKey("https://x/a/juana1-abc-480-0.webp?v=1"), imageVariantKey("https://x/a/juana1-abc-1024-1024.webp"));
  assert.equal(imageVariantKey("https://cdn.shopify.com/s/files/p/remera_480x.jpg"), imageVariantKey("https://cdn.shopify.com/s/files/p/remera_1024x1024.jpg"));
  assert.equal(imageVariantKey("https://w.com/wp-content/uploads/foto-300x300.jpg"), "https://w.com/wp-content/uploads/foto.jpg");
  assert.notEqual(imageVariantKey("https://x/a/juana1-abc-480-0.webp"), imageVariantKey("https://x/a/juana4-ghi-480-0.webp"));
});

test("nameScore: exacto, con ruido de SEO, tolerante a un typo, y no confunde productos distintos", () => {
  assert.equal(nameScore("Torta Juana", "Torta Juana - comprar online"), 1);
  assert.ok(nameScore("Marquise", "Marquisse - comprar online") >= 0.65, "typo");
  assert.ok(nameScore("Cheesecake de frutos rojos", "Cheesecake de Frutos rojos Congelado") >= 0.65, "sufijo extra");
  assert.ok(nameScore("Torta de chocolate", "Mousse de Chocolate") < 0.65, "distintos");
  assert.ok(nameScore("Torta", "Torta de chocolate con frutos rojos") < 0.65, "genérico");
});

test("matchProductImages: JSON-LD + galería por alt, máx. 3, sin repetir entre productos, typo y archivo", () => {
  const names = ["Torta Juana", "Rogel", "Marquise", "Havanette", "Torta de chocolate", "Café", ""];
  const m = matchProductImages(names, catalog);
  // Torta Juana: la del JSON-LD (subida a 1024 porque la galería la conoce) + juana4.
  assert.deepEqual(m[0], [`https:${CDN}/juana1-abc-1024-1024.webp`, `https:${CDN}/juana4-ghi-1024-1024.webp`]);
  assert.deepEqual(m[1], [`https:${CDN}/rogel1-def-480-0.webp`]);
  assert.deepEqual(m[2], [`https:${CDN}/marquisse1-jkl-640-0.webp`], "typo Marquise/Marquisse");
  assert.deepEqual(m[3], [`https:${CDN}/havanette2-stu-640-0.webp`], "por nombre de archivo (sin alt)");
  assert.deepEqual(m[4], [], "no roba la foto del mousse de chocolate");
  assert.deepEqual(m[5], []);
  assert.deepEqual(m[6], []);
});

test("catalogHints: nombres del JSON-LD primero, alts cortos limpios, sin frases de slider ni repetidos", () => {
  const hints = catalogHints(catalog);
  assert.deepEqual(hints.slice(0, 2), ["Torta Juana", "Rogel"]);
  assert.ok(hints.includes("Marquisse"));
  assert.ok(hints.includes("Mousse de Chocolate"));
  assert.ok(!hints.some((h) => /envío a todo/i.test(h)), "frase de slider excluida");
  assert.equal(hints.filter((h) => h === "Torta Juana").length, 1);
});

test("mergeCatalog: home + páginas internas sin duplicar", () => {
  const merged = mergeCatalog(catalog, extractCatalog(HOME, BASE));
  assert.equal(merged.products.length, catalog.products.length);
  assert.equal(merged.images.length, catalog.images.length);
});

test("attachProductImages + applyAnalysisToBusiness: las fotos llegan como ProductService.photos", () => {
  const raw = { url: BASE, reachable: true, catalog } as unknown as Parameters<typeof buildBasicAnalysis>[0];
  const analysis = buildBasicAnalysis({ ...emptyRaw(), ...raw }, BASE);
  analysis.foundFields.productsServices = [
    { name: "Torta Juana", type: "producto", shouldReview: true },
    { name: "Café", type: "producto" },
    { name: "Catering", type: "servicio" },
  ];
  attachProductImages(analysis, raw.catalog);
  assert.equal(analysis.foundFields.productsServices[0].imageUrls?.length, 2);
  assert.equal(analysis.foundFields.productsServices[1].imageUrls, undefined);
  assert.equal(analysis.summary.productPhotosAttached, 1);

  const b = applyAnalysisToBusiness(emptyBusiness("anon"), analysis);
  const juana = b.productsServices.find((p) => p.name === "Torta Juana")!;
  assert.equal(juana.photos?.length, 2);
  assert.equal(juana.photos?.[0].kind, "product");
  assert.equal(juana.photos?.[0].label, "Torta Juana");
  assert.equal(juana.photos?.[1].label, "Torta Juana (vista 2)");
  assert.equal(juana.photos?.[0].url, `https:${CDN}/juana1-abc-1024-1024.webp`);
  assert.equal(juana.photos?.[0].dataUrl, undefined, "URL, no base64");
  const cafe = b.productsServices.find((p) => p.name === "Café")!;
  assert.ok(!cafe.photos?.length, "sin foto → sin photos");
});

test("attachProductImages: sin catálogo o sin productos no toca nada", () => {
  const a = buildBasicAnalysis(emptyRaw(), BASE);
  const before = JSON.stringify(a);
  attachProductImages(a, undefined);
  attachProductImages(a, { products: [], images: [] });
  assert.equal(JSON.stringify(a), before);
});

function emptyRaw(): Parameters<typeof buildBasicAnalysis>[0] {
  return {
    url: BASE, pagesRead: [BASE], title: "", metaDescription: "", ogTitle: "", ogDescription: "", ogSiteName: "", ogImage: "", favicon: "",
    headings: [], paragraphs: [], buttons: [], navTexts: [], internalLinks: [], externalLinks: [], socialLinks: [], emails: [], phones: [],
    whatsapp: "", images: [], catalog: { products: [], images: [] }, logoCandidates: [], cssColors: [], priorityColors: [], colorCounts: {},
    bgCounts: {}, bodyBg: [], logoColors: [], fontFamilies: [], googleFonts: [], text: "",
    signals: { hasEcommerce: false, hasWhatsappSales: false, hasReservations: false, hasPhysicalStore: false, hasContactForm: false },
    reachable: true,
  };
}

console.log(`\n${passed} tests OK${process.exitCode ? " (con fallos)" : ""}`);
