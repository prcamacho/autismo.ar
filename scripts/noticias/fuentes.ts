import { createHash } from "node:crypto";
import { getProvinceName, type ProvinceId } from "../../src/lib/geography";
import { searchPlaces } from "../../src/features/locations/catalog";
import { z } from "zod";

export type Fuente = {
  base: string;
  province: ProvinceId;
  locality: string;
  portada?: boolean;
};
export const fuentes: Fuente[] = [
  {
    base: "https://tartagal.gob.ar/sitio",
    province: "salta",
    locality: "Tartagal",
  },
  {
    base: "https://laboulaye.gob.ar",
    province: "cordoba",
    locality: "Laboulaye",
    portada: true,
  },
  {
    base: "https://www.godoycruz.gob.ar",
    province: "mendoza",
    locality: "Godoy Cruz",
  },
  {
    base: "https://prensa.municipalidadsalta.gob.ar",
    province: "salta",
    locality: "Salta",
  },
  {
    base: "https://zarate.gob.ar",
    province: "buenos-aires",
    locality: "Zárate",
  },
  {
    base: "https://www.olavarria.gov.ar",
    province: "buenos-aires",
    locality: "Olavarría",
  },
  {
    base: "https://www.merlo.gob.ar",
    province: "buenos-aires",
    locality: "Merlo",
  },
  {
    base: "https://mimundo.bahia.gob.ar",
    province: "buenos-aires",
    locality: "Bahía Blanca",
  },
  {
    base: "https://venadotuerto.gob.ar",
    province: "santa-fe",
    locality: "Venado Tuerto",
  },
  {
    base: "https://sanluislaciudad.gob.ar",
    province: "san-luis",
    locality: "San Luis",
  },
  { base: "https://cordoba.gob.ar", province: "cordoba", locality: "Córdoba" },
  {
    base: "https://rivadavia.gob.ar",
    province: "san-juan",
    locality: "Rivadavia",
  },
  {
    base: "https://www.catamarcaciudad.gob.ar",
    province: "catamarca",
    locality: "San Fernando del Valle de Catamarca",
  },
  {
    base: "https://www.comodoro.gov.ar",
    province: "chubut",
    locality: "Comodoro Rivadavia",
  },
  {
    base: "https://sanantoniooeste.gob.ar",
    province: "rio-negro",
    locality: "San Antonio Oeste",
  },
  {
    base: "https://www.zapala.gob.ar",
    province: "neuquen",
    locality: "Zapala",
  },
  {
    base: "https://info.riogrande.gob.ar",
    province: "tierra-del-fuego",
    locality: "Río Grande",
  },
  {
    base: "https://colon.gov.ar",
    province: "entre-rios",
    locality: "Colón",
  },
  {
    base: "https://obera.gob.ar",
    province: "misiones",
    locality: "Oberá",
  },
  {
    base: "https://bandadelriosali.gob.ar",
    province: "tucuman",
    locality: "Banda del Río Salí",
  },
  {
    base: "https://archivoprensa.sansalvadordejujuy.gob.ar",
    province: "jujuy",
    locality: "San Salvador de Jujuy",
  },
  {
    base: "https://barranqueras.gob.ar",
    province: "chaco",
    locality: "Barranqueras",
  },
  {
    base: "https://municipiosantotome.gob.ar",
    province: "corrientes",
    locality: "Santo Tomé",
  },
];
export function registrada(s: Fuente) {
  return fuentes.some(
    (f) =>
      f.province === s.province &&
      f.locality === s.locality &&
      f.base === s.base &&
      !!f.portada === !!s.portada,
  );
}
export type Hallazgo = {
  source: Fuente;
  link: string;
  date: string;
  title: string;
  body: string;
};
export const sha = (str: string | Buffer) =>
  createHash("sha256").update(str).digest("hex");
export const normal = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim();
const months =
  "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(
    " ",
  );
export const monthNumber = (s: string) => months.indexOf(s.toLowerCase()) + 1;
export function fecha(y: number, m: number, d: number) {
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() + 1 !== m ||
    date.getUTCDate() !== d
  )
    return "";
  return date.toISOString().slice(0, 10);
}
export function textoPlano(s: string) {
  const entities: Record<string, string> = {
    amp: "&",
    nbsp: " ",
    quot: '"',
    aacute: "á",
    eacute: "é",
    iacute: "í",
    oacute: "ó",
    uacute: "ú",
    ntilde: "ñ",
  };
  return s
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>|\[\/?vc_[^\]]*\]/g, " ")
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (_, k: string) => {
      if (!k.startsWith("#")) return entities[k] ?? " ";
      const n = k[1] === "x" ? parseInt(k.slice(2), 16) : Number(k.slice(1));
      return n >= 32 && n < 65536 ? String.fromCharCode(n) : " ";
    })
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();
}
export function origenValido(src: Fuente, href: string) {
  try {
    const url = new URL(href);
    const base = new URL(src.base);
    return (
      base.protocol === "https:" &&
      /\.(?:gob|gov)\.ar$/.test(base.hostname) &&
      url.origin === base.origin &&
      !url.username &&
      !url.password &&
      !url.hash &&
      !url.search &&
      url.pathname.startsWith(base.pathname.replace(/\/$/, "") + "/") &&
      url.pathname !== "/" &&
      url.href.length <= 800
    );
  } catch {
    return false;
  }
}
async function obtener(url: string, max = 2_500_000) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(20000),
    redirect: "error",
    headers: { "user-agent": "autismo.ar/1.0 (+https://autismo.ar/proyecto)" },
  });
  if (!r.ok || !r.body || Number(r.headers.get("content-length")) > max)
    throw new Error("Fuente no disponible");
  const bytes: Uint8Array[] = [];
  let size = 0;
  const reader = r.body.getReader();
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.length;
      if (size > max) throw new Error("Respuesta demasiado grande");
      bytes.push(part.value);
    }
  } finally {
    await reader.cancel();
  }
  return Buffer.concat(bytes).toString("utf8");
}
export async function pagina(h: Hallazgo) {
  if (!origenValido(h.source, h.link)) throw new Error("URL no permitida");
  return textoPlano(await obtener(h.link));
}
const posts = z
  .array(
    z.object({
      date: z.string(),
      link: z.string(),
      title: z.object({ rendered: z.string() }),
      content: z.object({ rendered: z.string() }),
    }),
  )
  .max(20);
const topic =
  /\b(?:autis(?:mo|ta|tas)|tea|cea|hora silenciosa|hora del silencio)\b/;
async function portada(source: Fuente) {
  const front = await obtener(source.base + "/");
  const articles: Hallazgo[] = [];
  const seen = new Set<string>();
  for (const match of front.matchAll(
    /<a\b[^>]*\bhref="(\/noticias\/[0-9a-f]{24})"[^>]*>([\s\S]*?)<\/a>/gi,
  )) {
    const link = source.base + match[1];
    if (
      seen.has(link) ||
      !topic.test(
        normal(
          textoPlano(match[2]) +
            " " +
            (match[2].match(/\balt="([^"]+)"/)?.[1] ?? ""),
        ),
      )
    )
      continue;
    seen.add(link);
    const html = await obtener(link);
    const article =
      html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1] ?? "";
    const time = textoPlano(
      article.match(/<time\b[^>]*>([\s\S]*?)<\/time>/i)?.[1] ?? "",
    ).match(/(\d+) de (\w+) de (\d{4})/i);
    if (!time) continue;
    const date = fecha(+time[3], monthNumber(time[2]), +time[1]);
    const title = textoPlano(
      article.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "",
    );
    if (title && date)
      articles.push({ source, link, date, title, body: textoPlano(article) });
  }
  return articles;
}
export async function buscar(source: Fuente) {
  if (
    !registrada(source) ||
    !getProvinceName(source.province) ||
    !searchPlaces({ province: source.province, query: source.locality }).some(
      (p) => p.name === source.locality,
    )
  )
    throw new Error("Localidad no acreditada");
  if (source.portada) return portada(source);
  const url =
    source.base +
    "/wp-json/wp/v2/posts?search=autismo&per_page=5&_fields=id,date,link,title,content";
  const data = posts.parse(JSON.parse(await obtener(url)));
  return data
    .filter((p) => origenValido(source, p.link))
    .map((p) => ({
      source,
      link: p.link,
      date: p.date.slice(0, 10),
      title: textoPlano(p.title.rendered),
      body: textoPlano(p.content.rendered),
    }))
    .filter((h) => topic.test(normal(h.title + " " + h.body)));
}
