import Link from "next/link";
import { NAV_LINKS, appHref, SUPPORT_EMAIL } from "@/lib/marketing/config";
import { SEGMENTOS } from "@/lib/marketing/segmentos";
import { LocaLogo } from "./logo";

export function SiteFooter() {
  return (
    <footer data-seccion="pie" data-fondo="negro" className="bg-marca-negro text-white">
      <div className="mx-auto max-w-6xl px-5 py-16">
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <LocaLogo className="h-12 w-auto text-marca-rosa" />
            <p className="mt-5 max-w-[26ch] text-marca-gris">Una agencia de marketing hecha con inteligencia artificial. Eva trabaja, vos aprobás.</p>
          </div>
          <Col title="LOCA">
            {NAV_LINKS.map((l) => <Item key={l.href} href={l.href}>{l.label}</Item>)}
            <Item href="/contacto">Contacto</Item>
          </Col>
          <Col title="Para quién">
            {SEGMENTOS.map((s) => <Item key={s.slug} href={`/para/${s.slug}`}>{s.nombre}</Item>)}
          </Col>
          <Col title="Tu cuenta">
            <Item href={appHref("/login")}>Entrar</Item>
            <Item href={appHref("/demo")}>Ver la demo</Item>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="text-marca-gris hover:text-white">{SUPPORT_EMAIL}</a>
          </Col>
        </div>
        <div className="mt-14 flex flex-col gap-3 border-t border-white/15 pt-6 text-[15px] text-marca-gris sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} LOCA</p>
          <nav className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/legal/privacy" className="hover:text-white">Privacidad</Link>
            <Link href="/legal/terms" className="hover:text-white">Términos</Link>
            <Link href="/legal/meta-data-deletion" className="hover:text-white">Eliminación de datos</Link>
          </nav>
        </div>
        <p className="mt-5 text-[13px] leading-relaxed text-[#8F8F8F]">
          LOCA es operada por INFINIDAD S.R.L. Los pagos se procesan con Stripe y los cobra LH DIGITAL.
        </p>
      </div>
    </footer>
  );
}

function Col({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="font-display text-lg font-semibold">{title}</p>
      <div className="mt-3 flex flex-col gap-2">{children}</div>
    </div>
  );
}

function Item({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="text-marca-gris hover:text-white">{children}</Link>;
}
