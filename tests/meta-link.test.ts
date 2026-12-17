import assert from "node:assert/strict";
import test from "node:test";
import { localMetaLink } from "../scripts/lib/meta-link";

test("El alta local solo admite un envío del mismo origen y nunca refleja el token", async (t) => {
  const fake = "prueba-local-sin-credenciales";
  let saved = "";
  const { url, server } = await localMetaLink((token) => {
    saved = token;
    return true;
  });
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  const { origin } = new URL(url);
  const form = await fetch(url);
  assert.equal(form.headers.get("cache-control"), "no-store");
  assert.match(
    form.headers.get("content-security-policy")!,
    /frame-ancestors 'none'/,
  );
  assert.match(await form.text(), /type="password"/);
  assert.equal((await fetch(origin)).status, 404);
  const submit = (source: string) =>
    fetch(url, {
      method: "POST",
      headers: { origin: source },
      body: new URLSearchParams({ page: fake }),
    });
  assert.equal((await submit("https://example.org")).status, 403);
  assert.equal(saved, "");
  const ok = await submit(origin);
  assert.equal(ok.status, 200);
  assert.equal(saved, fake);
  assert.ok(!(await ok.text()).includes(fake));
  assert.equal(server.listening, false);
});
test("Los errores de conexión no exponen valores recibidos", async (t) => {
  const { url, server } = await localMetaLink((token) => {
    throw new Error(token);
  });
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  const secret = "prueba-local-sin-credenciales";
  const res = await fetch(url, {
    method: "POST",
    headers: { origin: new URL(url).origin },
    body: new URLSearchParams({ page: secret }),
  });
  assert.equal(res.status, 400);
  assert.ok(!(await res.text()).includes(secret));
  assert.equal(server.listening, false);
});
