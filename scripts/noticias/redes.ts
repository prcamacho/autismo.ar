import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { lstat, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import { destinations, type Network } from "../lib/meta-accounts";
import { fingerprint } from "../lib/meta-delivery";
import { descripcionNoticia } from "./recuperar";

const sha = z.string().regex(/^[0-9a-f]{64}$/);
const metaId = z.string().regex(/^[1-9]\d{1,24}$/);
const resultado = z.discriminatedUnion("state", [
  z.object({
    state: z.literal("published"),
    id: metaId,
    permalink: z.string(),
  }),
  z.object({ state: z.literal("pending"), id: metaId.optional() }),
  z.object({ state: z.literal("failed") }),
]);
const registro = z.object({
  articleUrl: z.string(),
  sha256: sha,
  captionSha256: sha,
  instagram: resultado,
  facebook: resultado,
});
type Resultado = z.infer<typeof resultado>;
export type Distribucion = z.infer<typeof registro>;
type Ejecucion = {
  raiz: string;
  marcas: string;
  powershell: (args: string[], timeout: number) => Promise<string>;
};

const run = promisify(execFile);
function local(): Ejecucion {
  const { LOCALAPPDATA, SystemRoot } = process.env;
  if (
    process.platform !== "win32" ||
    !LOCALAPPDATA ||
    !SystemRoot ||
    process.env.NODE_ENV === "test"
  )
    throw new Error(
      "Se necesita el equipo de edición autorizado para entregar a Meta",
    );
  const env: NodeJS.ProcessEnv = { NODE_ENV: "production" };
  for (const k of [
    "PATH",
    "PATHEXT",
    "SystemRoot",
    "WINDIR",
    "TEMP",
    "TMP",
    "USERPROFILE",
    "LOCALAPPDATA",
    "APPDATA",
    "ProgramFiles",
  ])
    if (process.env[k]) env[k] = process.env[k];
  return {
    raiz: process.cwd(),
    marcas: join(LOCALAPPDATA, "autismo.ar", "reels"),
    async powershell(args, timeout) {
      const { stdout } = await run(
        join(
          SystemRoot,
          "System32",
          "WindowsPowerShell",
          "v1.0",
          "powershell.exe",
        ),
        ["-NoProfile", "-NonInteractive", "-File", ...args],
        { env, windowsHide: true, timeout, maxBuffer: 8192 },
      );
      return stdout;
    },
  };
}

async function existe(ruta: string) {
  try {
    return await lstat(ruta);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
}

async function leer(ruta: string, limite = 65536) {
  const st = await lstat(ruta);
  if (!st.isFile() || st.size === 0 || st.size > limite)
    throw new Error("Archivo de noticias inválido");
  return readFile(ruta);
}

async function json(ruta: string): Promise<unknown> {
  return JSON.parse((await leer(ruta)).toString("utf8"));
}

const simple = z
  .string()
  .trim()
  .min(1)
  .refine((s) => !/(?:[\r\n]|:\/\/|www\.|test\.autismo\.ar)/i.test(s));
const entrada = z.object({
  key: sha,
  province: simple,
  locality: simple,
  title: simple,
  summary: simple,
  sourceUrl: z
    .string()
    .regex(/^https:\/\/(?:[a-z0-9-]+\.)+(?:gob|gov)\.ar\/[^\s?#:]+$/),
});
async function comprobar(carpeta: string, articleUrl: string) {
  const id = z.uuid().parse(articleUrl.split("/").at(-1));
  if (articleUrl !== "https://autismo.ar/articulos/" + id)
    throw new Error("Artículo no productivo");
  const key = basename(carpeta);
  const articulo = await json(join(carpeta, "publicacion.json"));
  z.object({
    id: z.literal(id),
    url: z.literal(articleUrl),
    version: z.number().int().positive(),
  }).parse(articulo);
  const p = entrada.parse(await json(join(carpeta, "entrada.json")));
  const clip = z
    .object({
      key: z.literal(key),
      sha256: sha,
      voice: z.literal("B"),
      model: z.literal("Supertonic 3"),
      province: z.literal(p.province),
      locality: z.literal(p.locality),
      title: z.literal(p.title),
    })
    .parse(await json(join(carpeta, "render.json")));
  const texto = await leer(join(carpeta, "descripcion.txt"), 16384);
  const caption = texto.toString("utf8");
  if (
    p.key !== key ||
    caption !== descripcionNoticia(p, articleUrl) ||
    [...caption].length > 2200 ||
    !caption.includes("Voz sintética generada con Supertonic 3.") ||
    fingerprint(await leer(join(carpeta, "reel.mp4"), 200 * 1024 * 1024)) !==
      clip.sha256
  )
    throw new Error("La descripción o la huella no coinciden");
  return { articleUrl, sha256: clip.sha256, captionSha256: fingerprint(texto) };
}

async function guardar(ruta: string, datos: Distribucion) {
  const tmp = ruta + "." + randomUUID() + ".tmp";
  try {
    await writeFile(tmp, JSON.stringify(datos, null, 2) + "\n", {
      flag: "wx",
      flush: true,
    });
    await rename(tmp, ruta);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST")
      await unlink(tmp).catch(() => {});
    throw error;
  }
}

async function marca(base: string) {
  for (const tipo of ["published", "pending", "lock"] as const) {
    const ruta = base + "." + tipo;
    if (await existe(ruta)) {
      if (tipo === "lock") return { tipo };
      return {
        tipo,
        id: metaId.parse((await leer(ruta, 32)).toString("utf8")),
      };
    }
  }
}

function enlace(red: Network, id: string, url: string) {
  return red === "instagram"
    ? /^https:\/\/www\.instagram\.com\/reel\/[-_A-Za-z0-9]+\/$/.test(url)
    : url === "https://www.facebook.com/reel/" + id + "/";
}

// El marcador del publicador (DPAPI, SHA + red) es independiente del informe
// editorial. Ante una caída después de solicitar el envío sólo se consulta.
async function entregar(
  red: Network,
  carpeta: string,
  r: Distribucion,
  io: Ejecucion,
): Promise<Resultado> {
  const base = join(io.marcas, r.sha256 + "-" + red);
  const previo = r[red];
  let id = previo.state === "failed" ? undefined : previo.id;
  try {
    let item = await marca(base);
    if (!item && previo.state === "failed") {
      // El publicador crea su propio bloqueo y registra .pending antes del POST final.
      try {
        await io.powershell(
          [
            "scripts/redes.ps1",
            "-Accion",
            "publicar",
            "-Red",
            red,
            "-Video",
            join(carpeta, "reel.mp4"),
            "-Texto",
            join(carpeta, "descripcion.txt"),
            "-GeneradoConIA",
            "-ConfirmarPublicacionPublica",
          ],
          900000,
        );
      } catch {
        // No usar stdout ni stderr como prueba de publicación o como diagnóstico público.
      }
      item = await marca(base);
      if (!item) return { state: "failed" };
    }
    if (item?.tipo === "lock") return { state: "pending" };
    const contenedor = item?.tipo === "pending" && red === "instagram" && !id;
    if (!contenedor && item?.tipo === "published" && id && id !== item.id)
      throw new Error();
    if (!contenedor) id ??= item?.id;
    const media = contenedor ? item?.id : id;
    if (!media) return { state: "pending" };
    const expected = destinations[red];
    const out = await io.powershell(
      [
        "scripts/noticias/consulta-meta.ps1",
        "-Red",
        red,
        "-Media",
        media,
        "-Cuenta",
        expected.id,
        "-Nombre",
        expected.name,
        "-Huella",
        r.captionSha256,
        ...(contenedor ? ["-Contenedor"] : []),
      ],
      100000,
    );
    const result = z
      .object({ id: metaId, permalink: z.string() })
      .strict()
      .parse(JSON.parse(out));
    if (
      (!contenedor && result.id !== id) ||
      !enlace(red, result.id, result.permalink) ||
      (previo.state === "published" && previo.permalink !== result.permalink)
    )
      throw new Error();
    return { state: "published", ...result };
  } catch {
    return id ? { state: "pending", id } : { state: "pending" };
  }
}

export async function distribuir(
  carpeta: string,
  articleUrl: string,
  io: Ejecucion = local(),
): Promise<Distribucion> {
  try {
    const ruta = resolve(io.raiz, carpeta);
    const dir = join(io.raiz, "output", "noticias");
    if (
      dirname(ruta) !== dir ||
      !sha.safeParse(basename(ruta)).success ||
      carpeta.split(/[\\/]/).includes("..")
    )
      throw new Error();
    for (const d of [dirname(dir), dir, ruta])
      if (!(await lstat(d)).isDirectory()) throw new Error();
    const archivo = join(ruta, "redes.json");
    const actual = await comprobar(ruta, articleUrl);
    const r: Distribucion = (await existe(archivo))
      ? registro.parse(await json(archivo))
      : {
          ...actual,
          instagram: { state: "failed" },
          facebook: { state: "failed" },
        };
    if (
      r.articleUrl !== articleUrl ||
      r.sha256 !== actual.sha256 ||
      r.captionSha256 !== actual.captionSha256
    )
      throw new Error();
    for (const red of ["instagram", "facebook"] as const) {
      const anterior = r[red];
      if (
        anterior.state === "published" &&
        !enlace(red, anterior.id, anterior.permalink)
      )
        throw new Error();
    }
    await guardar(archivo, r);
    for (const red of ["instagram", "facebook"] as const) {
      if (await existe(join(dir, "pausa"))) break;
      const check = await comprobar(ruta, articleUrl);
      if (
        check.sha256 !== actual.sha256 ||
        check.captionSha256 !== actual.captionSha256
      )
        throw new Error();
      r[red] = await entregar(red, ruta, r, io);
      await guardar(archivo, r);
    }
    return r;
  } catch {
    throw new Error(
      "Entrega bloqueada. Revisá el artículo de producción, el video y las marcas de las redes.",
    );
  }
}
