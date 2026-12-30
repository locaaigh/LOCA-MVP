import { ContactForm } from "@/components/marketing/contact-form";
import { Portada } from "@/components/marketing/pieces";
import { MarketingShell } from "@/components/marketing/shell";
import { meta } from "@/lib/marketing/seo";

export const metadata = meta({
  titulo: "Contacto para agencias y varias marcas | LOCA",
  descripcion: "¿Manejás varias marcas, sos una agencia o necesitás más volumen que el plan Full? Contanos qué necesitás y te respondemos por mail.",
  ruta: "/contacto",
});

export default function ContactoPage() {
  return (
    <MarketingShell>
      <Portada titulo="¿Varias marcas? Hablemos.">
        Si sos una agencia o necesitás más volumen que el plan Full, contanos qué necesitás. Te respondemos por mail.
      </Portada>
      <section data-seccion="formulario" className="mx-auto max-w-6xl px-5 pb-40">
        <ContactForm />
      </section>
    </MarketingShell>
  );
}
