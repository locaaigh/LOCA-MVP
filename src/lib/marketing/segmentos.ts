/**
 * Landings por segmento (heyloca.ai/para/[slug]). Coinciden con las etapas de
 * negocio del onboarding. Los negocios de ejemplo son genéricos y van SIN NOMBRE,
 * para no pisar a uno real; cuando haya casos reales, reemplazar `caso`.
 */
import type { EstadoEva } from "@/components/marketing/eva";
import type { Faq, Plan } from "./config";

export type Dia = { dia: string; pieza: string; tipo: "Posteo" | "Historia" | "Carrusel" };

export type Segmento = {
  slug: string;
  nombre: string;
  /** Frase corta para la home. */
  gancho: string;
  fondo: "rosa" | "negro";
  eva: EstadoEva;
  h1: string;
  h1Tachado: string;
  sub: string;
  dolores: { frase: string; eva: string }[];
  caso: {
    negocio: string;
    rubro: string;
    situacion: string;
    pedido: string;
    semana: Dia[];
    piezas: { img: string; alt: string; texto: string }[];
  };
  serviria: { antes: string; ahora: string }[];
  plan: Plan["id"];
  planPorque: string;
  faq: Faq[];
  cierre: string;
  metaTitle: string;
  metaDescription: string;
};

export const SEGMENTOS: Segmento[] = [
  {
    slug: "emprendimientos",
    nombre: "Emprendimientos",
    gancho: "Hacés todo vos. Menos esto.",
    fondo: "rosa",
    eva: "guino",
    h1: "Vendés, cobrás, entregás",
    h1Tachado: "y posteás.",
    sub: "Eva se ocupa de tus redes mientras vos te ocupás de todo lo demás. Arma el mes, vos lo aprobás y sale solo.",
    dolores: [
      { frase: "Posteo cuando me acuerdo. O sea, nunca.", eva: "Yo me acuerdo. Te dejo el mes armado, con día y hora." },
      { frase: "Me siento a hacer un posteo y se me va la tarde.", eva: "Te llegan hechos. Mirarlos te lleva lo que tarda el agua del mate." },
      { frase: "No me da para pagar una agencia.", eva: "Por eso existo. El primer mes es gratis y después son USD 89." },
    ],
    caso: {
      negocio: "una marca de alfajores",
      rubro: "Alfajores por encargo, desde una cocina de Villa Crespo",
      situacion: "Cocina, empaca y reparte la misma persona. Publica fotos sueltas cuando hay tiempo, casi siempre de noche.",
      pedido: "“Hago alfajores por docena. Quiero que me encarguen con anticipación y no a último momento.”",
      semana: [
        { dia: "Lun", pieza: "Doce. Ni uno menos.", tipo: "Posteo" },
        { dia: "Mar", pieza: "Qué relleno sale hoy", tipo: "Historia" },
        { dia: "Mié", pieza: "Así se rellenan, uno por uno", tipo: "Posteo" },
        { dia: "Jue", pieza: "Último día para encargar", tipo: "Historia" },
        { dia: "Vie", pieza: "Caja para el Día de la Madre", tipo: "Posteo" },
      ],
      piezas: [
        { img: "alfajores-1", alt: "Posteo con alfajores de maicena apilados y el texto Doce. Ni uno menos.", texto: "Salen por docena porque uno solo nunca alcanzó. Encargá con dos días de anticipación y los pasás a buscar recién hechos." },
        { img: "alfajores-2", alt: "Posteo con manos rellenando tapitas con dulce de leche", texto: "Se rellenan a mano, uno por uno. Sí, tarda. Se nota cuando lo mordés." },
        { img: "alfajores-3", alt: "Posteo con una caja de doce alfajores para el Día de la Madre", texto: "Mamá dice que no quiere nada. Mamá miente. Caja de doce, con moño. Encargos hasta el jueves." },
      ],
    },
    serviria: [
      { antes: "Publicar a la noche, con lo que quedó de energía", ahora: "El mes aprobado de una sola vez" },
      { antes: "Avisar de una fecha especial cuando ya pasó", ahora: "Las fechas de tu rubro, cargadas con anticipación" },
      { antes: "Un perfil con tres estilos distintos", ahora: "Tus colores y tu tono en todas las piezas" },
    ],
    plan: "pro",
    planPorque: "Tres posteos por semana alcanzan para estar siempre a la vista sin que tengas que producir de más.",
    faq: [
      { q: "Todavía no tengo logo ni colores definidos. ¿Puedo usarlo igual?", a: "Sí. Eva parte de lo que tengas, aunque sean fotos del celular y un nombre. Si algo falta, te pregunta." },
      { q: "¿Necesito tener una web?", a: "No. Si tenés, Eva la lee. Si no, contestás unas preguntas sobre lo que vendés." },
    ],
    cierre: "Vos hacé lo tuyo. Yo posteo.",
    metaTitle: "Marketing con IA para emprendimientos | LOCA",
    metaDescription: "Eva arma, diseña y publica las redes de tu emprendimiento. Vos solo aprobás. Primer mes gratis, después desde USD 89 por mes.",
  },
  {
    slug: "pymes",
    nombre: "Pymes",
    gancho: "Tenés equipo. Nadie tiene tiempo.",
    fondo: "negro",
    eva: "trabajando",
    h1: "Tenés equipo, clientes y proveedores.",
    h1Tachado: "Y otra reunión de marketing.",
    sub: "Eva hace el trabajo de redes de punta a punta. Tu equipo sigue en lo suyo y una sola persona aprueba.",
    dolores: [
      { frase: "Las redes son de todos, así que no son de nadie.", eva: "Son mías. Alguien de tu equipo aprueba y yo hago el resto." },
      { frase: "Pagamos una agencia y seguimos corrigiendo todo.", eva: "Aprendo de cada cambio que me pedís. No hay que explicarme el negocio de nuevo cada mes." },
      { frase: "Hace veinte años que trabajamos bien y en Instagram no se nota.", eva: "Contame qué hacen mejor que nadie. Con eso lleno un mes." },
    ],
    caso: {
      negocio: "una mueblería a medida",
      rubro: "Muebles a medida, con taller y local en San Martín",
      situacion: "Catorce personas, buena reputación y un Instagram que actualiza quien atiende el local, cuando no hay clientes.",
      pedido: "“Vendemos por recomendación. Queremos que quien nos busca vea el nivel del trabajo antes de pedir presupuesto.”",
      semana: [
        { dia: "Lun", pieza: "Entra por tu puerta. Lo medimos.", tipo: "Posteo" },
        { dia: "Mar", pieza: "El canto se lija a mano", tipo: "Posteo" },
        { dia: "Mié", pieza: "Cómo medir tu comedor", tipo: "Carrusel" },
        { dia: "Jue", pieza: "¿Nogal, petiribí o paraíso?", tipo: "Posteo" },
        { dia: "Vie", pieza: "Una mesa, de tabla a entrega", tipo: "Posteo" },
      ],
      piezas: [
        { img: "muebles-1", alt: "Posteo con una mesa de comedor y el texto Entra por tu puerta. Lo medimos.", texto: "La mesa soñada que no pasa por el pasillo es un clásico. Por eso primero medimos: puerta, ascensor y comedor. Después, la madera." },
        { img: "muebles-2", alt: "Posteo con manos lijando el canto de una mesa", texto: "El canto se lija a mano porque es lo que tocás todos los días. La máquina no sabe eso." },
        { img: "muebles-3", alt: "Posteo con muestras de madera y la pregunta Nogal, petiribí o paraíso", texto: "Tres maderas, tres precios, tres maneras de envejecer. Pasá por el local y llevate una muestra de cada una." },
      ],
    },
    serviria: [
      { antes: "Redes que dependen de quién está libre", ahora: "Cinco posteos por semana, con responsable: Eva" },
      { antes: "Aprobar por mail, WhatsApp y pasillo", ahora: "Todo en un solo lugar, con un botón" },
      { antes: "Un perfil que no muestra el nivel del trabajo", ahora: "Tu oficio contado todas las semanas, también en LinkedIn" },
    ],
    plan: "full",
    planPorque: "Con más productos y más para contar, cinco posteos por semana te dejan mostrar el catálogo, el oficio y al equipo.",
    faq: [
      { q: "Ya trabajamos con alguien de marketing. ¿Sirve?", a: "Sí. Eva se ocupa de producir y publicar todas las semanas, y esa persona decide, aprueba y se dedica a lo que necesita criterio propio." },
      { q: "Tenemos más de una marca. ¿Se puede?", a: "Sí. Escribinos desde la página de contacto y lo armamos según la cantidad de marcas." },
    ],
    cierre: "Menos reuniones. Más publicado.",
    metaTitle: "Marketing con IA para pymes, sin reuniones | LOCA",
    metaDescription: "Eva arma, diseña y publica las redes de tu pyme en Instagram, Facebook y LinkedIn. Una persona aprueba. Primer mes gratis.",
  },
  {
    slug: "startups",
    nombre: "Startups",
    gancho: "Lanzaste. ¿Se enteró alguien?",
    fondo: "negro",
    eva: "sorprendida",
    h1: "Lanzaste tres features.",
    h1Tachado: "No se enteró nadie.",
    sub: "Eva convierte lo que construís en contenido y lo publica en LinkedIn, Instagram y Facebook. Sin sacarle horas al producto.",
    dolores: [
      { frase: "Marketing queda para el próximo sprint. Siempre.", eva: "Entro en este. En unos 20 minutos tenés el mes para revisar." },
      { frase: "Escribe quien fundó la empresa, a las once de la noche.", eva: "A esa hora puedo yo. A todas, en realidad." },
      { frase: "Sabemos explicar el producto, pero solo a otros devs.", eva: "Contámelo como se lo contarías a otro dev. Yo lo paso a idioma cliente." },
    ],
    caso: {
      negocio: "una startup de consorcios",
      rubro: "Software para administrar consorcios",
      situacion: "Seis personas, todas en producto o ventas. El último posteo de LinkedIn anuncia una función que ya cambió de nombre.",
      pedido: "“Le vendemos a administradores de consorcios. Necesitamos que nos conozcan antes de la primera llamada.”",
      semana: [
        { dia: "Lun", pieza: "48 vecinos. Un solo chat.", tipo: "Posteo" },
        { dia: "Mar", pieza: "Expensas sin cerrar a medianoche", tipo: "Posteo" },
        { dia: "Mié", pieza: "Del reclamo al arreglo, en 5 pasos", tipo: "Carrusel" },
        { dia: "Jue", pieza: "¿Quién tiene la llave del tanque?", tipo: "Posteo" },
        { dia: "Vie", pieza: "Lo nuevo de esta semana", tipo: "Posteo" },
      ],
      piezas: [
        { img: "consorcios-1", alt: "Posteo con un edificio y el texto 48 vecinos. Un solo chat. Suerte.", texto: "Filtración en el 4º B, 112 mensajes y ningún plomero asignado. La app separa el reclamo de la charla y le pone responsable y fecha." },
        { img: "consorcios-2", alt: "Posteo con una pila de comprobantes y el texto Cerrá las expensas sin cerrar a medianoche", texto: "Los comprobantes se cargan durante el mes, a medida que llegan. El día del cierre, cerrás." },
        { img: "consorcios-3", alt: "Posteo con una mano que sostiene un manojo de llaves", texto: "“¿Quién tiene la llave del tanque?” es una pregunta que se puede responder en dos segundos. Registro de llaves, incluido en todos los planes." },
      ],
    },
    serviria: [
      { antes: "Lanzar y avisar en el Slack interno", ahora: "Cada lanzamiento contado a quien te puede comprar" },
      { antes: "Elegir entre escribir un posteo o cerrar un ticket", ahora: "Cerrar el ticket y aprobar el posteo" },
      { antes: "Un LinkedIn congelado hace seis meses", ahora: "Actividad todas las semanas para quien te busque" },
    ],
    plan: "full",
    planPorque: "Cinco posteos por semana dejan lugar para explicar el problema, mostrar el producto y contar lo que vas lanzando.",
    faq: [
      { q: "Nuestro producto es técnico. ¿Eva lo va a entender?", a: "Lee tu web y lo que le pases. Si algo no le queda claro, pregunta antes de escribir. Y vos revisás todo antes de que salga." },
      { q: "¿Publica en la página de empresa de LinkedIn?", a: "Sí, en la página de tu empresa. También en Instagram y Facebook." },
    ],
    cierre: "Vos construí. Yo lo cuento.",
    metaTitle: "Marketing con IA para startups | LOCA",
    metaDescription: "Eva convierte lo que construye tu startup en contenido y lo publica en LinkedIn, Instagram y Facebook. Vos aprobás. Primer mes gratis.",
  },
  {
    slug: "profesionales",
    nombre: "Profesionales independientes",
    gancho: "Atendés todo el día. ¿Y las redes?",
    fondo: "rosa",
    eva: "feliz",
    h1: "Atendés ocho horas.",
    h1Tachado: "Y a la noche, posteás.",
    sub: "Eva escribe, diseña y publica sobre lo que sabés, con tu tono y sin disfrazarte de vendedor. Vos revisás y aprobás.",
    dolores: [
      { frase: "No quiero sonar a que estoy vendiendo.", eva: "Entonces contamos lo que sabés. El que te necesita se da cuenta solo." },
      { frase: "Termino de atender y no me queda cabeza.", eva: "A mí sí. Te dejo todo listo y lo mirás entre turno y turno." },
      { frase: "En mi profesión no se puede decir cualquier cosa.", eva: "Decime qué no se dice y no lo digo. Además, nada sale sin tu OK." },
    ],
    caso: {
      negocio: "una nutricionista",
      rubro: "Nutricionista, con consultorio en Rosario y turnos online",
      situacion: "Agenda armada por recomendación. En Instagram tiene muchas ideas guardadas y pocas publicadas.",
      pedido: "“Trabajo sin dietas de moda. Quiero que quien llegue ya sepa cómo pienso.”",
      semana: [
        { dia: "Lun", pieza: "La milanesa no es el problema", tipo: "Posteo" },
        { dia: "Mar", pieza: "Preguntas de la semana", tipo: "Historia" },
        { dia: "Mié", pieza: "Cortar una vez, comer tres días", tipo: "Posteo" },
        { dia: "Jue", pieza: "Turnos de este mes", tipo: "Historia" },
        { dia: "Vie", pieza: "Qué llevar a tu primera consulta", tipo: "Posteo" },
      ],
      piezas: [
        { img: "nutricion-1", alt: "Posteo con un plato de milanesa y ensalada y el texto La milanesa no es el problema", texto: "Nadie llega a la consulta por una milanesa. Llega por todo lo que se dice a sí mismo después de comerla. Empecemos por ahí." },
        { img: "nutricion-2", alt: "Posteo con manos cortando verduras", texto: "Veinte minutos el domingo resuelven tres cenas. No hace falta una heladera llena de recipientes iguales." },
        { img: "nutricion-3", alt: "Posteo con un cuaderno, un mate y una manzana y el texto Qué llevar a tu primera consulta", texto: "Análisis recientes si tenés, y la lista de lo que te gusta comer. Lo que no te gusta también sirve." },
      ],
    },
    serviria: [
      { antes: "Cuarenta ideas guardadas y ninguna publicada", ahora: "Tus ideas convertidas en piezas, todas las semanas" },
      { antes: "Explicar lo mismo en cada primera consulta", ahora: "Gente que llega sabiendo cómo trabajás" },
      { antes: "Textos que suenan a folleto", ahora: "Tu tono, y los límites de tu profesión" },
    ],
    plan: "pro",
    planPorque: "Tres posteos por semana sostienen tu presencia sin convertirte en influencer.",
    faq: [
      { q: "¿Tengo que mostrar mi cara?", a: "Solo si querés. Subís tus fotos y Eva las usa. Nunca inventa una cara para hacerla pasar por vos." },
      { q: "Mi matrícula tiene reglas sobre publicidad. ¿Cómo lo manejo?", a: "Le indicás a Eva qué no se puede decir y lo tiene en cuenta al escribir. La última revisión siempre es tuya, porque conocés las normas de tu colegio." },
    ],
    cierre: "Vos atendé. Yo publico.",
    metaTitle: "Marketing para profesionales independientes, con IA | LOCA",
    metaDescription: "Eva escribe, diseña y publica sobre lo que sabés, con tu tono. Para profesionales que atienden todo el día. Primer mes gratis.",
  },
];

export function getSegmento(slug: string): Segmento | undefined {
  return SEGMENTOS.find((s) => s.slug === slug);
}
