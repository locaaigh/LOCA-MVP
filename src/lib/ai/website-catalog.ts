// ─────────────────────────────────────────────────────────────
// Catálogo visual de una web: fotos reales de producto.
//
// Problema que resuelve: Eva extraía nombre/precio de los productos pero las
// fotos del sitio morían en `raw.images`. Sin fotos, el pipeline de imagen
// genera "una torta" genérica que no se parece a la torta real del negocio.
//
// Todo acá es determinístico y corre sobre el HTML que ya se descargó: no
// agrega llamadas a la IA ni requests de red (el tiempo de "entender la web"
// no cambia). Dos fuentes, en orden de confianza:
//   1. JSON-LD schema.org/Product (Tiendanube, Shopify, WooCommerce lo emiten):
//      nombre + imagen + descripción + precio, sin ambigüedad.
//   2. <img alt="..."> con lazy-load (src, data-src, srcset, data-srcset):
//      el alt suele ser el nombre del producto ("Torta Juana - comprar online").
// Después, `matchProductImages` asigna fotos a los productos que listó Eva
// por nombre normalizado, y `attachProductImages` las deja en el análisis
// para que el onboarding las convierta en ProductService.photos.
// ─────────────────────────────────────────────────────────────
import type { WebsiteAnalysis } from "@/lib/types";

export interface CatalogImage {
  url: string;
  /** alt del <img>, ya limpio de entidades HTML. */
  alt: string;
}

export interface CatalogProduct {
  name: string;
  images: string[];
  description?: string;
  price?: number;
  currency?: string;
}

export interface Catalog {
  products: CatalogProduct[];
  images: CatalogImage[];
}

/** Lo mínimo que necesita el matching del contenido crudo de la web. */
export type CatalogSource = Pick<Catalog, "products" | "images">;

export const MAX_PHOTOS_PER_PRODUCT = 3;
const MAX_CATALOG_PRODUCTS = 60;
const MAX_CATALOG_IMAGES = 120;

// ── Helpers HTML ─────────────────────────────────────────────

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function absolute(base: string, href: string): string {
  try {
    return new URL(href.trim(), base).href;
  } catch {
    return href.trim();
  }
}

function attr(tag: string, name: string): string {
  const m = tag.match(new RegExp(`\\s${name}=["']([^"']*)["']`, "i"));
  return m ? m[1] : "";
}

/** Mayor candidato de un srcset ("url 240w, url 480w" o "url 1x, url 2x"). */
function largestFromSrcset(srcset: string): string {
  let best = "";
  let bestW = -1;
  for (const part of srcset.split(",")) {
    const [u, d] = part.trim().split(/\s+/);
    if (!u) continue;
    const w = d ? parseFloat(d) * (d.endsWith("x") ? 1000 : 1) : 0;
    if (w > bestW) {
      bestW = w;
      best = u;
    }
  }
  return best;
}

// Imágenes que nunca son un producto: placeholders, pixels de tracking,
// logos, íconos, sprites, spinners, vectores.
const JUNK_URL = /(placeholder|pixel|tracking|\/tr\?|logo|icon|favicon|sprite|spinner|loading|badge|banner-cookie|\.svg(\?|$)|\.gif(\?|$)|^data:)/i;
const JUNK_ALT = /^(logo|icono?|icon|banner|slide|flecha|arrow|close|cerrar|menu|menú|carrito|cart|whatsapp|instagram|facebook)$/i;

function isJunkImage(url: string, alt: string, tag: string): boolean {
  if (!url || JUNK_URL.test(url)) return true;
  if (JUNK_ALT.test(alt.trim())) return true;
  if (/\blogo\b/i.test(attr(tag, "class"))) return true;
  const w = parseInt(attr(tag, "width"), 10);
  const h = parseInt(attr(tag, "height"), 10);
  if ((w > 0 && w < 40) || (h > 0 && h < 40)) return true;
  return false;
}

/**
 * Clave de "misma imagen en otro tamaño". Tiendanube: `...-480-0.webp`,
 * `...-1024-1024.webp`; Shopify: `..._480x.jpg`, `..._1024x1024.jpg`;
 * WooCommerce: `...-300x300.jpg`. Se descarta además la query string.
 */
export function imageVariantKey(url: string): string {
  const noQuery = url.split("?")[0];
  return noQuery
    .replace(/-\d{2,4}-\d{1,4}(\.\w+)$/, "$1") // tiendanube
    .replace(/[-_]\d{2,4}x\d{0,4}(\.\w+)$/, "$1") // shopify / woocommerce
    .replace(/[-_]\d{2,4}x(\.\w+)$/, "$1") // shopify "_480x.jpg"
    .replace(/[-_]\d{2,4}w(\.\w+)$/, "$1"); // "-800w.jpg"
}

/** Ancho aproximado que declara la URL (0 si no se puede saber). */
function urlWidthHint(url: string): number {
  const noQuery = url.split("?")[0];
  const m =
    noQuery.match(/-(\d{2,4})-\d{1,4}\.\w+$/) ||
    noQuery.match(/[-_](\d{2,4})x\d{0,4}\.\w+$/) ||
    noQuery.match(/[-_](\d{2,4})w\.\w+$/);
  return m ? parseInt(m[1], 10) : 0;
}

// ── Extracción ───────────────────────────────────────────────

function walkJsonLd(node: unknown, out: CatalogProduct[], baseUrl: string, depth = 0): void {
  if (!node || depth > 6) return;
  if (Array.isArray(node)) {
    for (const n of node) walkJsonLd(n, out, baseUrl, depth + 1);
    return;
  }
  if (typeof node !== "object") return;
  const o = node as Record<string, unknown>;
  const type = o["@type"];
  const types = Array.isArray(type) ? type.map(String) : type ? [String(type)] : [];
  if (types.includes("Product")) {
    const name = typeof o.name === "string" ? decodeEntities(o.name) : "";
    const images = imageList(o.image, baseUrl);
    if (name && images.length) {
      const offers = Array.isArray(o.offers) ? o.offers[0] : o.offers;
      const off = (offers && typeof offers === "object" ? offers : {}) as Record<string, unknown>;
      const priceRaw = off.price ?? off.lowPrice;
      const price = typeof priceRaw === "number" ? priceRaw : typeof priceRaw === "string" ? parseFloat(priceRaw) : NaN;
      out.push({
        name,
        images,
        description: typeof o.description === "string" ? decodeEntities(o.description).slice(0, 300) : undefined,
        price: Number.isFinite(price) ? price : undefined,
        currency: typeof off.priceCurrency === "string" ? off.priceCurrency : undefined,
      });
    }
  }
  // @graph, itemListElement, item, hasVariant, mainEntity…
  for (const key of ["@graph", "itemListElement", "item", "mainEntity", "hasVariant", "isRelatedTo"]) {
    if (key in o) walkJsonLd(o[key], out, baseUrl, depth + 1);
  }
}

function imageList(v: unknown, baseUrl: string): string[] {
  const list = Array.isArray(v) ? v : v ? [v] : [];
  const out: string[] = [];
  for (const it of list) {
    const u = typeof it === "string" ? it : it && typeof it === "object" ? String((it as Record<string, unknown>).url || (it as Record<string, unknown>).contentUrl || "") : "";
    if (u && !/^data:/i.test(u)) out.push(absolute(baseUrl, u));
    if (out.length >= MAX_PHOTOS_PER_PRODUCT) break;
  }
  return out;
}

/** Lee JSON-LD y <img> de una página. Puro: solo strings, sin red. */
export function extractCatalog(html: string, baseUrl: string): Catalog {
  const products: CatalogProduct[] = [];
  const ldRe = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = ldRe.exec(html)) !== null) {
    try {
      walkJsonLd(JSON.parse(m[1].trim()), products, baseUrl);
    } catch {
      /* JSON-LD roto: se ignora */
    }
    if (products.length >= MAX_CATALOG_PRODUCTS) break;
  }

  const images: CatalogImage[] = [];
  const imgRe = /<img\b[^>]*>/gi;
  let count = 0;
  while ((m = imgRe.exec(html)) !== null && count < 400) {
    count++;
    const tag = m[0];
    const srcset = attr(tag, "data-srcset") || attr(tag, "srcset");
    const rawUrl = (srcset && largestFromSrcset(srcset)) || attr(tag, "data-src") || attr(tag, "data-lazy-src") || attr(tag, "data-original") || attr(tag, "src");
    const alt = decodeEntities(attr(tag, "alt"));
    if (!rawUrl || isJunkImage(rawUrl, alt, tag)) continue;
    const url = absolute(baseUrl, rawUrl);
    if (!/^https?:\/\//.test(url)) continue;
    images.push({ url, alt });
    if (images.length >= MAX_CATALOG_IMAGES) break;
  }

  return { products: dedupeProducts(products), images: dedupeImages(images) };
}

function dedupeProducts(list: CatalogProduct[]): CatalogProduct[] {
  const seen = new Map<string, CatalogProduct>();
  for (const p of list) {
    const k = normalizeName(p.name);
    const prev = seen.get(k);
    if (!prev) seen.set(k, { ...p, images: [...p.images] });
    else for (const u of p.images) if (!prev.images.includes(u) && prev.images.length < MAX_PHOTOS_PER_PRODUCT) prev.images.push(u);
  }
  return Array.from(seen.values()).slice(0, MAX_CATALOG_PRODUCTS);
}

/** Una entrada por imagen real: entre variantes de tamaño gana la más grande. */
function dedupeImages(list: CatalogImage[]): CatalogImage[] {
  const byKey = new Map<string, CatalogImage>();
  for (const img of list) {
    const k = imageVariantKey(img.url);
    const prev = byKey.get(k);
    if (!prev) byKey.set(k, img);
    else {
      if (urlWidthHint(img.url) > urlWidthHint(prev.url)) prev.url = img.url;
      if (!prev.alt && img.alt) prev.alt = img.alt;
    }
  }
  return Array.from(byKey.values()).slice(0, MAX_CATALOG_IMAGES);
}

/** Mezcla catálogos de varias páginas (home + internas). */
export function mergeCatalog(base: Catalog, add: Partial<Catalog> | undefined): Catalog {
  return {
    products: dedupeProducts([...base.products, ...(add?.products || [])]),
    images: dedupeImages([...base.images, ...(add?.images || [])]),
  };
}

// ── Matching por nombre ──────────────────────────────────────

const STOPWORDS = new Set(["de", "del", "la", "el", "los", "las", "y", "o", "con", "sin", "en", "para", "por", "un", "una", "a", "x", "u", "the", "of", "and"]);
// Sufijos de SEO/plantilla que las tiendas pegan al alt ("Torta Juana - comprar online").
const ALT_NOISE = /\b(compr[aá]r?( online)?|comprar|online|precio|oferta|envío gratis|envio gratis|imagen|foto|producto|product image|thumbnail|miniatura)\b/gi;

export function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(ALT_NOISE, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(s: string): string[] {
  return normalizeName(s)
    .split(" ")
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

/**
 * Parecido entre el nombre que escribió Eva y un nombre/alt del sitio.
 * 1 = igual; proporción de tokens del producto presentes en el candidato,
 * penalizada si el candidato trae muchos tokens de más (evita que "Torta"
 * matchee con "Torta de chocolate con frutos rojos").
 */
export function nameScore(productName: string, candidate: string): number {
  const a = normalizeName(productName);
  const b = normalizeName(candidate);
  if (!a || !b) return 0;
  if (a === b) return 1;
  const ta = tokens(productName);
  const tb = tokens(candidate);
  if (!ta.length || !tb.length) return 0;
  const common = ta.filter((t) => tb.some((c) => sameToken(t, c))).length;
  const recall = common / ta.length;
  const precision = common / tb.length;
  // Todos los tokens del producto están en el candidato: match salvo que el
  // candidato sea mucho más largo ("Torta" vs "Torta de chocolate con frutos rojos").
  if (recall === 1) return precision >= 0.5 ? 0.95 : 0.5 + precision * 0.3;
  return recall * 0.7 + precision * 0.3;
}

const MATCH_THRESHOLD = 0.65;

/** Mismo token tolerando un typo ("marquise" / "marquisse") en palabras de 6+ letras. */
function sameToken(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 6 || b.length < 6 || Math.abs(a.length - b.length) > 1) return false;
  // Distancia de edición ≤ 1 (una letra de más, de menos o distinta).
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

function compact(s: string): string {
  return normalizeName(s).replace(/\s+/g, "");
}

function fileNameOf(url: string): string {
  const path = url.split("?")[0];
  const last = path.slice(path.lastIndexOf("/") + 1);
  return last.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Para cada nombre de producto devuelve hasta MAX_PHOTOS_PER_PRODUCT URLs.
 * Orden de fuentes: JSON-LD → alt de <img> → nombre de archivo (solo tokens
 * distintivos, ≥ 5 letras). Una URL no se asigna a dos productos.
 */
export function matchProductImages(names: string[], source: CatalogSource): string[][] {
  const used = new Set<string>();
  const take = (urls: string[], into: string[]) => {
    for (const u of urls) {
      const k = imageVariantKey(u);
      if (used.has(k) || into.length >= MAX_PHOTOS_PER_PRODUCT) continue;
      used.add(k);
      into.push(u);
    }
  };

  // Entre variantes de tamaño de una misma imagen, preferir la más grande que conozcamos.
  const biggest = new Map<string, string>();
  const consider = (u: string) => {
    const k = imageVariantKey(u);
    const prev = biggest.get(k);
    if (!prev || urlWidthHint(u) > urlWidthHint(prev)) biggest.set(k, u);
  };
  for (const p of source.products) p.images.forEach(consider);
  for (const i of source.images) consider(i.url);
  const best = (u: string) => biggest.get(imageVariantKey(u)) || u;

  return names.map((name) => {
    const out: string[] = [];
    if (!name.trim()) return out;

    // 1. JSON-LD Product
    const scored = source.products
      .map((p) => ({ p, s: nameScore(name, p.name) }))
      .filter((x) => x.s >= MATCH_THRESHOLD)
      .sort((a, b) => b.s - a.s);
    for (const { p } of scored) {
      take(p.images.map(best), out);
      if (out.length >= MAX_PHOTOS_PER_PRODUCT) break;
    }

    // 2. alt de <img>: completa con otras vistas del mismo producto (el JSON-LD
    // suele traer una sola imagen; la galería está en los <img>).
    const byAlt = source.images
      .filter((i) => i.alt)
      .map((i) => ({ i, s: nameScore(name, i.alt) }))
      .filter((x) => x.s >= MATCH_THRESHOLD)
      .sort((a, b) => b.s - a.s);
    take(
      byAlt.map((x) => best(x.i.url)),
      out
    );
    if (out.length) return out;

    // 3. nombre de archivo, solo como último recurso: el nombre entero pegado
    // ("tortajuana") o TODOS sus tokens distintivos. Un solo token suelto no
    // alcanza ("chocolate" matchearía cualquier cosa de chocolate).
    const distinctive = tokens(name).filter((t) => t.length >= 5);
    const whole = compact(name);
    if (distinctive.length || whole.length >= 6) {
      const hits = source.images.filter((i) => {
        const f = fileNameOf(i.url);
        return (whole.length >= 6 && f.includes(whole)) || (distinctive.length > 0 && distinctive.every((t) => f.includes(t)));
      });
      take(
        hits.map((i) => best(i.url)),
        out
      );
    }
    return out;
  });
}

// ── Integración con el análisis ──────────────────────────────

/**
 * Nombres de producto con foto real, tal cual los usa la web. Van al prompt
 * de Eva para que (a) sepa qué vende el negocio de verdad y (b) escriba los
 * nombres igual que la tienda, lo que hace exacto el matching de fotos.
 */
export function catalogHints(source: CatalogSource, max = 30): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (s: string) => {
    const k = normalizeName(s);
    if (!k || k.length < 3 || seen.has(k)) return;
    seen.add(k);
    out.push(s.trim());
  };
  for (const p of source.products) push(p.name);
  if (out.length < max) {
    for (const i of source.images) {
      const alt = i.alt.replace(ALT_NOISE, " ").replace(/\s*[-|·:]\s*$/, "").replace(/\s+/g, " ").trim();
      // Alts largos son descripciones o frases de slider, no nombres.
      if (alt && alt.length <= 60 && tokens(alt).length <= 7) push(alt);
      if (out.length >= max) break;
    }
  }
  return out.slice(0, max);
}

/**
 * Deja en cada producto del análisis las URLs de sus fotos reales.
 * Muta y devuelve el mismo análisis. Sin productos o sin fotos: no hace nada.
 */
export function attachProductImages<T extends WebsiteAnalysis>(analysis: T, source: CatalogSource | undefined): T {
  const list = analysis.foundFields.productsServices;
  if (!source || !list?.length) return analysis;
  if (!source.products.length && !source.images.length) return analysis;
  const matched = matchProductImages(
    list.map((p) => p.name),
    source
  );
  let attached = 0;
  list.forEach((p, i) => {
    if (matched[i]?.length) {
      p.imageUrls = matched[i];
      attached++;
    }
  });
  if (attached) analysis.summary.productPhotosAttached = attached;
  return analysis;
}
