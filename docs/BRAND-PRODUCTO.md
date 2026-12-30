# Marca LOCA! en el producto

Guía para llevar la identidad nueva a la app (`app.heyloca.ai`). Complementa [BRAND.md](BRAND.md), que tiene las reglas generales.

**Minimalismo primero:** una pregunta y un botón principal por pantalla. Las visuales están en `visuales-app.html`. Donde difieran de esta guía, valen las visuales.

**Regla de oro:** cambia la capa visual, no el comportamiento. Todo lo documentado en `FUNCTIONALITY.md` tiene que seguir igual.

## 1. Web y app no suenan igual

| | Web | App |
|---|---|---|
| Quién habla | LOCA!, que provoca | Eva, que acompaña |
| Rosa | Secciones enteras | Acción principal y Eva |
| Trama de píxeles | En toda la página | Solo en bienvenida, carga larga y tarea terminada |
| Tachado | Recurso frecuente | No se usa |
| Boldonse | Remate | Solo "¡Listo!" y bienvenida |
| Densidad | Mucho aire | La que pida la tarea |

## 2. Colores

Los tokens están en `src/app/globals.css` y `tailwind.config.ts`. Cambiar su valor resuelve buena parte de las pantallas sin tocarlas.

| Token | Claro | Oscuro |
|---|---|---|
| `--background` | `0 0% 100%` | `0 0% 11%` |
| `--card` | `0 0% 100%` | `0 0% 14%` |
| `--surface-subtle` | `0 0% 98%` | `0 0% 16%` |
| `--surface-muted` | `0 0% 95%` | `0 0% 20%` |
| `--foreground` | `0 0% 11%` | `0 0% 100%` |
| `--muted-foreground` | `0 0% 38%` | `0 0% 72%` |
| `--border` | `0 0% 88%` | `0 0% 26%` |
| `--accent` | `335 97% 49%` | `335 97% 49%` |
| `--accent-foreground` | `0 0% 100%` | `0 0% 100%` |

Los grises intermedios son una derivación del negro de marca, porque el brandbook no los define.

**Reemplazos en las clases**

| Hoy | Pasa a | Nota |
|---|---|---|
| `loca-*` (rosas del MVP) | `marca-rosa` | Un solo rosa, sin escala ni degradado |
| `lima-*` | Se elimina | Si marcaba éxito, va `marca-verde` |
| `emerald-*` | `marca-verde` | Aprobar, publicado, conectado |
| `amber-*` y `red-*` | `marca-naranja` | El brandbook usa naranja para advertencia y error |
| `shadow-glow`, `bg-gradient-*` | Se eliminan | Bordes de 1 o 2 px en lugar de brillo |

Tres cuidados:
- **Advertencia y error comparten color.** Se distinguen con el ícono y el texto, nunca solo con el color.
- **Naranja lleva texto negro.** El blanco no se lee.
- **Rosa no va en texto chico.** Los links van en negro con subrayado rosa. Hay que revisar cada `text-accent`.

El color de marca de cada cliente (`brandColors`) no se toca: es contenido suyo, no interfaz.

## 3. Tipografía

| Uso | Fuente | Tamaño |
|---|---|---|
| Título de pantalla | Outfit 800 | 28 a 36 px |
| Título de tarjeta | Outfit 700 | 18 a 22 px |
| Botones | Outfit 700 | 16 px; 19 px si es blanco sobre rosa o verde |
| Texto y formularios | Source Sans 3 400 | 16 a 17 px |
| Ayudas y etiquetas | Source Sans 3 400/600 | 14 a 15 px |
| "¡Listo!", bienvenida | Boldonse | Desde 48 px, sola |

Las fuentes ya están configuradas en `src/components/marketing/fonts.ts`.

## 4. Componentes

| Componente | Cómo queda |
|---|---|
| Botón principal | Rosa, texto blanco, redondo completo. Hover: negro en claro, blanco con texto negro en oscuro. Uno por pantalla |
| Botón secundario | Borde de 2 px del color del texto, sin relleno. Hover: relleno |
| Aprobar | Verde, texto blanco. No se usa verde para otra acción |
| Campo | Borde de 2 px, radio 12 px. Foco: borde rosa. Error: borde naranja, ícono y mensaje |
| Tarjeta | Se evita. Se agrupa con espacio y, en listas, con una línea fina |
| Aviso | Fondo del color al 12%, ícono y texto negro (blanco en oscuro) |
| Navegación activa | Texto en negrita y marca rosa de 3 px al costado |
| Ícono | `Icono` para acciones frecuentes. Los que falten, en la misma grilla de 9 por 9 |
| Logos de redes | Siguen con `PlatformLogo`, en sus colores |

Estados que no pueden faltar: normal, hover, foco visible, presionado, deshabilitado (40% de opacidad) y cargando.

## 5. Eva en la app

Reemplaza a `EvaAvatar`, que hoy es una "E" en un círculo con degradado.

| Momento | Estado | Dónde |
|---|---|---|
| Nada pendiente, chat cerrado | `standby` | Burbuja de chat, menú |
| Genera estrategia, piezas o imágenes | `trabajando`, sostenido con `estado` | `EvaWorking`, `EvaLoading`, `GenerationProgress` |
| Se aprueba una pieza o la estrategia | `feliz` | `ApprovalActions`, contenidos |
| Se publicó | `feliz` | Aviso de publicación |
| Termina de leer la web del cliente | `sorprendida` | "Qué entendió Eva de tu negocio" |
| Falta un dato obligatorio | `no-comprende` | Alta, faltantes críticos |
| Consejo o atajo | `guino` | Chat, pantallas vacías |
| Falló la publicación o la generación | `triste` | Aviso de error, con la acción para resolverlo |

- Una sola Eva animada por pantalla. Las demás van con `quieta`.
- `estado` la sostiene mientras algo pasa. `reaccion` es para la web, al llegar a una sección.
- El saludo "Hola, soy Eva" va solo en el alta y en la burbuja de chat.
- El estado acompaña al texto, no lo reemplaza: siempre se dice qué pasó.

**Cómo habla**

| Situación | Texto |
|---|---|
| Carga | "Estoy armando tu mes." |
| Aprobada | "Listo, agendado para el lunes a las 18." |
| Falta un dato | "Me falta saber qué vendés para poder seguir." |
| Error | "Instagram no me dejó publicar. Volvé a conectar la cuenta y probamos otra vez." |
| Pantalla vacía | "Todavía no hay piezas. Contame de tu negocio y armo las primeras." |

## 6. Orden sugerido

1. Mover `logo`, `eva`, `eva-formas`, `icono`, `trama`, `trama-data` y `fonts` de `marketing/` a una carpeta compartida.
2. Cargar las fuentes y cambiar los tokens, en claro y en oscuro.
3. Actualizar `ui.tsx`: botón, tarjeta, campo, aviso, modal y carga. Ahí se resuelve la mayor parte.
4. Reemplazar `Logo` y `EvaAvatar` en `brand.tsx`.
5. Conectar los estados de Eva.
6. Repasar pantalla por pantalla: alta, contenidos, estrategia, calendario, inicio, métricas, anuncios y configuración. Después, ingreso, registro y legales.
7. Borrar `loca-*`, `lima-*`, brillos y degradados cuando ya nadie los use.

La trama está pensada para la web: busca las secciones dentro de `.marca main`. Para usarla en la app hay que adaptar ese selector.

## 7. Cuándo está terminado

- [ ] No quedan clases `loca-*`, `lima-*`, `emerald-*`, `amber-*`, `red-*` ni degradados en la interfaz.
- [ ] Cada pantalla tiene un solo botón rosa.
- [ ] Todo texto chico llega a 4,5 de contraste, en claro y en oscuro.
- [ ] Se puede usar entera con teclado, con foco visible.
- [ ] Con movimiento reducido, Eva y la trama quedan quietas.
- [ ] El flujo completo (alta, estrategia, contenidos, calendario y publicación) funciona igual que antes.
- [ ] Las piezas de los clientes mantienen sus propios colores y tipografías.
- [ ] Revisado en un celular de 375 px de ancho.

## 8. Pendiente de definir

- **Pagos y cantidades por plan:** van en una entrega aparte.
- **Segmento:** la web manda `?segmento=`, que puede completar el tipo de negocio en el alta.
