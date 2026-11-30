import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  isEmailConflictError,
  maskEmailAddress,
  normalizeVerificationEmail,
  validateRegistrationEmail,
} from "./emailVerification";

test("rechaza correo vacío durante el registro", () => {
  const res = validateRegistrationEmail("   ");
  assert.equal(res.valid, false);
  assert.match(res.error || "", /obligatorio/i);
});

test("rechaza correos mal formados y direcciones internas @todocerca.app", () => {
  assert.equal(validateRegistrationEmail("sin-arroba").valid, false);
  assert.equal(validateRegistrationEmail("usuario@dominio").valid, false);
  const internal = validateRegistrationEmail("526441017252@todocerca.app");
  assert.equal(internal.valid, false);
  assert.match(internal.error || "", /personal/i);
});

test("acepta y normaliza correos personales válidos", () => {
  const res = validateRegistrationEmail("  DoradosPerformance@Gmail.COM  ");
  assert.deepEqual(res, { valid: true, email: "doradosperformance@gmail.com" });
  assert.equal(normalizeVerificationEmail("  A@B.MX "), "a@b.mx");
});

test("enmascara el correo conservando el dominio", () => {
  assert.equal(maskEmailAddress("doradosperformance@gmail.com"), "do••••••••••••••••@gmail.com");
  assert.equal(maskEmailAddress("ab@x.mx"), "ab••@x.mx");
});

test("detecta errores de correo ocupado desde auth o edge functions", () => {
  assert.equal(isEmailConflictError("User already registered"), true);
  assert.equal(isEmailConflictError("Ese correo ya pertenece a otra cuenta."), true);
  assert.equal(isEmailConflictError("duplicate key value violates unique constraint"), true);
  assert.equal(isEmailConflictError("Clave incorrecta"), false);
});