import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand";
import { ForceLightTheme } from "@/components/force-light-theme";
import { MvpFeedbackEmbed } from "./mvp-feedback-embed";

export const metadata: Metadata = {
  title: "Feedback del MVP — LOCA",
  description: "Contanos cómo te fue usando LOCA.",
  robots: { index: false, follow: false },
};

export default function MvpFeedbackPage() {
  return (
    <main className="force-light min-h-screen bg-white px-5 py-10 text-foreground sm:px-6">
      <ForceLightTheme />
      <div className="mx-auto max-w-2xl">
        <div className="flex justify-center">
          <Link href="/dashboard" aria-label="LOCA — dashboard" className="transition hover:opacity-80">
            <Logo className="text-3xl" />
          </Link>
        </div>

        <div className="mt-8 text-center">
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
