# LOCA MVP — Agentes de Eva (IA)

Resumen de los agentes de IA del producto: qué hace cada uno, dónde interviene y cómo se relacionan.

Registro en código: `src/lib/ai/agents/index.ts`

---

## Visión general

LOCA usa **9 agentes especializados** bajo la persona **Eva** (`SYSTEM_EVA` en `src/lib/ai/prompts.ts`). Cada agente tiene **una responsabilidad única**, expone `run(input) → { data, meta }` y cumple la interfaz `Agent<TInput, TOutput>` (`src/lib/ai/shared/result.ts`).

**No se llaman entre sí.** Los orquesta la aplicación:

- Rutas API (`/api/strategy`, `/api/calendar`, etc.)
- Hook cliente `useGenerators()` (`src/lib/generators.ts`)
- Flujo guiado del producto: onboarding → estrategia → calendario → contenidos → imágenes

**Modo de trabajo:** mayormente **aislados**, encadenados **secuencialmente** por el producto. El output de un paso es **input del siguiente** (p. ej. estrategia → calendario → contenido), pero no hay un orquestador multi-agente que dialogue entre ellos.

**Proveedores de IA:**

| Tipo | Opciones | Config |
|------|----------|--------|
| Texto | Anthropic, OpenAI | `AI_TEXT_PROVIDER`, keys en env |
| Imagen | Gemini, OpenAI | `AI_IMAGE_PROVIDER`, keys en env |
| Fallback | Mocks | `src/lib/ai/mock.ts` si no hay API key o falla la IA |

---

## Mapa del flujo principal

```
Onboarding
  └─ websiteExtractAgent     (opcional: importar desde web)
  └─ productDescriptionAgent (opcional: describir producto/servicio)

Post-onboarding (flujo guiado)
  Business
    → strategyAgent
    → calendarAgent          (requiere Strategy)
    → contentAgent           (requiere Strategy + CalendarItem)
    → imageAgent             (requiere ContentItem con imagePrompt)

Paralelo / bajo demanda
  ├─ contentFeedbackAgent    (reescribe pieza con feedback del usuario)
  ├─ metaAdsAgent            (estrategia Meta Ads)
  └─ googleAdsAgent          (estrategia Google Ads)
```

---

## Agentes — detalle

### 1. `strategyAgent` — Estrategia de marketing

| | |
|---|---|
| **Archivo** | `src/lib/ai/agents/strategy.ts` |
| **Skill** | Arma el plan de marketing: posicionamiento, pilares de contenido, tono de voz, canales recomendados, objetivo del mes, CTAs, do's/don'ts, mensajes clave, mix de contenidos y próximas acciones. |
| **Input** | `Business` (+ `feedback` opcional para regenerar con instrucciones) |
| **Output** | `Strategy` |
| **Dónde se usa** | Fin de onboarding (post-signup), página Estrategia, regeneración con feedback de Eva |
| **API** | `POST /api/strategy`, `POST /api/strategy/start` |

---

### 2. `calendarAgent` — Calendario editorial

| | |
|---|---|
| **Archivo** | `src/lib/ai/agents/calendar.ts` |
| **Skill** | Genera N publicaciones del mes: fecha, canal, formato, pilar, objetivo, tema. |
| **Input** | `Business` + `Strategy` + `count` (+ `feedback` opcional) |
| **Output** | `CalendarItem[]` |
| **Dónde se usa** | Página Calendario, generación batch de contenidos del mes |
| **API** | `POST /api/calendar` |
| **Depende de** | Estrategia generada o aprobada |

---

### 3. `contentAgent` — Pieza de contenido (copy)

| | |
|---|---|
| **Archivo** | `src/lib/ai/agents/content.ts` |
| **Skill** | Redacta una pieza completa: título, hook, caption, CTA, hashtags, concepto visual, prompt de imagen, brief de foto/video. |
| **Input** | `Business` + `Strategy` + `CalendarItem` |
| **Output** | `ContentItem` (con `imageStatus: "pendiente"`) |
| **Dónde se usa** | Estudio de contenidos, generación batch del mes |
| **API** | `POST /api/content` |
| **Depende de** | Estrategia + ítem de calendario |

---

### 3b. `carouselAgent` — Carrusel (copy + slides) · `generateCarouselSlideImage` — imagen por slide
- **Cuándo corre:** `/api/content` cuando el ítem del calendario es `format: "carrusel"`. El calendario solo propone carruseles si el admin los encendió (`/admin/carousels` → `app_settings.carousel.enabled`, default apagado); apagados, `gateFormat` los convierte en post estático.
- **Entrada:** negocio, estrategia, ítem del calendario, `slides: { suggested, max }` (`slideBudget()` con los settings del admin). **Eva elige la cantidad de slides según el contenido** (una por paso/ítem + portada + cierre; "6 pasos" = 8); `suggested` orienta cuando el tema no fija cantidad y `max` es el tope (2..10).
- **Salida:** `ContentItem` con `carouselSlides[]`: por slide `role` (portada / punto / cierre), `visualConcept`, `overlay` (titular que compone el código). Un solo caption. Si el modelo supera el tope, `capSlides` conserva las primeras (max-1) y el cierre; por debajo del tope se respeta la cantidad elegida.
- **Imágenes:** una por slide, **un request por slide** (`POST /api/image { slideId }`): en Vercel Hobby cada función tiene 60 s y un carrusel entero no entra. El cliente (`lib/generators.ts`) dispara las slides con límite de paralelismo y mezcla cada respuesta por id. Misma variante de estilo (`pieceIndex` 0) y mismas referencias en todas. La **portada es la imagen principal** de la pieza (columnas `image_*`), así tarjetas, export y métricas no necesitan saber de carruseles. Se puede regenerar una slide sola desde la pieza. **Feedback visual por slide** (`lib/carousel-feedback.ts`, puro): dos caminos excluyentes (`ContentItem.carouselFeedbackMode`): "all" = un prompt regenera todas las slides, cada una con su PROPIO concepto ajustado (`visualFeedbackConcept(slide.visualConcept, …)`) y agota el cambio; "slides" = un cambio por slide (`CarouselSlide.visualChangeCount`) y el general queda bloqueado; corregir el texto del overlay no consume el cambio y recompone la slide. `ContentItem.visualChangeCount` = slides que usaron su cambio. Cada request de slide se reintenta una vez ante 504/timeout (`generators.ts` `requestSlide`). Tests: `npm run test:carousel-feedback`.
- **Publicación (issue #80):** `publish-content.ts` publica el carrusel entero en cada red: Instagram = contenedores hijo (`is_carousel_item`) + contenedor `CAROUSEL` (`lib/meta/publish.ts`, `lib/instagram/publish.ts`); Facebook = fotos `published=false` + post del feed con `attached_media`; LinkedIn = documento PDF (una página por slide, `lib/publish/carousel-pdf.ts` con pdf-lib) vía Documents API (`lib/linkedin/publish.ts`), que LinkedIn muestra como carrusel deslizable. `lib/publish/carousel-media.ts` (puro) exige 2..10 slides todas con URL pública; si falta una, corta con error antes de tocar la red. Tests: `npm run test:carousel-publish`.



| | |
|---|---|
| **Archivo** | `src/lib/ai/agents/image.ts` |
| **Skill** | Genera la imagen creativa a partir del prompt y formato (4:5, 1:1, etc.). |
| **Input** | `prompt`, `format`, `label`, `concept` |
| **Output** | `imageUrl`, `provider`, `status` |
| **Dónde se usa** | Después de `contentAgent`, vía `useGenerators.generateContentWithImage` |
| **API** | `POST /api/image` (persiste en Supabase Storage) |
| **Nota** | No usa `withTextAgent`; llama directo al proveedor de imagen (Gemini u OpenAI). |

---

### 5. `contentFeedbackAgent` — Revisión de contenido

| | |
|---|---|
| **Archivo** | `src/lib/ai/agents/content-feedback.ts` |
| **Skill** | Reescribe una pieza según feedback del usuario (“más corto”, “más emocional”, “menos vendedor”, etc.). |
| **Input** | `Business` + `ContentItem` + `feedbackText` |
| **Output** | `ContentItem` actualizado + historial de feedback |
| **Dónde se usa** | Detalle de contenido, panel de feedback, burbuja de Eva |
| **API** | `POST /api/content/feedback` |
| **Trabajo** | Aislado; no dispara otros agentes automáticamente |

---

### 6. `websiteExtractAgent` — Autocompletado desde web

| | |
|---|---|
| **Archivo** | `src/lib/ai/agents/website-extract.ts` |
| **Skill** | Fetch de la URL + extracción heurística del HTML + enriquecimiento con IA (industria, productos, audiencia, brand kit, etc.). |
| **Input** | `url` |
| **Output** | `WebsiteAnalysis` (campos sugeridos con nivel de confianza) |
| **Dónde se usa** | Onboarding → flujo “Importar desde web” |
| **API** | `POST /api/extract` |
| **Trabajo** | Aislado al inicio del onboarding; alimenta el formulario, no genera estrategia directamente |

---

### 7. `productDescriptionAgent` — Descripción de producto/servicio

| | |
|---|---|
| **Archivo** | `src/lib/ai/agents/product-description.ts` |
| **Skill** | Sugiere descripción corta, larga, features y keywords para un producto/servicio en borrador. |
| **Input** | `Business` + `ProductService` (draft) |
| **Output** | `ProductDescriptionSuggestion` |
| **Dónde se usa** | Onboarding, paso Productos/Servicios |
| **API** | `POST /api/product-description` |
| **Trabajo** | Aislado, bajo demanda del usuario |

---

### 8. `metaAdsAgent` — Estrategia Meta Ads

| | |
|---|---|
| **Archivo** | `src/lib/ai/agents/ads-meta.ts` |
| **Skill** | Objetivo de campaña, audiencias, intereses, ángulos creativos, variantes de copy, headlines, CTAs, sugerencias de creativos y presupuesto. |
| **Input** | `Business` |
| **Output** | `MetaAdsStrategy` |
| **Dónde se usa** | Página Ads |
| **API** | `POST /api/ads` con `{ platform: "meta" }` |

---

### 9. `googleAdsAgent` — Estrategia Google Ads

| | |
|---|---|
| **Archivo** | `src/lib/ai/agents/ads-google.ts` |
| **Skill** | Campañas Search/Display, keywords, negativas, extensiones, copies. |
| **Input** | `Business` |
| **Output** | `GoogleAdsStrategy` |
| **Dónde se usa** | Página Ads |
| **API** | `POST /api/ads` con `{ platform: "google" }` |

---

## ¿Trabajan en conjunto o de manera aislada?

| Modo | Agentes | Cómo |
|------|---------|------|
| **Pipeline secuencial** | strategy → calendar → content → image | Orquestado por `useGenerators` y el flujo guiado; cada paso consume el output del anterior |
| **Aislados bajo demanda** | websiteExtract, productDescription, contentFeedback, metaAds, googleAds | Una llamada API por acción del usuario |
| **Regeneración con contexto** | strategy, calendar, contentFeedback | Reciben `feedback` o la pieza previa; no invocan otros agentes |

**No hay:**

- Orquestador multi-agente con diálogo entre agentes
- Memoria compartida entre agentes
- Llamadas agente-a-agente

La “memoria” del sistema es el objeto `Business` y los artefactos persistidos (`Strategy`, `CalendarItem`, `ContentItem`) en Supabase / store local.

---

## Política de texto sobre las imágenes (`image/text-policy.ts`)

Decide si una pieza lleva un **titular compuesto por código** (overlay) o sale sin texto. Un solo lugar; antes estaba repartida entre el prompt del calendario, `calendarAgent` y `contentAgent`, sin mirar el tipo de negocio.

- **Modos por propósito**: `always` · `never` · `by_business` (con texto si el negocio NO tiene fotos de producto). Stories: siempre con texto (regla fija).
- **Defaults** en `DEFAULT_TEXT_POLICY`; **overrides** del admin en la tabla `image_text_policy` (migración 0014), editables en `/admin/text-policy`, caché 60 s.
- **Dónde se aplica**: `calendarAgent` resuelve la política una vez, decide por ítem (`decideText`) y le describe la política resuelta al modelo; el código ignora el `needsTextOverlay` que devuelva el modelo. `contentAgent` respeta la decisión: si pide texto y el modelo no dio titular, lo deriva del hook (`headlineSource: "hook"`); si no pide texto, descarta cualquier overlay.
- **Trazabilidad**: la decisión (`TextDecision`: regla, modo, origen, motivo, origen del titular) viaja en `CalendarItem.textDecision` → `ContentItem.textDecision` → `GenerationMeta.textDecision`, y se ve en `/admin/image-generations`.

## Composición del overlay (`image/overlay.ts` + `image/overlay-fit.ts`)

El fondo lo genera el modelo sin texto; titular, bajada, precio y CTA los compone el código (Satori). Reglas de layout (bug 28-12-2026: texto pisado y CTA cortado con "…"):

- **Ajuste de tamaño** (`fitOverlayScale`, puro): estima la altura de titular + bajada + CTA y reduce las fuentes de a 5% hasta que entren en la zona útil (mínimo 0.55). Los bloques llevan `flexShrink: 0`: Satori no los encoge y nada se superpone.
- **CTA** (`ctaForOverlay`, puro): nunca se trunca. Slides de carrusel: solo el CTA propio de la slide (las del medio no llevan). Piezas simples: el del overlay, o el del caption si tiene ≤ 48 caracteres; más largo, va solo en el caption. La píldora envuelve el texto (`flexWrap`) y baja de tamaño a partir de 28 caracteres. En `minimal_serif` el CTA va en el color del texto (el acento no se leía sobre el scrim claro).
- Tests: `scripts/ai-v2/unit-tests.ts` (`ctaForOverlay`, `estimateLines`, `fitOverlayScale`).

## Infraestructura común

| Pieza | Rol |
|-------|-----|
| `SYSTEM_EVA` (`src/lib/ai/prompts.ts`) | Persona y reglas globales: español rioplatense, JSON, tono LOCA |
| `withTextAgent` (`src/lib/ai/agents/_shared.ts`) | Wrapper para agentes de texto: proveedor → JSON → fallback mock |
| `src/lib/ai/prompts.ts` | Prompts específicos por agente |
| `src/lib/ai/mock.ts` | Datos demo cuando no hay IA disponible |
| `src/lib/ai/service.ts` | Facade de compatibilidad (`generateBusinessStrategy`, etc.) |
| `src/lib/ai/providers/` | Adaptadores Anthropic, OpenAI, Gemini |

---

## Referencia rápida: API ↔ agente

| Ruta API | Agente |
|----------|--------|
| `POST /api/extract` | `websiteExtractAgent` |
| `POST /api/product-description` | `productDescriptionAgent` |
| `POST /api/strategy` | `strategyAgent` |
| `POST /api/strategy/start` | `strategyAgent` (generación larga post-signup) |
| `POST /api/calendar` | `calendarAgent` |
| `POST /api/content` | `contentAgent` |
| `POST /api/content/feedback` | `contentFeedbackAgent` |
| `POST /api/image` | `imageAgent` |
| `POST /api/ads` | `metaAdsAgent` o `googleAdsAgent` |

---

## Flujo guiado del producto (dónde encajan)

1. **Onboarding** — `websiteExtractAgent` (opcional) + `productDescriptionAgent` (opcional)
2. **Signup** — gate antes de consumir tokens de estrategia
3. **Estrategia** — `strategyAgent` (background o síncrono)
4. **Aprobación estrategia** — usuario revisa y aprueba
5. **Contenidos** — `calendarAgent` → `contentAgent` → `imageAgent` (batch o unitario)
6. **Ads** — `metaAdsAgent` / `googleAdsAgent` (independiente del pipeline de contenidos)
