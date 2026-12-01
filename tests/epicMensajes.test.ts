import test from "node:test";
import assert from "node:assert/strict";
import { mensajeEpic } from "../client/src/lib/epicMensajes";

test("mensajeEpic explica corrective_action_required con el paso concreto", () => {
  assert.match(mensajeEpic("intercambio_epic_400_corrective_action_required_PRIVACY_POLICY_ACCEPTANCE"), /política de privacidad/);
  assert.match(mensajeEpic("intercambio_epic_400_corrective_action_required"), /epicgames\.com\/account/);
});

test("mensajeEpic mantiene invalid_client y código caducado", () => {
  assert.match(mensajeEpic("intercambio_epic_401_invalid_client"), /invalid_client/);
  assert.match(mensajeEpic("intercambio_epic_400_invalid_grant"), /expiró/);
});
