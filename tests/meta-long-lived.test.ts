import assert from "node:assert/strict";
import test from "node:test";
import { localMetaLink } from "../scripts/lib/meta-link";
import { longLivedPageToken } from "../scripts/lib/meta-long-lived";
import { destinations } from "../scripts/lib/meta-accounts";

const user = "ejemplo-usuario-local+/=";
const page = "ejemplo-pagina-local+/=";
const id = destinations.facebook.id;
const now = Math.floor(Date.now() / 1000);
const grant = {
  app_id: "1694395675567688",
  is_valid: true,
  type: "USER",
  issued_at: now - 1,
  expires_at: now + 60 * 86400,
};
const access = { ...grant, type: "PAGE", expires_at: 0, profile_id: id };
const credentials = { id, access_token: page };

function mockGraph(
  input: object = grant,
  output: object = access,
  data: object = credentials,
) {
  const urls: string[] = [];
  const replies = [{ data: input }, data, { data: output }];
  const request: typeof fetch = async (url, options) => {
    assert.equal(options?.method, "GET");
    assert.equal(options?.redirect, "error");
    assert.equal(options?.cache, "no-store");
    assert.equal(
      new Headers(options?.headers).get("Authorization"),
      "Bearer " + user,
    );
    urls.push(String(url));
    return Response.json(replies.shift());
  };
  return { urls, request };
}

test("La conexión extensa entrega al guardado únicamente la autorización verificada de la página", async (t) => {
  const saved: string[] = [];
  const { request, urls } = mockGraph();
  const { url, server } = await localMetaLink(
    (token) => {
      saved.push(token);
      return true;
    },
    "extendedUser",
    request,
  );
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  const html = await (await fetch(url)).text();
  assert.match(html, /Token de usuario de larga duración/);
  assert.match(html, /id="user" name="user" type="password"/);
  assert.match(html, /label for="user"/);
  assert.match(html, /color-scheme: light dark/);
  assert.match(html, /name="viewport"/);
  const send = (origin: string) =>
    fetch(url, {
      method: "POST",
      headers: { origin },
      body: new URLSearchParams({ user }),
    });
  assert.equal((await send("https://example.com")).status, 403);
  assert.deepEqual(urls, []);
  const res = await send(new URL(url).origin);
  assert.equal(res.status, 200);
  assert.deepEqual(saved, [page]);
  assert.equal(server.listening, false);
  const base = "https://graph.facebook.com/v27.0/";
  assert.deepEqual(urls, [
    base + "debug_token?input_token=" + encodeURIComponent(user),
    base + id + "?fields=id,access_token",
    base + "debug_token?input_token=" + encodeURIComponent(page),
  ]);
  const body = await res.text();
  assert.ok(!body.includes(page) && !body.includes(user));
});

test("El permiso de usuario tiene que estar extendido, vigente y asociado a esta app", async () => {
  for (const change of [
    { app_id: "otra" },
    { type: "PAGE" },
    { is_valid: false },
    { expires_at: now + 3600 },
    { expires_at: now - 1 },
    { expires_at: 0 },
    { issued_at: 0 },
    { data_access_expires_at: now - 1 },
  ]) {
    const { request, urls } = mockGraph({ ...grant, ...change });
    assert.equal(await longLivedPageToken(user, request), undefined);
    assert.equal(urls.length, 1);
  }
});

test("Se rechazan permisos temporales, de otra app, de usuario y de otra página", async () => {
  for (const change of [
    { app_id: "otra" },
    { type: "USER" },
    { is_valid: false },
    { expires_at: now + 3600 },
    { profile_id: "otra" },
    { profile_id: undefined },
    { data_access_expires_at: now - 1 },
    { expires_at: undefined },
  ]) {
    const { request, urls } = mockGraph(grant, { ...access, ...change });
    assert.equal(await longLivedPageToken(user, request), undefined);
    assert.equal(urls.length, 3);
  }
  for (const response of [
    { id: "otra", access_token: page },
    { id },
    { id, access_token: user },
  ]) {
    const { request, urls } = mockGraph(grant, access, response);
    assert.equal(await longLivedPageToken(user, request), undefined);
    assert.equal(urls.length, 2);
  }
});

test("Los errores de Graph no llegan a la pantalla ni al guardado", async (t) => {
  let saved = false;
  const { url, server } = await localMetaLink(
    () => {
      saved = true;
      return true;
    },
    "extendedUser",
    async () => {
      throw new Error(user);
    },
  );
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  const res = await fetch(url, {
    method: "POST",
    headers: { origin: new URL(url).origin },
    body: new URLSearchParams({ user }),
  });
  assert.equal(saved, false);
  assert.equal(res.status, 400);
  assert.equal(server.listening, false);
  const body = await res.text();
  assert.ok(!body.includes(user));
  assert.match(body, /No se pudo validar el acceso de larga duración/);
});
