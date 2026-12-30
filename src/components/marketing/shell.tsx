import { fuentesMarca } from "./fonts";
import { Medidor } from "./medidor";
import { SiteNav } from "./site-nav";
import { Efectos } from "./efectos";
import { Trama } from "./trama";
import { SiteFooter } from "./site-footer";
import "./marketing.css";

/** Marco de toda página de la web: fuentes de marca, menú y pie. */
export function MarketingShell({
  children,
  segmento,
  menu = "completo",
}: {
  children: React.ReactNode;
  segmento?: string;
  menu?: "completo" | "minimo";
}) {
  return (
    <div className={`${fuentesMarca} marca relative min-h-screen overflow-x-clip bg-white font-texto text-[17px] leading-relaxed text-marca-negro`}>
      <SiteNav minimo={menu === "minimo"} segmento={segmento} />
      <Trama />
      <Efectos />
      <Medidor segmento={segmento} />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}
