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
const SalaJugadores = lazy(() => import("./pages/Sala").then((m) => ({ default: m.SalaJugadores })));
const Equipos = lazy(() => import("./pages/Sala").then((m) => ({ default: m.Equipos })));
const EquipoDetalle = lazy(() => import("./pages/Sala").then((m) => ({ default: m.EquipoDetalle })));
const EquipoVants = lazy(() => import("./pages/Sala").then((m) => ({ default: m.EquipoVants })));
const JugadorDetalle = lazy(() => import("./pages/Sala").then((m) => ({ default: m.JugadorDetalle })));
const ClipsPrivado = lazy(() => import("./pages/Comunidad").then((m) => ({ default: m.ClipsPrivado })));
const EnVivo = lazy(() => import("./pages/Comunidad").then((m) => ({ default: m.EnVivo })));
const Creadores = lazy(() => import("./pages/Comunidad").then((m) => ({ default: m.Creadores })));
const Comunidad = lazy(() => import("./pages/Comunidad").then((m) => ({ default: m.Comunidad })));
const Membresias = lazy(() => import("./pages/Membresias"));
const Insignias = lazy(() => import("./pages/Membresias").then((m) => ({ default: m.Insignias })));
const Logros = lazy(() => import("./pages/Membresias").then((m) => ({ default: m.Logros })));
const Progreso = lazy(() => import("./pages/Membresias").then((m) => ({ default: m.Progreso })));
const Tienda = lazy(() => import("./pages/Tienda"));
const Perfil = lazy(() => import("./pages/Perfil"));
const Acceso = lazy(() => import("./pages/Perfil").then((m) => ({ default: m.Acceso })));
const Legal = lazy(() => import("./pages/Legal"));
const Publicar = lazy(() => import("./pages/Vants").then((m) => ({ default: m.Publicar })));
const CrearTorneo = lazy(() => import("./pages/CrearTorneo"));
const Arena3D = lazy(() => import("./pages/Arena3D"));
const BuscadorEquipo = lazy(() => import("./pages/BuscadorEquipo"));
const ForoComunidad = lazy(() => import("./pages/ForoComunidad"));
const MisionesComunidad = lazy(() => import("./pages/MisionesComunidad"));
const VotacionesComunidad = lazy(() => import("./pages/VotacionesComunidad"));
const NubeFirebase = lazy(() => import("./pages/NubeFirebase"));
const Control = lazy(() => import("./pages/Control"));
const JuegoPagina = lazy(() => import("./pages/JuegoPagina"));
const Clipper = lazy(() => import("./pages/Clipper"));
const Track = lazy(() => import("./pages/Track"));
const Clasificacion = lazy(() => import("./pages/Clasificacion"));
const MiEquipo = lazy(() => import("./pages/MiEquipo"));
const Resumen = lazy(() => import("./pages/Resumen"));
const Inventario = lazy(() => import("./pages/Inventario"));
const Transacciones = lazy(() => import("./pages/Transacciones"));
const Recargar = lazy(() => import("./pages/Recargar"));
const SoporteJugador = lazy(() => import("./pages/SoporteJugador"));
const Plantilla = lazy(() => import("./pages/Plantilla"));
const CopasComunidad = lazy(() => import("./pages/CopasComunidad"));
const Rankeds = lazy(() => import("./pages/Rankeds"));
const Patrocinadores = lazy(() => import("./pages/Patrocinadores"));
const Riot = lazy(() => import("./pages/Riot"));
const Guia = lazy(() => import("./pages/Guia"));
const Servicios = lazy(() => import("./pages/Servicios"));

/** URLs de la web anterior → equivalente en la nueva (enlaces externos, buscadores, Auth0/Stripe). */
const ANTIGUAS: [string, string][] = [
  ["/index.html", "/"], ["/partidos", "/agenda"], ["/llaves", "/bracket"], ["/streams", "/en-vivo"],
  ["/tienda-oficial", "/tienda"], ["/compras", "/transacciones"], ["/historial-compras", "/transacciones"], ["/perfil/soporte", "/soporte"], ["/ayuda", "/soporte"], ["/estadisticas", "/resumen"], ["/perfil/estadisticas", "/resumen"],
  ["/perfil/logros", "/clasificacion"], ["/perfil/creditos", "/recargar"], ["/perfil/membresia", "/membresias"], ["/logros", "/clasificacion"], ["/insignias", "/clasificacion"], ["/equipos", "/mi-equipo"],
  ["/play", "/torneos/competir"], ["/historia", "/"], ["/descargar", "/clipper"], ["/descargas", "/clipper"],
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
          <Route path="/sala" component={SalaJugadores} />
          <Route path="/resumen" component={Resumen} />
          <Route path="/mi-equipo/plantilla" component={Plantilla} />
          <Route path="/mi-equipo" component={MiEquipo} />
          <Route path="/copas" component={CopasComunidad} />
          <Route path="/equipos" component={Equipos} />
          <Route path="/equipos/:slug" component={EquipoDetalle} />
          <Route path="/equipo-vants" component={EquipoVants} />
          <Route path="/jugadores/:slug" component={JugadorDetalle} />
          {/* /ranked y /ranking se unieron con /rankeds (rangos + podio + clasificación); se conserva ?q= */}
          <Route path="/ranking">{() => <Redirect to={"/rankeds" + window.location.search} replace />}</Route>
          <Route path="/ranked">{() => <Redirect to={"/rankeds" + window.location.search} replace />}</Route>
          <Route path="/torneos">{() => <Privado what="los torneos"><TorneosLista /></Privado>}</Route>
          <Route path="/torneos/competir">{() => <Privado what="los torneos"><TorneosLista competir /></Privado>}</Route>
          <Route path="/torneos/crear">{() => <Privado what="la creación de torneos"><CrearTorneo /></Privado>}</Route>
          <Route path="/torneos/:slug">{() => <Privado what="los torneos"><TorneoDetalle /></Privado>}</Route>
          <Route path="/workspace">{() => <Redirect to="/perfil" replace />}</Route>
          <Route path="/nube" component={NubeFirebase} />
          <Route path="/apps">{() => <Redirect to={"/clipper" + (window.location.hash === "#android" ? "#android" : "")} replace />}</Route>
          <Route path="/app">{() => <Redirect to="/clipper" replace />}</Route>
          <Route path="/juegos/:slug" component={JuegoPagina} />
          <Route path="/juegos">{() => <Redirect to="/torneos" replace />}</Route>
          <Route path="/clipper" component={Clipper} />
          <Route path="/track">{() => <Redirect to="/resumen" replace />}</Route>
          <Route path="/track/mis-estadisticas">{() => <Redirect to="/resumen" replace />}</Route>
          <Route path="/track/:juego">{() => <Redirect to="/resumen" replace />}</Route>
          <Route path="/rankeds" component={Rankeds} />
          <Route path="/rangos">{() => <Redirect to="/rankeds" replace />}</Route>
          <Route path="/patrocinadores" component={Patrocinadores} />
          <Route path="/riot" component={Riot} />
          <Route path="/patrocinantes">{() => <Redirect to="/patrocinadores" replace />}</Route>
          <Route path="/guia" component={Guia} />
          <Route path="/servicios" component={Servicios} />
          <Route path="/control">{() => <Privado what="VANTS Control"><Control /></Privado>}</Route>
          <Route path="/arena-3d" component={Arena3D} />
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
          <Route path="/comunidad/lfg" component={BuscadorEquipo} />
          <Route path="/comunidad/foro" component={ForoComunidad} />
          <Route path="/comunidad/misiones" component={MisionesComunidad} />
          <Route path="/comunidad/votaciones" component={VotacionesComunidad} />
          {/* Eventos y Noticias ya no existen: las novedades van en la campaña de noticias de la portada */}
          <Route path="/comunidad/eventos">{() => <Redirect to="/comunidad" replace />}</Route>
          <Route path="/eventos">{() => <Redirect to="/comunidad" replace />}</Route>
          <Route path="/noticias/:slug">{() => <Redirect to="/" replace />}</Route>
          <Route path="/noticias">{() => <Redirect to="/" replace />}</Route>
          <Route path="/publicar" component={Publicar} />
          <Route path="/en-vivo" component={EnVivo} />
          <Route path="/creadores" component={Creadores} />
          <Route path="/membresias">{() => <Privado what="los planes y membresías"><Membresias /></Privado>}</Route>
          <Route path="/inventario" component={Inventario} />
          <Route path="/transacciones" component={Transacciones} />
          <Route path="/recargar" component={Recargar} />
          <Route path="/soporte" component={SoporteJugador} />
          <Route path="/insignias" component={Insignias} />
          <Route path="/logros" component={Logros} />
          <Route path="/clasificacion" component={Clasificacion} />
          <Route path="/progreso" component={Progreso} />
          <Route path="/tienda">{() => <Privado what="la tienda oficial"><Tienda /></Privado>}</Route>
          <Route path="/tienda/:cat">{() => <Privado what="la tienda oficial"><Tienda /></Privado>}</Route>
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
