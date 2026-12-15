import { lazy, Suspense } from "react";
import { Switch, Route, Router, Redirect } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { AuthProvider } from "./lib/auth";
import { FirebaseProvider } from "./components/FirebaseProvider";
import { Shell } from "./components/Layout";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { FeedbackProvider } from "./components/FeedbackProvider";
import { PageLoader, AuthGate } from "./components/ui-vants";
import { useSeo } from "./lib/seo";
import Home from "./pages/Home";
import NotFound from "./pages/not-found";

const PerfilPublicoPagina = lazy(() => import("./pages/PerfilPublico").then((m) => ({ default: m.PerfilPublicoPagina })));
const TorneosLista = lazy(() => import("./pages/Torneos").then((m) => ({ default: m.TorneosLista })));
const TorneoDetalle = lazy(() => import("./pages/Torneos").then((m) => ({ default: m.TorneoDetalle })));
const Agenda = lazy(() => import("./pages/Torneos").then((m) => ({ default: m.Agenda })));
const MiCalendario = lazy(() => import("./pages/Torneos").then((m) => ({ default: m.MiCalendario })));
const BracketPrincipal = lazy(() => import("./pages/Torneos").then((m) => ({ default: m.BracketPrincipal })));
const Ligas = lazy(() => import("./pages/Torneos").then((m) => ({ default: m.Ligas })));
const ClipsPrivado = lazy(() => import("./pages/Comunidad").then((m) => ({ default: m.ClipsPrivado })));
const EnVivo = lazy(() => import("./pages/Comunidad").then((m) => ({ default: m.EnVivo })));
const Comunidad = lazy(() => import("./pages/Comunidad").then((m) => ({ default: m.Comunidad })));
const Membresias = lazy(() => import("./pages/Membresias"));
const Perfil = lazy(() => import("./pages/Perfil"));
const Acceso = lazy(() => import("./pages/Perfil").then((m) => ({ default: m.Acceso })));
const Legal = lazy(() => import("./pages/Legal"));
const Publicar = lazy(() => import("./pages/Vants").then((m) => ({ default: m.Publicar })));
const CrearTorneo = lazy(() => import("./pages/CrearTorneo"));
const Control = lazy(() => import("./pages/Control"));
const Clasificacion = lazy(() => import("./pages/Clasificacion"));
const MiEquipo = lazy(() => import("./pages/MiEquipo"));
const Resumen = lazy(() => import("./pages/Resumen"));
const Inventario = lazy(() => import("./pages/Inventario"));
const Transacciones = lazy(() => import("./pages/Transacciones"));
const Recargar = lazy(() => import("./pages/Recargar"));
const SoporteJugador = lazy(() => import("./pages/SoporteJugador"));
const Plantilla = lazy(() => import("./pages/Plantilla"));
const CopasComunidad = lazy(() => import("./pages/CopasComunidad"));
const Riot = lazy(() => import("./pages/Riot"));

/** URLs retiradas / anteriores → equivalente nuevo de diciembre (enlaces externos, SEO, Auth y Stripe). */
const ANTIGUAS: [string, string][] = [
  ["/index.html", "/"],
  ["/historia", "/"],
  ["/arena-3d", "/"],
  ["/patrocinadores", "/"],
  ["/patrocinantes", "/"],
  ["/partidos", "/agenda"],
  ["/llaves", "/bracket"],
  ["/play", "/torneos"],
  ["/juegos", "/torneos"],
  ["/streams", "/en-vivo"],
  ["/creadores", "/en-vivo"],
  ["/tienda", "/recargar"],
  ["/tienda-oficial", "/recargar"],
  ["/perfil/creditos", "/recargar"],
  ["/compras", "/transacciones"],
  ["/historial-compras", "/transacciones"],
  ["/perfil/membresia", "/membresias"],
  ["/perfil/soporte", "/soporte"],
  ["/ayuda", "/soporte"],
  ["/guia", "/soporte"],
  ["/servicios", "/soporte"],
  ["/estadisticas", "/resumen"],
  ["/perfil/estadisticas", "/resumen"],
  ["/progreso", "/resumen"],
  ["/track", "/resumen"],
  ["/track/mis-estadisticas", "/resumen"],
  ["/perfil/logros", "/clasificacion"],
  ["/logros", "/clasificacion"],
  ["/insignias", "/clasificacion"],
  ["/rankeds", "/clasificacion"],
  ["/ranked", "/clasificacion"],
  ["/ranking", "/clasificacion"],
  ["/rangos", "/clasificacion"],
  ["/sala", "/mi-equipo"],
  ["/equipos", "/mi-equipo"],
  ["/equipo-vants", "/mi-equipo"],
  ["/comunidad/lfg", "/mi-equipo"],
  ["/comunidad/foro", "/comunidad"],
  ["/comunidad/misiones", "/clasificacion"],
  ["/comunidad/votaciones", "/comunidad"],
  ["/comunidad/eventos", "/comunidad"],
  ["/eventos", "/comunidad"],
  ["/noticias", "/"],
  ["/workspace", "/perfil"],
  ["/nube", "/perfil"],
  ["/clipper", "/clips"],
  ["/apps", "/clips"],
  ["/app", "/clips"],
  ["/descargar", "/clips"],
  ["/descargas", "/clips"],
];

// En Cloudflare: URLs limpias (history). En la vista previa embebida: hash.
const HASH = import.meta.env.VITE_ROUTER !== "history";

function Privado({ what, children }: { what: string; children: JSX.Element }) {
  return <AuthGate what={what}>{children}</AuthGate>;
}

function Rutas() {
  useSeo();
  return (
    <Shell>
      <Suspense fallback={<PageLoader />}>
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/privacidad">{() => <Legal doc="privacidad" />}</Route>
          <Route path="/terminos">{() => <Legal doc="terminos" />}</Route>
          <Route path="/eula">{() => <Legal doc="eula" />}</Route>
          {ANTIGUAS.map(([de, a]) => <Route key={de} path={de}>{() => <Redirect to={a} replace />}</Route>)}
          <Route path="/:lang/tournaments/*?">{() => <Privado what="los torneos"><TorneosLista /></Privado>}</Route>
          <Route path={new RegExp("^/(?<p>.+)\\.html$")}>{(m: any) => <Redirect to={"/" + m.p} replace />}</Route>

          {/* Redirecciones parametrizadas de rutas antiguas */}
          <Route path="/track/:juego">{() => <Redirect to="/resumen" replace />}</Route>
          <Route path="/juegos/:slug">{() => <Redirect to="/torneos" replace />}</Route>
          <Route path="/equipos/:slug">{() => <Redirect to="/mi-equipo" replace />}</Route>
          <Route path="/jugadores/:slug">{() => <Redirect to="/clasificacion" replace />}</Route>
          <Route path="/noticias/:slug">{() => <Redirect to="/" replace />}</Route>
          <Route path="/tienda/:cat">{() => <Redirect to="/recargar" replace />}</Route>

          {/* Vistas activas de diciembre + Stripe + Auth + Riot */}
          <Route path="/resumen" component={Resumen} />
          <Route path="/clasificacion" component={Clasificacion} />
          <Route path="/mi-equipo/plantilla" component={Plantilla} />
          <Route path="/mi-equipo" component={MiEquipo} />
          <Route path="/copas" component={CopasComunidad} />
          <Route path="/torneos">{() => <Privado what="los torneos"><TorneosLista /></Privado>}</Route>
          <Route path="/torneos/competir">{() => <Privado what="los torneos"><TorneosLista competir /></Privado>}</Route>
          <Route path="/torneos/crear">{() => <Privado what="la creación de torneos"><CrearTorneo /></Privado>}</Route>
          <Route path="/torneos/:slug">{() => <Privado what="los torneos"><TorneoDetalle /></Privado>}</Route>
          <Route path="/agenda">{() => <Privado what="la agenda de torneos"><Agenda modo="agenda" /></Privado>}</Route>
          <Route path="/resultados">{() => <Privado what="los resultados de torneos"><Agenda modo="resultados" /></Privado>}</Route>
          <Route path="/mi-calendario">{() => <Privado what="tu calendario"><MiCalendario /></Privado>}</Route>
          <Route path="/bracket">{() => <Privado what="el bracket de torneos"><BracketPrincipal /></Privado>}</Route>
          <Route path="/ligas">{() => <Privado what="las ligas"><Ligas /></Privado>}</Route>
          <Route path="/clips">{() => <Privado what="tus clips privados"><ClipsPrivado vista="biblioteca" /></Privado>}</Route>
          <Route path="/clips/recientes">{() => <Privado what="tus clips privados"><ClipsPrivado vista="biblioteca" /></Privado>}</Route>
          <Route path="/clips/juego">{() => <Privado what="tus clips privados"><ClipsPrivado vista="biblioteca" /></Privado>}</Route>
          <Route path="/clips/publicar">{() => <Privado what="tus clips privados"><ClipsPrivado vista="publicar" /></Privado>}</Route>
          <Route path="/clips/biblioteca">{() => <Privado what="tus clips privados"><ClipsPrivado vista="biblioteca" /></Privado>}</Route>
          <Route path="/comunidad" component={Comunidad} />
          <Route path="/en-vivo" component={EnVivo} />
          <Route path="/membresias">{() => <Privado what="los planes y membresías"><Membresias /></Privado>}</Route>
          <Route path="/inventario" component={Inventario} />
          <Route path="/transacciones" component={Transacciones} />
          <Route path="/recargar" component={Recargar} />
          <Route path="/soporte" component={SoporteJugador} />
          <Route path="/riot" component={Riot} />
          <Route path="/control">{() => <Privado what="VANTS Control"><Control /></Privado>}</Route>
          <Route path="/publicar" component={Publicar} />
          <Route path="/perfil" component={Perfil} />
          <Route path="/perfil/:sub" component={Perfil} />
          <Route path="/entrar">{() => <Acceso modo="entrar" />}</Route>
          <Route path="/registro">{() => <Acceso modo="registro" />}</Route>
          <Route path="/recuperar">{() => <Acceso modo="recuperar" />}</Route>
          <Route path="/u/:pid" component={PerfilPublicoPagina} />
          <Route component={NotFound} />
        </Switch>
      </Suspense>
    </Shell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <FirebaseProvider>
          <AuthProvider>
            <FeedbackProvider>
              {HASH ? <Router hook={useHashLocation}><Rutas /></Router> : <Router><Rutas /></Router>}
            </FeedbackProvider>
          </AuthProvider>
        </FirebaseProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
