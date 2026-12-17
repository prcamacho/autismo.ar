import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import {
  mkdtemp,
  mkdir,
  readFile,
  rm,
  unlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Network } from "../scripts/lib/meta-accounts";
import { fingerprint } from "../scripts/lib/meta-delivery";
import { descripcionNoticia } from "../scripts/noticias/recuperar";
import { distribuir } from "../scripts/noticias/redes";

const key = "b".repeat(64);
const id = "14124aaa-2a13-4b1a-a1bc-6cf3a09ad777";
const articleUrl = "https://autismo.ar/articulos/" + id;
const video = Buffer.from("simulacion-local-mp4");
const sha256 = fingerprint(video);
const entrada = {
  key,
  title: "Actividad de prueba",
  province: "Salta",
  locality: "Tartagal",
  summary: "Usar solo como ejemplo.",
  sourceUrl: "https://ejemplo.gob.ar/actividad/",
};
const caption = descripcionNoticia(entrada, articleUrl);
const ids = { instagram: "12345", facebook: "45678" };
const enlaces = {
  instagram: "https://www.instagram.com/reel/ejemplo_1/",
  facebook: "https://www.facebook.com/reel/45678/",
};
const secretoFalso = "NO-MOSTRAR-ESTO";

async function ejemplo(t: TestContext) {
  const raiz = await mkdtemp(join(tmpdir(), "autismo-redes-"));
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const carpeta = join(raiz, "output", "noticias", key);
  const marcas = join(raiz, "marcas");
  await mkdir(carpeta, { recursive: true });
  await mkdir(marcas);
  const archivo = (nombre: string) => join(carpeta, nombre);
  const marca = (red: Network, ext = "published") =>
    join(marcas, sha256 + "-" + red + "." + ext);
  await writeFile(archivo("entrada.json"), JSON.stringify(entrada));
  await writeFile(
    archivo("publicacion.json"),
    JSON.stringify({ id, url: articleUrl, version: 1 }),
  );
  await writeFile(
    archivo("render.json"),
    JSON.stringify({ ...entrada, sha256, voice: "B", model: "Supertonic 3" }),
  );
  await writeFile(archivo("reel.mp4"), video);
  await writeFile(archivo("descripcion.txt"), caption);
  const envios: string[] = [];
  const consultas: string[][] = [];
  const io = {
    raiz,
    marcas,
    async powershell(args: string[]) {
      const red = args[args.indexOf("-Red") + 1] as Network;
      if (args[0] === "scripts/redes.ps1") {
        envios.push(red);
        assert.ok(
          args.includes("-GeneradoConIA") &&
            args.includes("-ConfirmarPublicacionPublica"),
        );
        assert.ok(
          args.includes(archivo("reel.mp4")) &&
            args.includes(archivo("descripcion.txt")),
        );
        await writeFile(marca(red), ids[red], { flag: "wx" });
        return "";
      }
      consultas.push(args);
      assert.equal(args[0], "scripts/noticias/consulta-meta.ps1");
      assert.ok(args.includes(fingerprint(Buffer.from(caption))));
      return JSON.stringify({ id: ids[red], permalink: enlaces[red] });
    },
  };
  const go = () => distribuir(carpeta, articleUrl, io);
  return { io, go, envios, consultas, carpeta, archivo, marca };
}

test("Sólo publica una vez por red y recupera los enlaces con las huellas si falta el informe", async (t) => {
  const { envios, consultas, go, archivo } = await ejemplo(t);
  const entrega = await go();
  assert.equal(entrega.instagram.state, "published");
  assert.equal(entrega.facebook.state, "published");
  assert.equal(entrega.instagram.permalink, enlaces.instagram);
  assert.equal(entrega.facebook.permalink, enlaces.facebook);
  assert.deepEqual(
    JSON.parse(await readFile(archivo("redes.json"), "utf8")),
    entrega,
  );
  await unlink(archivo("redes.json"));
  assert.deepEqual(await go(), entrega);
  assert.deepEqual(envios, ["instagram", "facebook"]);
  assert.equal(consultas.length, 4);
});

test("Bloquea ensayo, enlaces externos, otras carpetas, créditos omitidos y archivos modificados antes del envío", async (t) => {
  const { io, go, carpeta, archivo, envios, consultas } = await ejemplo(t);
  for (const url of [
    articleUrl.replace("https://", "https://test."),
    articleUrl + "?q=1",
    articleUrl.replace("autismo.ar", "autismo.ar.ejemplo.com"),
    articleUrl + "/",
    articleUrl.slice(0, -1),
  ]) {
    await assert.rejects(distribuir(carpeta, url, io), /bloqueada/);
  }
  await assert.rejects(
    distribuir(join(io.raiz, "output", "noticias-test", key), articleUrl, io),
    /bloqueada/,
  );
  for (const txt of [
    caption.replace("Supertonic 3", "otra voz"),
    caption.replace(articleUrl, articleUrl + "/"),
    caption + "\nhttps://ejemplo.local/token",
  ]) {
    await writeFile(archivo("descripcion.txt"), txt);
    await assert.rejects(go(), /bloqueada/);
  }
  await writeFile(archivo("descripcion.txt"), caption);
  await writeFile(archivo("reel.mp4"), "otra edición");
  await assert.rejects(go(), /bloqueada/);
  assert.deepEqual([...envios, ...consultas], []);
});

test("Tras un fallo previo a la publicación se reintenta solo la red faltante", async (t) => {
  const { go, envios, io, archivo } = await ejemplo(t);
  const normal = io.powershell;
  io.powershell = async (args) => {
    if (args.includes("facebook") && args.includes("publicar"))
      throw Error(secretoFalso);
    return normal(args);
  };
  const parcial = await go();
  assert.equal(parcial.instagram.state, "published");
  assert.equal(parcial.facebook.state, "failed");
  assert.ok(
    !(await readFile(archivo("redes.json"), "utf8")).includes(secretoFalso),
  );
  io.powershell = normal;
  assert.equal((await go()).facebook.state, "published");
  assert.deepEqual(envios, ["instagram", "facebook"]);
});

test("Una carga pendiente de Instagram se verifica por contenedor sin volver a enviarla", async (t) => {
  const { go, envios, io, archivo, marca, consultas } = await ejemplo(t);
  await writeFile(marca("instagram", "pending"), "9999");
  const normal = io.powershell;
  io.powershell = async (args) => {
    if (args.includes("instagram")) throw Error(secretoFalso);
    return normal(args);
  };
  assert.equal((await go()).instagram.state, "pending");
  assert.ok(
    !(await readFile(archivo("redes.json"), "utf8")).includes(secretoFalso),
  );
  io.powershell = normal;
  assert.equal((await go()).instagram.state, "published");
  assert.ok(
    consultas.some(
      (args) => args.includes("-Contenedor") && args.includes("9999"),
    ),
  );
  assert.deepEqual(envios, ["facebook"]);
});

test("Los marcadores de bloqueo e incertidumbre impiden nuevos envíos aunque desaparezcan", async (t) => {
  const { go, envios, io, marca } = await ejemplo(t);
  await writeFile(marca("instagram", "lock"), "22");
  await writeFile(marca("facebook", "pending"), ids.facebook);
  const normal = io.powershell;
  io.powershell = async (args) => {
    if (args.includes("publicar")) return normal(args);
    return JSON.stringify({
      id: ids.facebook,
      permalink: "https://invalido.local/" + secretoFalso,
    });
  };
  const primera = await go();
  assert.equal(primera.instagram.state, "pending");
  assert.equal(primera.facebook.state, "pending");
  assert.ok(!JSON.stringify(primera).includes(secretoFalso));
  await unlink(marca("instagram", "lock"));
  await unlink(marca("facebook", "pending"));
  io.powershell = normal;
  const segunda = await go();
  assert.equal(segunda.instagram.state, "pending");
  assert.equal(segunda.facebook.state, "published");
  assert.deepEqual(envios, []);
});
