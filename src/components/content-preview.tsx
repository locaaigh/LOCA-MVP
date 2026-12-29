"use client";

import { useEffect, useState } from "react";
import type { Business, CarouselSlide, ContentItem } from "@/lib/types";
import { brandedPlaceholder } from "@/lib/placeholder";
import { cn } from "@/lib/utils";
import { EvaWorking } from "./eva-working";
import { ChevronLeft, ChevronRight } from "lucide-react";

const ASPECT: Record<string, string> = {
  "1:1": "aspect-square",
  "4:5": "aspect-[4/5]",
  "9:16": "aspect-[9/16]",
  "1.91:1": "aspect-[1.91/1]", // ← NUEVO-v2
};

function placeholderFor(status: ContentItem["imageStatus"], error?: string): string {
  return status === "generando"
    ? "Generando imagen con IA…"
    : status === "error"
      ? error || "Error al generar imagen"
      : status === "pendiente"
        ? "Sin imagen — generá una desde la pieza"
        : "Imagen no disponible";
}

// Preview de la pieza: muestra la imagen REAL limpia, sin texto/CTA encima
// (para no hacer creer que la imagen incluye esos textos). El logo de la red
// lo agrega la card; el copy va debajo. Ver PLAN-v2 (imagen limpia en aprobados).
// Carrusel: se navega slide por slide (flechas + puntos); la portada es la slide 0.
export function ContentPreview({
  content,
  business,
  className,
}: {
  content: ContentItem;
  business: Business;
  className?: string;
}) {
  const slides =
    content.format === "carrusel" && content.carouselSlides?.length
      ? [...content.carouselSlides].sort((a, b) => a.order - b.order)
      : null;
  if (slides) return <CarouselPreview content={content} slides={slides} business={business} className={className} />;

  // Imagen real generada: se muestra en su PROPORCIÓN ORIGINAL, sin recortar
  // (es lo que se va a publicar). El placeholder sí usa el formato pedido.
  const hasRealImage = !!content.imageUrl;
  const img =
    content.imageUrl ||
    brandedPlaceholder({
      format: content.imageFormat,
      label: business.name,
      concept: placeholderFor(content.imageStatus, content.imageError),
    });
  const brandColor = business.brandColors?.[0] || "#ec4899";

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-2xl bg-surface-muted shadow-soft",
        !hasRealImage && ASPECT[content.imageFormat],
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={img}
        alt={content.title}
        className={hasRealImage ? "block h-auto w-full" : "absolute inset-0 h-full w-full object-cover"}
      />
      {/* Imagen limpia: sin marca / texto / CTA superpuestos. La red social se
          indica con el logo que agrega la card, y el copy va debajo. */}
      {/* Mientras Eva genera la imagen: overlay animado en vez del placeholder "LOCA" (item 12) */}
      {content.imageStatus === "generando" && !content.imageUrl && <EvaWorking brandColor={brandColor} />}
    </div>
  );
}

function CarouselPreview({
  content,
  slides,
  business,
  className,
}: {
  content: ContentItem;
  slides: CarouselSlide[];
  business: Business;
  className?: string;
}) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (i > slides.length - 1) setI(0);
  }, [slides.length, i]);
  const slide = slides[Math.min(i, slides.length - 1)];
  const hasRealImage = !!slide?.imageUrl;
  const img =
    slide?.imageUrl ||
    brandedPlaceholder({
      format: content.imageFormat,
      label: business.name,
      concept: slide ? placeholderFor(slide.imageStatus, slide.imageError) : "Sin slides",
    });
  const brandColor = business.brandColors?.[0] || "#ec4899";
  // Botones dentro de un <Link>: no navegar ni propagar.
  const go = (e: React.MouseEvent, d: number) => {
    e.preventDefault();
    e.stopPropagation();
    // Sin "wrap": en la última no se vuelve a la primera (Sebi, 28-12-2026).
    setI((v) => Math.max(0, Math.min(slides.length - 1, v + d)));
  };

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-2xl bg-surface-muted shadow-soft",
        !hasRealImage && ASPECT[content.imageFormat],
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={img}
        alt={`${content.title} — slide ${i + 1}`}
        className={hasRealImage ? "block h-auto w-full" : "absolute inset-0 h-full w-full object-cover"}
      />
      {slide?.imageStatus === "generando" && !slide.imageUrl && <EvaWorking brandColor={brandColor} />}
      {slides.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Slide anterior"
            onClick={(e) => go(e, -1)}
            disabled={i === 0}
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-1.5 text-white transition hover:bg-black/70 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Slide siguiente"
            onClick={(e) => go(e, 1)}
            disabled={i >= slides.length - 1}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-1.5 text-white transition hover:bg-black/70 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="absolute bottom-2 left-0 right-0 flex items-center justify-center gap-1.5">
            {slides.map((s, k) => (
              <span
                key={s.id}
                className={cn(
                  "h-1.5 w-1.5 rounded-full transition",
                  k === i ? "bg-white" : s.imageStatus === "error" ? "bg-red-400/80" : "bg-white/50"
                )}
              />
            ))}
          </div>
          <span className="absolute right-2 top-2 rounded-full bg-black/50 px-2 py-0.5 text-[11px] font-bold text-white">
            {i + 1}/{slides.length}
          </span>
        </>
      )}
    </div>
  );
}
