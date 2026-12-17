import {
  access,
  mkdir,
  open,
  writeFile,
  unlink,
  readFile,
} from "node:fs/promises";
import { currentDateInArgentina } from "../../src/lib/format";
import { buscar, fuentes, pagina, type Hallazgo } from "./fuentes";
import { comprobar, redactar, seleccionar, type Pieza } from "./editor";
import {
  consultarNoticiasTest,
  publicarNoticiaTest,
  prepararNoticiaTest,
  configurarProduccion,
  destinoNoticias,
} from "./publicar-test";
import { producir, subir, directorio } from "./produccion";
import { guardarEntrega, reconciliar } from "./recuperar";
import { permiteDifusion, revisarAgenda } from "./vigencia";
import { join } from "node:path";
const mode = process.argv[2];
if (mode === "--publicar-produccion") configurarProduccion();
const { site, production } = destinoNoticias();
const raiz = directorio();
const paused = () =>
  access(raiz + "/pausa").then(
    () => true,
    () => false,
  );
function message(e: unknown) {
  if (!(e instanceof Error)) return "Error desconocido";
  const first = e.message.split("\n")[0];
  return /^[\p{L} \d_.,-]{1,160}$/u.test(first)
    ? first
    : "No se completó la operación";
}
async function main() {
  if (
    process.argv.length !== 3 ||
    ![
      "--buscar",
      "--preparar",
      "--publicar-test",
      "--publicar-produccion",
    ].includes(mode)
  )
    throw new Error("Elegí buscar, preparar o publicar en test");
  const publish = mode === "--publicar-test" || production;
  const today = currentDateInArgentina();
  if (await paused()) {
    console.log("Automatización en pausa");
    return;
  }
  const inicio = new Date().toISOString();
  const records = publish ? await consultarNoticiasTest() : [];
  const enlaces = new Set(records.map((r) => r.sourceUrl));
  const novedades: Hallazgo[] = [];
  const fallas: string[] = [];
  const retiradas: string[] = [];
  const agendasVerificadas = new Set<string>();
  const recuperadas = publish ? await reconciliar(raiz, records, site) : 0;
  for (const row of records) {
    if (
      !row.visible ||
      !row.agendaDate ||
      row.agendaDate < today ||
      (await paused())
    )
      continue;
    try {
      if (await revisarAgenda(row, raiz)) retiradas.push(row.id);
      else agendasVerificadas.add(row.id);
    } catch (e) {
      fallas.push("Agenda de " + row.locality + " · " + message(e));
    }
  }
  for (let i = 0; i < fuentes.length; i += 4) {
    await Promise.all(
      fuentes.slice(i, i + 4).map(async (s) => {
        try {
          novedades.push(...(await buscar(s)));
        } catch {
          fallas.push("Sin respuesta de " + s.locality);
        }
      }),
    );
  }
  const material: Pieza[] = [];
  let omitidas = 0;
  const index = new Map<string, Hallazgo>();
  for (const h of novedades.sort(
    (a, b) => b.date.localeCompare(a.date) || a.link.localeCompare(b.link),
  )) {
    if (enlaces.has(h.link)) {
      omitidas++;
      continue;
    }
    const p = redactar(h, today);
    if (!p) continue;
    try {
      prepararNoticiaTest(p);
      if (!comprobar(p, h, await pagina(h))) {
        console.log("Evidencia insuficiente", h.link);
        continue;
      }
      index.set(p.sourceUrl, h);
      material.push(p);
    } catch (e) {
      fallas.push(h.source.locality + " · " + message(e));
    }
  }
  const candidatos = seleccionar(material, records, today);
  const resumen = {
    recuperadas,
    retiradas,
    redes: [] as string[],
    inicio,
    modo: mode,
    fuentes: fuentes.length,
    hallazgos: novedades.length,
    yaPublicadas: omitidas,
    seleccion: candidatos.map((p) => p.sourceUrl),
    fallas,
    publicadas: [] as string[],
  };
  console.log(
    "HALLAZGOS",
    novedades.length,
    "SELECCIÓN",
    candidatos.length,
    "YA PUBLICADAS",
    omitidas,
  );
  for (const p of candidatos) {
    if (await paused()) break;
    console.log(p.province, p.locality, p.sourceUrl);
    if (mode === "--buscar") continue;
    try {
      const { carpeta, files } = await producir(p);
      if (!publish) continue;
      if ((await paused()) || currentDateInArgentina() !== today) break;
      const h = index.get(p.sourceUrl)!;
      if (!comprobar(p, h, await pagina(h)))
        throw new Error("Cambió la fuente antes del envío");
      await subir(p.key, files);
      if (await paused()) break;
      const item = await publicarNoticiaTest(p);
      await guardarEntrega(carpeta, p, item, site);
      if (p.theme === "agenda") agendasVerificadas.add(item.id);
      resumen.publicadas.push(item.url);
      console.log("PUBLICADO Y VERIFICADO", item.url);
    } catch (e) {
      fallas.push(p.locality + " · " + message(e));
      console.error(fallas.at(-1));
    }
  }
  if (production) {
    const { entregaDelCiclo } = await import("./redes");
    const entregar = entregaDelCiclo();
    const activas = await consultarNoticiasTest();
    for (const row of activas) {
      if (await paused()) break;
      if (
        !row.visible ||
        row.version !== 1 ||
        !/^[a-f0-9]{64}$/.test(row.key) ||
        !permiteDifusion(row, currentDateInArgentina(), agendasVerificadas)
      )
        continue;
      const url = site + "/articulos/" + row.id;
      const dir = join(raiz, row.key);
      try {
        const prev = JSON.parse(
          await readFile(join(dir, "redes.json"), "utf8").catch(() => "null"),
        );
        if (
          prev?.articleUrl === url &&
          prev.instagram?.state === "published" &&
          prev.facebook?.state === "published"
        )
          continue;
        const live = await fetch(url, {
          redirect: "error",
          signal: AbortSignal.timeout(30000),
        });
        if (
          !live.ok ||
          !(await live.text()).includes(
            "/api/articulos/" + row.id + "/video/reel.mp4",
          )
        )
          throw new Error("No se pudo comprobar el video en el portal");
        const { status, aviso, omitir } = await entregar(dir, url);
        if (aviso && !fallas.includes(aviso)) fallas.push(aviso);
        if (!status) break;
        for (const red of ["instagram", "facebook"] as const) {
          if (red === omitir) continue;
          const net = status[red];
          if (net.state === "published" && net.permalink)
            resumen.redes.push(net.permalink);
          else fallas.push(row.locality + " · " + red + " " + net.state);
        }
      } catch (e) {
        fallas.push(row.locality + " · " + message(e));
      }
    }
  }
  await writeFile(
    raiz + "/" + inicio.replace(/:/g, "-") + ".json",
    JSON.stringify(resumen, null, 2),
  );
  console.log(JSON.stringify(resumen));
  if (fallas.length) process.exitCode = 1;
}
async function locked() {
  await mkdir(raiz, { recursive: true });
  const file = raiz + "/en-curso";
  let lock;
  try {
    lock = await open(file, "wx");
  } catch {
    const previous = await readFile(file, "utf8").catch(() => "");
    throw new Error(
      "Ejecución pendiente. Verificar el proceso " +
        previous.replace(/\D/g, ""),
    );
  }
  try {
    await lock.writeFile(String(process.pid));
    await main();
  } finally {
    await lock.close();
    await unlink(file);
  }
}
locked().catch((e) => {
  console.error(message(e));
  process.exitCode = 1;
});
