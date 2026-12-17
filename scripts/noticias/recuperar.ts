import { randomUUID } from "node:crypto";
import { lstat, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { z } from "zod";
import { getProvinceName } from "../../src/lib/geography";
import type { Pieza } from "./editor";
import type { EstadoNoticiaTest } from "./publicar-test";

const ensayo = "https://test.autismo.ar";
const produccion = "https://autismo.ar";
const articulo = (origen: string, id: string) => origen + "/articulos/" + id;
const identificador = z.uuid();
const clave = /^[a-f0-9]{64}$/;
const textoSinEnlaces = z
  .string()
  .regex(/\S/)
  .refine((texto) => !/(?:https?:\/\/|www\.|test\.autismo\.ar)/i.test(texto));
const entrada = z.object({
  key: z.string().regex(clave),
  province: textoSinEnlaces,
  locality: textoSinEnlaces,
  title: textoSinEnlaces,
  summary: textoSinEnlaces,
  sourceUrl: z
    .string()
    .regex(/^https:\/\/(?:[a-z0-9-]+\.)+(?:gob|gov)\.ar\/[^\s?#:]+$/),
});
type Entrega = { id: string; version: number; created: boolean; url: string };

function validarOrigen(raiz: string, origen: string) {
  const nombre = basename(resolve(raiz)).toLowerCase();
  if (
    (origen !== ensayo && origen !== produccion) ||
    (nombre === "noticias-test" && origen !== ensayo) ||
    (nombre === "noticias" && origen !== produccion)
  )
    throw new Error("Origen o carpeta de noticias incorrectos");
}

async function estado(ruta: string) {
  try {
    return await lstat(ruta);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

// El ciclo mantiene el bloqueo exclusivo. Cada archivo aparece completo y
// el registro se instala al final. Tras un corte se completa la parte faltante.
async function instalar(destino: string, texto: string) {
  const temporal = destino + "." + randomUUID() + ".tmp";
  try {
    await writeFile(temporal, texto, { flag: "wx", flush: true });
    if (await estado(destino)) throw new Error("Ya existe una entrega local");
    await rename(temporal, destino);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST")
      await unlink(temporal).catch(() => {});
    throw error;
  }
}

export function descripcionNoticia(
  p: Pick<Pieza, "province" | "locality" | "title" | "summary" | "sourceUrl">,
  url: string,
): string {
  return [
    p.province + " · " + p.locality,
    p.title,
    p.summary,
    url,
    "Fuente municipal · " + p.sourceUrl,
    "Animación 3D creada con ayuda de IA. Voz sintética generada con Supertonic 3.",
  ].join("\n\n");
}

async function completar(
  carpeta: string,
  p: z.infer<typeof entrada>,
  item: Entrega,
  origen: string,
) {
  const descripcion = join(carpeta, "descripcion.txt");
  const registro = join(carpeta, "publicacion.json");
  const caption = descripcionNoticia(p, item.url);
  const json = (created: boolean) =>
    JSON.stringify(
      {
        id: item.id,
        version: item.version,
        created,
        url: item.url,
        redes: origen === ensayo ? "sin enviar" : "ver redes.json",
      },
      null,
      2,
    );
  const texto = await estado(descripcion);
  const datos = await estado(registro);
  if (
    texto &&
    (!texto.isFile() || (await readFile(descripcion, "utf8")) !== caption)
  )
    return false;
  if (datos) {
    if (!datos.isFile()) return false;
    const previo = await readFile(registro, "utf8");
    if (previo !== json(true) && previo !== json(false)) return false;
  }
  if (!texto) await instalar(descripcion, caption);
  if (!datos) await instalar(registro, json(item.created));
  return true;
}

export async function guardarEntrega(
  carpeta: string,
  p: Pieza,
  item: Entrega,
  origen = ensayo,
) {
  validarOrigen(dirname(resolve(carpeta)), origen);
  if (
    !identificador.safeParse(item.id).success ||
    item.version !== 1 ||
    item.url !== articulo(origen, item.id) ||
    !entrada.safeParse(p).success ||
    !(await estado(carpeta))?.isDirectory() ||
    !(await completar(carpeta, p, item, origen))
  )
    throw new Error("La entrega local no coincide con la publicación");
}

export async function reconciliar(
  raiz: string,
  records: EstadoNoticiaTest[],
  origen = ensayo,
): Promise<number> {
  validarOrigen(raiz, origen);
  if (!(await estado(raiz))?.isDirectory()) return 0;
  let recuperadas = 0;
  for (const r of records) {
    if (
      !r.visible ||
      !clave.test(r.key) ||
      r.version !== 1 ||
      !identificador.safeParse(r.id).success
    )
      continue;
    const carpeta = join(raiz, r.key);
    if (!(await estado(carpeta))?.isDirectory()) continue;
    if (
      (await estado(join(carpeta, "publicacion.json"))) &&
      (await estado(join(carpeta, "descripcion.txt")))
    )
      continue;
    const archivo = join(carpeta, "entrada.json");
    if (!(await estado(archivo))?.isFile()) continue;
    let datos: unknown;
    try {
      datos = JSON.parse(await readFile(archivo, "utf8"));
    } catch (error) {
      if (error instanceof SyntaxError) continue;
      throw error;
    }
    const p = entrada.safeParse(datos).data;
    if (
      !p ||
      p.key !== r.key ||
      p.sourceUrl !== r.sourceUrl ||
      p.locality !== r.locality ||
      p.province !== getProvinceName(r.province)
    )
      continue;
    if (
      await completar(
        carpeta,
        p,
        {
          id: r.id,
          version: r.version,
          created: false,
          url: articulo(origen, r.id),
        },
        origen,
      )
    )
      recuperadas++;
  }
  return recuperadas;
}
