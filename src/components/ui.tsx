"use client";

import { cn } from "@/lib/utils";
import { normalizeChipValues } from "@/lib/sanitize";
import { Loader2, X } from "lucide-react";
import { Eva } from "@/components/marketing/eva";
import * as React from "react";

// ── Button ───────────────────────────────────────────────────
type Variant = "primary" | "secondary" | "ghost" | "outline" | "danger" | "lima" | "success";
type Size = "sm" | "md" | "lg" | "xl";

// Botones de marca (docs/BRAND-PRODUCTO.md §4): redondos, sin sombra ni degradado.
// Hover del rosa y del verde: negro en claro, blanco con texto negro en oscuro
// (foreground/background se invierten solos con el tema).
const VARIANTS: Record<Variant, string> = {
  primary: "bg-marca-rosa text-white hover:bg-foreground hover:text-background active:scale-[0.98]",
  // Verde = aprobar. No se usa verde para otra acción.
  success: "bg-marca-verde text-white hover:bg-foreground hover:text-background active:scale-[0.98]",
  // El lima del MVP ya no existe: queda como alias del principal.
  lima: "bg-marca-rosa text-white hover:bg-foreground hover:text-background active:scale-[0.98]",
  secondary: "border-2 border-foreground bg-transparent text-foreground hover:bg-foreground hover:text-background active:scale-[0.98]",
  outline: "border-2 border-border bg-transparent text-foreground hover:border-foreground active:scale-[0.98]",
  ghost: "text-foreground-muted hover:bg-surface-muted hover:text-foreground",
  // Naranja = advertencia y error. Lleva texto negro: el blanco no se lee.
  danger: "bg-marca-naranja text-marca-negro hover:bg-foreground hover:text-background active:scale-[0.98]",
};
const SIZES: Record<Size, string> = {
  sm: "h-9 px-4 text-[14px]",
  md: "h-11 px-6 text-[16px]",
  lg: "h-[3.25rem] px-7 text-[19px]",
  xl: "h-16 px-9 text-[19px]",
};

export function Button({
  variant = "primary",
  size = "md",
  loading,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full font-display font-bold leading-[1.2] transition-colors duration-150 outline-none focus-visible:ring-[3px] focus-visible:ring-foreground focus-visible:ring-offset-[3px] focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100",
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

// ── Card ─────────────────────────────────────────────────────
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("loca-card p-6", className)} {...props} />;
}

// ── Badge ────────────────────────────────────────────────────
// Avisos y etiquetas: fondo del color al 12-15 %, texto negro (blanco en oscuro).
// Color solo si significa algo: rosa por aprobar, verde aprobado, naranja falta algo.
const BADGE_TONES: Record<string, string> = {
  default: "bg-surface-muted text-foreground",
  pink: "bg-marca-rosa/15 text-foreground",
  lima: "bg-marca-verde/15 text-foreground",
  green: "bg-marca-verde/15 text-foreground",
  yellow: "bg-marca-naranja/15 text-foreground",
  red: "bg-marca-naranja/15 text-foreground",
  blue: "bg-surface-muted text-foreground",
};
export function Badge({
  tone = "default",
  className,
  children,
}: {
  tone?: keyof typeof BADGE_TONES;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-semibold",
        BADGE_TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

// ── Inputs ───────────────────────────────────────────────────
export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn("loca-input", props.className)} />;
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn("loca-input min-h-[90px]", props.className)} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn("loca-input", props.className)} />;
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  // Asocia el label con el control (a11y): tocar el label enfoca el input y los
  // lectores de pantalla anuncian el nombre del campo.
  const genId = React.useId();
  const el = React.isValidElement(children) ? (children as React.ReactElement) : null;
  const existingId = el?.props?.id as string | undefined;
  const fieldId = el ? existingId || genId : undefined;
  const control = el && !existingId ? React.cloneElement(el, { id: genId }) : children;
  return (
    <div className={className}>
      <label htmlFor={fieldId} className="loca-label">
        {label}
      </label>
      {control}
      {hint && <p className="mt-1 text-xs text-muted-foreground-2">{hint}</p>}
    </div>
  );
}

// ── Multi-select por tags (chips) ────────────────────────────
export function ChipSelect({
  options,
  value,
  onChange,
  allowCustom,
}: {
  options: string[];
  value: string[];
  onChange: (v: string[]) => void;
  allowCustom?: boolean;
}) {
  const [custom, setCustom] = React.useState("");
  const chips = React.useMemo(() => normalizeChipValues(value), [value]);
  const toggle = (opt: string) => {
    onChange(chips.includes(opt) ? chips.filter((v) => v !== opt) : [...chips, opt]);
  };
  const addCustom = () => {
    const c = custom.trim();
    if (c && !chips.includes(c)) onChange([...chips, c]);
    setCustom("");
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => toggle(opt)}
            className={cn(
              "rounded-full border-2 px-4 py-1.5 text-[15px] font-semibold transition-colors",
              chips.includes(opt)
                ? "border-marca-rosa bg-marca-rosa/10 text-foreground"
                : "border-border bg-transparent text-foreground-muted hover:border-foreground"
            )}
          >
            {opt}
          </button>
        ))}
        {chips
          .filter((v) => !options.includes(v))
          .map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => toggle(v)}
              className="rounded-full border-2 border-marca-rosa bg-marca-rosa/10 px-4 py-1.5 text-[15px] font-semibold text-foreground"
            >
              {v} ✕
            </button>
          ))}
      </div>
      {allowCustom && (
        <div className="mt-2 flex gap-2">
          <Input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustom();
              }
            }}
            placeholder="Agregar otro…"
            className="h-8 text-xs"
          />
          <Button type="button" size="sm" variant="outline" onClick={addCustom}>
            Agregar
          </Button>
        </div>
      )}
    </div>
  );
}

// ── Modal / Drawer ───────────────────────────────────────────
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  /** Barra de acciones fija al pie del modal (no scrollea con el contenido). */
  footer?: React.ReactNode;
}) {
  const titleId = React.useId();
  const dialogRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-overlay/50 animate-fade-in" onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-border bg-card shadow-pop outline-none animate-fade-in-up sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
          <h2 id={titleId} className="font-display text-[20px] font-bold text-foreground">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-2 text-foreground-muted transition hover:bg-surface-muted hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-6">{children}</div>
        {footer && (
          <div className="border-t border-border-subtle bg-card px-6 py-4">{footer}</div>
        )}
      </div>
    </div>
  );
}

// ── Spinner de Eva ───────────────────────────────────────────
export const EVA_THINKING_WEB = [
  "Estoy analizando todo…",
  "Estoy entendiendo tu negocio…",
  "Estoy buscando cuál es tu público…",
  "Sigo investigando tu página…",
] as const;

export const EVA_THINKING_MD = [
  "Estoy leyendo tu resumen…",
  "Estoy entendiendo tu negocio…",
  "Estoy organizando los datos…",
  "Revisando lo que falta…",
] as const;

export function EvaLoading({
  text = "Eva está preparando todo…",
  messages,
  intervalMs = 2800,
  hint = "Esto tarda solo unos segundos.",
}: {
  text?: string;
  messages?: readonly string[];
  intervalMs?: number;
  hint?: string | null;
}) {
  const lines = messages?.length ? [...messages] : [text];
  const [index, setIndex] = React.useState(0);

  React.useEffect(() => {
    setIndex(0);
  }, [lines.join("|")]);

  React.useEffect(() => {
    if (lines.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % lines.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [lines.length, intervalMs]);

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
      {/* Eva trabajando, sostenida mientras dura la espera (docs/BRAND-PRODUCTO.md §5) */}
      <Eva estado="trabajando" className="w-28" />
      <p key={index} className="mt-2 min-h-[1.25rem] animate-fade-in-up font-display text-[20px] font-bold text-foreground">
        {lines[index]}
      </p>
      {hint ? <p className="text-[15px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

// ── Header de página (título + subtítulo + acciones) ─────────
export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
      <div>
        <h1 className="font-display text-[28px] font-extrabold leading-[1.1] text-foreground sm:text-[34px]">{title}</h1>
        {subtitle && <p className="mt-2 text-[17px] text-muted-foreground">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

// ── Label de sección (uppercase sutil) ───────────────────────
export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-display text-[15px] font-semibold text-muted-foreground">{children}</p>
  );
}

// ── Estado vacío reutilizable ────────────────────────────────
export function EmptyState({
  title,
  description,
  children,
}: {
  /** Se acepta por compatibilidad: la pantalla vacía ahora la ilustra Eva. */
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center border-0 px-6 py-16 text-center">
      {/* Pantalla vacía: Eva guiña, un consejo (docs/BRAND-PRODUCTO.md §5). El ícono queda como apoyo. */}
      <Eva reaccion="guino" className="w-24" />
      <h2 className="mt-5 font-display text-[22px] font-bold text-foreground">{title}</h2>
      {description && <p className="mt-2 max-w-sm text-[17px] text-muted-foreground">{description}</p>}
      {children && <div className="mt-6 flex flex-wrap items-center justify-center gap-2">{children}</div>}
    </Card>
  );
}

// ── Toast simple ─────────────────────────────────────────────
export function useToast() {
  const [msg, setMsg] = React.useState<string | null>(null);
  const show = React.useCallback((m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(null), 2200);
  }, []);
  const node = msg ? (
    <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-foreground px-5 py-2.5 text-[15px] font-semibold text-background">
      {msg}
    </div>
  ) : null;
  return { show, node };
}
