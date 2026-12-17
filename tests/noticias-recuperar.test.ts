import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rmdir,
  unlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import type { Pieza } from "../scripts/noticias/editor";
import type { EstadoNoticiaTest } from "../scripts/noticias/publicar-test";
import { guardarEntrega, reconciliar } from "../scripts/noticias/recuperar";

const pieza: Pieza = {
  key: "b".repeat(64),
  province: "Córdoba",
  locality: "Laboulaye",
  sourceUrl: "https://example.gob.ar/noticia/",
  sourceName: "Fuente de prueba",
  title: "Título de prueba",
  summary: "Síntesis de prueba.",
  paragraphs: ["Texto uno.", "Texto dos."],
  theme: "servicios",
  scenes: [],
  evidence: [],
};
const id = randomUUID();
const item = {
  id,
  version: 1,
  created: true,
  url: "https://test.autismo.ar/articulos/" + id,
};
const visible: EstadoNoticiaTest = {
  id,
  version: 1,
  key: pieza.key,
  visible: true,
  province: "cordoba",
  locality: pieza.locality,
  sourceUrl: pieza.sourceUrl,
  publishedAt: "2026-12-17T12:00:00Z",
};
const caption = [
  "Córdoba · Laboulaye",
  pieza.title,
  pieza.summary,
  item.url,
  "Fuente municipal · " + pieza.sourceUrl,
  "Animación 3D creada con ayuda de IA. Voz sintética generada con Supertonic 3.",
].join("\n\n");

async function preparar(t: TestContext, entorno = "noticias-test") {
  const temporal = await mkdtemp(join(tmpdir(), "noticias-entrega-"));
  const raiz = join(temporal, entorno);
  await mkdir(raiz);
  const carpeta = join(raiz, pieza.key);
  await mkdir(carpeta);
  t.after(async () => {
    for (const nombre of await readdir(carpeta))
      await unlink(join(carpeta, nombre));
    await rmdir(carpeta);
    await rmdir(raiz);
    await rmdir(temporal);
  });
  const entrada = join(carpeta, "entrada.json");
  await writeFile(entrada, JSON.stringify(pieza));
  return {
    raiz,
    carpeta,
    entrada,
    descripcion: join(carpeta, "descripcion.txt"),
    registro: join(carpeta, "publicacion.json"),
  };
}

test("una entrega conserva el texto y el identificador verificado, sin temporales ni reenvíos", async (t) => {
  const { raiz, carpeta, descripcion, registro } = await preparar(t);
  await guardarEntrega(carpeta, pieza, item);
  assert.equal(await readFile(descripcion, "utf8"), caption);
  assert.deepEqual(JSON.parse(await readFile(registro, "utf8")), {
    ...item,
    redes: "sin enviar",
  });
  assert.deepEqual((await readdir(carpeta)).sort(), [
    "descripcion.txt",
    "entrada.json",
    "publicacion.json",
  ]);
  assert.equal(await reconciliar(raiz, [visible]), 0);
});

test("si se perdió toda la constancia, se reconstruye una sola vez con el ID remoto sin red", async (t) => {
  const { raiz, descripcion, registro } = await preparar(t);
  const red = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("Sin red");
  });
  assert.equal(await reconciliar(raiz, [visible, visible]), 1);
  assert.equal(await reconciliar(raiz, [visible]), 0);
  assert.equal(red.mock.callCount(), 0);
  assert.equal(await readFile(descripcion, "utf8"), caption);
  assert.deepEqual(JSON.parse(await readFile(registro, "utf8")), {
    ...item,
    created: false,
    redes: "sin enviar",
  });
});

test("si falta un archivo, completa el par y conserva el registro previo", async (t) => {
  const { raiz, carpeta, descripcion, registro } = await preparar(t);
  await guardarEntrega(carpeta, pieza, item);
  const inicial = await readFile(registro, "utf8");
  await unlink(descripcion);
  assert.equal(await reconciliar(raiz, [visible]), 1);
  assert.equal(await readFile(registro, "utf8"), inicial);
  assert.equal(await readFile(descripcion, "utf8"), caption);
  await unlink(registro);
  assert.equal(await reconciliar(raiz, [visible]), 1);
  assert.equal(JSON.parse(await readFile(registro, "utf8")).id, id);
});

test("se omiten entradas ausentes o dañadas y registros ocultos, discordantes o de otras versiones", async (t) => {
  const { raiz, carpeta, entrada } = await preparar(t);
  const discordancias = [
    { visible: false },
    { version: 2 },
    { id: "../otro" },
    { key: "../otra" },
    { key: "c".repeat(64) },
    { province: "salta" },
    { locality: "Tartagal" },
    { sourceUrl: pieza.sourceUrl + "otro" },
  ];
  assert.equal(
    await reconciliar(
      raiz,
      discordancias.map((cambio) => ({ ...visible, ...cambio })),
    ),
    0,
  );
  for (const texto of [
    "{",
    "{}",
    JSON.stringify({ ...pieza, key: "a".repeat(64) }),
  ]) {
    await writeFile(entrada, texto);
    assert.equal(await reconciliar(raiz, [visible]), 0);
  }
  await unlink(entrada);
  assert.equal(await reconciliar(raiz, [visible]), 0);
  assert.deepEqual(await readdir(carpeta), []);
});

test("no reemplaza documentos ajenos ni cruza enlaces entre entornos", async (t) => {
  const { raiz, carpeta, descripcion, registro } = await preparar(t);
  await assert.rejects(
    guardarEntrega(carpeta, pieza, {
      ...item,
      url: item.url.replace("test.", ""),
    }),
  );
  assert.deepEqual(await readdir(carpeta), ["entrada.json"]);
  await writeFile(descripcion, "Otro texto");
  assert.equal(await reconciliar(raiz, [visible]), 0);
  await assert.rejects(guardarEntrega(carpeta, pieza, item));
  assert.equal(await readFile(descripcion, "utf8"), "Otro texto");
  await unlink(descripcion);
  const otro = JSON.stringify(
    { ...item, id: randomUUID(), redes: "sin enviar" },
    null,
    2,
  );
  await writeFile(registro, otro);
  assert.equal(await reconciliar(raiz, [visible]), 0);
  assert.equal(await readFile(registro, "utf8"), otro);
  assert.deepEqual((await readdir(carpeta)).sort(), [
    "entrada.json",
    "publicacion.json",
  ]);
});

test("la entrega pública conserva solamente los enlaces de producción y de la fuente, incluso tras un corte", async (t) => {
  const produccion = "https://autismo.ar";
  const ensayo = await preparar(t);
  const real = await preparar(t, "noticias");
  const nuevo = randomUUID();
  const publicado = {
    ...item,
    id: nuevo,
    url: produccion + "/articulos/" + nuevo,
  };
  await guardarEntrega(ensayo.carpeta, pieza, item);
  await guardarEntrega(real.carpeta, pieza, publicado, produccion);
  const texto = await readFile(real.descripcion, "utf8");
  assert.equal(texto, caption.replace(item.url, publicado.url));
  assert.deepEqual(texto.match(/https:\/\/\S+/g), [
    publicado.url,
    pieza.sourceUrl,
  ]);
  assert.deepEqual(JSON.parse(await readFile(real.registro, "utf8")), {
    ...publicado,
    redes: "ver redes.json",
  });
  await unlink(real.descripcion);
  await unlink(real.registro);
  const redes = join(real.carpeta, "redes.json");
  await writeFile(redes, "estado del envío");
  assert.equal(
    await reconciliar(real.raiz, [{ ...visible, id: nuevo }], produccion),
    1,
  );
  assert.equal(await readFile(real.descripcion, "utf8"), texto);
  assert.equal(await readFile(redes, "utf8"), "estado del envío");
  assert.equal(await readFile(ensayo.descripcion, "utf8"), caption);
});

test("solo se aceptan los dos orígenes exactos, su carpeta correspondiente y textos sin enlaces externos", async (t) => {
  const ensayo = await preparar(t);
  const real = await preparar(t, "noticias");
  const produccion = "https://autismo.ar";
  const publicado = { ...item, url: produccion + "/articulos/" + id };
  await assert.rejects(reconciliar(ensayo.raiz, [visible], produccion));
  await assert.rejects(reconciliar(real.raiz, [visible]));
  await assert.rejects(
    guardarEntrega(ensayo.carpeta, pieza, publicado, produccion),
  );
  await assert.rejects(guardarEntrega(real.carpeta, pieza, item));
  await assert.rejects(
    guardarEntrega(
      real.carpeta,
      { ...pieza, summary: item.url },
      publicado,
      produccion,
    ),
  );
  for (const origen of [
    "https://autismo.ar.ejemplo.invalid",
    "http://autismo.ar",
    "https://autismo.ar/",
  ]) {
    await assert.rejects(reconciliar(real.raiz, [visible], origen));
    await assert.rejects(
      guardarEntrega(
        real.carpeta,
        pieza,
        { ...item, url: origen + "/articulos/" + id },
        origen,
      ),
    );
  }
  assert.deepEqual(await readdir(ensayo.carpeta), ["entrada.json"]);
  assert.deepEqual(await readdir(real.carpeta), ["entrada.json"]);
});
