/**
 * Configuración y contenido de la web de marketing (heyloca.ai).
 *
 * Arquitectura de dominios (opción A — un solo codebase, ruteo por host):
 *   - heyloca.ai        → web de marketing (estas páginas)
 *   - app.heyloca.ai    → plataforma (grupo (app), onboarding, login, etc.)
 * El split lo activa el middleware SOLO cuando NEXT_PUBLIC_APP_ORIGIN está
 * seteado. Sin esa env todo convive en un mismo dominio (dev y deploy inicial).
 */
export const SUPPORT_EMAIL = "soporte@heyloca.ai";
export const MARKETING_DOMAIN = "heyloca.ai";

/**
 * Devuelve la URL de la plataforma para un path dado.
 * - En producción con dominios separados: seteá NEXT_PUBLIC_APP_ORIGIN
 *   (ej. "https://app.heyloca.ai") y los CTAs apuntan al subdominio.
 * - Sin esa env (dev / un solo dominio): devuelve un path relativo.
 */
export function appHref(path: string): string {
  const origin = process.env.NEXT_PUBLIC_APP_ORIGIN?.replace(/\/$/, "");
  const clean = path.startsWith("/") ? path : `/${path}`;
  return origin ? `${origin}${clean}` : clean;
}

// ── Navegación de la web ──────────────────────────────────────
export const NAV_LINKS = [
  { href: "/como-funciona", label: "Cómo funciona" },
  { href: "/funcionalidades", label: "Qué incluye" },
  { href: "/precios", label: "Precios" },
] as const;

export const CTA_PRUEBA = "Probar un mes gratis";

// ── Lo que no tenemos (problema tachado → cómo es acá) ────────
export const NO_TENEMOS = [
  { problema: "“Te lo paso el lunes”", aca: "Tu mes armado en unos 20 minutos." },
  { problema: "Reunión para alinear", aca: "Aprobás desde el celular, cuando querés." },
  { problema: "PDF de 40 páginas", aca: "Una estrategia que se lee de una sentada." },
  { problema: "“Eso va aparte”", aca: "Dos planes, con todo adentro." },
  { problema: "Contrato por un año", aca: "Te vas cuando querés. Sin llamada para convencerte." },
] as const;

// ── Cómo funciona (3 pasos) ───────────────────────────────────
export const STEPS = [
  {
    n: "1",
    estado: "standby",
    title: "Le contás de tu negocio",
    desc: "Pegás tu web o contestás unas preguntas. Lo que no encuentra, Eva lo pregunta. No inventa.",
  },
  {
    n: "2",
    estado: "trabajando",
    title: "Eva arma el mes",
    desc: "Estrategia, textos, imágenes y calendario, con tus colores, tu tono y las fechas de tu rubro.",
  },
  {
    n: "3",
    estado: "feliz",
    title: "Aprobás y se publica",
    desc: "Mirás cada pieza, pedís cambios si hace falta y le das el OK. Sin tu OK no sale nada.",
  },
] as const;

// ── Qué incluye ───────────────────────────────────────────────
export const FEATURES = [
  { title: "Estrategia", desc: "A quién hablarle, qué decir y con qué tono. Escrita para que la entienda cualquiera." },
  { title: "Textos e imágenes", desc: "Cada pieza sale completa, con tu logo, tus colores y las fotos que subas." },
  { title: "Calendario", desc: "El mes ordenado, con día, hora y las fechas especiales de tu rubro." },
  { title: "Publicación", desc: "Conectás Instagram, Facebook y LinkedIn. Lo que aprobás sale solo, en su horario." },
  { title: "Cambios con Eva", desc: "Le decís qué no te cerró, con tus palabras, y lo rehace." },
  { title: "Resultados", desc: "Cómo le fue a cada publicación, en un solo lugar y sin planillas." },
] as const;

// ── Qué hacemos (segunda sección de la home) ──────────────────
export const QUE_HACEMOS = [
  { titulo: "El problema", texto: "Tu negocio necesita publicar todas las semanas. Hacerlo vos te come horas y una agencia no entra en el presupuesto." },
  { titulo: "Lo que hacemos", texto: "Eva arma la estrategia, los textos, las imágenes y el calendario del mes. Y lo publica en Instagram, Facebook y LinkedIn." },
  { titulo: "Lo que hacés vos", texto: "Le contás de tu negocio una vez y aprobás lo que sale. Nada más." },
] as const;

// ── Comparativa ───────────────────────────────────────────────
// Columnas: hacerlo vos / agencia tradicional / LOCA. "Lo habitual", no una regla.
export const COMPARISON = {
  cols: ["Hacerlo vos", "Agencia", "LOCA"],
  rows: [
    { que: "Te arman la estrategia", tiene: [false, true, true] },
    { que: "Te escriben y diseñan todo", tiene: [false, true, true] },
    { que: "Te lo publican", tiene: [false, true, true] },
    { que: "Arrancás hoy", tiene: [true, false, true] },
    { que: "Sin reuniones", tiene: [true, false, true] },
    { que: "Sin contrato", tiene: [true, false, true] },
  ],
  costo: ["Tus domingos", "Desde USD 350 por red", "Desde USD 89 por las tres"],
} as const;

// ── Planes (los precios están en src/lib/marketing/precios.ts) ────────────────────────────────────────────────────
export type Plan = {
  id: "pro" | "full";
  name: string;
  tagline: string;
  features: { n: string; que: string }[];
};

export const PLANS: Plan[] = [
  {
    id: "pro",
    name: "Pro",
    tagline: "Para estar siempre presente.",
    features: [
      { n: "3", que: "posteos por semana" },
      { n: "2", que: "de esos posteos, al mes, son carruseles" },
      { n: "2", que: "historias por semana" },
    ],
  },
  {
    id: "full",
    name: "Full",
    tagline: "Para publicar todos los días hábiles.",
    features: [
      { n: "5", que: "posteos por semana" },
      { n: "4", que: "de esos posteos, al mes, son carruseles" },
      { n: "5", que: "historias por semana" },
    ],
  },
];

export const INCLUIDO = [
  "Publicación en Instagram, Facebook y LinkedIn",
  "Estrategia y calendario del mes",
  "Cambios con Eva",
  "Resultados de cada publicación",
] as const;

// ── FAQ ───────────────────────────────────────────────────────
export type Faq = { q: string; a: string };
export const FAQ: Faq[] = [
  { q: "¿Qué es LOCA?", a: "Una agencia de marketing que funciona con inteligencia artificial. Eva, nuestra IA, arma tu estrategia, escribe, diseña y publica en tus redes; vos aprobás. El nombre viene de low cost agency: cuesta menos porque el trabajo lo hace una IA." },
  { q: "¿Cuánto cuesta?", a: "El primer mes es gratis. Después, el plan Pro sale USD 89 por mes y el Full, USD 139. Si pagás el año, es la mitad: USD 534 el Pro y USD 834 el Full, en un solo pago." },
  { q: "¿Cuántas publicaciones incluye cada plan?", a: "Pro incluye 3 posteos y 2 historias por semana, con 2 carruseles al mes. Full incluye 5 posteos y 5 historias por semana, con 4 carruseles al mes." },
  { q: "¿En qué redes publica?", a: "En Instagram, Facebook y la página de tu empresa en LinkedIn. Conectás tus cuentas y lo que aprobás sale solo, en su horario." },
  { q: "¿El primer mes es gratis de verdad?", a: "Sí, 100% gratis, con el plan que elijas. Te pedimos la tarjeta al empezar y el primer cobro es a los 30 días. Si cancelás antes, no pagás nada." },
  { q: "¿Puede publicar algo sin que yo lo vea?", a: "No. Nada sale sin tu aprobación. Podés editar el texto, pedir otra imagen o descartar la pieza." },
  { q: "¿Y si no sé nada de marketing?", a: "No hace falta. Vos conocés tu negocio, que es la parte difícil. Eva te pregunta en criollo y te explica por qué propone cada cosa." },
  { q: "¿Se va a notar que lo hizo una IA?", a: "Eva trabaja con tu logo, tus colores, tu tono y tus fotos. Cuanto más le das, más se parece a vos. Y si algo suena raro, se lo decís y lo cambia." },
  { q: "¿Me van a garantizar ventas?", a: "No, y desconfiá de quien lo haga. Te garantizamos el trabajo hecho: estrategia, piezas y publicación, todas las semanas." },
  { q: "¿Cómo cancelo?", a: "Desde tu cuenta, cuando quieras y sin hablar con nadie. Seguís usando LOCA hasta que termine el período que ya pagaste." },
];
