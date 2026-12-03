# vants.cc en Astro

Nueva web pública de VANTS GAMES con **Astro 7** y **@astrojs/cloudflare** (Cloudflare Workers).

- Vista previa: **https://nueva.vants.cc** (workflow `.github/workflows/astro-preview.yml`, ramas `claude/astro-*`). No toca vants.cc.
- Datos en vivo de las mismas APIs que vants.cc (`/api/tournaments`, `int.vants.cc/jugadores`, `int.vants.cc/clips/comunidad`), renderizados en el Worker con caché de 60 s.
- Animaciones: View Transitions entre páginas (`<ClientRouter />`), aparición al hacer scroll, contadores, inclinación 3D, luz que sigue al cursor y cinta de juegos. Todo respeta `prefers-reduced-motion`.
- **Pago con Stripe sin cambios:** los botones de Membresías llevan al checkout actual de vants.cc (`/membresias`), que pide sesión y abre Stripe.

```bash
npm install
npm run dev       # http://localhost:4321
npx astro build   # dist/
npx wrangler deploy
```

| Ruta | Página |
| --- | --- |
| `/` | Portada: torneos, juegos, top jugadores, clips |
| `/torneos` | En curso, inscripción abierta y finalizados (filtro por juego) |
| `/ranking` | Podio y tabla por XP con rangos VANTS |
| `/clips` | Clips públicos de la comunidad |
| `/membresias` | Planes PRO, CREATOR, PASE S4 y SOCIO (prerenderizada) |
