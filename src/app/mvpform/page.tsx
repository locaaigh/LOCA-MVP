import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand";
import { ForceLightTheme } from "@/components/force-light-theme";
import { MvpFormEmbed } from "./mvp-form-embed";

export const metadata: Metadata = {
  title: "Sumate al MVP — LOCA",
  description: "Contanos de tu negocio y empezá a usar LOCA.",
  // Landing de campaña: no se indexa ni va al sitemap.
  robots: { index: false, follow: false },
};

/** Página limpia: sin nav ni footer, solo logo centrado + form. */
export default function MvpFormPage() {
  return (
    <main className="force-light min-h-screen bg-white px-5 py-10 text-foreground sm:px-6">
      <ForceLightTheme />
      <div className="mx-auto max-w-2xl">
        <div className="flex justify-center">
          <Link href="/" aria-label="LOCA — inicio" className="transition hover:opacity-80">
            <Logo className="text-3xl" />
          </Link>
        </div>

        <div className="mt-8 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">MVP</p>
          <h1 className="mt-3 text-balance text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Sumate al MVP de LOCA.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-balance text-base text-muted-foreground-2">
            Completá el formulario y seguís directo al onboarding para armar tu negocio con Eva.
          </p>
        </div>

        <div className="mt-8">
          <MvpFormEmbed />
        </div>
      </div>
    </main>
  );
}
