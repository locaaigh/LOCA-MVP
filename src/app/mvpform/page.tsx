import type { Metadata } from "next";
import { SiteNav } from "@/components/marketing/site-nav";
import { SiteFooter } from "@/components/marketing/site-footer";
import { MvpFormEmbed } from "./mvp-form-embed";

export const metadata: Metadata = {
  title: "Sumate al MVP — LOCA",
  description: "Contanos de tu negocio y empezá a usar LOCA.",
  // Landing de campaña: no se indexa ni va al sitemap.
  robots: { index: false, follow: false },
};

export default function MvpFormPage() {
  return (
    <main className="min-h-screen">
      <SiteNav />

      <section className="loca-hero-bg">
        <div className="mx-auto max-w-2xl px-5 pb-8 pt-16 text-center sm:px-6 sm:pt-24">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">MVP</p>
          <h1 className="mx-auto mt-3 text-balance text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            Sumate al MVP de LOCA.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-balance text-lg text-muted-foreground-2">
            Completá el formulario y seguís directo al onboarding para armar tu negocio con Eva.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-2xl px-5 pb-24 sm:px-6">
        <MvpFormEmbed />
      </section>

      <SiteFooter />
    </main>
  );
}
