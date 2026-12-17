import test from "node:test";
import assert from "node:assert/strict";
import { shouldShowLoginPrompt } from "../client/src/lib/loginPrompt";

test("shouldShowLoginPrompt muestra el apartado de inicio de sesión al entrar sin cuenta en rutas internas", () => {
  assert.equal(
    shouldShowLoginPrompt({
      authStatus: "anonimo",
      firebaseSignedIn: false,
      firebaseReady: true,
      path: "/torneos/crear",
      dismissed: false,
    }),
    true,
  );
  assert.equal(
    shouldShowLoginPrompt({
      authStatus: "no_disponible",
      firebaseSignedIn: false,
      firebaseReady: true,
      path: "/perfil",
      dismissed: false,
    }),
    true,
  );
});

test("shouldShowLoginPrompt sigue apareciendo en lo que es de cada jugador", () => {
  for (const privada of ["/torneos/crear", "/perfil", "/mi-equipo", "/membresias", "/clips", "/inventario", "/mi-calendario"]) {
    assert.equal(
      shouldShowLoginPrompt({ authStatus: "anonimo", firebaseSignedIn: false, firebaseReady: true, path: privada, dismissed: false }),
      true,
      privada,
    );
  }
});

test("shouldShowLoginPrompt se oculta si ya inició sesión, está cargando o ya lo cerró", () => {
  assert.equal(
    shouldShowLoginPrompt({
      authStatus: "autenticado",
      firebaseSignedIn: false,
      firebaseReady: true,
      path: "/",
      dismissed: false,
    }),
    false,
  );
  assert.equal(
    shouldShowLoginPrompt({
      authStatus: "anonimo",
      firebaseSignedIn: true,
      firebaseReady: true,
      path: "/",
      dismissed: false,
    }),
    false,
  );
  assert.equal(
    shouldShowLoginPrompt({
      authStatus: "cargando",
      firebaseSignedIn: false,
      firebaseReady: true,
      path: "/",
      dismissed: false,
    }),
    false,
  );
  assert.equal(
    shouldShowLoginPrompt({
      authStatus: "anonimo",
      firebaseSignedIn: false,
      firebaseReady: true,
      path: "/",
      dismissed: true,
    }),
    false,
  );
});

test("shouldShowLoginPrompt no interrumpe la portada pública, pantallas de acceso ni páginas legales", () => {
  for (const exempt of ["/", "/entrar", "/registro", "/recuperar", "/privacidad", "/terminos", "/eula", "/marcas", "/torneos", "/torneos/competir", "/torneos/apertura-cs2", "/agenda", "/resultados", "/bracket", "/ligas", "/copas", "/clasificacion", "/comunidad", "/en-vivo", "/soporte", "/u/abc123", "/es/tournaments/valorant/upcoming"]) {
    assert.equal(
      shouldShowLoginPrompt({
        authStatus: "anonimo",
        firebaseSignedIn: false,
        firebaseReady: true,
        path: exempt,
        dismissed: false,
      }),
      false,
      `No debe mostrarse sobre ${exempt}`,
    );
  }
});
