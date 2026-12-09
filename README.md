# VANTS GAMES — Plataforma Web Oficial (`vants.cc`)

<sub>PROJECT STATUS: ACTIVE · WEB V5 + CLOUDFLARE WORKERS + AI GATEWAY + D1</sub>

Plataforma competitiva oficial de **VANTS GAMES** en **[https://vants.cc](https://vants.cc)**: circuito de 9 juegos competitivos (VALORANT, Counter-Strike 2, Fortnite, EA SPORTS FC 27, Warzone, Free Fire, League of Legends, Wild Rift y Mobile Legends), **Rangos VANTS** de 9 niveles con emblemas metálicos/3D, **Top 100 Jugadores**, hub **Social (`CONNECT.`)**, directorio **Miembros (`DOMINATE.`)**, **Patrocinantes**, **VANTS PC + Android** (`/clipper`), **VANTS Track** (`/track`), perfiles públicos con insignias 3D y **VANTS Control / AI Gateway**.

---

## Arquitectura Global del Ecosistema VANTS (Para Trabajadores IA)

```mermaid
flowchart TB
  subgraph Edge["Cloudflare Edge (Cuenta VANTS · 8f2424e95fec4860e19257226f209fbc)"]
    Web["vants\nvants.cc · Frontend React + API"]
    Int["vants-integraciones\nint.vants.cc · Auth JWKS / Perfiles / Clips / Control"]
    Fn["vants-functions\nfn.vants.cc · Linker OAuth (Twitch/Kick/Discord/Steam/TikTok)"]
    Bus["vants-bus\nbus.vants.cc · Event Bus"]
    Bot["vantsbot\nbot.vants.cc · Discord Interactions + Cron"]
    GW["vants-ai-gateway\ngateway.vants.cc · Auto-Judge + Gemini"]
    AI["vants-ai\nvants.cc/ai/ · Consola VANTS Command"]
    RT["vants-recursos\nWS Salas Torneos Realtime"]
    Prev["vants-preview + vants-ai-gateway-preview\npreview.vants.cc (AISLADO de producción)"]
  end

  subgraph Data["Bases de Datos D1 & KV"]
    D1Main[("vants-db\n11e5d82c-307b-44ba-9682-501d8df593d3")]
    D1GW[("vants-gateway-db\nbb314366-f1bb-47b6-9b9c-1252adf9b17d")]
    D1Bus[("vants-bus-db\nbb484a3a-6573-4f43-9aae-ea9ec4d90c0c")]
    D1Prev[("vants-gateway-preview-db\nabdb2da6-8714-427f-863c-2b017adb870f")]
  end

  subgraph Clients["Apps & Terceros"]
    PC["VANTS PC v1.4.2 (Electron)\nMicrosoft Store (In review) + WinGet"]
    And["VANTS Android APK\nvants.cc/clipper#android"]
    Ext["Discord · FACEIT · Steam · Epic · Riot\nTwitch · Kick · YouTube · TikTok (In review) · UptimeRobot"]
  end

  Web -->|VANTS_INT| Int
  Web -->|VANTS_AI| AI
  Web -->|TORNEOS_REALTIME| RT
  AI -->|VANTS_GATEWAY| GW
  GW -->|VANTS_BUS / VANTS_BOT / VANTS_INT / VANTS_WEB| Bus
  Bot -->|VANTS_BUS_SERVICE| Bus
  Bot -->|VANTS_INT_SERVICE| Int
  Int --> D1Main
  GW --> D1GW
  Bus --> D1Bus
  Prev --> D1Prev
  PC --> Int
  And --> Web
  Int <--> Ext
  Fn <--> Ext
```

---

## Mapa de Repositorios y Servicios

| Servicio / Worker | Dominio oficial | Repositorio | Estado |
| --- | --- | --- | --- |
| **Web + API principal (`vants`)** | `https://vants.cc` | `VANTSGAMES/VANTSGames-web` (`client/`) | Activo (CI `web-deploy.yml`) |
| **Integraciones (`vants-integraciones`)** | `https://int.vants.cc` · `/int/*` | `VANTSGAMES/VANTSGames-web` (`integraciones/`) | Activo (CI `integraciones-deploy.yml`) |
| **AI Gateway + Consola (`vants-ai-gateway` / `vants-ai`)** | `https://gateway.vants.cc` · `https://vants.cc/ai/` | `feispla/vantscore` | Activo (Auto-Judge + `gemini-flash-lite-latest`) |
| **Bot de Discord (`vantsbot`)** | `https://bot.vants.cc` | `VANTSGAMES/VANTSbot-cf` | Activo (Cloudflare Workers Builds) |
| **Funciones / Linker (`vants-functions`)** | `https://fn.vants.cc` | Cloudflare Worker | Activo (TikTok `In review`) |
| **Bus de eventos (`vants-bus`)** | `https://bus.vants.cc` | Cloudflare Worker | Activo |
| **Tiempo real de torneos (`vants-recursos`)** | `/api/torneos-live/*` | Cloudflare Worker | Activo |
| **App Escritorio (`VANTS PC v1.4.2`)** | `https://vants.cc/clipper` | `VANTSGAMES/VANTS-desktop` → `feispla/Vants-Releases` | `v1.4.2` publicado · Microsoft Store `In review` |
| **App Android (`com.vants.app`)** | `https://vants.cc/clipper#android` | `feispla/App-Android` | Activo |
| **Entorno Preview (aislado)** | `https://preview.vants.cc` · `/gateway/` | `VANTSGames-web` + `vantscore` | Aislado (sin bindings de producción) |

---

## Flujo de Autenticación, Perfiles y Marca VANTS

```mermaid
sequenceDiagram
  autonumber
  participant U as Usuario (Navegador)
  participant W as Worker vants (vants.cc)
  participant I as vants-integraciones (int.vants.cc)
  participant DB as D1 vants-db

  U->>W: Login (Google OAuth / Discord / Email OTP)
  W->>I: Proxy first-party /auth/* (VANTS_INT)
  I->>DB: Crea/vincula identidad + asigna pid público (sha16)
  I-->>U: JWT RS256 (JWKS /auth/.well-known/jwks.json)
  U->>W: Abre /perfil o /u/:pid
  W->>I: GET /int/u/:pid (cuentas con URL Steam/Discord, redes, insignias)
  I-->>U: Perfil público (Avatar PNG VANTS y Banner VANTS por defecto si aún no subió propios)
```

---

## Actualizaciones Recientes (Web v5 · 2026)

### 1. Identidad Visual, Marca PNG y Valores por Defecto
- **Logo oficial PNG (`client/public/brand/vants-emblema-v.png`):** reemplaza la antigua marca plana en cabecera (`Wordmark` / `Mark`), pie de página, favicon (`client/index.html`), tarjetas de canales en `Social` y cierres de marca.
- **Avatar por defecto automático (`AvatarImg` en `client/src/components/ui-vants.tsx`):** toda cuenta nueva o perfil sin foto (o con imagen rota) muestra automáticamente el logo PNG oficial de VANTS hasta que el jugador suba o sincronice su propia foto.
- **Banner de perfil por defecto (`VANTS_DEFAULT_BANNER` = `img/patrocinadores-arena.jpg`):** si un perfil no tiene banner personalizado, `/perfil`, `/perfil/ajustes` y `/u/:pid` muestran automáticamente el banner oficial de VANTS.
- **Navegación y footer limpios (`client/src/components/Layout.tsx`):** barra superior sin prefijos numéricos `01`–`06`, enlace único `VANTS PC` (`/clipper`) en Apps, y enlaces `Rangos VANTS` (`/rankeds`) + `VANTS Track` (`/track`) organizados bajo *Cuenta de jugador*.

### 2. Rangos VANTS (9 Niveles) y Arena Top 100 (`/rankeds`)
- **Escala de 9 rangos** en [`client/src/lib/rangos.ts`](./client/src/lib/rangos.ts) y emblemas metálicos/cristalinos + **Visor 3D interactivo (`VisorRango3D`)** en [`client/src/components/EmblemaRango.tsx`](./client/src/components/EmblemaRango.tsx):
  - `Hierro` (`0–799 XP`) → `Bronce` (`800–1.199`) → `Plata` (`1.200–1.599`) → `Oro` (`1.600–1.999`) → `Platino` (`2.000–2.599`) → `Diamante` (`2.600–3.199`) → **`Maestro`** (`3.200–3.999`) → **`Legend`** (`4.000–4.999`) → **`Inmortal`** (`5.000+ XP`).
- **Arena `TOP 100 JUGADORES`** ([`client/src/pages/Rankeds.tsx`](./client/src/pages/Rankeds.tsx)): filas destacadas `#1` oro / `#2` plata / `#3` bronce, pestañas `XP VANTS`, `FACEIT · CS2` y `Equipos`, buscador, paginación, podio **TOP 3 DEL CIRCUITO** ([`PodioRanked.tsx`](./client/src/components/PodioRanked.tsx)) y bloque **ESTADÍSTICAS GENERALES** con cifras reales.

### 3. Social `CONNECT.` (`/comunidad`), Miembros `DOMINATE.` (`/sala`) y Patrocinantes (`/patrocinadores`)
- **Social (`/comunidad` — [`Comunidad.tsx`](./client/src/pages/Comunidad.tsx)):** hero oscuro/carmesí `CONNECT.` (`social-connect-hero.jpg`), pestañas `EN VIVO` / `MIS CLIPS` (privado con `AuthGate`) / `TORNEOS` / `TIENDA`, tarjetas de directos con portada VANTS PNG cuando están offline y captura real en vivo, tarjetas *Comunidad Activa* (avatares reales) + *Últimos Clips* (comunidad + YouTube) y banner *Únete a nuestro Discord*.
- **Miembros (`/sala` — [`Sala.tsx`](./client/src/pages/Sala.tsx) + [`PerfilPublico.tsx`](./client/src/pages/PerfilPublico.tsx)):** hero `DOMINATE.`, buscador y filtros (*Todos / Fundadores / Jugadores / Con ELO / Juegos*), grilla de 4 columnas con avatar + insignia, bandera, XP/ELO y botón *Ver perfil →*.
- **Patrocinantes (`/patrocinadores` — [`Patrocinadores.tsx`](./client/src/pages/Patrocinadores.tsx)):** hero `CRECE CON LA ESCENA COMPETITIVA`, vitrina superior con 6 marcas/plataformas (`Discord`, `Twitch`, `FACEIT`, `Riot Games`, `Epic Games`, `Steam`), bloque *Tu marca donde se compite* con **reproductor integrado de clips subidos de la comunidad** (`/int/clips/comunidad`), 4 niveles de patrocinio, formulario `POST /int/marcas` y cierre *Forma parte de VANTS*.
- **VANTS PC + Android unificados (`/clipper` — [`Clipper.tsx`](./client/src/pages/Clipper.tsx)):** `/apps`, `/app`, `/descargar` y `/descargas` redirigen a `/clipper` con las secciones `#pc` (instalador `v1.4.2`, `winget`, SHA-256) y `#android` (APK nativa).

### 4. Perfiles Públicos (`/perfil` y `/u/:pid`) y VANTS Control (`/control`)
- **Insignia única:** la insignia equipada aparece solo en la esquina del avatar (`<SelloAvatar />`), nunca duplicada junto al nombre ni en mini-insignias.
- **Redes sociales deduplicadas y enlaces directos:** `splitProfileAccountsAndSocials` ([`playerProfileMeta.ts`](./client/src/lib/playerProfileMeta.ts)) separa cuentas de juego (`Discord`, `Steam`, `FACEIT`) de redes sociales (`Twitch`, `YouTube`, `X`, `TikTok`, `Instagram`, `Kick`) sin duplicar plataformas; [`integraciones/src/perfiles.js`](./integraciones/src/perfiles.js) expone las URLs directas `steamcommunity.com/profiles/<steam64>` y `discord.com/users/<snowflake>`.
- **Catálogo de juegos:** portada oficial **VALORANT Season 2026** (`682×1024`) en `client/public/img/juegos/valorant.{webp,jpg}`.
- **VANTS Control (`/control`):** conector **UptimeRobot** activo (`UPTIMEROBOT_API_KEY` cifrado en `vants-integraciones`, `13/14` conectores activos).

---

## Guía Operativa para Trabajadores IA

1. **Pruebas locales (este repo usa `bun` en CI y `node:test` + `tsx` en local):**
   ```bash
   # Pruebas del Worker de integraciones (.mjs)
   node --test tests/marcas.test.mjs tests/loginDiscord.test.mjs tests/avisosDiscord.test.mjs

   # Pruebas del frontend y reglas de arquitectura (.ts)
   npx tsx --test tests/navPrivacy.test.ts tests/enlacesInternos.test.ts tests/playerProfileMeta.test.ts tests/rangos.test.ts tests/liveStreams.test.ts
   ```
2. **Invariantes que NUNCA debes romper (verificados por tests):**
   - `Comunidad.tsx` mantiene `id="mis-clips-privados"` protegido con `<AuthGate what="tus clips privados">` y `<MiBiblioteca />`, `id="torneos-comunidad"` con `<TorneosLista embedded />` y `id="tienda-comunidad"` con `<TiendaContenido embedded />`.
   - Ninguna página enlaza a subdominios obsoletos (`track.`, `nueva.`, `clipper.`).
   - Ningún rango en `emblemaV1.ts` usa `gl: "v"`; los 9 rangos usan `VisorRango3D` con su propio emblema exacto.
   - **Aislamiento Preview vs Producción:** nunca conectar `vants-preview` ni `vants-ai-gateway-preview` a `vants-db` ni a bindings de producción.
   - **Higiene de secretos:** nunca commitear API keys, tokens ni archivos `.env` / `.wrangler/` / `package-lock.json`.
   - **Cumplimiento Riot Games (App ID 907444):** mantener intacto el parche de cumplimiento en `web-deploy.yml`.
3. **Publicación automática (CI/CD):**
   - Push a `main` en `client/**` o `shared/**` → [`.github/workflows/web-deploy.yml`](./.github/workflows/web-deploy.yml) compila con `bun`, aplica parches CSP/Identity/Riot, despliega `vants` y hace rollback automático si falla la verificación en vivo.
   - Push a `main` en `integraciones/**` → [`.github/workflows/integraciones-deploy.yml`](./.github/workflows/integraciones-deploy.yml) ejecuta pruebas, migraciones D1 idempotentes y despliega `vants-integraciones`.
