# LOCA! · Guía de marca aplicada

Fuente: `BRANDBOOK-LOCA.zip` y `LOGO_ISO_LOCA.zip` (16 dic 2026). Esta guía traduce el brandbook a reglas de implementación. Donde difieren, vale esta guía: incluye las decisiones tomadas después.

Para llevar la marca a la app, seguir con [BRAND-PRODUCTO.md](BRAND-PRODUCTO.md).

Cada regla está marcada: **[B]** viene del brandbook · **[P]** es una propuesta nuestra. Sin marca: decisión tomada.

## 1. La idea

**LOCA! grita. Eva conversa.** LOCA! es gráfica, dura y provocadora: rosa, negro, píxeles, tipografía pesada. Eva es blanda, orgánica y cercana. Las dos conviven en cada página.

## 2. Logo

| Versión | Fondo | Archivo |
|---|---|---|
| Logo rosa | Blanco o #1C1C1C **[B]** | `public/brand/logo-rosa.svg` |
| Logo blanco | Rosa #F50468 **[B]** | `public/brand/logo-blanco.svg` |
| Iso `L!` rosa o blanco | Igual que el logo **[B]** | `public/brand/iso-rosa.svg`, `iso-blanco.svg` |

- El logo lleva signo de exclamación y no se escribe con una tipografía: se usa el SVG.
- Aire alrededor, en los cuatro lados: el ancho del `!` del propio logo.
- Tamaño mínimo del logo: 24 px de alto en pantalla y 20 mm de ancho impreso. Más chico, va el iso.
- Tamaño mínimo del iso: 16 px de alto en pantalla y 5 mm impreso.
- En texto corrido se escribe "LOCA", sin signo.
- Eva no tiene logo. Su nombre se escribe como cualquier texto.
- El iso va donde el logo no entra: favicon, avatar, ícono de app. **[P]**

## 3. Color

| Token | Hex | Uso |
|---|---|---|
| `marca-rosa` | #F50468 | Marca, CTA principal, portadas, focos de atención **[B]** |
| `marca-blanco` | #FFFFFF | Fondos y texto **[B]** |
| `marca-negro` | #1C1C1C | Fondos y texto **[B]** |
| `marca-verde` | #4D8B31 | Éxito, aprobar **[B]** |
| `marca-naranja` | #FF7F11 | Advertencia y error **[B]** |
| `marca-gris` | #B7B7B7 | Texto secundario sobre negro, hover de elementos blancos **[B]** |
| `marca-amarillo` | #FDE12D | Píxeles de la trama. Sin función en la interfaz **[B]** |
| `marca-azul` | #1282A2 | Píxeles de la trama. Sin función en la interfaz **[B]** |
| `marca-ciruela` | #610345 | Solo las manchas de Eva **[B]** |

En comunicación, los terciarios van solo en microdetalles y píxeles sueltos. **[B]**

**Contraste (WCAG: 4,5 en texto chico; 3 en texto grande)**

| Combinación | Ratio | Se puede usar en |
|---|---|---|
| Negro / blanco | 17,0 | Todo |
| Gris / negro | 8,5 | Todo |
| Texto rosa sobre blanco, o blanco sobre rosa | 4,1 | 24 px o más, o 19 px en negrita |
| Texto rosa sobre negro | 4,1 | 24 px o más, o 19 px en negrita |
| Texto blanco sobre verde | 4,2 | 24 px o más, o 19 px en negrita |
| Texto negro sobre rosa | 4,1 | Nunca. Sobre rosa, siempre blanco |
| Texto blanco sobre naranja | 2,5 | Nunca. Usar negro sobre naranja (6,7) |
| Texto gris sobre blanco | 2,0 | Nunca en texto |

Texto secundario sobre blanco: negro al 70%. Hover del botón rosa: pasa a negro sobre fondo claro y a blanco sobre fondo negro.

## 4. Tipografía

| Fuente | Uso | No |
|---|---|---|
| **Boldonse** | Momentos especiales: bienvenida, tarea lista, separador. Hasta 6 palabras, ideal 1 o 2, sola en su espacio **[B]** | Títulos de sección, botones, párrafos |
| **Outfit** | Todos los titulares y subtítulos. Titulares en 800, interlineado 1,0 a 1,1 **[B]**/**[P]** | Párrafos largos |
| **Source Sans 3** | Texto corrido, formularios, letra chica | Titulares |

Los titulares van en minúscula normal, no en mayúsculas sostenidas. La firma de Eva va en Source Sans 3 negrita itálica: *Saludos humano, **Eva.*** **[B]**

## 5. Trama de píxeles

Cuadrados en grilla con 1 px de aire, agrupados en columnas y racimos.

**Dos colores por fondo, nunca más:**

| Fondo | Color principal | Segundo color |
|---|---|---|
| Blanco | Negro | Rosa (4 de cada 10) |
| Negro | Rosa | Amarillo (2 de cada 10) |
| Rosa | Blanco | Amarillo (2 de cada 10) |

Cuando la trama cruza de una sección a otra, cada lado usa sus dos colores.

- Tamaño único en toda la pantalla: 11 px por lado, con 1 px de aire incluido.
- Las formas salen de los racimos del brandbook (`trama-data.ts`). La versión oficial es esta reconstrucción en código.
- Tiene que verse orgánica, nunca como piezas de tetris: sin caídas en bloque y sin apilarse.
- Siempre está viva: gotea lento, cambia de color, se desarma píxel a píxel y reaparece.
- Nunca pasa por detrás de un texto, una foto o un botón.

**En escritorio (desde 1024 px)** es una capa que baja con el scroll y toma los colores de la sección que cruza. Ocupa los costados del contenido y los espacios marcados con `ZonaTrama`.

**En celular** queda anclada a la página, en el encuentro entre dos secciones, y se mueve ahí. El código mide el aire libre a cada lado del borde: si no hay lugar, no aparece.

Cada sección de color avisa su fondo con `data-fondo="negro"` o `"rosa"`.

**Reacciona:** el mouse la empuja, un clic la hace volar y algunos píxeles desaparecen un rato, el scroll rápido la sacude. Después vuelve sola a su lugar. Mientras vuela puede cruzar un texto; en reposo, nunca.

### Fondos y movimiento

- Dos secciones seguidas nunca comparten fondo. Si alguna vez pasa, van sin línea divisoria.
- El paso de un fondo a otro es un contorno ondulado de píxeles, que se mete en las dos secciones y se mueve lento. Nunca se ve una línea recta a todo el ancho, tampoco en celular.
- Títulos y piezas aparecen armándose en píxeles (`Aparece`). Es la firma de movimiento: no sumar otros tipos de entrada.
- Entre páginas pasa una cortina de píxeles rosa, de menos de un segundo.
- Los botones sueltan chispas de píxeles al tocarlos.
- Todo el contenido está en el HTML y se lee sin animación. Con movimiento reducido, no hay efectos.

## 6. Tachado

Tacha el problema y deja a la vista la solución. Línea recta y gruesa que sobresale a los costados. **[B]**

- Se tacha la reunión, la demora, el contrato o la excusa. **Nunca un oficio ni una persona.**
- Uno por bloque. Excepción: la lista de "lo que no tenemos".
- En código se usa `<s>` con texto oculto para lectores de pantalla.

## 7. Eva

Siempre rosa, así que no va sobre fondo rosa. Dos ojos blancos, sin boca, sin manos y sin accesorios. Detrás, manchas orgánicas en metamorfosis, entre 15% y 45% de opacidad. **[B]**

| Estado | Manchas | Cuándo |
|---|---|---|
| `standby` | Sin manchas | Espera, presentación, avatar |
| `trabajando` | Verde, azul, amarillo, ciruela, naranja | Está armando algo |
| `feliz` | Verde | Aprobaste, se publicó |
| `sorprendida` | Amarillo | Un dato que llama la atención |
| `no-comprende` | Naranja | Le falta información, error de formulario |
| `guino` | Azul | Un chiste, una complicidad |
| `triste` | Ciruela | Falló algo, baja del servicio |

**Comportamiento**
- Su estado natural es `standby`. Cuando la persona llega a una sección o hace algo, se deforma hasta el estado que corresponde, lo sostiene unos 2,4 segundos y vuelve.
- Los cambios son una deformación continua, nunca un corte entre dibujos.
- Sigue el mouse con la mirada.
- Al pasar el mouse por encima se mueve, guiña un ojo y dice "Hola, soy Eva".
- Las manchas giran lento a su alrededor, una vuelta cada 21 segundos. Cada color tiene su sector, para que no se mezclen en marrón.
- En la portada y en las preguntas las manchas siguen girando también en reposo.
- Con movimiento reducido, queda quieta.
- Ancho: hasta 140 px en la portada, 112 a 160 px en secciones y 72 a 88 px dentro de una interfaz.
- En avatares de menos de 64 px va quieta, sin saludo ni manchas.

## 8. Voz

**LOCA! provoca a la industria. Eva cuida a la persona.** Español de Argentina, con voseo.

Cómo provocamos: mostramos que ese problema acá no existe. Chocantes, sin pasarnos: el remate apunta a una costumbre de la industria, nunca a quien trabaja en ella.

Ejemplo. En vez de "Tu freelo no alcanzó a hacerse el café": "En 20 minutos armé el mes de una cafetería de Rosario. ~~Faltó la reunión para contarlo.~~"

| Sí | No |
|---|---|
| "Principalmente porque no hay reuniones." | "Tu agencia te roba." |
| "Cero 'te lo paso el lunes'." | "Echá a tu community manager." |
| "Armo tu mes en unos 20 minutos." | "Duplicá tus ventas." |
| "Vos aprobás." | "La IA decide por vos." |

"LOCA" viene de low cost agency. Es un dato al pasar, en letra chica: nunca un título ni un recurso gráfico.

Frase prohibida: la del pincel y el cuadro, en cualquier variante.

Decimos: negocio, contenidos, piezas, aprobar, pedir un cambio. No decimos: pilares, funnel, engagement, workflow, regenerar, potenciar.

**Líneas rojas**
1. Nada de salud mental ni de género con la palabra "loca".
2. Nada de burlarse de personas, oficios o freelancers.
3. No prometer ventas ni resultados.
4. Eva nunca se hace pasar por humana.
5. No publicar testimonios, cifras ni clientes inventados. Los ejemplos son genéricos, sin nombre ("una marca de alfajores"), y se rotulan como ejemplos.
6. No sugerir que alguien es ignorante por no saber de marketing.

## 9. No hacer

- Deformar, inclinar, recolorear o poner sombra al logo o a Eva.
- Usar Boldonse en un título que convive con un párrafo.
- Usar rosa en texto chico.
- Fondos, botones o títulos en un color terciario (verde y naranja, solo con su función en la interfaz).
- Degradados, brillos, vidrio esmerilado y el verde lima del MVP.
- Emojis como íconos, fotos de stock de gente sonriendo, robots o cerebros.

## 10. Planes y promesas vigentes

| | Pro | Full |
|---|---|---|
| Mensual | USD 89/mes | USD 139/mes |
| Anual (50% OFF, un solo pago) | USD 534/año, equivale a USD 44,50/mes | USD 834/año, equivale a USD 69,50/mes |
| Posteos | 3 por semana | 5 por semana |
| Carruseles incluidos | 2 por mes | 4 por mes |
| Historias | 2 por semana | 5 por semana |
| Redes | Instagram, Facebook y LinkedIn | Instagram, Facebook y LinkedIn |

Primer mes 100% gratis en los dos, con tarjeta desde el inicio. Tiempo prometido: "unos 20 minutos". Precios en código: `src/lib/marketing/precios.ts`. Textos: `src/lib/marketing/config.ts`.

## 11. Íconos y fotografía

**Íconos**
- Se dibujan con los mismos cuadrados de la trama, en una grilla de 9 por 9. Están en `icono.tsx`.
- Un solo color: negro, rosa o blanco. Verde y naranja, solo con su función en la interfaz.
- Desde 16 px. Acompañan a un texto o a una acción; no decoran.
- Sin emojis, sin íconos de línea fina y sin círculos de fondo.

**Fotografía**
- Manos, objetos y lugares de trabajo reales, con luz natural de costado y sombras marcadas.
- Un solo protagonista por foto y lugar libre para el título.
- De acá: departamentos, talleres y cocinas que existen en Argentina.
- Personas solo si son del negocio y dieron permiso. Nunca una cara generada que parezca real.
- Sin gente sonriendo a cámara, oficinas de vidrio, robots ni pantallas con gráficos.
- Las piezas de los clientes llevan la paleta de cada cliente. LOCA no las tiñe de rosa.
