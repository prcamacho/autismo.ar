import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  baja,
  permiteDifusion,
  revisarAgenda,
} from "../scripts/noticias/vigencia";
const revisar = (s: string) =>
  baja(
    "Villa Azul. Jornada de comunicación. " + s,
    "Villa Azul invita a la jornada de comunicación",
    "Villa Azul",
  );
test("Vigencia. Sólo se retira la jornada por un aviso expreso en la misma sede", () => {
  assert.equal(revisar("Se suspende la jornada."), "cancelacion");
  assert.equal(revisar("La jornada queda reprogramada."), "reprogramacion");
  assert.equal(revisar("No se suspende por lluvia."), undefined);
  assert.equal(revisar("Se suspende la jornada en caso de lluvia."), undefined);
  assert.equal(revisar("Sin novedades."), undefined);
  assert.equal(
    baja(
      "Se suspende la jornada de música de Villa Azul",
      "Villa Azul invita a la jornada de comunicación",
      "Villa Azul",
    ),
    undefined,
  );
});

test("Difusión de agendas solo con fecha futura y verificación de este ciclo", () => {
  const hoy = "2026-12-17";
  const verificadas = new Set(["vigente"]);
  const agenda = { id: "vigente", agendaDate: "2026-12-18" };
  assert.equal(permiteDifusion(agenda, hoy, verificadas), true);
  assert.equal(permiteDifusion(agenda, "2026-12-18", verificadas), false);
  assert.equal(permiteDifusion(agenda, "2026-12-19", verificadas), false);
  assert.equal(
    permiteDifusion({ ...agenda, id: "otra" }, hoy, verificadas),
    false,
  );
  assert.equal(permiteDifusion({ id: "noticia" }, hoy, verificadas), true);
  assert.equal(
    permiteDifusion({ id: "noticia", expiresOn: hoy }, hoy, verificadas),
    true,
  );
  assert.equal(
    permiteDifusion(
      { id: "noticia", expiresOn: "2026-12-16" },
      hoy,
      verificadas,
    ),
    false,
  );
});

test("Un error HTTP de la fuente interrumpe la verificación sin retirar la agenda", async (t) => {
  const raiz = await mkdtemp(join(tmpdir(), "vigencia-"));
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const row = {
    id: "ejemplo",
    key: "a".repeat(64),
    version: 1,
    province: "salta",
    locality: "Tartagal",
    visible: true,
    publishedAt: "2026-12-17T10:00:00Z",
    agendaDate: "2026-12-18",
    sourceUrl: "https://tartagal.gob.ar/sitio/ejemplo/",
  };
  const dir = join(raiz, row.key);
  await mkdir(dir);
  await writeFile(
    join(dir, "entrada.json"),
    JSON.stringify({
      key: row.key,
      sourceUrl: row.sourceUrl,
      theme: "agenda",
      title: "Tartagal invita a la jornada de comunicación",
    }),
  );
  const body = "Tartagal. Se suspende la jornada de comunicación.";
  let status = 503;
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(body, { status }),
  );
  const retirar = t.mock.fn(async () => ({
    id: row.id,
    withdrawn: true,
    withdrawnAt: "2026-12-17T12:00:00Z",
  }));
  await assert.rejects(
    revisarAgenda(row, raiz, retirar),
    /Fuente no disponible/,
  );
  assert.equal(retirar.mock.callCount(), 0);
  status = 200;
  assert.equal((await revisarAgenda(row, raiz, retirar))?.withdrawn, true);
  assert.equal(retirar.mock.callCount(), 1);
});
