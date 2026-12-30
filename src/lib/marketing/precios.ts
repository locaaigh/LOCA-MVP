/** Planes y ciclos: precios que muestra la web. Tienen que coincidir con Stripe. */
export type PlanId = "pro" | "full";
export type Ciclo = "mensual" | "anual";

export const PLANES: Record<PlanId, { nombre: string; mensual: number; anual: number }> = {
  pro: { nombre: "Pro", mensual: 89, anual: 534 },
  full: { nombre: "Full", mensual: 139, anual: 834 },
};

export const DESCUENTO_ANUAL = 50;
export const DIAS_PRUEBA = 30;

/** 44.5 → "44,50"; 89 → "89". */
export const usd = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ","));
