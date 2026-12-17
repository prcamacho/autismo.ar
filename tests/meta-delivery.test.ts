import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  verifyAccount,
  destinations,
  type Network,
} from "../scripts/lib/meta-accounts";
import { deliver } from "../scripts/lib/meta-delivery";
import { type ReelInput } from "../scripts/lib/meta-reels";

const token = "fake-meta-test-credential-for-local-tests";
const grants = (["instagram", "facebook"] as const).map((network) => ({
  network,
  token,
}));
const instagram = {
  id: destinations.instagram.id,
  username: destinations.instagram.name,
};
const page = {
  ...destinations.facebook,
  category: "Test",
  can_post: true,
  instagram_business_account: instagram,
};
test("Solo se acepta el ID y el nombre exactos de cada destino", async () => {
  for (const { network } of grants) {
    const account = network === "instagram" ? instagram : page;
    await verifyAccount(network, token, async (url, options) => {
      assert.equal(
        String(url).startsWith("https://graph.facebook.com/v27.0/"),
        true,
      );
      assert.ok(!String(url).includes(token));
      assert.equal(options?.method, "GET");
      assert.equal(options?.redirect, "error");
      assert.equal(
        new Headers(options?.headers).get("authorization"),
        "Bearer " + token,
      );
      return Response.json(
        String(url).includes("content_publishing_limit")
          ? { data: [{ quota_usage: 0, config: { quota_total: 100 } }] }
          : account,
      );
    });
    for (const other of [
      { ...account, id: "1" },
      { ...account, username: "autismo.ar", name: "Otra página" },
      { ...account, error: { message: token } },
    ]) {
      await assert.rejects(
        verifyAccount(network, token, async () => Response.json(other)),
        /perfil oficial/,
      );
    }
    await assert.rejects(
      verifyAccount(network, token, async () => {
        throw Error(token);
      }),
      (e) => !String(e).includes(token),
    );
  }
});
test("Se detiene ante una página sin permiso, una cuenta desvinculada o una cuota insuficiente", async () => {
  for (const changed of [
    { can_post: false },
    { can_post: undefined },
    { instagram_business_account: null },
    { instagram_business_account: { ...instagram, id: "999" } },
  ]) {
    await assert.rejects(
      verifyAccount("facebook", token, async () =>
        Response.json({ ...page, ...changed }),
      ),
      /permiso|vínculo/,
    );
  }
  for (const quota of [
    { data: [] },
    { error: {} },
    { data: [{ quota_usage: 0 }] },
    { data: [{ quota_usage: 0, config: { quota_total: "100" } }] },
    { data: [{ quota_usage: 10, config: { quota_total: 10 } }] },
  ]) {
    await assert.rejects(
      verifyAccount("instagram", token, async (url) =>
        Response.json(
          String(url).includes("content_publishing_limit") ? quota : instagram,
        ),
      ),
      /cuota/,
    );
  }
});
const verify = async (n: Network) => destinations[n];
function fixture() {
  const directory = mkdtempSync(join(tmpdir(), "autismo-reel-"));
  return {
    directory,
    video: Buffer.from("reel local"),
    caption: "Texto de prueba",
    aiGenerated: true,
  };
}

test("Si falta una autorización no se transmite el video a ninguna red", async (t) => {
  const item = fixture();
  t.after(() => rmSync(item.directory, { recursive: true, force: true }));
  let sent = 0;
  await assert.rejects(
    deliver(grants, item, {
      async verify(n) {
        if (n === "facebook") throw Error("sin autorización");
        return destinations[n];
      },
      async send() {
        sent++;
        return "91";
      },
    }),
    /sin autorización/,
  );
  assert.equal(sent, 0);
});

test("Mismo MP4 para las dos redes, una respuesta ambigua no se repite", async (t) => {
  const item = fixture();
  t.after(() => rmSync(item.directory, { recursive: true, force: true }));
  const sent: string[] = [];
  const send = async (r: ReelInput) => {
    sent.push(r.network);
    assert.equal(r.video, item.video);
    assert.equal(r.accountId, destinations[r.network].id);
    assert.equal(r.aiGenerated, true);
    r.onSubmitted("101");
    if (r.network === "facebook") throw Error(token);
    return "102";
  };
  const initial = await deliver(grants, item, { verify, send });
  assert.deepEqual(
    initial.map((r) => r.state),
    ["published", "pending"],
  );
  assert.deepEqual(
    (
      await deliver(
        grants,
        { ...item, caption: "Cambio de texto" },
        { verify, send },
      )
    ).map((r) => r.state),
    ["already-published", "pending"],
  );
  assert.deepEqual(sent, ["instagram", "facebook"]);
  for (const file of readdirSync(item.directory)) {
    assert.match(readFileSync(join(item.directory, file), "utf8"), /^10[12]$/);
  }
});

test("Un error previo al envío permite recuperar solo la red que faltaba", async (t) => {
  const item = fixture();
  t.after(() => rmSync(item.directory, { recursive: true, force: true }));
  const sent: string[] = [];
  const send = async (r: ReelInput) => {
    sent.push(r.network);
    if (sent.length === 1) throw Error("sin conexión");
    r.onSubmitted("210");
    return "211";
  };
  const initial = await deliver(grants, item, { verify, send });
  assert.deepEqual(
    initial.map((r) => r.state),
    ["failed", "published"],
  );
  await deliver(grants, item, { verify, send });
  assert.deepEqual(sent, ["instagram", "facebook", "instagram"]);
});

test("Dos ejecuciones simultáneas no duplican la publicación", async (t) => {
  const item = fixture();
  t.after(() => rmSync(item.directory, { recursive: true, force: true }));
  let sent = 0;
  const send = async (r: ReelInput) => {
    sent++;
    await Promise.resolve();
    r.onSubmitted("320");
    return "321";
  };
  await Promise.all([
    deliver(grants, item, { verify, send }),
    deliver(grants, item, { verify, send }),
  ]);
  assert.equal(sent, 2);
});
