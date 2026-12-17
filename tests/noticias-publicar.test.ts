import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rmdir, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { applyMigrations } from "./helpers/migrations";
import {
  clienteNoticiasTest,
  consultarNoticiasTest,
  publicarNoticiaTest,
  retirarAgendaTest,
  prepararNoticiaTest,
  type NoticiaTest,
} from "../scripts/noticias/publicar-test";

const example: NoticiaTest = {
  key: "a".repeat(64),
  province: "Mendoza",
  locality: "Godoy Cruz",
  title: "Título editorial de prueba",
  summary: "Resumen de prueba local.",
  paragraphs: ["Primer párrafo de prueba.", "Segundo párrafo de prueba."],
  sourceUrl: "https://example.gob.ar/test",
  sourceName: "Fuente de prueba sintética",
};

test("noticias de ensayo comparten el validador del portal y exigen ubicación y fuente", () => {
  const article = prepararNoticiaTest(example);
  assert.equal(article.province, "mendoza");
  assert.equal(article.locality, example.locality);
  assert.equal(article.showCafecito, false);
  assert.deepEqual(article.sources, [
    { label: example.sourceName, url: example.sourceUrl },
  ]);
  assert.deepEqual(
    article.blocks,
    example.paragraphs.map((text) => ({ type: "paragraph", text })),
  );
  for (const fields of [
    { province: "Salta" },
    { locality: "" },
    { title: "x" },
    { key: "m".repeat(64) },
    { paragraphs: ["Único párrafo."] },
    { expiresOn: "2000-01-01" },
    { sourceUrl: "https://example.gob.ar.ejemplo.org/test" },
    { sourceUrl: "http://example.gov.ar/test" },
    { sourceUrl: "https://falso.org/test" },
  ])
    assert.throws(
      () => prepararNoticiaTest({ ...example, ...fields }),
      /NEWS_TEST_/,
    );
});

test("el worker sólo acepta test, valida la respuesta anónima y bloquea destinos ajenos", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "autismo-noticias-"));
  const cwd = process.cwd();
  const path = join(dir, ".env.exchanges-test.local");
  const host = "hmpqojhurrtujbcakzkv.supabase.co";
  const isolated = [
    "NEXT_PUBLIC_SUPABASE_URL=https://" + host,
    "EXCHANGES_EXPECTED_SUPABASE_HOST=" + host,
    "ARTICLES_EXPECTED_SUPABASE_HOST=" + host,
    "EXCHANGES_SITE_URL=https://test.autismo.ar",
    "NEXT_PUBLIC_SITE_URL=https://test.autismo.ar",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_mock",
    "EXCHANGES_SUPABASE_SECRET_KEY=sb_secret_mock",
    "EXCHANGES_EMAIL_DAILY_BUDGET=0",
    "ARTICLES_ENABLED=true",
  ].join("\n");
  const id = "a010e52e-6e45-4eea-a5fa-7054ff8bdec0";
  const article = prepararNoticiaTest(example);
  let verified = true;
  let requests = 0;
  let allowed = true;
  // Sustituir la red antes de crear clientes. Nunca abrir el .env del proyecto.
  t.mock.method(
    globalThis,
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : input);
      requests++;
      const publicRead = url.pathname === "/rest/v1/articles";
      const headers = new Headers(init?.headers);
      if (
        url.origin !== "https://" + host ||
        init?.redirect !== "error" ||
        headers.get("apikey") !==
          (publicRead ? "sb_publishable_mock" : "sb_secret_mock")
      )
        allowed = false;
      if (url.pathname === "/rest/v1/rpc/news_test_publish") {
        return Response.json({ id, version: 1, created: false });
      }
      if (url.pathname === "/rest/v1/rpc/news_test_withdraw") {
        return Response.json({
          id,
          withdrawn: true,
          withdrawnAt: "2026-12-17T10:04:47.050723+00:00",
        });
      }
      if (url.pathname === "/rest/v1/news_test_publications") {
        return Response.json([
          {
            key: example.key,
            article_id: id,
            version: 1,
            province: "mendoza",
            locality: example.locality,
            published_at: "2026-12-17T10:00:00Z",
            source_url: example.sourceUrl,
          },
        ]);
      }
      if (publicRead && url.searchParams.get("select") === "id")
        return Response.json(verified ? [{ id }] : []);
      if (publicRead)
        return Response.json(
          url.searchParams.get("select")?.includes("expires_on")
            ? [
                {
                  id,
                  version: 1,
                  title: "Godoy Cruz invita a la jornada de prueba",
                  expires_on: "2099-01-01",
                },
              ]
            : { id, version: 1, visible: verified, data: article },
        );
      allowed = false;
      throw new Error("No debe llegar al transporte");
    },
  );
  try {
    process.chdir(dir);
    for (const invalid of [
      isolated.replace(host, "otro.supabase.co"),
      isolated.replaceAll("test.autismo.ar", "autismo.ar"),
      isolated.replace("BUDGET=0", "BUDGET=1"),
    ]) {
      await writeFile(path, invalid);
      assert.throws(() => clienteNoticiasTest(), /NEWS_TEST_CONFIGURATION/);
    }
    await writeFile(path, isolated);
    const other = await clienteNoticiasTest()
      .from("community_members")
      .insert({});
    assert.ok(other.error);
    assert.equal(requests, 0);
    const result = await publicarNoticiaTest(example);
    assert.deepEqual(result, {
      id,
      version: 1,
      created: false,
      url: "https://test.autismo.ar/articulos/" + id,
    });
    const [state] = await consultarNoticiasTest();
    assert.equal(state.id, id);
    assert.equal(state.visible, true);
    assert.equal(state.agendaDate, "2099-01-01");
    await assert.rejects(
      retirarAgendaTest(state, "reprogramacion"),
      /NEWS_TEST_WITHDRAW_VISIBILITY/,
    );
    verified = false;
    assert.equal(
      (await retirarAgendaTest(state, "cancelacion")).withdrawn,
      true,
    );
    await assert.rejects(publicarNoticiaTest(example), /NEWS_TEST_NOT_VISIBLE/);
    assert.equal(allowed, true);
  } finally {
    process.chdir(cwd);
    await unlink(path);
    await rmdir(dir);
  }
});

test("la RPC de ensayo publica exclusivamente contenido de la identidad editorial aislada", async () => {
  const db = new PGlite();
  try {
    await db.exec(String.raw`
      create schema auth; create role anon; create role authenticated; create role service_role bypassrls;
      create table auth.users(id uuid primary key,email text,raw_app_meta_data jsonb,banned_until timestamptz);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`);
    await applyMigrations(db);
    await db.exec(
      await readFile(
        new URL("../supabase/ops/noticias-test.sql", import.meta.url),
        "utf8",
      ),
    );
    const base = prepararNoticiaTest(example);
    const publish = async (key = example.key, data = base) =>
      (
        await db.query<{
          item: { id: string; version: number; created: boolean };
        }>("select public.news_test_publish($1,$2::jsonb) item", [
          key,
          JSON.stringify(data),
        ])
      ).rows[0].item;
    for (const role of ["anon", "authenticated"]) {
      await db.exec("set role " + role);
      await assert.rejects(publish(), /permission denied/);
      await assert.rejects(
        db.exec("select key from public.news_test_publications"),
        /permission denied/,
      );
      await db.exec("reset role");
    }
    await db.exec("set role service_role");
    await assert.rejects(publish(), /NEWS_TEST_IDENTITY/);
    await assert.rejects(
      db.exec("delete from public.news_test_publications"),
      /permission denied/,
    );
    await db.exec(`reset role; insert into auth.users(id,email,raw_app_meta_data,banned_until)
      values('87c73650-85e1-4615-b9d0-5b278c977d04','noticias-hmpqojhurrtujbcakzkv@example.invalid',
      '{"news_test_project":"hmpqojhurrtujbcakzkv"}',now()+interval '1 year'); set role service_role;`);
    for (const bad of [
      { ...base, showCafecito: true },
      { ...base, locality: "La Plata" },
      { ...base, expiresOn: "2000-01-01" },
      { ...base, sources: [] },
      {
        ...base,
        sources: [{ label: "Externa", url: "https://example.org/test" }],
      },
      {
        ...base,
        blocks: [
          ...base.blocks,
          {
            type: "link" as const,
            label: "Enlace",
            url: "https://example.org/test",
          },
        ],
      },
    ])
      await assert.rejects(publish(example.key, bad), /NEWS_TEST_INVALID/);
    const first = await publish();
    assert.equal(first.created, true);
    assert.equal(first.version, 1);
    assert.deepEqual(await publish(), { ...first, created: false });
    await assert.rejects(
      publish(example.key, { ...base, title: "Cambio de contenido" }),
      /NEWS_TEST_CONFLICT/,
    );
    const secondKey = "b".repeat(64);
    await assert.rejects(publish(secondKey), /NEWS_TEST_DUPLICATE_SOURCE/);
    const source = (n: number) => [
      { label: "Fuente simulada", url: example.sourceUrl + n },
    ];
    const agenda = {
      ...base,
      sources: source(2),
      title: "Godoy Cruz invita a la jornada de ensayo",
      expiresOn: "2099-01-01",
      summary: "El día de la prueba, la cita es en Plaza de Prueba.",
    };
    const event = await publish(secondKey, agenda);
    await assert.rejects(
      publish("c".repeat(64), { ...base, sources: source(3) }),
      /NEWS_TEST_DAILY_LIMIT/,
    );
    for (let i = 4; i <= 8; i++) {
      const result = publish(String(i).repeat(64), {
        ...base,
        province: "buenos-aires",
        locality: "La Plata",
        sources: source(i),
      });
      if (i < 8) assert.equal((await result).created, true);
      else await assert.rejects(result, /NEWS_TEST_DAILY_LIMIT/);
    }
    assert.equal(
      (await db.query("select key from public.news_test_publications")).rows
        .length,
      6,
    );
    await db.exec("reset role; set role anon");
    assert.equal(
      (await db.query("select id from public.articles where visible")).rows
        .length,
      6,
    );
    await db.exec("reset role");
    assert.equal(
      (await db.query("select * from public.community_members")).rows.length,
      0,
    );
    assert.equal(
      (await db.query("select * from public.article_revisions")).rows.length,
      6,
    );
    await db.query("update public.articles set visible=false where id=$1", [
      first.id,
    ]);
    await db.exec("set role service_role");
    await assert.rejects(publish(), /NEWS_TEST_CONFLICT/);
    await db.exec("reset role");
    await db.exec(
      await readFile(
        new URL("../supabase/ops/noticias-test-retiro.sql", import.meta.url),
        "utf8",
      ),
    );
    const withdraw = async (
      id = event.id,
      key = secondKey,
      version = 1,
      url = source(2)[0].url,
      reason = "cancelacion",
    ) =>
      (
        await db.query<{
          item: { id: string; withdrawn: boolean; withdrawnAt: string };
        }>("select public.news_test_withdraw($1,$2,$3,$4,$5) item", [
          id,
          key,
          version,
          url,
          reason,
        ])
      ).rows[0].item;
    for (const role of ["anon", "authenticated"]) {
      await db.exec("set role " + role);
      await assert.rejects(withdraw(), /permission denied/);
      await db.exec("reset role");
    }
    await db.exec("set role service_role");
    await assert.rejects(withdraw(first.id), /NEWS_TEST_TARGET/);
    await assert.rejects(
      withdraw(first.id, example.key, 1, example.sourceUrl),
      /NEWS_TEST_TARGET/,
    );
    await assert.rejects(withdraw(event.id, example.key), /NEWS_TEST_TARGET/);
    await assert.rejects(withdraw(event.id, secondKey, 2), /NEWS_TEST_TARGET/);
    await assert.rejects(
      withdraw(event.id, secondKey, 1, example.sourceUrl),
      /NEWS_TEST_TARGET/,
    );
    await assert.rejects(
      withdraw(event.id, secondKey, 1, source(2)[0].url, "error_de_red"),
      /NEWS_TEST_REASON/,
    );
    const outcome = await withdraw();
    assert.equal(outcome.id, event.id);
    assert.ok(outcome.withdrawn && Date.parse(outcome.withdrawnAt));
    assert.deepEqual(await withdraw(), { ...outcome, withdrawn: false });
    await assert.rejects(publish(secondKey, agenda), /NEWS_TEST_CONFLICT/);
    const detail = await db.query(
      "select withdrawal_reason from public.news_test_publications where withdrawn_at is not null",
    );
    assert.deepEqual(detail.rows, [{ withdrawal_reason: "cancelacion" }]);
    await db.exec("reset role;set role anon");
    assert.equal(
      (await db.query("select id from public.articles where visible")).rows
        .length,
      4,
    );
  } finally {
    await db.close();
  }
});
