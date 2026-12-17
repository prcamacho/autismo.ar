import { readFile, writeFile, mkdir, access, copyFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { readReel } from "../lib/reel-video";
import { sha } from "./fuentes";
import type { Pieza } from "./editor";
import { clienteNoticiasTest, destinoNoticias } from "./publicar-test";

export function directorio() {
  return "output/" + destinoNoticias().bucket;
}
const tipos = {
  "reel.mp4": "video/mp4",
  "portada.jpg": "image/jpeg",
  "subtitulos.vtt": "text/vtt",
} as const;
const run = promisify(execFile);
const existe = (file: string) =>
  access(file).then(
    () => true,
    () => false,
  );
export async function producir(p: Pieza) {
  const carpeta = path.join(directorio(), p.key);
  const archivo = (f: string) => path.join(carpeta, f);
  const input = JSON.stringify(p, null, 2);
  await mkdir(carpeta, { recursive: true });
  if (await existe(archivo("entrada.json"))) {
    if ((await readFile(archivo("entrada.json"), "utf8")) !== input)
      throw new Error(
        "Cambió el texto de una versión previa. Se bloqueó su reutilización.",
      );
  } else await writeFile(archivo("entrada.json"), input, { flag: "wx" });
  if (destinoNoticias().production && !(await existe(archivo("render.json")))) {
    const from = (f: string) => path.join("output/noticias-test", p.key, f);
    if (
      (await existe(from("huellas.json"))) &&
      (await readFile(from("entrada.json"), "utf8")) === input
    ) {
      for (const name of [
        "reel.mp4",
        "portada.jpg",
        "reel.srt",
        "huellas.json",
        "render.json",
      ]) {
        if (!(await existe(archivo(name))))
          await copyFile(from(name), archivo(name));
      }
    }
  }
  const reuse = await existe(archivo("render.json"));
  if (!reuse) {
    const libs = ["test-results/reel-libs", "test-results/voz-guias/lib"].map(
      (p) => path.resolve(p),
    );
    const env: Record<string, string | undefined> = {};
    for (const k of [
      "PATH",
      "SystemRoot",
      "WINDIR",
      "TEMP",
      "TMP",
      "USERPROFILE",
      "LOCALAPPDATA",
      "HOME",
      "LANG",
      "VIRTUAL_ENV",
    ])
      if (process.env[k]) env[k] = process.env[k];
    await run(
      "python",
      [
        "output/social/guias/edicion/noticia.py",
        "--entrada",
        archivo("entrada.json"),
        "--destino",
        carpeta,
      ],
      {
        timeout: 600000,
        env: {
          ...env,
          NODE_ENV: "test",
          PYTHONPATH: [...libs, process.env.PYTHONPATH]
            .filter(Boolean)
            .join(path.delimiter),
          OPENBLAS_NUM_THREADS: "1",
          PYTHONUTF8: "1",
        },
      },
    );
  }
  const info = JSON.parse(await readFile(archivo("render.json"), "utf8"));
  const inicio = info.scenes?.[0];
  const apertura =
    p.province === "Ciudad Autónoma de Buenos Aires"
      ? p.province + ", " + p.locality + "."
      : "Provincia de " + p.province + ", localidad de " + p.locality + ".";
  if (
    info.key !== p.key ||
    info.title !== p.title ||
    info.province !== p.province ||
    info.locality !== p.locality ||
    info.voice !== "B" ||
    info.model !== "Supertonic 3" ||
    info.scenes?.length !== 5 ||
    inicio.text !== p.province + "\n" + p.locality ||
    inicio.voice !== apertura ||
    p.scenes.some(
      (s, i) =>
        info.scenes[i + 1].voice !== s.voice ||
        info.scenes[i + 1].text !== s.text,
    )
  )
    throw new Error("La apertura o el guion no coinciden");
  const srt = await readFile(archivo("reel.srt"), "utf8");
  if (
    !srt.replace(/\s+/g, " ").includes(apertura) ||
    srt.match(/-->/g)?.length !== 5
  )
    throw new Error("Subtítulos incompletos");
  const vtt = "WEBVTT\n\n" + srt.replace(/(\d\d:\d\d:\d\d),(\d{3})/g, "$1.$2");
  const files = {
    "reel.mp4": await readReel(archivo("reel.mp4")),
    "portada.jpg": await readFile(archivo("portada.jpg")),
    "subtitulos.vtt": Buffer.from(vtt),
  };
  await writeFile(archivo("subtitulos.vtt"), vtt);
  const huellas = JSON.stringify(
    Object.entries(files).map(([name, bytes]) => [name, sha(bytes)]),
  );
  if (
    (await existe(archivo("huellas.json"))) &&
    (await readFile(archivo("huellas.json"), "utf8")) !== huellas
  )
    throw new Error("La copia local cambió");
  await writeFile(archivo("huellas.json"), huellas);
  console.log(
    reuse ? "Reutilizado" : "Renderizado",
    p.province,
    p.locality,
    info.character,
    info.style,
    info.duration,
    "s",
    sha(files["reel.mp4"]).slice(0, 12),
  );
  return { carpeta, files };
}
export async function subir(
  key: string,
  files: Awaited<ReturnType<typeof producir>>["files"],
) {
  const { bucket } = destinoNoticias();
  const storage = clienteNoticiasTest().storage;
  const check = await storage.getBucket(bucket);
  if (check.error) {
    if (
      Number(check.error.statusCode) !== 404 &&
      check.error.message !== "Bucket not found"
    )
      throw new Error("No se pudo consultar el almacenamiento");
    const created = await storage.createBucket(bucket, {
      public: false,
      allowedMimeTypes: Object.values(tipos),
      fileSizeLimit: 32 * 1024 * 1024,
    });
    if (created.error)
      throw new Error("No se pudo preparar el depósito privado");
  } else if (check.data.public !== false)
    throw new Error("El depósito debe ser privado");
  const target = storage.from(bucket);
  for (const name of Object.keys(tipos) as (keyof typeof tipos)[]) {
    const filename = key + "/" + name;
    const uploaded = await target.upload(filename, files[name], {
      contentType: tipos[name],
      upsert: false,
    });
    if (
      uploaded.error &&
      ![400, 409].includes(Number(uploaded.error.statusCode))
    )
      throw new Error("Error de carga en ensayo de " + name);
    const result = await target.download(filename);
    if (
      result.error ||
      sha(Buffer.from(await result.data.arrayBuffer())) !== sha(files[name])
    )
      throw new Error("No coincide la copia remota de " + name);
  }
}
