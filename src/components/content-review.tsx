"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { useGenerators } from "@/lib/generators";
import { Badge, Button, Card, Field, Input, Modal, Textarea } from "@/components/ui";
import { ContentPreview } from "@/components/content-preview";
import { PlatformLogo, PlatformLogos, contentPlatforms } from "@/components/platform-logo";
import { FORMAT_LABELS } from "@/lib/constants";
import { bucketOf } from "@/lib/content-status";
import { visualFeedbackConcept } from "@/lib/feedback";
import { carouselChanges, orderedSlides, planCarouselFeedback, slideChangeUsed } from "@/lib/carousel-feedback";
import { applyPlatformSelection, businessPlatformOptions, contentTargets, platformsChanged } from "@/lib/content-platforms";
import { nowIso, parseDate } from "@/lib/utils";
import { track } from "@/lib/analytics";
import type { Business, CarouselSlide, Channel, ContentItem } from "@/lib/types";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CalendarClock,
  PartyPopper,
  ImageIcon,
  PencilLine,
  Sparkles,
} from "lucide-react";

function typeTag(format: string): string {
  if (format === "reel") return "Reel";
  if (format === "story") return "Story";
  if (format === "carrusel") return "Carrusel";
  if (format === "ad") return "Anuncio";
  if (format === "email") return "Email";
  return "Feed";
}

// Fecha y horario en formato limpio: "04/06/26 · 14:20 hs"
function publishLabel(dateIso: string, time?: string): string {
  let datePart = dateIso;
  try {
    const d = parseDate(dateIso);
    datePart = d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "2-digit" });
  } catch {
    /* noop */
  }
  return time ? `${datePart} · ${time} hs` : datePart;
}

function contentDate(c: ContentItem, calendars: Record<string, any[]>): string {
  if (c.scheduledDate) return c.scheduledDate;
  const items = calendars[c.businessId] || [];
  return items.find((it) => it.id === c.calendarItemId)?.date || c.createdAt.slice(0, 10);
}

// ── Editar copy, fecha y redes (manual, SIN IA) ──────────────
export function ContentManualEditModal({
  business,
  content,
  open,
  onClose,
  onToast,
}: {
  business: Business;
  content: ContentItem;
  open: boolean;
  onClose: () => void;
  onToast: (m: string) => void;
}) {
  const updateContent = useStore((s) => s.updateContent);
  const [caption, setCaption] = React.useState(content.caption);
  const [date, setDate] = React.useState(content.scheduledDate || "");
  const [time, setTime] = React.useState(content.scheduledTime || "");
  // Redes: el usuario agrega o quita entre las configuradas en su negocio;
  // nunca puede quedar sin ninguna (ver lib/content-platforms.ts).
  const [platforms, setPlatforms] = React.useState<Channel[]>(() => contentTargets(content, business));
  const platformOptions = businessPlatformOptions(business, content);

  React.useEffect(() => {
    if (open) {
      setCaption(content.caption);
      setDate(content.scheduledDate || "");
      setTime(content.scheduledTime || "");
      setPlatforms(contentTargets(content, business));
    }
  }, [open, content.id]);

  const togglePlatform = (p: Channel) =>
    setPlatforms((cur) => (cur.includes(p) ? (cur.length > 1 ? cur.filter((x) => x !== p) : cur) : [...cur, p]));

  function save() {
    const edited: string[] = [];
    if (caption !== content.caption) edited.push("caption");
    if (date !== (content.scheduledDate || "")) edited.push("scheduledDate");
    if (time !== (content.scheduledTime || "")) edited.push("scheduledTime");
    let platformPatch: Partial<ContentItem> = {};
    if (platformsChanged(content, business, platforms)) {
      const sel = applyPlatformSelection(content, platforms);
      if (!sel.ok) {
        onToast(sel.error);
        return;
      }
      platformPatch = sel.patch;
      edited.push("platforms");
    }
    updateContent(content.id, {
      caption,
      scheduledDate: date || undefined,
      scheduledTime: time || undefined,
      ...platformPatch,
      lastManualEditAt: nowIso(),
      manuallyEditedFields: Array.from(new Set([...(content.manuallyEditedFields || []), ...edited])),
    });
    if (edited.length > 0) {
      track("content_manual_edited", { contentId: content.id, fields: edited });
    }
    onToast("Cambios guardados (sin usar IA) ✏️");
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title="Editar copy, fecha y redes">
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Editás vos, sin usar IA ni gastar créditos. La pieza sigue aprobada.</p>
        {/* Redes donde se publica: chips con logo, de las configuradas en el negocio */}
        <div className="rounded-xl bg-surface-subtle p-3">
          <p className="loca-label">Redes donde se publica</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {platformOptions.map((p) => {
              const on = platforms.includes(p);
              const last = on && platforms.length === 1;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => togglePlatform(p)}
                  disabled={last}
                  aria-pressed={on}
                  title={last ? "Tiene que quedar al menos una red" : on ? `Quitar ${p}` : `Agregar ${p}`}
                  className={
                    "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium transition disabled:cursor-not-allowed " +
                    (on
                      ? "border-loca-400 bg-accent-subtle-bg text-accent-subtle-fg ring-2 ring-accent-subtle-ring"
                      : "border-border bg-card text-muted-foreground-2 hover:border-border-strong hover:bg-surface-subtle")
                  }
                >
                  <PlatformLogo channel={p} size={18} tone={on ? "color" : "mono"} />
                  {p}
                  {on && <Check className="h-3.5 w-3.5" />}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Podés agregar o quitar redes de las que configuraste en tu negocio. Tiene que quedar al menos una.
          </p>
        </div>
        {/* Copy primero y grande: es lo que más se lee/edita */}
        <Field label="Copy / caption">
          <Textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="min-h-[300px] text-[15px] leading-relaxed"
          />
        </Field>
        {/* Fecha y horario: compactos, en una franja fina */}
        <div className="flex flex-wrap items-end gap-3 rounded-xl bg-surface-subtle p-3">
          <Field label="Fecha de publicación" className="flex-1">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Horario" className="w-32">
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
        </div>
        <Button variant="success" size="lg" className="w-full" onClick={save}>
          <Check className="h-4 w-4" /> Guardar cambios
        </Button>
      </div>
    </Modal>
  );
}

// Tags de feedback visual que ve el cliente (sin tecnicismos ni prompts).
const VISUAL_FEEDBACK_TAGS = [
  "No representa mi marca",
  "Producto equivocado",
  "Servicio equivocado",
  "Persona/escena incorrecta",
  "Estilo visual incorrecto",
  "Colores incorrectos",
  "Baja calidad",
  "Texto en imagen incorrecto",
  "Formato incorrecto",
  "Quiero algo más premium",
  "Quiero algo más simple",
  "Otro",
];

// ── Cambiar imagen/video: feedback simple por tags (sin prompt/concepto) ───
type VisualEditProps = {
  business: Business;
  content: ContentItem;
  open: boolean;
  onClose: () => void;
  onToast: (m: string) => void;
};

/** Cambiar imagen/video: pieza simple (1 cambio por pieza) o carrusel (1 cambio por slide). */
export function ContentVisualEditModal(props: VisualEditProps) {
  if (props.content.format === "carrusel" && props.content.carouselSlides?.length) {
    return <CarouselVisualEditModal {...props} />;
  }
  return <SingleVisualEditModal {...props} />;
}

function SingleVisualEditModal({ business, content, open, onClose, onToast }: VisualEditProps) {
  const updateContent = useStore((s) => s.updateContent);
  const gen = useGenerators();
  const [tags, setTags] = React.useState<string[]>([]);
  const [otherText, setOtherText] = React.useState("");
  const [comment, setComment] = React.useState("");

  React.useEffect(() => {
    if (open) {
      setTags(content.selectedVisualFeedbackTags || []);
      setOtherText("");
      setComment("");
    }
  }, [open, content.id]);

  const usedChange = (content.visualChangeCount || 0) >= 1;
  const hasOther = tags.includes("Otro");
  const canSend = tags.length > 0 || otherText.trim().length > 0 || comment.trim().length > 0;

  const toggle = (t: string) =>
    setTags((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]));

  async function send() {
    if (usedChange) {
      onToast("Ya usaste el cambio incluido para esta pieza.");
      return;
    }
    const customParts = [hasOther && otherText.trim() ? otherText.trim() : "", comment.trim()].filter(Boolean);
    const customFeedback = customParts.join(" — ") || undefined;
    track(
      "content_visual_change_requested",
      { contentId: content.id, tags: tags.filter((t) => t !== "Otro"), hasCustom: !!customFeedback },
      { businessId: content.businessId }
    );

    // NUEVO-v2 fix 3: el feedback visual NO se pega al prompt ni toca la capa de
    // texto. Se traduce a una instrucción de CONCEPTO en inglés y se envía como
    // `concept` a la pipeline, que la encuadra sola. `imagePrompt` queda intacto.
    const conceptAdjust = visualFeedbackConcept(
      content.visualConcept || content.imagePrompt,
      tags.filter((t) => t !== "Otro"),
      customFeedback
    );

    // Estado "generando" + SIN imagen anterior → se ve "Eva trabajando", no la vieja.
    const updated: ContentItem = {
      ...content,
      imageUrl: undefined,
      imageStatus: "generando",
      imageError: undefined,
      selectedVisualFeedbackTags: tags,
      customVisualFeedback: customFeedback,
      visualChangeRequestedAt: nowIso(),
      visualChangeCount: (content.visualChangeCount || 0) + 1,
      status: "needs_changes",
    };
    updateContent(content.id, {
      imageUrl: undefined,
      imageStatus: "generando",
      imageError: undefined,
      selectedVisualFeedbackTags: updated.selectedVisualFeedbackTags,
      customVisualFeedback: updated.customVisualFeedback,
      visualChangeRequestedAt: updated.visualChangeRequestedAt,
      visualChangeCount: updated.visualChangeCount,
      status: "needs_changes",
    });
    onToast("Eva está preparando la nueva imagen… ✨");
    onClose();

    // Regenerar de verdad, pasando el concepto ajustado (no el prompt pisado).
    try {
      await gen.generateImage(updated, business, { concept: conceptAdjust });
      onToast("Nueva imagen lista 🎨");
    } catch (e: any) {
      onToast(e?.message || "No se pudo generar la nueva imagen. Reintentá.");
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="¿Qué querés cambiar de la imagen/video?">
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Elegí qué no te convence. Eva va a usar este feedback para preparar una nueva versión.
        </p>

        <ContentPreview content={content} business={business} className="!shadow-none" />

        {usedChange ? (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm font-medium text-amber-800 dark:text-amber-200 ring-1 ring-inset ring-amber-100 dark:ring-amber-900">
            Ya usaste el cambio incluido para esta pieza.
          </div>
        ) : (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm font-medium text-amber-800 dark:text-amber-200 ring-1 ring-inset ring-amber-100 dark:ring-amber-900">
            Recordá: tu plan incluye 1 cambio por contenido.
          </div>
        )}

        <fieldset disabled={usedChange} className="space-y-4 disabled:opacity-60">
          <VisualTagPicker tags={tags} toggle={toggle} />

          {hasOther && (
            <Field label="Contanos qué querés cambiar">
              <Textarea value={otherText} onChange={(e) => setOtherText(e.target.value)} className="min-h-[70px]" placeholder="Describí qué te gustaría distinto…" />
            </Field>
          )}

          <Field label="Agregá un comentario para Eva (opcional)">
            <Textarea value={comment} onChange={(e) => setComment(e.target.value)} className="min-h-[60px]" placeholder="Ej: que se vea el local de fondo." />
          </Field>
        </fieldset>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="primary" size="lg" className="flex-1" onClick={send} disabled={usedChange || !canSend}>
            <Sparkles className="h-4 w-4" /> Enviar cambio a Eva
          </Button>
          <Button variant="ghost" size="lg" onClick={onClose}>
            Cancelar
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// Chips de feedback visual (compartidos por pieza simple y carrusel).
function VisualTagPicker({ tags, toggle }: { tags: string[]; toggle: (t: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {VISUAL_FEEDBACK_TAGS.map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => toggle(t)}
          className={
            "rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition " +
            (tags.includes(t)
              ? "border-loca-400 bg-accent-subtle-bg text-accent-subtle-fg ring-2 ring-accent-subtle-ring"
              : "border-border bg-card text-muted-foreground-2 hover:border-border-strong hover:bg-surface-subtle")
          }
        >
          {t}
        </button>
      ))}
    </div>
  );
}

// ── Cambiar imagen de un CARRUSEL: feedback general o por slide ──────
// Regla (29-12-2026): cada slide incluye 1 cambio. General = consume el de
// cada slide que todavía lo tiene; por slide = solo el de esa. Corregir el
// texto de una slide no consume el cambio (ver lib/carousel-feedback.ts).
function CarouselVisualEditModal({ business, content, open, onClose, onToast }: VisualEditProps) {
  const updateContent = useStore((s) => s.updateContent);
  const gen = useGenerators();
  const slides = orderedSlides(content);
  const changes = carouselChanges(content);
  const [scope, setScope] = React.useState<"all" | "one">("all");
  const [slideId, setSlideId] = React.useState<string>(slides[0]?.id ?? "");
  const [tags, setTags] = React.useState<string[]>([]);
  const [otherText, setOtherText] = React.useState("");
  const [comment, setComment] = React.useState("");
  const [headline, setHeadline] = React.useState("");
  const [subheadline, setSubheadline] = React.useState("");
  const [cta, setCta] = React.useState("");

  const slide: CarouselSlide | undefined = slides.find((s) => s.id === slideId) ?? slides[0];

  React.useEffect(() => {
    if (open) {
      setScope(carouselChanges(content).canAll ? "all" : "one");
      setSlideId(slides[0]?.id ?? "");
      setTags([]);
      setOtherText("");
      setComment("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, content.id]);

  React.useEffect(() => {
    setHeadline(slide?.overlay?.headline ?? "");
    setSubheadline(slide?.overlay?.subheadline ?? "");
    setCta(slide?.overlay?.cta ?? "");
  }, [slide?.id, slide?.overlay?.headline, slide?.overlay?.subheadline, slide?.overlay?.cta]);

  const hasOther = tags.includes("Otro");
  const toggle = (t: string) => setTags((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]));
  // Caminos excluyentes: general solo si no se eligió ninguno; por slide solo
  // si no se usó el general y esa slide no gastó el suyo.
  const feedbackLeft = scope === "all" ? changes.canAll : changes.canSlides && !!slide && !slideChangeUsed(slide);
  const hasText = !!slide?.overlay && scope === "one";
  const textEdited =
    hasText &&
    (headline.trim() !== (slide?.overlay?.headline ?? "").trim() ||
      subheadline.trim() !== (slide?.overlay?.subheadline ?? "").trim() ||
      cta.trim() !== (slide?.overlay?.cta ?? "").trim());
  const hasFeedback = tags.length > 0 || otherText.trim().length > 0 || comment.trim().length > 0;
  const canSend = (hasFeedback && feedbackLeft) || textEdited;

  async function send() {
    const customParts = [hasOther && otherText.trim() ? otherText.trim() : "", comment.trim()].filter(Boolean);
    const plan = planCarouselFeedback(content, {
      scope: scope === "all" ? "all" : { slideId: slide?.id ?? "" },
      tags: hasFeedback ? tags.filter((t) => t !== "Otro") : [],
      custom: hasFeedback ? customParts.join(" — ") || undefined : undefined,
      text: hasText ? { headline, subheadline, cta } : undefined,
      now: nowIso(),
    });
    if (plan.error) {
      onToast(plan.error);
      return;
    }
    if (plan.consumesChange) {
      track(
        "content_visual_change_requested",
        { contentId: content.id, tags: tags.filter((t) => t !== "Otro"), hasCustom: customParts.length > 0, scope, slides: plan.targets.length },
        { businessId: content.businessId }
      );
    }
    if (plan.editedTextFields.length) {
      track("content_manual_edited", { contentId: content.id, fields: plan.editedTextFields.map((f) => `slide.${f}`) });
    }
    updateContent(content.id, plan.content);
    onToast(
      plan.targets.length > 1
        ? `Eva está preparando las ${plan.targets.length} slides… ✨`
        : plan.consumesChange
          ? "Eva está preparando la nueva slide… ✨"
          : "Recomponiendo la slide con el texto nuevo… ✏️"
    );
    onClose();
    const conceptById = new Map(plan.targets.map((t) => [t.slideId, t.concept]));
    try {
      await gen.generateCarouselSlides(plan.content, business, {
        slideIds: plan.targets.map((t) => t.slideId),
        conceptFor: (s) => conceptById.get(s.id),
      });
      onToast(plan.targets.length > 1 ? "Slides nuevas listas 🎨" : "Slide lista 🎨");
    } catch (e: any) {
      onToast(e?.message || "No se pudo generar la nueva slide. Reintentá.");
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="¿Qué querés cambiar del carrusel?">
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Elegí un camino: un solo pedido para todo el carrusel, o cambios slide por slide (1 por slide). Una vez que elegís uno, el otro no está disponible.
        </p>

        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm font-medium text-amber-800 dark:text-amber-200 ring-1 ring-inset ring-amber-100 dark:ring-amber-900">
          {changes.mode === "all"
            ? "Ya usaste el cambio de todo el carrusel. Todavía podés corregir el texto de cada slide."
            : changes.mode === "slides"
              ? changes.used >= changes.total
                ? "Ya usaste el cambio de todas las slides. Todavía podés corregir el texto."
                : `Estás cambiando slide por slide: ${changes.used} de ${changes.total} usados. El cambio de todo el carrusel ya no está disponible.`
              : `Todo el carrusel: 1 pedido. Slide por slide: 1 cambio por cada una de las ${changes.total} slides.`}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setScope("all")}
            disabled={!changes.canAll}
            className={
              "disabled:opacity-40 " +
              "rounded-xl border px-3 py-2 text-sm font-semibold transition " +
              (scope === "all" ? "border-loca-400 bg-accent-subtle-bg text-accent-subtle-fg ring-2 ring-accent-subtle-ring" : "border-border bg-card text-muted-foreground-2 hover:bg-surface-subtle")
            }
          >
            Todo el carrusel
          </button>
          <button
            type="button"
            onClick={() => setScope("one")}
            disabled={changes.mode === "all" && !slides.some((x) => x.overlay)}
            className={
              "disabled:opacity-40 " +
              "rounded-xl border px-3 py-2 text-sm font-semibold transition " +
              (scope === "one" ? "border-loca-400 bg-accent-subtle-bg text-accent-subtle-fg ring-2 ring-accent-subtle-ring" : "border-border bg-card text-muted-foreground-2 hover:bg-surface-subtle")
            }
          >
            Una slide
          </button>
        </div>

        {scope === "one" ? (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {slides.map((s, i) => {
              const used = slideChangeUsed(s);
              const selected = s.id === slide?.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSlideId(s.id)}
                  className={
                    "relative w-[72px] shrink-0 overflow-hidden rounded-xl border bg-surface-muted transition " +
                    (selected ? "border-loca-400 ring-2 ring-accent-subtle-ring" : "border-border hover:border-border-strong")
                  }
                  aria-label={`Slide ${i + 1}`}
                >
                  <div className="aspect-[4/5] w-full">
                    {s.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.imageUrl} alt={`Slide ${i + 1}`} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-muted-foreground">{s.imageStatus === "generando" ? "…" : "—"}</div>
                    )}
                  </div>
                  <span className="absolute left-1 top-1 rounded-full bg-black/60 px-1.5 text-[10px] font-bold text-white">{i + 1}</span>
                  {used && <span className="absolute bottom-1 right-1 rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-white">usado</span>}
                </button>
              );
            })}
          </div>
        ) : (
          <ContentPreview content={content} business={business} className="!shadow-none" />
        )}

        <fieldset disabled={!feedbackLeft} className="space-y-4 disabled:opacity-60">
          {!feedbackLeft && scope === "one" && slide && (
            <p className="text-xs text-muted-foreground">
              {changes.mode === "all" ? "Ya usaste el cambio de todo el carrusel." : `Ya usaste el cambio de la slide ${slide.order + 1}.`} Podés corregir su texto abajo.
            </p>
          )}
          <VisualTagPicker tags={tags} toggle={toggle} />
          {hasOther && (
            <Field label="Contanos qué querés cambiar">
              <Textarea value={otherText} onChange={(e) => setOtherText(e.target.value)} className="min-h-[70px]" placeholder="Describí qué te gustaría distinto…" />
            </Field>
          )}
          <Field label="Agregá un comentario para Eva (opcional)">
            <Textarea value={comment} onChange={(e) => setComment(e.target.value)} className="min-h-[60px]" placeholder={scope === "all" ? "Ej: que todas las slides tengan el local de fondo." : "Ej: que se vea el producto más grande."} />
          </Field>
        </fieldset>

        {hasText && (
          <div className="space-y-2 rounded-2xl border border-border bg-surface-subtle p-3">
            <p className="text-sm font-semibold text-foreground">Texto de la slide {(slide?.order ?? 0) + 1}</p>
            <p className="text-xs text-muted-foreground">Corregir el texto no consume el cambio: la slide se vuelve a componer con el texto nuevo.</p>
            <Field label="Titular">
              <Input value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={90} />
            </Field>
            <Field label="Bajada (opcional)">
              <Input value={subheadline} onChange={(e) => setSubheadline(e.target.value)} maxLength={160} />
            </Field>
            <Field label="Botón / CTA (opcional)">
              <Input value={cta} onChange={(e) => setCta(e.target.value)} maxLength={48} />
            </Field>
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="primary" size="lg" className="flex-1" onClick={send} disabled={!canSend}>
            <Sparkles className="h-4 w-4" /> {scope === "all" ? "Enviar cambio a Eva" : textEdited && !hasFeedback ? "Guardar texto y recomponer" : "Enviar cambio a Eva"}
          </Button>
          <Button variant="ghost" size="lg" onClick={onClose}>
            Cancelar
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ── Deck de revisión ─────────────────────────────────────────
export function ContentReviewDeck({
  business,
  contents,
  onToast,
}: {
  business: Business;
  contents: ContentItem[];
  onToast: (m: string) => void;
}) {
  const router = useRouter();
  const updateContent = useStore((s) => s.updateContent);
  const calendars = useStore((s) => s.calendars);

  // La cola muestra SOLO las pendientes (aprobadas y publicadas viven en sus
  // tabs). Se recuerda la pieza actual por id, no por posición: si se edita la
  // fecha y cambia el orden, se sigue viendo la misma pieza (bug 29-12-2026).
  const [currentId, setCurrentId] = React.useState<string | null>(null);
  const [manualOpen, setManualOpen] = React.useState(false);
  const [visualOpen, setVisualOpen] = React.useState(false);

  const dateOf = React.useCallback((c: ContentItem) => contentDate(c, calendars), [calendars]);
  const isPending = React.useCallback((c: ContentItem) => bucketOf(c, dateOf(c)) === "revision", [dateOf]);

  const ordered = React.useMemo(
    () => contents.filter(isPending).sort((a, b) => dateOf(a).localeCompare(dateOf(b))),
    [contents, isPending, dateOf]
  );

  const foundIndex = currentId ? ordered.findIndex((c) => c.id === currentId) : -1;
  const index = foundIndex >= 0 ? foundIndex : 0;
  const current = ordered[index];

  React.useEffect(() => {
    // Sin pieza actual (o ya no está en la cola): quedarse en la primera pendiente.
    if (current && current.id !== currentId) setCurrentId(current.id);
  }, [current, currentId]);

  if (ordered.length === 0 && contents.length > 0) {
    return (
      <Card className="flex flex-col items-center px-6 py-14 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300">
          <PartyPopper className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-foreground">Todo aprobado 🎉</h2>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">Tus contenidos están listos para publicar.</p>
        <Button className="mt-5" onClick={() => router.push("/calendar")}>
          <CalendarClock className="h-4 w-4" /> Ver calendario de contenidos aprobados
        </Button>
      </Card>
    );
  }

  if (!current) return null;

  const goTo = (i: number) => {
    const target = ordered[Math.max(0, Math.min(ordered.length - 1, i))];
    if (target) setCurrentId(target.id);
  };

  function approve() {
    // Siguiente pendiente a partir de la pieza real (no de la posición): la
    // aprobada sale de la cola y el resto conserva su orden.
    const next = ordered[index + 1] ?? ordered[index - 1] ?? null;
    updateContent(current.id, { status: "aprobado" });
    // firstPass = "aprobado de una": sin feedback de copy, sin edición
    // manual y sin cambio de imagen (campos de auditoría del ContentItem).
    track(
      "content_approved",
      {
        contentId: current.id,
        format: current.format,
        channel: current.channel,
        firstPass:
          (current.feedbackHistory?.length ?? 0) === 0 &&
          (current.manuallyEditedFields?.length ?? 0) === 0 &&
          (current.visualChangeCount ?? 0) === 0,
      },
      { businessId: current.businessId }
    );
    onToast("Aprobado. Vamos con la siguiente.");
    setCurrentId(next ? next.id : null);
  }

  const platforms = contentPlatforms(current.channel, current.distributionPlatforms, business.marketingChannels, current.platformsEdited);

  return (
    <div className="space-y-3">
      {/* Encabezado compacto: plataforma + formato · progreso + navegación (item 9) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setManualOpen(true)}
          title="Agregar o quitar redes"
          className="flex items-center gap-2.5 rounded-xl text-left transition hover:bg-surface-subtle"
        >
          <PlatformLogos channels={platforms} size={32} />
          <div>
            <p className="text-sm font-bold leading-tight text-foreground">
              {platforms.join(" + ")} <PencilLine className="ml-0.5 inline h-3 w-3 text-muted-foreground" />
            </p>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">{typeTag(current.format)}</span>
              {current.status === "needs_changes" && <Badge tone="yellow">Con cambios</Badge>}
            </div>
          </div>
        </button>
        <div className="flex items-center gap-2">
          <span className="text-xs text-faint">
            Pieza {index + 1}/{ordered.length} por revisar
          </span>
          <button
            onClick={() => goTo(index - 1)}
            disabled={index === 0}
            className="rounded-full border border-border bg-card p-1.5 text-muted-foreground transition hover:bg-surface-subtle disabled:opacity-40"
            aria-label="Anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => goTo(index + 1)}
            disabled={index === ordered.length - 1}
            className="rounded-full border border-border bg-card p-1.5 text-muted-foreground transition hover:bg-surface-subtle disabled:opacity-40"
            aria-label="Siguiente"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Desktop: visual izquierda, copy/datos derecha */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <div className="mx-auto max-w-[440px] lg:mx-0">
            <ContentPreview content={current} business={business} />
            <div className="mt-3 flex items-center justify-center gap-2 lg:justify-start">
              <CalendarClock className="h-4 w-4 text-loca-500" />
              <span className="text-sm font-semibold text-foreground-muted">{publishLabel(dateOf(current), current.scheduledTime)}</span>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <Card className="overflow-hidden p-5">
            <p className="overflow-wrap-anywhere whitespace-pre-wrap break-words text-[15px] leading-relaxed text-foreground-muted">{current.caption}</p>
          </Card>

          <div className="space-y-2.5">
            <Button variant="success" size="xl" className="w-full" onClick={approve}>
              <Check className="h-5 w-5" /> Aprobar
            </Button>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Button variant="outline" size="lg" className="flex-1" onClick={() => setManualOpen(true)}>
                <PencilLine className="h-4 w-4" /> Editar copy, fecha y redes
              </Button>
              <Button variant="outline" size="lg" className="flex-1" onClick={() => setVisualOpen(true)}>
                <ImageIcon className="h-4 w-4" /> Cambiar imagen/video
              </Button>
            </div>
            <p className="text-center text-xs text-faint">
              {current.format === "carrusel" && current.carouselSlides?.length ? (
                <>
                  {carouselChanges(current).mode === "all"
                    ? "Cambio de todo el carrusel usado."
                    : carouselChanges(current).mode === "slides"
                      ? `Cambios slide por slide: ${carouselChanges(current).used} de ${carouselChanges(current).total} usados.`
                      : "Incluye 1 cambio: todo el carrusel de una vez, o slide por slide (1 por slide)."}{" "}
                  Editar copy, fecha o el texto de una slide no lo consume.
                </>
              ) : (
                <>
                  Este contenido incluye <span className="font-semibold text-muted-foreground">1 cambio</span>. Editar copy/fecha/hora no lo consume.
                </>
              )}
            </p>
          </div>
        </div>
      </div>

      <ContentManualEditModal business={business} content={current} open={manualOpen} onClose={() => setManualOpen(false)} onToast={onToast} />
      <ContentVisualEditModal business={business} content={current} open={visualOpen} onClose={() => setVisualOpen(false)} onToast={onToast} />
    </div>
  );
}
