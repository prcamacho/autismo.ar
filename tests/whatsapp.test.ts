import { strict as assert } from "node:assert";
import { test } from "node:test";
import { analyticsPath } from "../src/lib/analytics";
import { PROVINCES } from "../src/lib/geography";
import { whatsappHref } from "../src/features/whatsapp/href";
import {
  createInvitationLimit,
  invitationAccess,
  invitationDestination,
  invitationWindowMinutes,
  parseCodes,
  signInHref,
} from "../src/features/whatsapp/invitations";

const user = {
  id: "actor",
  email: "test@example.invalid",
  email_confirmed_at: "2026-12-17T00:00:00Z",
};
const dummy = Object.fromEntries(
  PROVINCES.map(({ id }, i) => [id, String(i).padStart(22, "0")]),
);
const codes = parseCodes(JSON.stringify(dummy));

test("solo una cuenta con correo confirmado puede abrir la invitación que eligió", () => {
  assert.equal(codes.size, 24);
  const allow = () => true;
  for (const { id } of PROVINCES) {
    const login = signInHref(id);
    assert.equal(
      new URL(login, "https://example.invalid").searchParams.get("volver"),
      whatsappHref(id),
    );
    assert.equal(
      invitationDestination(id, invitationAccess(null), codes, allow),
      login,
    );
    const external = invitationDestination(
      id,
      invitationAccess(user),
      codes,
      allow,
    );
    assert.equal(
      external,
      "https://chat.whatsapp.com/" + dummy[id] + "?s=cl&p=i&iam=2",
    );
    for (const access of [
      invitationAccess({ ...user, email_confirmed_at: undefined }),
      invitationAccess({ ...user, email: undefined }),
      invitationAccess({ ...user, is_anonymous: true }),
      { state: "unavailable" } as const,
    ]) {
      assert.equal(
        invitationDestination(id, access, codes, () => assert.fail()),
        `/whatsapp?province=${id}&aviso=cuenta#${id}`,
      );
    }
  }
  assert.equal(analyticsPath("/whatsapp"), null);
  assert.equal(analyticsPath("/api/whatsapp"), null);
});

test("solo se aceptan códigos únicos por jurisdicción válida y un destino de WhatsApp fijo", () => {
  for (const raw of [
    undefined,
    "",
    "{}",
    "null",
    "[1]",
    "bad",
    JSON.stringify({ desconocido: dummy.salta }),
  ]) {
    assert.equal(parseCodes(raw).size, 0);
  }
  for (const value of [
    null,
    {},
    1,
    dummy.salta.slice(1),
    dummy.salta + "a",
    dummy.salta + "\n",
    "https://example.invalid",
    "a".repeat(20) + "//",
  ]) {
    const some = parseCodes(
      JSON.stringify({ salta: value, jujuy: dummy.jujuy }),
    );
    assert.equal(some.size, 1);
    assert.equal(some.get("jujuy"), dummy.jujuy);
    assert.equal(
      invitationDestination("salta", invitationAccess(user), some, () =>
        assert.fail(),
      ),
      "/whatsapp?province=salta&aviso=enlace#salta",
    );
  }
  assert.equal(
    parseCodes(JSON.stringify({ salta: dummy.salta, jujuy: dummy.salta })).size,
    0,
  );
});

test("el límite se aplica a todas las provincias de una cuenta, vence y no afecta a otras", () => {
  const limit = createInvitationLimit();
  const start = Date.now();
  const end = start + invitationWindowMinutes * 60_000;
  const verified = invitationAccess(user);
  for (const { id } of PROVINCES.slice(0, 5)) {
    assert.ok(
      invitationDestination(id, verified, codes, (key) =>
        limit(key, start),
      ).startsWith("https://chat.whatsapp.com/"),
    );
  }
  assert.equal(
    invitationDestination("salta", verified, codes, (key) =>
      limit(key, end - 1),
    ),
    "/whatsapp?province=salta&aviso=limite#salta",
  );
  assert.equal(limit("other", end - 1), true);
  assert.equal(limit(user.id, end), true);
});
