import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, readFile, rmdir, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { PGlite } from "@electric-sql/pglite";
import { applyMigrations } from "./helpers/migrations";
import {
  clienteNoticiasTest,
  configurarProduccion,
  consultarNoticiasTest,
  destinoNoticias,
  prepararNoticiaTest,
  publicarNoticiaTest,
  retirarAgendaTest,
  type NoticiaTest,
} from "../scripts/noticias/publicar-test";

const project = "godvlfhhnyzgoklbnwqs";
const host = "https://" + project + ".supabase.co";
const site = "https://autismo.ar";
const author = "26db4d11-ba78-452e-b624-7b4e86e0cf38";
const id = "633fc912-a63f-46ea-9a8b-680b07cfedee";
const example: NoticiaTest = {
  key: "b".repeat(64),
  province: "Salta",
  locality: "Tartagal",
  title: "Tartagal invita a la jornada local de prueba",
  summary: "El día de la jornada, la cita es en Plaza de Prueba.",
  paragraphs: [
    "Ejemplo sintético local.",
    "Contenido excluido de publicación.",
  ],
  sourceUrl: "https://ejemplo.gob.ar/prueba",
  sourceName: "Prueba local",
  expiresOn: "2099-12-18",
};

test("el worker de producción requiere una orden explícita y aísla proyecto, rutas, identidad y lectura pública", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "noticias-entorno-"));
  const cwd = process.cwd();
  const previous = process.argv;
  const config = join(dir, ".env.local");
  const service = join(dir, ".env.exchanges-production.local");
  const web =
    "NEXT_PUBLIC_SUPABASE_URL=" +
    host +
    "\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_mock\n";
  const secret = "EXCHANGES_SUPABASE_SECRET_KEY=sb_secret_mock\n";
  const article = prepararNoticiaTest(example);
  let seeded = false;
  let isolated = true;
  let calls = 0;
  t.mock.method(
    globalThis,
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : input);
      calls++;
      const anonymous = url.pathname === "/rest/v1/articles";
      const key = new Headers(init?.headers).get("apikey");
      if (
        url.origin !== host ||
        init?.redirect !== "error" ||
        key !== (anonymous ? "sb_publishable_mock" : "sb_secret_mock")
      )
        isolated = false;
      if (url.pathname === "/rest/v1/rpc/news_publish") {
        if (!seeded)
          return Response.json(
            { message: "NEWS_IDENTITY", code: "P0001" },
            { status: 400 },
          );
        return Response.json({ id, version: 1, created: true });
      }
      if (url.pathname === "/auth/v1/admin/users") {
        const user = JSON.parse(String(init?.body));
        seeded =
          user.id === author &&
          user.app_metadata?.news_project === project &&
          user.email === "noticias-" + project + "@example.invalid" &&
          user.ban_duration === "876000h" &&
          !user.password;
        return Response.json({ id: author });
      }
      if (url.pathname === "/rest/v1/news_publications")
        return Response.json([
          {
            key: example.key,
            article_id: id,
            version: 1,
            province: "salta",
            locality: "Tartagal",
            published_at: "2026-12-17T10:00:00Z",
            source_url: example.sourceUrl,
          },
        ]);
      if (anonymous) {
        const fields = url.searchParams.get("select");
        if (fields === "id") return Response.json([]);
        if (fields?.includes("expires_on"))
          return Response.json([
            {
              id,
              version: 1,
              title: example.title,
              expires_on: example.expiresOn,
            },
          ]);
        return Response.json({ id, version: 1, visible: true, data: article });
      }
      if (url.pathname === "/rest/v1/rpc/news_withdraw") {
        const payload = JSON.parse(String(init?.body));
        isolated =
          isolated &&
          payload.p_article === id &&
          payload.p_key === example.key &&
          payload.p_version === 1 &&
          payload.p_source === example.sourceUrl;
        return Response.json({
          id,
          withdrawn: true,
          withdrawnAt: "2026-12-17T11:00:00+00:00",
        });
      }
      if (url.pathname === "/storage/v1/bucket/noticias")
        return Response.json({ public: false });
      isolated = false;
      throw new Error("Endpoint inesperado");
    },
  );
  try {
    process.chdir(dir);
    await writeFile(service, secret);
    await writeFile(config, web);
    assert.equal(destinoNoticias().production, false);
    process.argv = [
      previous[0],
      resolve("scripts/noticias/ciclo.ts"),
      "--publicar-test",
    ];
    assert.throws(configurarProduccion, /NOT_AUTHORIZED/);
    process.argv[2] = "--publicar-produccion";
    configurarProduccion();
    assert.deepEqual(destinoNoticias(), {
      site,
      bucket: "noticias",
      production: true,
    });
    for (const invalid of [
      web.replace(host, "https://otro.supabase.co"),
      web + "NEXT_PUBLIC_SITE_URL=https://test.autismo.ar",
    ]) {
      await writeFile(config, invalid);
      assert.throws(clienteNoticiasTest, /NEWS_CONFIGURATION/);
    }
    await writeFile(config, web);
    const rejected =
      await clienteNoticiasTest().storage.getBucket("noticias-test");
    assert.ok(rejected.error);
    assert.equal(calls, 0);
    assert.ok((await clienteNoticiasTest().storage.getBucket("noticias")).data);
    const pub = await publicarNoticiaTest(example);
    assert.equal(pub.url, site + "/articulos/" + id);
    assert.ok(seeded);
    const [state] = await consultarNoticiasTest();
    assert.equal(state.agendaDate, example.expiresOn);
    assert.equal(state.expiresOn, example.expiresOn);
    assert.ok((await retirarAgendaTest(state, "cancelacion")).withdrawn);
    assert.ok(isolated);
  } finally {
    process.chdir(cwd);
    process.argv = previous;
    await unlink(config);
    await unlink(service);
    await rmdir(dir);
  }
});

test("SQL de producción aislado sin correos, credenciales reales ni cambios en el flujo comunitario", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create schema auth; create role anon; create role authenticated; create role service_role bypassrls;
      create table auth.users(id uuid primary key,email text,raw_app_meta_data jsonb,banned_until timestamptz);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;
    `);
    await applyMigrations(db);
    const sql = await readFile(
      new URL("../supabase/ops/noticias-produccion.sql", import.meta.url),
      "utf8",
    );
    assert.doesNotMatch(sql, /ensayo|prueba|news_test|hmpqojhurrtujbcakzkv/i);
    await db.exec(sql);
    const publish = async (n = example) =>
      (
        await db.query<{ item: { id: string; created: boolean } }>(
          "select public.news_publish($1,$2::jsonb) item",
          [n.key, JSON.stringify(prepararNoticiaTest(n))],
        )
      ).rows[0].item;
    const withdraw = async (
      item: string,
      key = example.key,
      url = example.sourceUrl,
    ) =>
      (
        await db.query<{ item: { withdrawn: boolean } }>(
          "select public.news_withdraw($1,$2,1,$3,'reprogramacion') item",
          [item, key, url],
        )
      ).rows[0].item;
    for (const role of ["anon", "authenticated"]) {
      await db.exec("set role " + role);
      await assert.rejects(publish(), /permission denied/);
      await assert.rejects(withdraw(id), /permission denied/);
      await assert.rejects(
        db.exec("select * from public.news_publications"),
        /permission denied/,
      );
      await db.exec("reset role");
    }
    await db.exec("set role service_role");
    await assert.rejects(publish(), /NEWS_IDENTITY/);
    await db.exec("reset role");
    await db.query(
      "insert into auth.users values($1,$2,$3::jsonb,now()+interval '1 year')",
      [
        author,
        "noticias-" + project + "@example.invalid",
        JSON.stringify({ news_project: project }),
      ],
    );
    await db.exec("set role service_role");
    const result = await publish();
    assert.ok(result.created);
    assert.deepEqual(await publish(), { ...result, created: false });
    await assert.rejects(
      publish({ ...example, title: "Otro título" }),
      /NEWS_CONFLICT/,
    );
    const other = {
      ...example,
      key: "c".repeat(64),
      title: "Otra novedad del municipio",
      sourceUrl: example.sourceUrl + "-2",
    };
    const second = await publish(other);
    await assert.rejects(
      withdraw(second.id, other.key, other.sourceUrl),
      /NEWS_TARGET/,
    );
    await assert.rejects(
      publish({
        ...example,
        key: "d".repeat(64),
        sourceUrl: example.sourceUrl + "-3",
      }),
      /NEWS_DAILY_LIMIT/,
    );
    assert.ok((await withdraw(result.id)).withdrawn);
    assert.equal((await withdraw(result.id)).withdrawn, false);
    await assert.rejects(publish(), /NEWS_CONFLICT/);
    await db.exec("reset role");
    assert.deepEqual(
      (await db.query("select display_name from public.article_profiles")).rows,
      [{ display_name: "autismo.ar · Noticias" }],
    );
    assert.equal(
      (await db.query("select * from public.community_members")).rows.length,
      0,
    );
    await db.exec("set role anon");
    assert.deepEqual((await db.query("select id from public.articles")).rows, [
      { id: second.id },
    ]);
  } finally {
    await db.close();
  }
});
