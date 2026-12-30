import Link from "next/link";
import { Aparece } from "./aparece";
import { Icono } from "./icono";

type Fila = { slug: string; nombre: string; gancho: string };

/** Accesos a las landings: cuatro tarjetas grandes, cada una entera es un botón. */
export function ListaSegmentos({ filas }: { filas: Fila[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 sm:gap-5">
      {filas.map((s, i) => (
        <Aparece as="li" key={s.slug} orden={i % 2}>
          <Link
            href={`/para/${s.slug}`}
            className="group flex h-full min-h-[220px] flex-col justify-between gap-8 rounded-[1.75rem] border-2 border-white p-6 transition-colors duration-200 hover:bg-white hover:text-marca-rosa focus-visible:bg-white focus-visible:text-marca-rosa active:bg-white active:text-marca-rosa sm:p-8"
          >
            <span>
              <span className="block font-display text-[20px] font-bold">{s.nombre}</span>
              <span className="mt-3 block font-display text-[clamp(1.8rem,3.4vw,2.6rem)] font-extrabold leading-[1.05] tracking-[-0.02em]">{s.gancho}</span>
            </span>
            <span className="flex items-center justify-between gap-4 font-display text-[19px] font-bold">
              Ver tu mes de ejemplo
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-marca-rosa transition-transform duration-200 group-hover:translate-x-1 group-hover:bg-marca-rosa group-hover:text-white">
                <Icono nombre="flecha" className="h-5 w-5" />
              </span>
            </span>
          </Link>
        </Aparece>
      ))}
    </ul>
  );
}
