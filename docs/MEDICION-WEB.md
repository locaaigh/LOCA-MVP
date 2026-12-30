# Qué se mide en las landings

Con PostHog, sobre la integración que ya existe (`src/lib/analytics.ts`). No agrega claves ni dependencias.

## La pregunta principal: ¿desde dónde prueban LOCA?

Cada clic en un botón de prueba manda `web_prueba_click` con todo esto:

| Dato | Ejemplo |
|---|---|
| `cta` | `plan-full-anual`: el botón exacto |
| `seccion`, `seccion_orden` | `planes`, 9 |
| `pagina`, `segmento` | `/para/pymes`, `pymes` |
| `plan`, `ciclo` | `full`, `anual` |
| `recorrido`, `paginas_vistas` | `/ > /precios > /para/pymes`, 3 |
| `primera_pagina`, `primer_referente` | `/`, `instagram.com` |
| `utm_source`, `utm_medium`, `utm_campaign` | `whatsapp`, `directo`, `piloto` |
| `segundos_en_pagina`, `scroll_pct`, `secciones_vistas` | 42, 77, 6 |

**Cómo se une con el registro y el pago.** Por tres caminos, para que si uno falla quede otro:

1. **La persona.** El origen se guarda en su perfil: `primera_prueba_cta`, `primera_prueba_pagina`, `primera_prueba_seccion`, `ultima_prueba_cta` y el resto. PostHog usa la misma identidad en `www.heyloca.ai` y `app.heyloca.ai`, así que el registro que ya mide la app (`signup_completed`) queda en la misma persona.
2. **El link.** Llega a la app como `/onboarding?cta=hero&desde=/precios&segmento=…&plan=…&ciclo=…` más las UTM.
3. **La campaña.** La primera UTM se conserva durante toda la visita.

## Botones de prueba

| `cta` | Dónde |
|---|---|
| `nav`, `nav-landing` | Menú |
| `hero`, `hero-landing` | Portada |
| `como-funciona`, `funcionalidades` | Portada de esas páginas |
| `mes-armado` | Home, después del calendario animado |
| `aprobador-fin` | Al aprobar las tres piezas |
| `medio-landing` | Landings, después de "En qué te serviría" |
| `plan-pro-mensual`, `plan-pro-anual`, `plan-full-mensual`, `plan-full-anual` | Planes |
| `cierre` | Final rosa |

## Todos los eventos

| Evento | Cuándo | Datos propios |
|---|---|---|
| `$pageview` | Cada página | Los de PostHog |
| `web_seccion_vista` | Una sección estuvo medio segundo en pantalla | `seccion`, `seccion_orden` |
| `web_scroll` | 25, 50, 75 y 100% | `porcentaje` |
| `web_prueba_click` | Clic en probar gratis | Los de arriba |
| `web_interaccion` | Usa el aprobador, el mes armado o el selector de precios | `elemento`, `accion` |
| `web_pregunta_abierta` | Abre una pregunta | `pregunta` |
| `web_click` | Cualquier otro link | `destino`, `tipo`, `seccion` |
| `web_contacto` | Empieza, envía o falla el formulario | `estado` |
| `web_visita_fin` | Se va de la página | `segundos`, `scroll_maximo`, `ultima_seccion`, `seccion_mas_vista`, `segundos_por_seccion` |

PostHog suma por su cuenta las grabaciones, los mapas de calor, los demás clics y la velocidad de carga. Lo que se escribe en los formularios se enmascara.

## Datos limpios

- Todos los eventos llevan `entorno`: `produccion` solo en heyloca.ai. Filtrar siempre por ese valor.
- **Para no contar las visitas del equipo:** cada persona abre una vez `https://www.heyloca.ai/?interno=1` en cada navegador que usa, en la computadora y en el celular. No se ve nada distinto, pero sus visitas quedan con `interno = true` y el tablero las deja afuera. Para volver atrás, `?interno=0`.
- Quien usa un bloqueador de publicidad puede no aparecer. Los números van a ser algo menores que los reales.
- Compartir siempre con UTM: `https://www.heyloca.ai/?utm_source=whatsapp&utm_medium=directo&utm_campaign=piloto`.

## Tablero

Ya está creado en PostHog: [LOCA — Web: de visita a registro](https://us.posthog.com/project/548392/dashboard/2521557). Tiene el embudo completo, qué botón, página y campaña trae registros, celular o computadora, plan elegido, interacciones, hasta dónde leen, dónde se van y qué dudas tienen.

Para agregar gráficos:

- Los eventos `web_*` se filtran con `entorno = produccion` e `interno` distinto de `true`.
- `$pageview` se filtra con `$host = www.heyloca.ai`: el primero de cada visita puede salir sin `entorno`.
- Los eventos de la app no llevan `entorno` ni `interno`: se filtran con `$host = app.heyloca.ai`.
- El registro es `signup_completed` o `$identify`. La app todavía no manda `signup_completed` cuando alguien se registra con Google. Por eso el último paso también cuenta a quien ya tenía cuenta y volvió a entrar.

## Agregar algo nuevo

- Sección nueva: `data-seccion="nombre"`.
- Botón o control: `data-medir="elemento:accion"`.
- Botón de prueba: `TrialLink` con un `cta` que no se repita en la página.

## Privacidad

La Política de Privacidad ya menciona PostHog, las grabaciones, Meta y Google. Si se suma otra herramienta de medición, agregarla ahí.
