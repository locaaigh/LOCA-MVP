# LOCA — Info para poner en producción (handoff dev)

Todo lo que el dev necesita para deployar LOCA y dejar la publicación en redes lista.
Fuente de verdad de backlog/pendientes: `PLAN-v2.md`. Handoff diario: `RESUMEN-*.md`.

## 1. Stack y hosting
- **Next.js 14 (App Router) + TypeScript + Tailwind**. Deploy target: **Vercel** (route handlers en runtime `nodejs`).
- **Supabase**: auth + Postgres + Storage (imágenes).
- Comandos: `npm install` · `npm run build` · `npm run start` · `npm run typecheck`.
- Node 20+ (probado con 22).

## 2. Variables de entorno (Vercel → Project Settings → Environment Variables)

### Dominios (split web / plataforma — ver §6)
| Var | Nota |
|-----|------|
| `NEXT_PUBLIC_APP_ORIGIN` | `https://app.heyloca.ai`. **Es el interruptor del split**: vacía, todo convive en un dominio; seteada, el middleware rutea por host y los CTAs de la web apuntan al subdominio. Scope **Production solamente** (ver §6). |
| `NEXT_PUBLIC_MARKETING_ORIGIN` | `https://www.heyloca.ai` — el canónico es **www** (el apex hace 308 a www). **Obligatoria**: usada por `robots.ts`, `sitemap.ts` y el `metadataBase` del layout, y su default es el apex. Sin ella el sitemap y los canonical listarían URLs de `heyloca.ai` que redirigen todas. |

⚠️ Ambas son `NEXT_PUBLIC_*`: se **inlinean en build time**. Cambiarlas exige **redeploy**, no alcanza con reiniciar.

### IA (texto e imágenes)
| Var | Valor / nota |
|-----|--------------|
| `AI_TEXT_PROVIDER` | `anthropic` (o `openai`) |
| `AI_IMAGE_PROVIDER` | `gemini` (o `openai`) |
| `ANTHROPIC_API_KEY` | key real |
| `ANTHROPIC_MODEL` | ⚠️ **VERIFICAR ID VÁLIDO** (hoy `claude-sonnet-4-6` es sospechoso; usar un modelo real vigente, p.ej. `claude-sonnet-4-5` o Claude 5). Si el ID es inválido, la app cae a MOCK en silencio. |
| `GEMINI_API_KEY` | key real |
| `GEMINI_IMAGE_MODEL` | ⚠️ **VERIFICAR ID VÁLIDO** (hoy `gemini-3-pro-image`). Confirmar el ID de imagen vigente. |
| `OPENAI_API_KEY` | opcional (fallback de imágenes/texto) |
| `OPENAI_TEXT_MODEL` | `gpt-4o-mini` (si se usa OpenAI) |
| `OPENAI_IMAGE_MODEL` | `gpt-image-1` (si se usa OpenAI) |

### Supabase
| Var | Nota |
|-----|------|
| `NEXT_PUBLIC_SUPABASE_URL` | del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | pública |
| `SUPABASE_SERVICE_ROLE_KEY` | **secreta, solo server** |

### Meta (Instagram/Facebook)
| Var | Nota |
|-----|------|
| `META_APP_ID` | `1413889790567718` (app "LOCA", dueña INFINIDAD, negocio verificado) |

Activos de LOCA en el Business Manager de INFINIDAD (creados 2026-08-09):
- Página de Facebook: `1323141937538765` · Instagram: `17841415532490078` · Cuenta publicitaria: `1757064552092437`.
- Pixel "LOCA": `1348727130754842` (→ `NEXT_PUBLIC_META_PIXEL_ID`). Pendiente Fase 2: Conversions API server-side con dedup (requiere access token del Events Manager).

Google Ads (cuenta propia de LOCA, verificación con la LLC — creada 2026-08-09):
- Customer ID: `363-630-4933` (vincular al MCC de INFINIDAD para administración).
- Google tag: `AW-18380065250` (→ `NEXT_PUBLIC_GOOGLE_ADS_ID`).
- Conversión "Signup LOCA" (Sign-up, same value USD 89, count One): `send_to` = `AW-18380065250/wZQ6CNfc5d4cEOKTprxE` (→ `NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_LABEL`).
| `META_APP_SECRET` | secreta |
| `META_OAUTH_REDIRECT_URI` | **debe apuntar al subdominio de la plataforma**: `https://app.heyloca.ai/api/integrations/meta/callback`. Si se deja vacío se deriva del origin del request (funciona, pero queda dependiendo de por qué host entró el usuario). Tiene que coincidir **exacto** con lo registrado en Meta Console. |
| `META_TOKEN_ENCRYPTION_KEY` | 32 bytes base64 (`openssl rand -base64 32`). Cifra los tokens. **No rotar sin migrar** o se pierden las conexiones. |
| `META_SCOPES` | opcional, para pisar scopes |
| `CRON_SECRET` | protege los crons (refresh de tokens y publicación programada). `openssl rand -hex 32`. **Obligatoria**: sin ella `/api/cron/publish-scheduled` responde 503 y no publica nada. |

### Analytics (PostHog)
| Var | Nota |
|-----|------|
| `NEXT_PUBLIC_POSTHOG_KEY` | Project API Key (`phc_...`) — PostHog → Settings → Project. Sin ella PostHog queda deshabilitado (los eventos de negocio igual van a la tabla `events` de Supabase). |
| `NEXT_PUBLIC_POSTHOG_HOST` | `https://us.i.posthog.com` (proyecto en región US). |
| `NEXT_PUBLIC_META_PIXEL_ID` | Opcional: ID del Meta Pixel (Business Manager INFINIDAD). Sin ella el pixel no se carga. |
| `NEXT_PUBLIC_GOOGLE_ADS_ID` | Opcional: Google tag `AW-XXXXXXXXX` (al activar Google Ads). |
| `NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_LABEL` | Opcional: `AW-XXXXXXXXX/label` de la conversión de signup en Google Ads. |

Plan completo de medición: `docs/ANALYTICS-PLAN.md`. Migración requerida: `0006_analytics.sql` (tablas `events` y `leads` + columnas nuevas de `ai_usage_log`).

**📋 Checklist analytics para el deploy (Alan):**
- [ ] Cargar en Vercel: `NEXT_PUBLIC_POSTHOG_KEY` = `phc_mSqXHtzzroNJoQeyv2LVRCFtqnX8XPZTAzfAnnaULPza` y `NEXT_PUBLIC_POSTHOG_HOST` = `https://us.i.posthog.com` (Production; Preview opcional).
- [ ] Correr la migración `supabase/migrations/0006_analytics.sql` en Supabase → SQL Editor (después de la 0005).
- [ ] Verificar post-deploy: navegar la web y ver que entren `$pageview` en PostHog → Activity, y que `https://heyloca.ai/sitemap.xml` y `/robots.txt` respondan.
- [ ] Cargar en Vercel: `NEXT_PUBLIC_META_PIXEL_ID` = `1348727130754842` (pixel "LOCA").
- [ ] Cargar en Vercel: `NEXT_PUBLIC_GOOGLE_ADS_ID` = `AW-18380065250` y `NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_LABEL` = `AW-18380065250/wZQ6CNfc5d4cEOKTprxE`.

### Debug
| Var | Nota |
|-----|------|
| `NEXT_PUBLIC_SHOW_AI_USAGE` | `true` en pruebas (muestra contador de tokens/costo); **poner `false` en prod real**. |

## 3. Supabase — migraciones
- Migraciones en `supabase/migrations/` → `0001_init.sql` … `0007_social_connections.sql`.
- Aplicarlas **en orden** en Supabase Dashboard → SQL Editor. Verificar esquema con `scripts/verify-supabase-schema.mts`.
- ⚠️ **`0007` va ANTES de deployar el código que la usa.** Renombra `meta_connections`
  a `social_connections` y amplía la PK a `(user_id, business_id, provider)`; con la PK
  vieja el upsert nuevo no encuentra su constraint, y con la PK nueva el upsert viejo
  tampoco. No hay ventana en la que ambas versiones funcionen.
- `0016_app_settings.sql`: settings editables desde el backoffice (clave → jsonb). Primer uso:
  carruseles (`/admin/carousels`: encendido, slides sugeridas, máximo). Sin ella, defaults de código
  (carruseles apagados).
- `0015_cron_runs.sql`: registro de corridas de los crons. Sin ella los crons funcionan igual, pero
  `/admin/auto-publish` no puede mostrar última corrida ni consumo del mes (lo avisa en pantalla).
- Storage: bucket de imágenes con **URLs públicas** (necesario para publicar en Instagram, que rechaza data URLs).

## 4. Schedules (Vercel)
`vercel.json` usa **Vercel Schedules** (reemplazan a los `crons` legacy; no mezclar los dos
formatos o la ruta corre dos veces). Vercel manda `Authorization: Bearer $CRON_SECRET` en cada
llamada; las rutas rechazan cualquier otra cosa.

| Nombre | Ruta | Frecuencia | Qué hace |
|---|---|---|---|
| `meta-refresh-tokens` | `/api/cron/meta/refresh-tokens` | `0 6 * * *` | renueva tokens de Meta/IG/LinkedIn que vencen en <14 días |
| `publish-scheduled` | `/api/cron/publish-scheduled` | `*/15 * * * *` | publica las piezas **aprobadas** cuya fecha y hora ya pasaron |

**Publicación programada** (`src/app/api/cron/publish-scheduled/route.ts`, lógica compartida con
"Publicar ahora" en `src/lib/publish/publish-content.ts`):
- Solo piezas en `status: "aprobado"`. Lo pendiente de revisión nunca se publica solo.
- Fecha y hora (`scheduledDate` + `scheduledTime`) se interpretan en hora local del negocio,
  inferida del país (`src/lib/publish/schedule.ts`; default Buenos Aires; `business.timezone`
  IANA opcional la pisa).
- Margen: si la hora pasó hace más de 6 h no se publica sola (evita publicar en masa piezas
  viejas al aprobar un lote); queda para "Publicar ahora" o cambiar la fecha.
- Un intento por pieza: si falla, queda `publishError` en la pieza (alerta + "Reintentar
  publicación" en la app) y no se reintenta en loop. Máximo 8 piezas por corrida; el resto
  sale en la siguiente.
- `GET /api/cron/publish-scheduled?dry=1` (con el Bearer) lista lo que publicaría sin publicar.
- Plan **Hobby**: Schedules corre como mínimo cada 15 min y con jitter de hasta 15 min →
  una pieza puede salir hasta ~30 min después de su hora (la app lo avisa en Aprobados).
  Plan **Pro**: cambiar `schedule` a `* * * * *` en `vercel.json` y `CRON_PLAN = "pro"` en
  `src/lib/cron/plan.ts`. La demora que avisa la app se recalcula sola (1 min + 1 min de jitter
  → el aviso desaparece) y el backoffice muestra los límites del plan nuevo. Nada más cambia.
- **Backoffice `/admin/auto-publish`**: plan actual y límites, corridas del mes vs tope (Hobby
  5.000), última corrida de cada cron con alerta si dejó de correr (tope alcanzado, schedule
  caído o `CRON_SECRET` cambiado), piezas aprobadas por salir con su hora local y zona,
  publicadas/fallidas por el cron, historial, y "Simular corrida" (dry-run, no publica).
  Requiere la migración `0015_cron_runs.sql`.
- El sync del cliente (`/api/sync`) conserva los campos de publicación que ya tiene el
  servidor: una pestaña vieja no "despublica" una pieza que el cron publicó.

## 5. Meta — checklist antes de usuarios reales
> A Meta el producto se le presenta como `app.heyloca.ai`, así que las URLs cargadas ahí usan
> ese host. `/legal/*` está en `SHARED_PREFIXES` del middleware: responde 200 en los dos
> dominios sin redirect, así que la versión pública e indexable sigue viva en
> `www.heyloca.ai/legal/*` (la que linkea el footer de la web). Son URLs independientes.

- [ ] **Privacy Policy URL** en Meta App → `https://app.heyloca.ai/legal/privacy`.
- [ ] **Terms of Service URL** → `https://app.heyloca.ai/legal/terms` (⚠️ hoy apunta a facebook.com).
- [ ] **Data Deletion URL** → `https://app.heyloca.ai/legal/meta-data-deletion`.

Legales (páginas Next que deployan con la app; también hay HTML autocontenidos en `docs/legal/`):
- Entidad operadora: **INFINIDAD S.R.L.** · CUIT 30-71581900-3 · Condarco 3145, CABA.
- Email de soporte/legales: **soporte@heyloca.ai** · Dominio: **heyloca.ai**.
- ⚠️ Los legales son borradores operativos; que un asesor legal les dé el ok final antes de prod.
- [ ] **Valid OAuth Redirect URIs** → `https://app.heyloca.ai/api/integrations/meta/callback` (exacto, igual a `META_OAUTH_REDIRECT_URI`) + `http://localhost:3000/api/integrations/meta/callback` para dev.
- [ ] **App Domains** → `heyloca.ai` (la doc de Meta dice que cubre "domains **and subdomains**",
      así que incluye `www.` y `app.`; agregar `app.heyloca.ai` explícito es redundante pero inofensivo).
      Solo restringe desde dónde se puede hacer Facebook Login — no tiene relación con las URLs legales.
- [ ] **App Review**: pedir Advanced Access de `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish` (con screencast del flujo). Sin esto, publicar solo funciona para cuentas con rol en la app.
- [ ] Pasar la app a **Live** una vez aprobado + negocio verificado (✅ INFINIDAD ya verificado).

## 6. Dominios — split web de marketing / plataforma

```
www.heyloca.ai  → web de marketing   (/, /precios, /funcionalidades, /como-funciona, /contacto, /para/*, /mvpform)
heyloca.ai      → 308 a www.heyloca.ai (redirect de dominio en Vercel; www es el canónico)
app.heyloca.ai  → plataforma          (/dashboard, /onboarding, /login, /signup, /strategy, /content, /mvpfeedback, …)
/legal/*, /api/*                      → compartidas, se sirven en ambos hosts sin redirect
```

El middleware compara hosts ignorando el prefijo `www.` (`sameHost()`), así que reconoce el
apex y el `www` como el mismo dominio de marketing sin importar cuál sea el canónico — no
depende de que el redirect de Vercel corra antes que el middleware.

**Un solo codebase y un solo proyecto de Vercel** sirven los dos hosts; el ruteo lo hace
`src/middleware.ts` leyendo el header `Host`. **No** hay que crear un segundo proyecto, ni
separar repos, ni configurar CORS (los `fetch("/api/…")` son relativos y resuelven al mismo
deploy en cualquiera de los dos hosts).

El interruptor es `NEXT_PUBLIC_APP_ORIGIN`: sin ella el middleware no redirige nada y todo
convive en un dominio (así funcionan dev y los previews de Vercel).

### 6.1 Vercel + DNS — ✅ HECHO (2026-08-12)
1. **Un solo proyecto** (`loca-mvp`, el que ya deployea este repo).
2. Domains con los tres: `www.heyloca.ai` (Production), `heyloca.ai` (308 → www),
   `app.heyloca.ai` (Production). Uno de los dos, apex o www, tiene que ser el canónico y el
   otro redirigirle; acá el canónico es **www**.
3. DNS en **Namecheap** (`dns1/dns2.registrar-servers.com`), no en Vercel: cada subdominio
   nuevo necesita su registro allá. El de la plataforma es
   `CNAME  app → 3f2466feaa834aaf.vercel-dns-017.com`.
4. Los tres verificados y con SSL emitido.
5. Estado previo confirmado antes de activar: los tres hosts sirven la misma app, sin
   redirects cruzados ni `X-Robots-Tag`. Esto separa "el DNS funciona" de "el split funciona".

⚠️ **Scope de las env vars: Production solamente.** En Preview harían que los CTAs de la web
apunten al `app.heyloca.ai` de producción (`appHref()` genera URL absoluta), rompiendo el
testing de los previews. El middleware en sí es seguro ahí (host desconocido → no toca nada).

### 6.2 Supabase Auth
- **Site URL** → `https://app.heyloca.ai`. El signup no pasa `emailRedirectTo`, así que el link
  de confirmación sale de acá.
- **Additional Redirect URLs** → `https://app.heyloca.ai/**` + `http://localhost:3000/**`.
- Red de contención: si un link viejo cae en `heyloca.ai/auth/callback`, el middleware lo manda
  al host de app **preservando el querystring**, así que el `code` sobrevive y el login anda igual.

### 6.3 Meta Developer Console
Ver checklist de §5: legales en `heyloca.ai`, OAuth redirect en `app.heyloca.ai`, App Domains
con los dos.

### 6.4 Activar el split
En Vercel → Environment Variables, scope **Production**:

```
NEXT_PUBLIC_APP_ORIGIN       = https://app.heyloca.ai
NEXT_PUBLIC_MARKETING_ORIGIN = https://www.heyloca.ai
META_OAUTH_REDIRECT_URI      = https://app.heyloca.ai/api/integrations/meta/callback
```

Y **redeployar** (Deployments → Redeploy): son `NEXT_PUBLIC_*`, se inlinean en el build.

### 6.5 Verificar después de activar
| Caso | Esperado |
|---|---|
| `app.heyloca.ai/` | 307 → `app.heyloca.ai/dashboard` |
| `app.heyloca.ai/precios` | 307 → `www.heyloca.ai/precios` |
| `www.heyloca.ai/dashboard` | 307 → `app.heyloca.ai/dashboard` |
| `heyloca.ai/dashboard` (apex) | llega a `app.heyloca.ai/dashboard` |
| `www.heyloca.ai/login?next=/x` | 307 → `app.heyloca.ai/login?next=/x` (querystring preservado) |
| `/legal/privacy` en ambos hosts | 200 en los dos, sin redirect |
| `www.heyloca.ai/contacto` → enviar form | 200 y lead en Supabase (`POST /api/contact`) |
| `app.heyloca.ai` (cualquier ruta) | header `X-Robots-Tag: noindex` |
| `www.heyloca.ai/robots.txt` y `/sitemap.xml` | URLs absolutas a `www.heyloca.ai` |

Flujos end-to-end en `app.heyloca.ai`: signup → mail de confirmación → `/auth/callback` → sesión
→ `/dashboard`; y conectar Meta desde `/settings` (si el `redirect_uri` no coincide exacto con
Meta Console, falla acá).

Atribución: entrar a `www.heyloca.ai/?utm_source=test&utm_campaign=split`, tocar "Empezar",
hacer signup, y confirmar en PostHog que la persona quedó con `$initial_utm_source=test`.

### 6.6 Rollback
Borrar `NEXT_PUBLIC_APP_ORIGIN` y redeployar. El middleware vuelve a no redirigir y los tres
dominios sirven la app completa, como antes. Un solo switch, sin migración de datos.

## 7. Estado verificado

### 2026-08-12 — split de dominios ACTIVO en producción ✅
Matriz corrida contra prod, todo OK:
- `www.heyloca.ai/dashboard` → 307 → `app.heyloca.ai/dashboard`; querystring preservado.
- `heyloca.ai/dashboard` (apex) → 2 saltos → `app.heyloca.ai/dashboard` (308 de Vercel + 307 del middleware).
- `app.heyloca.ai/` → `/dashboard`; `/precios` y `/contacto` → `www.heyloca.ai`.
- `/legal/*` y `/api/*`: 200 en ambos hosts, sin redirect.
- `X-Robots-Tag: noindex` en todo el host de app; ausente en marketing.
- `sitemap.xml` y `robots.txt` con URLs `https://www.heyloca.ai` (la env var tomó efecto).
- UTMs cruzan de dominio: los CTAs llevan `utm_*`/`gclid` al saltar al subdominio.

### 🔴 Analytics APAGADO en producción (detectado 2026-08-12)
`posthog`, `fbq` y `gtag` **no se cargan** en prod: faltan las tres env vars, que están sin
tildar en el checklist de §2. Consecuencia: no hay pageviews, ni funnels, ni session replay,
ni atribución de campañas — y `captureFirstTouchUtm()` nunca corre, así que el store
`loca-utm` queda vacío (el reenvío de UTMs por link igual funciona, pero pierde el fallback
para quien navega el sitio antes de hacer clic). Los valores ya están escritos en §2.

### Pendientes de antes
- ✅ Credenciales Meta (`META_APP_ID`+`META_APP_SECRET`) válidas contra Graph API. App = "LOCA".
- ⚠️ Terms of Service apunta a facebook.com — bloquea App Review.
- 🔴 Verificar model IDs de IA (ver sección 2) — posible mock silencioso.
