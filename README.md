# VANTS GAMES — Web oficial (vants.cc)

<sub>PROJECT STATUS: ACTIVE</sub>

Plataforma competitiva oficial de **VANTS GAMES** en **[https://vants.cc](https://vants.cc)**: circuito de 11 títulos (VALORANT, CS2, Fortnite, EA Sports FC, Super Smash Bros. Ultimate, Warzone, Free Fire, League of Legends, Wild Rift, Mobile Legends y Clash Royale), sala de jugadores, clips, comunidad, eventos, membresías y perfiles con insignias y sellos 3D.

> El frontend actual corresponde a la base **VANTS-V.2** migrada a este repositorio (reemplazo completo del árbol), conservando la tubería de publicación probada y el Worker de integraciones de producción.

---

## Mapa del ecosistema VANTS (`vants.cc`)

| Servicio / Worker | Dominio oficial | Repositorio / código |
| --- | --- | --- |
| **Web + API principal (`vants`)** | `https://vants.cc` · `https://www.vants.cc` | `VANTSGAMES/vantsgames-web` (publicación) + Worker `vants` |
| **Integraciones (`vants-integraciones`)** | `https://int.vants.cc` | `VANTSGAMES/vantsgames-web` (`integraciones/`) |
| **Funciones / Linker (`vants-functions`)** | `https://fn.vants.cc` | Cloudflare Worker |
| **Tiempo real de torneos (`vants-recursos`)** | Proxy `/api/torneos-live/*` en `vants.cc` | Cloudflare Worker |
| **Bus de eventos (`vants-bus`)** | `https://bus.vants.cc` | Cloudflare Worker |
| **App Escritorio (`VANTS PC` / `VANTS.exe`)** | Instaladores en [`feispla/Vants-Releases`](https://github.com/feispla/Vants-Releases) (Launcher + Clipper) | [`VANTSGAMES/VANTS-desktop`](https://github.com/VANTSGAMES/VANTS-desktop) |
| **App Android (`com.vants.app`)** | APK en Releases | [`feispla/App-Android`](https://github.com/feispla/App-Android) |
| **Núcleo IA (`vants-ai`)** | `https://ai.vants.cc` | [`feispla/vantscore`](https://github.com/feispla/vantscore) (oficial; sustituye a `VANTSGAMES/VANTS-nucleoAI`) |
| **Bot de Discord (`vantsbot`)** | `https://bot.vants.cc` | [`VANTSGAMES/vantsbot-cf`](https://github.com/VANTSGAMES/vantsbot-cf) |
| **Webhook FACEIT (`vants-faceit-webhook`)** | `https://vants.cc/api/webhooks/faceit` | [`VANTSGAMES/vants-faceit-webhook`](https://github.com/VANTSGAMES/vants-faceit-webhook) |
| **Agente de Clips (`VANTS-Clipper`)** | WinGet + Windows CLI | [`VANTSGAMES/VANTS-Clipper`](https://github.com/VANTSGAMES/VANTS-Clipper) |

La app Android vive en su propio repositorio (`feispla/App-Android`) y la web la enlaza desde `/apps`.

## Componentes en este repositorio

### 1. Frontend Web (`client/`)
- **Stack:** React + TypeScript + Vite + Tailwind CSS + wouter + TanStack Query.
- **Circuito de 11 juegos:** catálogo central en [`client/src/lib/juegos.ts`](./client/src/lib/juegos.ts) (slugs, etiquetas y plataforma). Torneos, sala, equipos, roster, clips, eventos y filtros toman las opciones de ahí; la D1 guarda el slug.
- **Identidad:** VANTS Identity — Google OAuth + Email OTP, JWKS en `https://vants.cc/auth/*` mediante proxy first-party hacia `vants-integraciones` (Service Binding `VANTS_INT`) y verificación dual de sesión en el Worker `vants`.
- **Tiempo real:** sala de torneos en vivo con proxy WS `/api/torneos-live/*` hacia `vants-recursos` (Service Binding `TORNEOS_REALTIME`).
- **Compliance Riot Games (App ID 907444):** sin rutas ni cachés no oficiales de VALORANT/GPR.
- **Deploy automático:** [`.github/workflows/web-deploy.yml`](./.github/workflows/web-deploy.yml) en cada push a `main` que toque `client/**` o `shared/**`.

### 2. Worker `vants-integraciones` (`integraciones/`)
- **Dominio:** `https://int.vants.cc` · **Salud:** `GET /salud`.
- **Almacenamiento:** Cloudflare D1 (`DB` → `vants-db`, `ACH_DB` → `vants-logros-db`) + KV (`CLIPS_KV`). Migraciones idempotentes en [`integraciones/migraciones/`](./integraciones/migraciones).
- **Módulos principales:**
  - `src/auth.js` — VANTS Identity: Google OIDC, Email OTP, JWKS propio (`/auth/.well-known/jwks.json` y `/.well-known/openid-configuration`), rotación de sesiones y verificación JWT dual (VANTS / Google / Auth0).
  - `src/index.js` — Perfil FACEIT, estado "en partida", directos Twitch/Kick (cron `*/2 * * * *`), notificaciones de la campana y `/salud`.
  - `src/extras.js` — Clips, foto de equipo y roster oficial (`/roster-oficial`, lectura pública y edición con sesión).
  - `src/comunidad.js`, `src/juegos.js` — Ranking FACEIT, eventos, inscripciones, catálogo de logros y Riot ID.
  - `src/epic.js` — OAuth 2.0 de Epic Games y estadísticas de Fortnite.
  - `src/email.js` — Correos transaccionales con Resend (código OTP incluido).
  - `src/pagerduty.js` — Alertas y change events a PagerDuty.
- **Deploy automático:** [`.github/workflows/integraciones-deploy.yml`](./.github/workflows/integraciones-deploy.yml) en cada push a `main` que toque `integraciones/` (usa el secreto `CLOUDFLARE_API_TOKEN` del repo).

### 3. Pruebas (`tests/`)
Suites con `node:test` (`npm test`): deduplicación de perfiles, helpers de sala/equipos, filtrado de clips, eventos, foro, LFG, misiones, votaciones, planes de membresía, Firebase sync, PagerDuty y privacidad de navegación, entre otras.

### 4. Desarrollo local
- `server/` contiene el servidor de desarrollo (`npm run dev` → `http://localhost:5000`, proxy en `server/routes.ts`); `worker/` un Worker de preview opcional.
- Variables de desarrollo en [`.env.example`](./.env.example). Los secretos de servidor nunca van al repo (GitHub Secrets / `wrangler secret`).

### 5. Rediseño VANTS v3 (2026)
- Nuevo lenguaje visual en [`client/src/index.css`](./client/src/index.css) (capa «VANTS v3»): superficies con profundidad, radios suaves, cabecera flotante translúcida con navegación en píldoras y **barra de pestañas inferior** en móvil. Al redefinir las clases compartidas (`.btn`, `.panel`, `.tag`…), todas las páginas heredan el rediseño.
- Inicio nuevo: hero con consola de datos en vivo (equipos, directos, juegos), bento de funciones y carril de juegos.
- **`/apps`**: dos descargas oficiales: **VANTS PC + Clipper** (un solo instalador de Windows; el Clipper va incluido en VANTS PC) y **VANTS Android** (APK nativa solo para Android de `feispla/App-Android`). El botón «Instalar app» de la cabecera es la app Android: en Android descarga la APK y en otros dispositivos lleva a su sección.

### 6. VANTS Control — IA de desarrollo y operación (`/control`, solo owner)
- Backend: [`integraciones/src/control.js`](./integraciones/src/control.js) en `vants-integraciones` (`/control/estado`, `/control/salud`, `/control/chat`, `/control/accion`).
- Modelo: **Hugging Face Inference Providers** (`router.huggingface.co`, OpenAI-compatible) con llamada a herramientas. Por defecto `Qwen/Qwen3-Coder-480B-A35B-Instruct`, respaldo `meta-llama/Llama-3.3-70B-Instruct` (configurables con `HF_MODEL` / `HF_MODEL_FALLBACK`).
- Herramientas de lectura: salud de todos los servicios (`vants.cc`, `int`, `fn`, `bot`, `bus`, realtime), actividad de GitHub (commits, Actions, releases) e issues/PR abiertos de los repos de la organización, monitores de UptimeRobot.
- Herramientas con efectos (issue en GitHub, aviso en Discord, alerta en PagerDuty): la IA **solo las propone**; se ejecutan cuando el owner pulsa «Confirmar» y el Worker vuelve a verificar sesión y rol.
- **Conectores** ([`integraciones/src/conectores.js`](./integraciones/src/conectores.js)), activos en cuanto existe su clave en el Worker:

  | Conector | Qué puede hacer la IA | Clave |
  | --- | --- | --- |
  | D1 `vants-db` | Métricas (jugadores, equipos, clips, eventos), directos Twitch/Kick, ranking FACEIT, agenda | binding `DB` |
  | FACEIT | Buscar jugadores por nickname | `FACEIT_API_KEY` |
  | IGDB | Buscar juegos del catálogo | `IGDB_CLIENT_ID` + `IGDB_CLIENT_SECRET` |
  | Resend | Últimos correos y dominios; enviar correo (con confirmación) | `RESEND_API_KEY` (lectura requiere clave *full access*) |
  | Discord (bot) | Servidores y miembros | `DISCORD_BOT_TOKEN` |
  | Hugging Face Hub | Buscar modelos | público (`HF_TOKEN` opcional) |
  | Cloudflare | Último despliegue de cada Worker | `CLOUDFLARE_API_TOKEN` (opcional, solo lectura) |
  | PagerDuty REST | Incidentes abiertos | `PAGERDUTY_API_KEY` (opcional, solo lectura) |
  | YouTube Data API | Estadísticas del canal | `YOUTUBE_API_KEY` (opcional) |
  | vidIQ (MCP oficial `mcp.vidiq.com`) | Estadísticas del canal, keywords y tendencias de YouTube (gasta créditos; tope diario `VIDIQ_DAILY_GLOBAL_CAP`, atómico en D1) | `VIDIQ_MCP_TOKEN` |
  | Web | Notificación en la campana global y eventos en la agenda (con confirmación) | binding `DB` |
- **Seguridad de la IA** (revisión LLM: todo lo que devuelve el modelo es no confiable):
  - Las acciones con efectos solo se proponen; el owner las confirma y el Worker re-verifica sesión, rol y argumentos.
  - La tarjeta de confirmación muestra **todos** los campos y avisa si un enlace sale de `vants.cc`.
  - Correos solo a destinatarios permitidos: `CONTROL_EMAIL_DESTINOS` (correos o `@dominios`, coma); por defecto `@vants.cc`.
  - Las pruebas del Worker se ejecutan en CI antes de cada deploy de `vants-integraciones`.
- Secretos (`wrangler secret put` en `vants-integraciones`): `HF_TOKEN` (obligatorio), `GITHUB_TOKEN` (fine-grained: contents/actions read, issues write en los repos de `VANTSGAMES`), `UPTIMEROBOT_API_KEY` (opcional). Reutiliza `DISCORD_ALERTS_WEBHOOK_URL` y `PAGERDUTY_ROUTING_KEY`. Repos permitidos: `CONTROL_REPOS` (coma) o la lista por defecto.

### 7. Créditos del jugador y publicación de clips en YouTube
- **Créditos** ([`integraciones/src/creditos.js`](./integraciones/src/creditos.js), pestaña **Perfil → Créditos**): saldo con barra de progreso y tope por plan, **bono diario automático al iniciar sesión** (atómico, una vez por día UTC) con racha (+2 por día, hasta +12), historial de movimientos y reembolso automático si una acción falla.
  | Plan | Tope | Bono diario | Descuento en créditos |
  | --- | --- | --- | --- |
  | Gratis | 100 | 10 | — |
  | PASE S4 | 250 | 15 | 10 % |
  | VANTS PRO | 500 | 20 | 15 % |
  | VANTS CREATOR | 1000 | 35 | 30 % |
  | SOCIO VANTS | 2000 | 50 | 50 % |

  Costes base: transcribir 4 · optimizar con vidIQ 8 · publicar en YouTube 12. El panel del plan muestra facturación, fecha de renovación o caducidad (de `entitlements`) y los descuentos, incluido el ahorro real del pago anual del catálogo. Valores ajustables en `PLAN_CREDITOS` / `COSTES`.
- **YouTube** ([`integraciones/src/youtube.js`](./integraciones/src/youtube.js)): OAuth de Google con scope `youtube.upload` (+ `youtube.readonly` para el nombre del canal), refresh token **cifrado con AES-GCM** en D1, estado firmado contra CSRF. En **Mis clips**, los vídeos subidos desde el ordenador tienen **«Subir a YouTube»**:
  1. Transcripción automática con Whisper en Hugging Face (`HF_TOKEN`, clips de una pieza ≤ 20 MB) o pegada a mano.
  2. Análisis con **vidIQ** (`vidiq_keyword_research` + `vidiq_generate_titles`) y redacción final del título, descripción y etiquetas con el modelo de Hugging Face.
  3. Revisión por el jugador y **subida reanudable** a YouTube (categoría Gaming, privado por defecto, `#Shorts` si dura ≤ 60 s).
- Migración: [`008_creditos_youtube.sql`](./integraciones/migraciones/008_creditos_youtube.sql) (la aplica el deploy de Integraciones).
- **Configuración pendiente en Google Cloud** (`semiotic-ion-508913-r1`): habilitar *YouTube Data API v3*, añadir `https://int.vants.cc/youtube/callback` como URI de redirección del cliente OAuth y el scope `youtube.upload` en la pantalla de consentimiento (scope sensible: verificación de Google para salir del límite de 100 usuarios de prueba). Cuota por defecto: 10 000 unidades/día ≈ 6 subidas (1600 c/u); `YOUTUBE_SUBIDAS_DIA` limita por usuario (3).

---

## Publicación automática

El workflow [`.github/workflows/web-deploy.yml`](./.github/workflows/web-deploy.yml) se ejecuta en cada push a `main` que toque el frontend y mediante `workflow_dispatch`. Proceso:

1. Instala con **bun** (`bun.lock` es el lockfile del árbol) y construye el cliente con `VITE_ROUTER=history`, `VITE_AUTH_ENABLED=1` y los orígenes de producción (`fn.vants.cc`, `int.vants.cc`).
2. Descarga el código y la configuración **actuales** del Worker `vants` (API en producción) y regenera `wrangler.json` con los Service Bindings `VANTS_INT` y `TORNEOS_REALTIME`.
3. Aplica el parche CSP + VANTS Identity dual + cumplimiento Riot sobre el Worker, hace deploy (API intacta + web nueva) y **verifica vants.cc** (home, `/api/tournaments`, sala realtime, JWKS de identidad, `riot.txt`, sitemap, insignias…).
4. Si la verificación falla, hace **rollback automático** a la versión anterior del Worker.

Este repositorio es la fuente principal del frontend. La web vive dentro del Worker `vants` junto a la API: si un push no dispara el workflow o falla, `vants.cc` no cambia.

## Reglas del proyecto

- El trabajo se realiza exclusivamente en Preview hasta recibir autorización expresa para producción.
- No utilizar datos ficticios: cuando no exista contenido, mostrar estados vacíos.
- No mezclar este proyecto con VantsHubLauche ni con VANTS-Clipper.
- No modificar la arquitectura ni las integraciones sin autorización.
- Mantener separadas las responsabilidades de cada repositorio.

---

<p align="center">

**VANTS GAMES**

Competitive Gaming & Esports Ecosystem

`PROJECT ACTIVE` · `FRONTEND: VANTS-V.2`

© VANTS GAMES

</p>
