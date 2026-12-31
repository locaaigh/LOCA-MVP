// ─────────────────────────────────────────────────────────────
// LOCA — Modelo de datos del MVP
// Todo en un solo lugar para que sea fácil de extender / migrar a DB.
// ─────────────────────────────────────────────────────────────

// NUEVO-v2: tipos propios de la capa de IA (familia de estilo, overlay, QA, versiones…).
import type {
  BrandStyleConfig,
  CarouselSlideRole,
  ContentVersion,
  GenerationMeta,
  ImageConsent,
  TextDecision,
  OverlaySpec,
  PiecePurpose,
} from "./ai/types";

export type ID = string;

export type BusinessModel = "B2B" | "B2C" | "Ambos";
export type ProductServiceType = "producto" | "servicio";
export type PricingType = "fijo" | "rango" | "por_variante" | "variable";

// Etapa/tipo de organización (distinto de businessType). Define qué info y
// contenido pedir por tipo de negocio. Ver PLAN-v2 item 3.
export type BusinessStage =
  | "emprendimiento"
  | "pyme"
  | "startup"
  | "profesional_independiente";

export type Channel = "Instagram" | "Facebook" | "TikTok" | "LinkedIn";
export type ContentFormat =
  | "post_estatico"
  | "carrusel"
  | "reel"
  | "story"
  | "ad"
  | "email";

// "1.91:1" = post horizontal solo para LinkedIn (1200x628). Ver src/lib/ai/image/formats.ts.
export type ImageFormat = "1:1" | "4:5" | "9:16" | "1.91:1";

export type ContentStatus =
  | "borrador"
  | "generado"
  | "aprobado"
  | "rechazado"
  | "publicado_manualmente"
  // Estados extendidos (flujo de revisión / publicación)
  | "pending_review"
  | "needs_changes"
  | "scheduled"
  | "published"
  | "archived";

export type CalendarStatus =
  | "borrador"
  | "generado"
  | "aprobado"
  | "rechazado"
  | "publicado_manualmente";

export type PublishStatus =
  | "pendiente"
  | "listo_para_publicar"
  | "publicado_manualmente";

export type ImageStatus = "pendiente" | "generando" | "generada" | "error";

export type AiProvider = "openai" | "anthropic" | "gemini" | "mock";

// Estado de aprobación del flujo guiado (Formulario → Estrategia → Calendario → Contenidos)
export type ApprovalStatus = "draft" | "pending_review" | "approved" | "needs_changes";

// Estado del flujo guiado (Estrategia → Calendario → Contenidos). Viaja dentro
// del negocio al sincronizar para poder reconstruirlo en otro navegador.
export interface BusinessFlowState {
  strategy: ApprovalStatus;
  calendar: ApprovalStatus;
  content: ApprovalStatus;
}

export type StrategyJobStatus = "generating" | "completed" | "failed";

/** Estado del job de generación de estrategia en segundo plano (persistido en el negocio). */
export interface StrategyJob {
  status: StrategyJobStatus;
  error?: string;
  updatedAt: string;
}

export type ProductImportSource = "manual" | "csv" | "xlsx" | "website" | "md" | "eva";

// ── Usuario ──────────────────────────────────────────────────
export interface User {
  id: ID;
  email: string;
  name: string;
  isDemo?: boolean;
  createdAt: string;
}

// ── Media subida por el usuario (fotos de producto / persona) ─
// Referencias reales para generar contenido (ver PLAN-v2 items 17, 18, 20).
export type UploadedPhotoKind = "product" | "person" | "other";
export interface UploadedPhoto {
  id: ID;
  /** Etiqueta/nombre que pone el usuario. La nomenclatura importa para la generación. */
  label: string;
  kind: UploadedPhotoKind;
  url?: string; // URL pública (Supabase Storage) — preferida para generación/publicación
  dataUrl?: string; // fallback local mientras no hay URL pública
  createdAt: string;
}

// ── Productos / Servicios ────────────────────────────────────
export interface ProductService {
  id: ID;
  type: ProductServiceType;
  name: string;
  category?: string;
  subcategory?: string;
  shortDescription?: string;
  longDescription?: string;
  features: string[];
  variants: string[];
  pricingType: PricingType;
  currency: string;
  priceMin?: number;
  priceMax?: number;
  imageCaption?: string;
  // Fotos reales del producto/servicio subidas por el usuario (referencias de generación).
  photos?: UploadedPhoto[];
  keywords: string[];
  negativeKeywords: string[];
  isTopSeller: boolean;
  saved?: boolean; // UI: si el usuario ya lo guardó (card minimizada)
  importSource?: ProductImportSource;
  // Estado de confianza del ítem detectado/sugerido
  confidence?: Confidence;
  shouldReview?: boolean;
  benefit?: string; // beneficio principal (si se detecta)
  cta?: string; // CTA asociado: comprar / consultar / reservar…
}

// ── Audiencia ────────────────────────────────────────────────
export type LocationLogic = "global" | "regional" | "pais" | "ciudad";
export type SocioeconomicLevel = "alto" | "medio_alto" | "medio" | "bajo";
export type Gender = "masculino" | "femenino" | "otro" | "todos";

export interface Audience {
  ageRanges: string[];
  gender: Gender;
  locationLogic: LocationLogic;
  locations: string[];
  socioeconomicLevel: SocioeconomicLevel;
  painPoints: string[];
  behavior: string;
  segments: string[];
}

// ── Objetivos ────────────────────────────────────────────────
export type PrimaryContentGoal = "visibilidad" | "ventas" | "confianza";
export type SalesGoalType =
  | "lead_magnet"
  | "compra_ecommerce"
  | "mensaje_whatsapp"
  | "visita_local";

export interface Goals {
  primaryContentGoal: PrimaryContentGoal;
  salesGoalType?: SalesGoalType;
  businessObjectives: string;
  successMetrics: string[];
  marketingObjectives: string;
  timeline: string;
}

// ── Negocio ──────────────────────────────────────────────────
export interface Business {
  id: ID;
  userId: ID;
  name: string;
  industry: string;
  subcategory: string;
  businessType: string;
  // Etapa/tipo de organización (emprendimiento/pyme/startup/profesional). Ver PLAN-v2 item 3.
  businessStage?: BusinessStage;
  /** A quién le vende. Sin valor = todavía no definido (se le pide al usuario). */
  businessModel?: BusinessModel;
  yearFounded?: string;
  employees?: string;
  country: string;
  /**
   * Zona horaria IANA (ej. "America/Argentina/Buenos_Aires") para la
   * publicación programada. Opcional: si falta se infiere del país
   * (lib/publish/schedule.ts). No se pide en el onboarding.
   */
  timezone?: string;
  state: string;
  city: string;
  shortDescription: string;
  fullDescription: string;
  values: string[];
  competitiveAdvantages: string[];
  // Canales en los que el negocio ya está presente (lista ampliada, no solo los 4 de publicación)
  marketingChannels: string[];
  // Cuentas donde LOCA va a publicar los contenidos (elección manual del negocio
  // al final del onboarding). Distinto de marketingChannels: acota a las redes
  // publicables y define recommendedChannels de la estrategia.
  publishChannels?: Channel[];
  marketingStrategy: string;
  // ¿Qué viene haciendo de marketing? (opciones seleccionables)
  marketingActivities: string[];
  // Estacionalidad y fechas especiales con lógica Sí/No
  hasSeasonality?: boolean;
  seasonality: string;
  seasonalityTags: string[];
  hasSpecialDates?: boolean;
  specialDates: string[];
  // Web del negocio + autocompletado por Eva
  hasWebsite?: boolean;
  websiteUrl?: string;
  websiteExtractionConsent?: boolean;
  websiteExtractionStatus?: "idle" | "loading" | "done" | "error";
  brandColors: string[];
  logoUrl?: string;
  // Estilos visuales elegidos (multi-select) que guían la generación. Ver PLAN-v2 item 16.
  visualStyles?: string[];
  // Fotos de la persona (marca personal / profesional independiente). Ver PLAN-v2 item 20.
  personPhotos?: UploadedPhoto[];
  // Consentimiento sobre el uso de la foto de la persona (NUEVO-v2, sección F).
  imageConsent?: ImageConsent;
  productsServices: ProductService[];
  audience: Audience;
  goals: Goals;
  // Información estratégica ampliada (opcional, no bloquea el onboarding inicial)
  communicationNeeds?: string;
  // Identidad visual + inteligencia de negocio (autocompletado desde la web)
  brandKit?: BrandKit;
  businessIntelligence?: BusinessIntelligence;
  // Estado por campo tras el autocompletado (found/suggested/review/missing/user)
  fieldStatuses?: Record<string, FieldStatus>;
  // Origen de la info inicial del negocio
  businessInfoImportSource?: "website" | "external_ai_md" | "manual" | "demo";
  externalAiImport?: ExternalAiImport;
  onboardingComplete: boolean;
  isDemo?: boolean;
  // Snapshot del flujo guiado, embebido para que sobreviva al sync/hidratación
  flowState?: BusinessFlowState;
  /** Generación de estrategia en segundo plano (servidor). */
  strategyJob?: StrategyJob;
  createdAt: string;
  updatedAt: string;
}

// ── Estrategia ───────────────────────────────────────────────
export interface Strategy {
  id: ID;
  businessId: ID;
  status?: ApprovalStatus;
  businessSummary: string;
  brandPositioning: string;
  audienceSummary: string;
  mainAngle: string;
  contentPillars: { name: string; description: string }[];
  toneOfVoice: string;
  recommendedChannels: Channel[];
  monthlyGoal: string;
  recommendedCta: string;
  offerIdeas: string[];
  dos: string[];
  donts: string[];
  keyMessages: string[];
  contentMix: { type: string; percentage: number }[];
  nextActions: string[];
  createdAt: string;
  updatedAt: string;
}

// ── Calendario ───────────────────────────────────────────────
export interface CalendarItem {
  id: ID;
  businessId: ID;
  strategyId: ID;
  date: string; // ISO yyyy-mm-dd
  suggestedTime: string;
  channel: Channel;
  format: ContentFormat;
  contentPillar: string;
  objective: string;
  topic: string;
  // Brief por pieza (NUEVO-v2, sección I): mes coherente sin repetir ángulos ni hooks.
  purpose?: PiecePurpose;
  angle?: string;
  hookIdea?: string;
  visualConcept?: string;
  needsTextOverlay?: boolean;
  /** Decisión de texto (política): regla + motivo. needsTextOverlay es su resumen. */
  textDecision?: TextDecision;
  status: CalendarStatus;
  createdAt: string;
  updatedAt: string;
}

// ── Contenido ────────────────────────────────────────────────
export interface VideoScene {
  scene: string;
  onScreenText: string;
  voiceover: string;
}

export interface VideoScript {
  concept: string;
  durationSeconds: number;
  scenes: VideoScene[];
  music: string;
  cta: string;
}

export interface PhotoBrief {
  idea: string;
  shotList: string[];
  props: string[];
  composition: string;
}

// Slide individual de un carrusel (item 14). Cada slide es una imagen con su
// propio prompt/estado para poder aprobar/editar una sola o todas juntas.
export interface CarouselSlide {
  id: ID;
  order: number;
  visualConcept: string;
  imagePrompt: string;
  imageUrl?: string;
  imageProvider?: AiProvider;
  imageStatus: ImageStatus;
  imageError?: string;
  // NUEVO-v2 (carruseles): rol de la slide, texto por overlay y metadatos de generación.
  role?: CarouselSlideRole;
  overlay?: OverlaySpec;
  generation?: GenerationMeta;
  // Feedback visual POR SLIDE (29-12-2026): cada imagen del carrusel tiene su
  // propio cambio incluido. Un feedback general consume el de cada slide.
  visualChangeCount?: number;
  selectedVisualFeedbackTags?: string[];
  customVisualFeedback?: string;
  visualChangeRequestedAt?: string;
}

export interface FeedbackEntry {
  id: ID;
  feedback: string;
  at: string;
}

// Resultado de publicar una pieza en UNA plataforma (crosspost). Se guarda un
// registro por cada red donde se intentó publicar.
export interface ContentPublishRecord {
  platform: Channel;
  status: "published" | "error";
  mediaId?: string; // id del media/post en la red (si se publicó)
  url?: string; // permalink público (si se publicó)
  error?: string; // motivo del fallo (si status === "error")
  at: string; // ISO — cuándo se intentó
}

export interface ContentItem {
  id: ID;
  businessId: ID;
  calendarItemId?: ID;
  title: string;
  caption: string;
  hook: string;
  body: string;
  cta: string;
  hashtags: string[];
  visualConcept: string;
  imagePrompt: string;
  imageUrl?: string;
  imageProvider?: AiProvider;
  imageStatus: ImageStatus;
  imageError?: string;
  imageFormat: ImageFormat;
  // Slides del carrusel (si format === "carrusel"). Ver PLAN-v2 item 14.
  carouselSlides?: CarouselSlide[];
  suggestedLayout: string;
  designTextOverlay: string;
  assetNotes: string;
  videoScript?: VideoScript;
  photoBrief?: PhotoBrief;
  channel: Channel;
  // Redes adicionales donde se publica el mismo contenido (crosspost). Opcional.
  // Si está vacío, se infiere en presentación (ej: Instagram → Facebook si el negocio lo usa).
  distributionPlatforms?: Channel[];
  // true cuando el usuario eligió las redes a mano (Revisión): se publica en
  // channel + distributionPlatforms tal cual, sin inferir Facebook.
  platformsEdited?: boolean;
  format: ContentFormat;
  objective: string;
  contentPillar: string;
  // Programación de publicación (copiada del calendar_item interno)
  scheduledDate?: string; // ISO yyyy-mm-dd
  scheduledTime?: string; // ej "18:30"
  status: ContentStatus;
  publishStatus: PublishStatus;
  // ── Resultado de la publicación real en redes (auto-publicación) ──
  // Ver PLAN-v2 A7 + item 11. Permite "ver contenido" (permalink) y detectar fallos.
  // Los campos "singular" reflejan la plataforma PRINCIPAL (la primera exitosa);
  // el detalle por plataforma (crosspost) vive en publishResults.
  publishedAt?: string; // ISO — cuándo se publicó de verdad
  publishedPlatform?: Channel; // dónde se publicó (principal)
  publishedUrl?: string; // permalink del post publicado (principal)
  publishedMediaId?: string; // id del media/post en la red (principal)
  publishError?: string; // último error de publicación (→ alerta + reintentar)
  publishAttemptedAt?: string; // ISO — último intento (exitoso o no)
  // Resultado por cada plataforma donde se intentó publicar (crosspost real).
  // Registra en qué redes se publicó efectivamente y cuáles fallaron.
  publishResults?: ContentPublishRecord[];
  feedbackHistory: FeedbackEntry[];
  // Edición manual (sin IA)
  lastManualEditAt?: string;
  manuallyEditedFields?: string[];
  requiresReviewAfterEdit?: boolean;
  // Feedback visual del cliente (cambio de imagen/video). El cliente NO ve
  // prompt/concepto: solo elige tags. Esto alimenta internamente a Eva.
  selectedVisualFeedbackTags?: string[];
  customVisualFeedback?: string;
  // ── NUEVO-v2 ──
  // Propósito de la pieza (viene del brief del calendario).
  purpose?: PiecePurpose;
  // Texto compuesto por código sobre la imagen (si la pieza lleva texto).
  overlay?: OverlaySpec;
  // Por qué lleva (o no) texto: regla de la política + motivo. Ver image/text-policy.ts.
  textDecision?: TextDecision;
  // Prompt final, modelo que la produjo, QA, costo e intentos.
  generation?: GenerationMeta;
  // Versiones anteriores (V1, V2…) al aplicar feedback o regenerar.
  versions?: ContentVersion[];
  // true si el copy salió del mock (IA no disponible o salida inválida tras reintento).
  isMock?: boolean;
  visualChangeRequestedAt?: string;
  visualChangeCount?: number;
  // Carrusel: camino elegido para el cambio incluido (excluyentes, 29-12-2026):
  // "all" = un solo prompt para todo el carrusel; "slides" = un cambio por slide.
  carouselFeedbackMode?: "all" | "slides";
  createdAt: string;
  updatedAt: string;
}

// ── Ads ──────────────────────────────────────────────────────
export type AdPlatform = "meta" | "google";

export interface MetaAdsStrategy {
  campaignObjective: string;
  funnelStage: string;
  audiences: string[];
  interests: string[];
  adAngles: string[];
  copyVariants: string[];
  headlines: string[];
  ctas: string[];
  creativeSuggestions: string[];
  budgetRecommendation: string;
  destination: string;
}

export interface GoogleAdsStrategy {
  campaignType: string;
  searchIntent: string;
  keywords: string[];
  negativeKeywords: string[];
  copyVariants: string[];
  landingSuggestion: string;
  budgetRecommendation: string;
}

export interface AdStrategy {
  id: ID;
  businessId: ID;
  platform: AdPlatform;
  meta?: MetaAdsStrategy;
  google?: GoogleAdsStrategy;
  createdAt: string;
}

// ── Métricas de redes (preparado para APIs reales) ───────────
export interface ContentPerformance {
  id: ID;
  contentId?: ID;
  title: string;
  channel: string;
  format: string;
  date: string; // ISO
  reach: number;
  impressions: number;
  interactions: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  clicks: number;
  ctr?: number;
  videoViews?: number;
  avgWatchTimeSec?: number;
  engagementRate: number; // 0..1
  leads?: number;
}

export interface ChannelMetrics {
  channel: string;
  posts: number;
  reach: number;
  impressions: number;
  interactions: number;
  engagementRate: number;
}

export interface PerformanceInsight {
  kind: "win" | "learning" | "repeat" | "avoid" | "recommendation";
  title: string;
  detail: string;
}

export interface MetricsSnapshot {
  isDemo: boolean;
  totals: {
    reach: number;
    impressions: number;
    interactions: number;
    engagementRate: number;
  };
  byChannel: ChannelMetrics[];
  bestChannel?: string;
  bestFormat?: string;
  bestDay?: string;
  bestContentTitle?: string;
  topContent: ContentPerformance[];
  insights: PerformanceInsight[];
}

// ── Resultado de IA estándar ─────────────────────────────────
export interface AiMeta {
  provider: AiProvider;
  warning?: string;
  model?: string;
  usage?: { inputTokens: number; outputTokens: number; costUsd: number };
  /** Latencia de la llamada al proveedor (para ai_usage_log). */
  durationMs?: number;
  // NUEVO-v2: la salida no validó y se reparó en un 2º intento.
  repaired?: boolean;
}

// ── Extracción de info desde la web del negocio ──────────────
export interface ExtractedProduct {
  type: ProductServiceType;
  name: string;
  shortDescription?: string;
}

export interface ExtractedBusinessInfo {
  name?: string;
  industry?: string;
  subcategory?: string;
  shortDescription?: string;
  fullDescription?: string;
  products?: ExtractedProduct[];
  socialChannels?: string[];
  tone?: string;
  country?: string;
  city?: string;
  competitiveAdvantages?: string[];
}

// ── Estados de campo (origen / confianza) ────────────────────
export type FieldStatusKind = "found" | "suggested" | "review" | "missing" | "user";
export type Confidence = "high" | "medium" | "low";

export interface FieldStatus {
  status: FieldStatusKind;
  confidence?: Confidence;
  source?: string;
  // Alternativas sugeridas por Eva cuando no está segura (3-5): la UI las ofrece
  // para que el usuario elija en vez de aceptar una adivinanza.
  options?: string[];
}

// ── Brand Kit (identidad visual) ─────────────────────────────
export type AssetOrigin = "detected" | "inferred" | "user" | "uploaded";

export interface BrandColor {
  name: string;
  hex: string;
  role: "primary" | "secondary" | "accent" | "background" | "text" | "other";
  source: "detected" | "inferred" | "user";
  confidence: Confidence;
}

export interface BrandFont {
  family: string;
  // NUEVO-v2: URL de un archivo TTF/OTF propio (opcional). Si no está, se busca la familia en Google Fonts.
  fileUrl?: string;
  source: "detected" | "inferred" | "user";
  confidence: Confidence;
}

export interface BrandLogo {
  id: string;
  type: "primary" | "horizontal" | "vertical" | "icon" | "light" | "dark" | "favicon" | "other";
  url?: string;
  dataUrl?: string;
  source: "detected" | "uploaded";
  selected: boolean;
}

export interface BrandKit {
  colors: {
    primary?: string;
    secondary?: string;
    accent?: string;
    background?: string;
    text?: string;
    palette: BrandColor[];
    /**
     * Texto corto con la distribución de color observada en la web (ej:
     * "Predomina: negro #111 ~60%, blanco ~25% · acentos puntuales: naranja
     * #ff6900 ~3%"). Insumo para que la generación de imágenes pondere los
     * colores como se ven de verdad, sin un sistema de pesos por negocio.
     */
    distribution?: string;
  };
  typography: {
    heading?: BrandFont;
    body?: BrandFont;
    button?: BrandFont;
  };
  logos: BrandLogo[];
  visualStyle: {
    mood: string[];
    shapes?: string;
    buttonStyle?: string;
    imageStyle?: string;
    designNotes?: string;
  };
  voiceTone: {
    toneTags: string[];
    formality?: "informal" | "neutral" | "formal";
    commonWords?: string[];
    messagingNotes?: string;
  };
  brandKeywords?: string[];
  avoidList?: string[];
  // Familia de imagen, variante, sistema tipográfico y sabor local (NUEVO-v2, sección D).
  style?: BrandStyleConfig;
}

// ── Business Intelligence Snapshot ───────────────────────────
export interface SocialLink {
  platform: string;
  url: string;
  source: "detected" | "user";
  confidence: Confidence;
}

export interface BusinessIntelligence {
  socialLinks: SocialLink[];
  contactInfo: {
    whatsapp?: string;
    email?: string;
    phone?: string;
    address?: string;
    openingHours?: string;
    deliveryZones?: string[];
  };
  conversionPaths: {
    hasEcommerce?: boolean;
    hasWhatsappSales?: boolean;
    hasReservations?: boolean;
    hasPhysicalStore?: boolean;
    hasContactForm?: boolean;
  };
  primaryConversion?: {
    type: string;
    source: "detected" | "suggested" | "user";
    confidence: Confidence;
  };
  valuePropositions: {
    text: string;
    source: "detected" | "suggested" | "user";
    confidence: Confidence;
  }[];
  recommendedGoal?: {
    goal: string;
    reason: string;
    source: "suggested" | "user";
    confidence: Confidence;
  };
  analysisConfidence?: number;
}

// ── Resultado del análisis de web ────────────────────────────
export interface WebsiteFoundFields {
  name?: string;
  websiteUrl?: string;
  industry?: string;
  subcategory?: string;
  businessType?: string;
  businessModel?: string;
  country?: string;
  state?: string;
  city?: string;
  shortDescription?: string;
  fullDescription?: string;
  values?: string[];
  competitiveAdvantages?: string[];
  marketingChannels?: string[];
  marketingActivities?: string[];
  seasonalityTags?: string[];
  specialDates?: string[];
  productsServices?: {
    name: string;
    type: ProductServiceType;
    category?: string;
    shortDescription?: string;
    price?: number;
    currency?: string;
    source?: string;
    confidence?: Confidence;
    shouldReview?: boolean;
    isTopSeller?: boolean;
    /** Fotos reales del producto encontradas en la web (JSON-LD / <img alt>). Máx. 3. */
    imageUrls?: string[];
  }[];
  audience?: Partial<Audience>;
  goals?: Partial<Goals>;
  brandKit?: BrandKit;
  businessIntelligence?: BusinessIntelligence;
  toneOfVoice?: string;
}

// Importación desde IA externa (.md pegado o subido)
export interface ExternalAiImport {
  provider?: "chatgpt" | "claude" | "gemini" | "other";
  rawMarkdown?: string;
  uploadedFileName?: string;
  parsedAt?: string;
  fieldStatuses?: Record<string, FieldStatus>;
  missingFields?: string[];
  reviewFields?: string[];
  isCompleteEnoughForSummary?: boolean;
}

export interface WebsiteAnalysis {
  confidence: number;
  summary: {
    whatEvaUnderstood: string;
    completedFieldsCount: number;
    missingFieldsCount: number;
    reviewFieldsCount: number;
    /** Cuántos productos quedaron con foto real de la web. */
    productPhotosAttached?: number;
  };
  foundFields: WebsiteFoundFields;
  fieldStatuses: Record<string, FieldStatus>;
  missingFields: string[];
  lowConfidenceFields: string[];
  notes: string[];
  // Indica si se usó IA real o extracción básica
  mode: "ai" | "basic";
}

// Sugerencia generada por Eva para un producto/servicio
export interface ProductDescriptionSuggestion {
  shortDescription: string;
  longDescription: string;
  features: string[];
  keywords: string[];
}
