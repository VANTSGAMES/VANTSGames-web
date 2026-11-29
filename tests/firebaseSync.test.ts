import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");

describe("Firebase configuration & security rules invariants (semiotic-ion-508913-r1)", () => {
  it("firebase-applet-config.json targets semiotic-ion-508913-r1 with explicit firestoreDatabaseId", () => {
    const raw = fs.readFileSync(path.join(ROOT, "firebase-applet-config.json"), "utf8");
    const cfg = JSON.parse(raw);
    assert.equal(cfg.projectId, "semiotic-ion-508913-r1");
    assert.equal(typeof cfg.firestoreDatabaseId, "string");
    assert.ok(cfg.firestoreDatabaseId.length > 0, "firestoreDatabaseId must be non-empty");
    assert.equal(cfg.messagingSenderId, "238603325169");
  });

  it("firebase-blueprint.json defines the 3 VANTS GAMES collections and entities", () => {
    const raw = fs.readFileSync(path.join(ROOT, "firebase-blueprint.json"), "utf8");
    const bp = JSON.parse(raw);
    assert.ok(bp.entities.UserPreferences);
    assert.ok(bp.entities.TacticalNote);
    assert.ok(bp.entities.SavedTournament);
    assert.ok(bp.firestore["/users/{userId}"]);
    assert.ok(bp.firestore["/users/{userId}/tactical_notes/{noteId}"]);
    assert.ok(bp.firestore["/users/{userId}/saved_tournaments/{bookmarkId}"]);
  });

  it("firestore.rules enforces default-deny, email_verified, non-listable users, and affectedKeys", () => {
    const rules = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf8");
    assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
    assert.match(rules, /request\.auth\.token\.email_verified == true/);
    assert.match(rules, /allow list: if false;/);
    assert.match(rules, /isValidId\(/);
    assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
    assert.match(rules, /request\.resource\.data\.createdAt == request\.time/);
    assert.match(rules, /request\.resource\.data\.updatedAt == request\.time/);
    assert.match(rules, /geimerjhoan099@gmail\.com/);
    assert.doesNotMatch(rules, /allow read: if true/);
    assert.doesNotMatch(rules, /allow write: if true/);
  });

  it("client/src/lib/firebase.ts passes firestoreDatabaseId, App Check Fraud Defense, testConnection, and handleFirestoreError", () => {
    const src = fs.readFileSync(path.join(ROOT, "client", "src", "lib", "firebase.ts"), "utf8");
    assert.match(src, /getFirestore\(app,\s*firebaseConfig\.firestoreDatabaseId\)/);
    assert.match(src, /initializeAppCheck\(app,/);
    assert.match(src, /new ReCaptchaEnterpriseProvider\(/);
    assert.match(src, /isTokenAutoRefreshEnabled:\s*true/);
    assert.match(src, /export async function testConnection/);
    assert.match(src, /getDocFromServer\(doc\(db,\s*"test",\s*"connection"\)\)/);
    assert.match(src, /export function handleFirestoreError/);
    assert.match(src, /export enum OperationType/);
  });
});
