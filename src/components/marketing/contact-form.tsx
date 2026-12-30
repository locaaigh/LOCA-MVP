"use client";

import { useRef, useState } from "react";
import { Eva } from "./eva";
import { medir } from "./medicion";
import { SUPPORT_EMAIL } from "@/lib/marketing/config";

/** Formulario de contacto para el plan Enterprise / agencias. */
export function ContactForm() {
  const [form, setForm] = useState({ name: "", email: "", company: "", volume: "", message: "" });
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const empezo = useRef(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    setStatus("loading");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      setStatus(res.ok ? "done" : "error");
      medir("web_contacto", { estado: res.ok ? "enviado" : "error", volumen: form.volume });
    } catch {
      setStatus("error");
      medir("web_contacto", { estado: "error" });
    }
  }

  if (status === "done") {
    return (
      <div className="max-w-2xl rounded-3xl border-2 border-marca-negro p-8 sm:p-12" role="status">
        <Eva reaccion="feliz" className="w-28" />
        <h2 className="mt-8 font-display text-3xl font-bold">Recibido.</h2>
        <p className="mt-2 text-xl">Te escribimos a {form.email}.</p>
      </div>
    );
  }

  const campo = "mt-1.5 block w-full rounded-xl border-2 border-marca-negro bg-white px-4 py-3 text-[17px] focus:border-marca-rosa focus:outline-none";
  const etiqueta = "block font-display text-[17px] font-semibold";

  return (
    <form onSubmit={submit} onFocusCapture={() => { if (!empezo.current) { empezo.current = true; medir("web_contacto", { estado: "empezo" }); } }} className="max-w-2xl space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <label className={etiqueta}>Nombre<input className={campo} value={form.name} onChange={set("name")} autoComplete="name" required /></label>
        <label className={etiqueta}>Email<input className={campo} type="email" value={form.email} onChange={set("email")} autoComplete="email" required /></label>
        <label className={etiqueta}>Empresa o agencia<input className={campo} value={form.company} onChange={set("company")} autoComplete="organization" /></label>
        <label className={etiqueta}>
          Piezas por mes
          <select className={campo} value={form.volume} onChange={set("volume")}>
            <option value="">Elegí una opción</option>
            <option value="20-50">20 a 50</option>
            <option value="50-100">50 a 100</option>
            <option value="100+">Más de 100</option>
            <option value="agencia">Soy agencia o tengo varias marcas</option>
          </select>
        </label>
      </div>
      <label className={etiqueta}>Qué necesitás<textarea className={`${campo} min-h-[140px]`} value={form.message} onChange={set("message")} /></label>
      {status === "error" && (
        <div role="alert" className="flex items-center gap-4">
          <Eva estado="triste" quieta className="w-16 shrink-0" />
          <p>No pudimos enviarlo. Probá de nuevo o escribinos a {SUPPORT_EMAIL}.</p>
        </div>
      )}
      <button type="submit" disabled={status === "loading"} className="w-full rounded-full bg-marca-rosa px-8 py-4 font-display text-[20px] font-bold text-white transition-colors hover:bg-marca-negro disabled:opacity-60 sm:w-auto">
        {status === "loading" ? "Enviando…" : "Enviar"}
      </button>
    </form>
  );
}
