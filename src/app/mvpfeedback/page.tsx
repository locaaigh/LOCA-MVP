import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand";
import { MvpFeedbackEmbed } from "./mvp-feedback-embed";

export const metadata: Metadata = {
  title: "Feedback del MVP — LOCA",
  description: "Contanos cómo te fue usando LOCA.",
  robots: { index: false, follow: false },
};

export default function MvpFeedbackPage() {
  return (
    <main className="loca-soft-bg min-h-screen px-5 py-10 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between">
          <Link href="/dashboard" aria-label="LOCA — dashboard" className="transition hover:opacity-80">
            <Logo className="text-2xl" />
          </Link>
          <Link href="/dashboard" className="text-sm font-medium text-muted-foreground-2 transition hover:text-foreground">
            Volver al dashboard
          </Link>
        </div>

        <div className="mt-10 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">MVP</p>
          <h1 className="mt-3 text-balance text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            ¿Cómo te fue con LOCA?
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-balance text-base text-muted-foreground-2">
            Tu feedback define qué construimos después. Son unos minutos.
          </p>
        </div>

        <div className="mt-8">
          <MvpFeedbackEmbed />
        </div>
      </div>
    </main>
  );
}
