/** Tachado de marca: tacha un problema, nunca a una persona ni a un oficio. */
export function Tachado({
  children,
  linea = "verde",
  className = "",
}: {
  children: React.ReactNode;
  linea?: "verde" | "blanco" | "rosa" | "negro";
  className?: string;
}) {
  const c = { verde: "#4D8B31", blanco: "#FFFFFF", rosa: "#F50468", negro: "#1C1C1C" }[linea];
  return (
    <s className={`tachado ${className}`} style={{ ["--linea" as string]: c }}>
      {children}
    </s>
  );
}
