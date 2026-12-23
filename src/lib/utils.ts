import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function uid(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

/**
 * Parsea una fecha para mostrarla. Un string "yyyy-mm-dd" (sin hora) se toma
 * como fecha LOCAL: `new Date("2026-08-24")` es medianoche UTC y en Argentina
 * (UTC-3) cae al día anterior, lo que mostraba "23/08" para una pieza del 24.
 * Un ISO con hora se parsea normal.
 */
export function parseDate(iso: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(iso);
}

export function formatDate(iso: string): string {
  try {
    const d = parseDate(iso);
    return d.toLocaleDateString("es-AR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function formatDateShort(iso: string): string {
  try {
    const d = parseDate(iso);
    return d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" });
  } catch {
    return iso;
  }
}

export function weekdayEs(iso: string): string {
  try {
    return parseDate(iso).toLocaleDateString("es-AR", { weekday: "short" });
  } catch {
    return "";
  }
}

// CSV helpers
export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const escape = (v: unknown) => {
    const s = v == null ? "" : Array.isArray(v) ? v.join(" | ") : String(v);
    if (s.includes('"') || s.includes(",") || s.includes("\n")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => escape(row[h])).join(","));
  }
  return lines.join("\n");
}

export function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadDataUrl(filename: string, dataUrl: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// Genera fechas de calendario distribuidas en el mes (a partir de mañana)
export function spreadDates(count: number, startFrom = new Date()): string[] {
  const dates: string[] = [];
  const start = new Date(startFrom);
  start.setDate(start.getDate() + 1);
  // distribuir a lo largo de ~30 días
  const span = 30;
  const step = span / count;
  for (let i = 0; i < count; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + Math.round(i * step));
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}
