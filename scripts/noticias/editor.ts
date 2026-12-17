import { getProvinceName } from "../../src/lib/geography";
import {
  fecha,
  monthNumber,
  normal,
  origenValido,
  registrada,
  sha,
  type Hallazgo,
} from "./fuentes";
import type { EstadoNoticiaTest, NoticiaTest } from "./publicar-test";
import { currentDateInArgentina } from "../../src/lib/format";

type Scene = { text: string; voice: string };
type Material = {
  title: string;
  summary: string;
  paragraphs: string[];
  theme: "agenda" | "servicios" | "comunidad" | "educacion";
  scenes: Scene[];
  evidence: string[];
  expiresOn?: string;
  topic: string;
};
export type Pieza = NoticiaTest &
  Pick<Material, "theme" | "scenes" | "evidence">;
const cierre = {
  text: "Encontrá la nota y la fuente en autismo.ar",
  voice: "Leé la nota completa en autismo punto ar.",
};
const dias = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
];
const fechaLarga = (s: string) =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(s));
function masDias(s: string, n: number) {
  return new Date(Date.parse(s) + 86400000 * n).toISOString().slice(0, 10);
}
function hora(h: string, m: string) {
  return m === "00" ? String(+h) : String(+h) + ":" + m;
}
function agenda(h: Hallazgo, today: string): Material | undefined {
  const {
    body,
    title,
    source: { locality },
  } = h;
  const cuando = body.match(
    /\b(lunes|martes|miércoles|jueves|viernes|sábado|domingo) (\d{1,2})(?: de ([a-z]+)(?: de (20\d\d))?)?\s*,?\s*de (\d\d?)[.:](\d\d) a (\d\d?)[.:](\d\d)\s*h?\s*,?\s*en (?:la |el )?((?:Plaza|Parque|Centro|Teatro|Casa|Biblioteca|Auditorio) [\p{Lu}][\p{L} .'-]{1,55}?)(?=\s+se |,|\. )/iu,
  );
  if (
    !cuando ||
    !/(se realizará|se llevará a cabo|tendrá lugar)/i.test(body) ||
    !/^jornada\b/i.test(title) ||
    title.length > 58 ||
    !/^[\p{L}\p{N} ¿?¡!.,“”«»"'-]+$/u.test(title)
  )
    return;
  const [, weekday, d, name, y, h1, m1, h2, m2, venue] = cuando;
  const date = fecha(
    +(y ?? h.date.slice(0, 4)),
    name ? monthNumber(name) : +h.date.slice(5, 7),
    +d,
  );
  if (
    !date ||
    date <= today ||
    date < h.date ||
    date > masDias(h.date, 90) ||
    dias[new Date(date).getUTCDay()] !== weekday.toLowerCase() ||
    +h1 > 23 ||
    +h2 > 23 ||
    +m1 > 59 ||
    +m2 > 59 ||
    +h1 * 60 + +m1 >= +h2 * 60 + +m2
  )
    return;
  const actividades = [
    ["cabina sensorial", "una cabina sensorial"],
    ["recreación inclusiva", "actividades recreativas inclusivas"],
    ["stand informativo", "un espacio para consultas"],
    ["taller de comunicación", "un taller sobre comunicación"],
  ].filter(([key]) => normal(body).includes(normal(key)));
  if (actividades.length < 2) return;
  const schedule = "de " + hora(h1, m1) + " a " + hora(h2, m2);
  const options = new Intl.ListFormat("es", { type: "conjunction" }).format(
    actividades.map(([, label]) => label),
  );
  const reason =
    normal(body).includes("pirotecnia sonora") &&
    normal(body).includes("sobrecarga sensorial");
  const purpose = reason
    ? "La convocatoria propone conversar sobre cómo el ruido de la pirotecnia puede generar sobrecarga sensorial en algunas personas autistas."
    : "La propuesta reúne a la comunidad para compartir información y actividades sobre autismo.";
  return {
    theme: "agenda",
    topic: "agenda|" + date + "|" + normal(venue) + "|" + Number(h1) + m1,
    expiresOn: date,
    title: locality + " invita a la " + title[0].toLowerCase() + title.slice(1),
    summary:
      "El " +
      weekday.toLowerCase() +
      " " +
      fechaLarga(date) +
      ", " +
      schedule +
      ", la cita es en " +
      venue +
      ". Habrá " +
      options +
      ".",
    paragraphs: [
      purpose,
      "Si querés participar, podés elegir las propuestas que te interesen. Antes de salir, revisá el anuncio del municipio por si cambian el lugar o el horario.",
    ],
    scenes: [
      {
        text: title,
        voice:
          "Te invitamos a conocer la " +
          title.toLowerCase().replace(/[“”«»"]/g, "") +
          ".",
      },
      {
        text: venue + " · " + fechaLarga(date),
        voice:
          "El " +
          weekday.toLowerCase() +
          " " +
          numero(+d) +
          " de " +
          fechaLarga(date).split(" de ")[1] +
          ", en " +
          venue +
          ", " +
          "de " +
          horaOral(h1, m1) +
          " a " +
          horaOral(h2, m2) +
          ".",
      },
      {
        text: "Habrá " + actividades[0][1] + " y " + actividades[1][1],
        voice:
          "Vas a encontrar " +
          actividades[0][1] +
          " y " +
          actividades[1][1] +
          ".",
      },
      cierre,
    ],
    evidence: [
      cuando[0],
      ...actividades.map(([k]) => k),
      ...(reason ? ["pirotecnia sonora", "sobrecarga sensorial"] : []),
    ],
  };
}
function silenciosa(h: Hallazgo): Material | undefined {
  const {
    body,
    source: { locality },
  } = h;
  if (
    !normal(h.title).includes("hora silenciosa") ||
    !/suma|incorpora|amplía/i.test(h.title)
  )
    return;
  const match = body.match(
    /se (?:suma|incorpora) (?:ahora )?(?:el |la )?(supermercado|comercio|farmacia) ([\p{Lu}][\p{L} '&-]{1,32})\./u,
  );
  if (!match) return;
  const store = match[2].trim();
  const evidence = [
    match[0],
    "hora silenciosa",
    "música ambiental",
    "anuncios",
    "iluminación",
    "reducción",
    "regulación",
  ];
  const schedule = [
    "tres jornadas semanales",
    "dos franjas horarias por día",
    "mañana",
    "tarde",
  ];
  const hours = schedule.every((word) => normal(body).includes(normal(word)));
  if (hours) evidence.push(...schedule);
  return {
    theme: "servicios",
    topic: "hora silenciosa|" + normal(store),
    title:
      locality +
      " amplía la Hora Silenciosa para hacer las compras con menos estímulos",
    summary:
      store +
      " se suma a la iniciativa. En los horarios previstos se reducen los sonidos del local y se ajusta la iluminación.",
    paragraphs: [
      "Si te cuesta concentrarte entre la música, las luces y los mensajes por altoparlante, podés elegir una franja con menos estímulos. Los cambios incluyen bajar la música y reducir los anuncios durante las compras.",
      (hours
        ? "El municipio informó que " +
          store +
          " ofrece dos franjas, una por la mañana y otra por la tarde, tres días por semana. "
        : "") +
        "Antes de ir, preguntá en la sucursal qué días y horarios aplica la medida y qué cambios vas a encontrar.",
    ],
    scenes: [
      {
        text: "Más opciones para comprar con menos estímulos",
        voice: store + " se suma a la Hora Silenciosa.",
      },
      {
        text: "Menos música y anuncios · Iluminación adaptada",
        voice:
          "Durante las compras bajan la música, reducen los anuncios y ajustan las luces.",
      },
      {
        text: "Consultá los horarios en la sucursal",
        voice: "Antes de ir, preguntá qué horarios ofrece la sucursal.",
      },
      cierre,
    ],
    evidence,
  };
}
function pirotecnia(h: Hallazgo): Material | undefined {
  const {
    body,
    source: { locality },
  } = h;
  if (
    !normal(h.title).includes("pirotecnia") ||
    !normal(h.title).includes("control") ||
    !normal(body).includes("fin de ano") ||
    !["11", "12"].includes(h.date.slice(5, 7))
  )
    return;
  const phone = body.match(
    /denuncias[^.]{0,108}(?:línea gratuita municipal|línea municipal gratuita) (0800[- ]\d{3}[- ]\d{4})\b/i,
  );
  if (!phone) return;
  const tel = phone[1];
  return {
    theme: "comunidad",
    topic: "pirotecnia|" + h.date.slice(0, 4),
    expiresOn: h.date.slice(0, 4) + "-12-31",
    title:
      "Pirotecnia en " +
      locality +
      " durante las fiestas. Cómo avisar al municipio",
    summary:
      "El municipio anunció controles para fin de año. Recibe denuncias por pirotecnia a través de la línea gratuita " +
      tel +
      ".",
    paragraphs: [
      "Para algunas personas autistas los estruendos pueden resultar especialmente molestos. Si te afecta el ruido y querés informar una situación, podés guardar el número del municipio para tenerlo a mano.",
      "Al comunicarte, indicá en qué zona y a qué hora ocurrió. Para conocer el alcance de los controles en " +
        locality +
        ", consultá el comunicado municipal que figura en las fuentes.",
    ],
    scenes: [
      {
        text: "Controles de pirotecnia en las fiestas",
        voice: "El municipio anunció controles de pirotecnia para las fiestas.",
      },
      {
        text: "Línea gratuita municipal · " + tel,
        voice:
          "Para denuncias, llamá al cero ochocientos, " +
          tel
            .replace(/\D/g, "")
            .slice(4)
            .split("")
            .map((n) => numero(+n))
            .join(", ") +
          ".",
      },
      {
        text: "Guardá el número e indicá el lugar y la hora",
        voice: "Guardá el número. Cuando llames, indicá el lugar y la hora.",
      },
      cierre,
    ],
    evidence: [phone[0], "controles", "autismo", "estruendos", "fin de año"],
  };
}
export function redactar(h: Hallazgo, today: string): Pieza | undefined {
  const { source, date, body, title, link } = h;
  const province = getProvinceName(source.province);
  if (
    !registrada(source) ||
    !province ||
    !source.locality ||
    !origenValido(source, link) ||
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    masDias(date, 0) !== date ||
    date > today ||
    date < masDias(today, -45)
  )
    return;
  const base = normal(title + " " + body);
  if (!vigente(base)) return;
  const copy = agenda(h, today) ?? silenciosa(h) ?? pirotecnia(h);
  if (
    !copy ||
    (copy.expiresOn && copy.expiresOn < today) ||
    copy.evidence.some((e) => !base.includes(normal(e))) ||
    copy.scenes.some((s) => s.text.length > 88 || s.voice.length > 140)
  )
    return;
  const { topic, ...article } = copy;
  return {
    ...article,
    key: sha([source.province, source.locality, topic].join("|")),
    province,
    locality: source.locality,
    sourceUrl: link,
    sourceName:
      "Municipalidad de " + source.locality + " · " + fechaLarga(date),
  };
}
function vigente(text: string) {
  return (
    /\b(?:autismo|autistas?|espectro autista)\b/.test(text) &&
    !/\b(?:suspendid[oa]|cancelad[oa]|reprogramad[oa]|se suspende|se cancela|postergad[oa]|sin efecto|se posterga|se reprograma|suspension de la jornada|cambio de horario)\b/.test(
      text,
    )
  );
}
export function comprobar(p: Pieza, h: Hallazgo, page: string) {
  const text = normal(page);
  return (
    registrada(h.source) &&
    p.province === getProvinceName(h.source.province) &&
    p.locality === h.source.locality &&
    p.evidence.length > 0 &&
    origenValido(h.source, h.link) &&
    (" " + text + " ").includes(" " + normal(p.locality) + " ") &&
    p.sourceUrl === h.link &&
    text.includes(normal(h.title)) &&
    p.evidence.every((e) => text.includes(normal(e))) &&
    vigente(text)
  );
}
export function seleccionar(
  piezas: Pieza[],
  historial: EstadoNoticiaTest[],
  today: string,
) {
  const usadas = new Set(historial.flatMap((row) => [row.key, row.sourceUrl]));
  const cuenta = new Map<string, number>();
  for (const row of historial) {
    const region = getProvinceName(row.province);
    if (region && currentDateInArgentina(new Date(row.publishedAt)) === today)
      cuenta.set(region, (cuenta.get(region) ?? 0) + 1);
  }
  return piezas.filter((p) => {
    const total = cuenta.get(p.province) ?? 0;
    if (
      total >= (p.province === "Buenos Aires" ? 4 : 2) ||
      usadas.has(p.key) ||
      usadas.has(p.sourceUrl)
    )
      return false;
    usadas.add(p.key);
    usadas.add(p.sourceUrl);
    cuenta.set(p.province, total + 1);
    return true;
  });
}

function numero(n: number): string {
  const palabras =
    "cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve".split(
      " ",
    );
  if (n < 30) return palabras[n];
  return (
    ["treinta", "cuarenta", "cincuenta"][Math.floor(n / 10) - 3] +
    (n % 10 ? " y " + palabras[n % 10] : "")
  );
}
function horaOral(h: string, m: string) {
  return (
    numero(+h) +
    (m === "00" ? "" : m === "30" ? " y media" : " y " + numero(+m))
  );
}
