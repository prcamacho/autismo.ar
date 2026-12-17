import assert from "node:assert/strict";
import { test } from "node:test";
import {
  comprobar,
  redactar,
  seleccionar,
  type Pieza,
} from "../scripts/noticias/editor";
import {
  buscar,
  fecha,
  fuentes,
  origenValido,
  pagina,
  sha,
  textoPlano,
  type Hallazgo,
} from "../scripts/noticias/fuentes";
import type { EstadoNoticiaTest } from "../scripts/noticias/publicar-test";
import { searchPlaces } from "../src/features/locations/catalog";

// Ejemplos locales que nunca se envían a un servicio ni se publican.
const hoy = "2026-12-17";
test("Cada fuente municipal tiene una base propia y una localidad del catálogo", () => {
  assert.equal(new Set(fuentes.map((s) => s.base)).size, fuentes.length);
  for (const s of fuentes) {
    assert.ok(origenValido(s, s.base + "/nota/"), s.base);
    assert.ok(
      searchPlaces({ province: s.province, query: s.locality }).some(
        (p) => p.name === s.locality,
      ),
      s.locality,
    );
  }
});

function fuente(localidad: string) {
  const municipio = fuentes.find((item) => item.locality === localidad);
  assert.ok(municipio, localidad);
  return municipio;
}

const tartagal = fuente("Tartagal");
const laboulaye = fuente("Laboulaye");
const jornada: Hallazgo = {
  source: tartagal,
  link: tartagal.base + "/jornada-prueba/",
  date: "2026-12-15",
  title: "Jornada de comunicación accesible",
  body: "En Tartagal, el viernes 18 de diciembre de 2026, de 9:00 a 11:30 h, en la Biblioteca Municipal se realizará una jornada sobre autismo. Habrá un taller de comunicación y un stand informativo.",
};
const servicio: Hallazgo = {
  source: laboulaye,
  link: laboulaye.base + "/noticias/0123456789abcdef01234567",
  date: "2026-12-16",
  title: "Se amplía la Hora Silenciosa",
  body: "En Laboulaye se incorpora la farmacia Central. La Hora Silenciosa contempla la reducción de música ambiental y anuncios y la regulación de la iluminación para personas autistas.",
};

function elaborar(nota: Hallazgo) {
  const pieza = redactar(nota, hoy);
  assert.ok(pieza, nota.title);
  return pieza;
}

const detalle = (nota: Hallazgo) => nota.title + " " + nota.body;

test("la agenda comparte lugar, fecha, fuente y actividades entre artículo y guion", () => {
  const pieza = elaborar(jornada);
  assert.equal(pieza.province, "Salta");
  assert.equal(pieza.locality, "Tartagal");
  assert.equal(pieza.sourceUrl, jornada.link);
  assert.equal(pieza.expiresOn, "2026-12-18");
  assert.equal(pieza.scenes.length, 4);
  assert.match(pieza.summary, /18 de diciembre de 2026/);
  assert.match(pieza.summary, /Biblioteca Municipal/);
  const audio = pieza.scenes.map((s) => s.voice).join(" ");
  assert.match(audio, /Biblioteca Municipal/);
  assert.match(audio, /taller (de|sobre) comunicación/);
  assert.match(audio, /autismo punto ar/i);
  assert.ok(comprobar(pieza, jornada, detalle(jornada)));
});

test("un servicio solo anuncia las franjas cuando figuran en la fuente", () => {
  const sinHorario = elaborar(servicio);
  assert.equal(sinHorario.province, "Córdoba");
  assert.equal(sinHorario.theme, "servicios");
  assert.doesNotMatch(sinHorario.paragraphs.join(" "), /mañana|tarde/);
  const conHorario = {
    ...servicio,
    body:
      servicio.body +
      " Habrá tres jornadas semanales con dos franjas horarias por día, mañana y tarde.",
  };
  const pieza = elaborar(conHorario);
  assert.match(pieza.paragraphs.join(" "), /mañana/);
  assert.ok(comprobar(pieza, conHorario, detalle(conHorario)));
  assert.equal(comprobar(pieza, conHorario, detalle(servicio)), false);
  assert.equal(
    redactar(
      {
        ...servicio,
        body: servicio.body.replace("iluminación", "temperatura"),
      },
      hoy,
    ),
    undefined,
  );
});

test("los avisos estacionales exigen canal municipal respaldado y caducan al cambiar de año", () => {
  const municipio = fuente("Godoy Cruz");
  const aviso: Hallazgo = {
    source: municipio,
    link: municipio.base + "/controles-prueba/",
    date: "2026-12-02",
    title: "Controles de pirotecnia en Godoy Cruz",
    body: "Para fin de año se anunciaron controles. Los estruendos pueden afectar a personas con autismo. Para denuncias, llamar a la línea gratuita municipal 0800-800-6864.",
  };
  const pieza = elaborar(aviso);
  assert.equal(pieza.expiresOn, "2026-12-31");
  assert.ok(pieza.scenes.some((s) => s.text.includes("0800-800-6864")));
  assert.equal(redactar(aviso, "2027-01-01"), undefined);
  assert.equal(
    redactar({ ...aviso, body: aviso.body.split("Para denuncias")[0] }, hoy),
    undefined,
  );
  assert.equal(
    comprobar(pieza, aviso, detalle(aviso).replace("0800-800-6864", "")),
    false,
  );
});

test("se descartan novedades sin utilidad, sin vínculo con autismo o con fechas dudosas", () => {
  assert.equal(fecha(2028, 2, 29), "2028-02-29");
  assert.equal(fecha(2026, 2, 29), "");
  for (const date of ["2026-10-01", "2026-11-31", "2026-12-18", "sin fecha"])
    assert.equal(redactar({ ...jornada, date }, hoy), undefined, date);
  for (const body of [
    "Se conmemoró el día de concientización sobre el autismo.",
    jornada.body.replace("autismo", "deportes"),
    jornada.body.replace("viernes", "sábado"),
    jornada.body.replace("18 de diciembre", "32 de diciembre"),
    jornada.body.replace("9:00", "9:65"),
    jornada.body.replace("11:30", "8:30"),
    jornada.body.split("Habrá")[0],
  ])
    assert.equal(redactar({ ...jornada, body }, hoy), undefined, body);
  assert.equal(redactar(jornada, "2026-12-19"), undefined);
});

test("la agenda toma el año explícito y evita deducir un cambio de año", () => {
  const body = jornada.body.replace(
    "18 de diciembre de 2026",
    "1 de enero de 2027",
  );
  const verano = elaborar({ ...jornada, body });
  assert.equal(verano.expiresOn, "2027-01-01");
  assert.match(verano.summary, /1 de enero de 2027/);
  assert.equal(
    redactar({ ...jornada, body: body.replace(" de 2027", "") }, hoy),
    undefined,
  );
});

test("una cancelación o reprogramación bloquea la nota incluso si llega en el segundo control", () => {
  const pieza = elaborar(jornada);
  for (const cambio of [
    "Se suspende.",
    "Actividad cancelada.",
    "Jornada reprogramada.",
    "Encuentro suspendido.",
  ]) {
    const nueva = { ...jornada, body: jornada.body + " " + cambio };
    assert.equal(redactar(nueva, hoy), undefined, cambio);
    assert.equal(comprobar(pieza, jornada, detalle(nueva)), false, cambio);
  }
});

test("la fuente, la provincia, la localidad y el detalle deben coincidir", () => {
  const pieza = elaborar(jornada);
  const paginaOficial = detalle(jornada);
  for (const [dato, cambio] of [
    ["Tartagal", "Salta"],
    ["Tartagal", "Tartagalito"],
    ["autismo", "salud"],
    ["Biblioteca Municipal", "Parque Central"],
    ["11:30", "11:00"],
    [jornada.title, "Otro anuncio"],
  ])
    assert.equal(
      comprobar(pieza, jornada, paginaOficial.replace(dato, cambio)),
      false,
      dato,
    );
  assert.equal(
    comprobar({ ...pieza, locality: "Salta" }, jornada, paginaOficial),
    false,
  );
  assert.equal(
    comprobar({ ...pieza, province: "Santa Fe" }, jornada, paginaOficial),
    false,
  );
  assert.equal(
    comprobar({ ...pieza, evidence: [] }, jornada, paginaOficial),
    false,
  );
  assert.equal(
    comprobar(
      { ...pieza, sourceUrl: servicio.link },
      { ...jornada, link: servicio.link },
      paginaOficial,
    ),
    false,
  );
  // También existe una localidad llamada Tartagal en Santa Fe.
  assert.equal(
    redactar(
      { ...jornada, source: { ...tartagal, province: "santa-fe" } },
      hoy,
    ),
    undefined,
  );
  assert.equal(
    redactar({ ...jornada, source: { ...tartagal, locality: "Salta" } }, hoy),
    undefined,
  );
});

test("las URL solo pueden pertenecer al sitio y a la ruta de la fuente acreditada", async (t) => {
  const peticiones = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(""),
  );
  assert.ok(origenValido(tartagal, jornada.link));
  for (const link of [
    "/noticia/",
    "https://tartagal.gob.ar/otra-seccion/",
    "https://tartagal.gob.ar/sitio-falso/nota/",
    "https://otro.gob.ar/sitio/nota/",
    "https://usuario@tartagal.gob.ar/sitio/nota/",
    jornada.link.replace("https:", "http:"),
    jornada.link + "?editar=1",
    jornada.link + "#comentario",
  ])
    assert.equal(origenValido(tartagal, link), false, link);
  await assert.rejects(pagina({ ...jornada, link: servicio.link }));
  await assert.rejects(buscar({ ...tartagal, locality: "Laboulaye" }));
  await assert.rejects(buscar({ ...tartagal, base: laboulaye.base }));
  assert.equal(peticiones.mock.callCount(), 0);
});

test("la búsqueda de prensa descarta otros sitios y coincidencias solo presentes en scripts", async (t) => {
  assert.equal(
    textoPlano("<p>Acci&#243;n&nbsp;social</p>[vc_row]<style>ignorar</style>"),
    "Acción social",
  );
  const wp = (link: string, body: string) => ({
    date: jornada.date + "T09:00:00",
    link,
    title: { rendered: jornada.title },
    content: { rendered: body },
  });
  t.mock.method(globalThis, "fetch", async () =>
    Response.json([
      wp(jornada.link, "<p>" + jornada.body + "</p>"),
      wp(servicio.link, jornada.body),
      wp(
        tartagal.base + "/otra/",
        "Muestra de teatro <script>autismo</script>",
      ),
    ]),
  );
  assert.deepEqual(await buscar(tartagal), [jornada]);
});

test("una respuesta fallida, truncada o demasiado grande no equivale a una búsqueda sin novedades", async (t) => {
  const respuestas = [
    new Response("[]", { status: 503 }),
    new Response('[{"date":"2026-12-15"'),
    Response.json([{ link: jornada.link }]),
    new Response("[]", { headers: { "content-length": "3500000" } }),
    new Response("[]".padEnd(3_500_000)),
    Response.json([]),
  ];
  let i = 0;
  t.mock.method(globalThis, "fetch", async () => respuestas[i++]);
  for (let n = 0; n < respuestas.length - 1; n++)
    await assert.rejects(buscar(tartagal));
  assert.deepEqual(await buscar(tartagal), []);
});

test("la portada solo sigue enlaces únicos de noticias relevantes e interpreta la fecha local", async (t) => {
  const ruta = new URL(servicio.link).pathname;
  const enlace = '<a href="' + ruta + '"><img alt="Hora Silenciosa"></a>';
  const pedidos: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string) => {
    pedidos.push(url);
    if (url === servicio.source.base + "/")
      return new Response(
        enlace +
          enlace +
          '<a href="/noticias/111111111111111111111111">Deportes</a>',
      );
    return new Response(
      "<article><time>miércoles, 16 de diciembre de 2026</time><h1>" +
        servicio.title +
        "</h1><p>" +
        servicio.body +
        "</p></article>",
    );
  });
  const notas = await buscar(servicio.source);
  assert.deepEqual(pedidos, [servicio.source.base + "/", servicio.link]);
  assert.equal(notas.length, 1);
  assert.equal(notas[0].date, servicio.date);
  assert.equal(elaborar(notas[0]).key, elaborar(servicio).key);
});

function registro(
  p: Pieza,
  province: string,
  publishedAt: string,
): EstadoNoticiaTest {
  return { ...p, id: p.key, version: 1, visible: true, province, publishedAt };
}

test("se deduplican la misma convocatoria en distintos enlaces y las fuentes ya procesadas", () => {
  const a = elaborar(jornada);
  const b = elaborar({
    ...jornada,
    link: tartagal.base + "/recordatorio/",
    body: jornada.body
      .replace(" de diciembre de 2026", "")
      .replace("9:00", "09.00"),
  });
  assert.equal(a.key, b.key);
  const c = { ...a, key: "a".repeat(64) };
  assert.deepEqual(seleccionar([a, b, c], [], hoy), [a]);
  const anterior = registro(a, "salta", "2026-12-16T20:00:00Z");
  assert.deepEqual(seleccionar([b, c], [anterior], hoy), []);
});

test("los cupos son por provincia y día argentino, sin mínimo ni duplicados que consuman lugar", () => {
  const base = elaborar(jornada);
  function lote(province: string, locality: string) {
    return Array.from({ length: 6 }, (_, n) => ({
      ...base,
      province,
      locality,
      sourceUrl: base.sourceUrl + encodeURIComponent(locality) + "/" + n,
      key: sha(province + "|" + n),
    }));
  }
  const salta = lote("Salta", "Tartagal");
  const ba = lote("Buenos Aires", "Olavarría");
  const caba = lote("Ciudad Autónoma de Buenos Aires", "Palermo");
  assert.deepEqual(seleccionar([], [], hoy), []);
  assert.deepEqual(seleccionar([salta[0], ...salta, ...ba, ...caba], [], hoy), [
    ...salta.slice(0, 2),
    ...ba.slice(0, 4),
    ...caba.slice(0, 2),
  ]);
  const historial = [
    registro(salta[0], "salta", "2026-12-17T02:59:59Z"),
    registro(ba[0], "buenos-aires", "2026-12-17T03:00:00Z"),
    registro(ba[1], "buenos-aires", "2026-12-18T02:59:59Z"),
  ];
  assert.deepEqual(seleccionar([...salta, ...ba], historial, hoy), [
    ...salta.slice(1, 3),
    ...ba.slice(2, 4),
  ]);
});
