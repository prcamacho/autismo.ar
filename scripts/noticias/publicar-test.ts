/** Worker local. Sólo el comando de producción puede cambiar el entorno de ensayo. */
import { resolve } from "node:path";
import { currentDateInArgentina } from "../../src/lib/format";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual, parseEnv } from "node:util";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  createEmptyArticle,
  type ArticleInput,
} from "../../src/features/articles/model";
import { articleInputSchema } from "../../src/features/articles/validation";
import { searchPlaces } from "../../src/features/locations/catalog";
import { PROVINCES } from "../../src/lib/geography";

const TEST = {
  production: false,
  project: "hmpqojhurrtujbcakzkv",
  site: "https://test.autismo.ar",
  author: "87c73650-85e1-4615-b9d0-5b278c977d04",
  bucket: "noticias-test",
  prefix: "news_test_",
};
const PRODUCTION = {
  production: true,
  project: "godvlfhhnyzgoklbnwqs",
  site: "https://autismo.ar",
  author: "26db4d11-ba78-452e-b624-7b4e86e0cf38",
  bucket: "noticias",
  prefix: "news_",
};
let scope = TEST;
let started = false;
export function configurarProduccion(): void {
  if (
    started ||
    process.argv.length !== 3 ||
    process.argv[2] !== "--publicar-produccion" ||
    resolve(process.argv[1]) !== resolve("scripts/noticias/ciclo.ts")
  )
    throw new Error("NEWS_PRODUCTION_NOT_AUTHORIZED");
  scope = PRODUCTION;
}
export function destinoNoticias() {
  const { site, bucket, production } = scope;
  return { site, bucket, production };
}
function code(name: string) {
  return scope.prefix.toUpperCase() + name;
}
const KEY = /^[a-f0-9]{64}$/;

export type NoticiaTest = {
  key: string;
  province: string;
  locality: string;
  title: string;
  summary: string;
  paragraphs: string[];
  sourceUrl: string;
  sourceName: string;
  expiresOn?: string;
};

export type EstadoNoticiaTest = {
  key: string;
  id: string;
  version: number;
  province: string;
  locality: string;
  visible: boolean;
  publishedAt: string;
  sourceUrl: string;
  agendaDate?: string;
  expiresOn?: string;
};

function credential(value: string, role: "anon" | "service_role") {
  if (value.startsWith(role === "anon" ? "sb_publishable_" : "sb_secret_"))
    return true;
  try {
    const payload = JSON.parse(
      Buffer.from(value.split(".")[1], "base64url").toString("utf8"),
    );
    return payload.ref === scope.project && payload.role === role;
  } catch {
    return false;
  }
}

// No heredamos la configuración de Next.js ni credenciales del proceso.
function client(privileged: boolean): SupabaseClient {
  started = true;
  const { production, site, bucket, project, prefix } = scope;
  const host = project + ".supabase.co";
  const origin = "https://" + host;
  const env = parseEnv(
    readFileSync(
      production
        ? ".env.exchanges-production.local"
        : ".env.exchanges-test.local",
      "utf8",
    ),
  );
  const web = production ? parseEnv(readFileSync(".env.local", "utf8")) : env;
  const secret = env.EXCHANGES_SUPABASE_SECRET_KEY ?? "";
  const publicKey = web.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
  const matches = production
    ? [env, web].every(
        (fields) =>
          (fields.NEXT_PUBLIC_SUPABASE_URL ?? origin) === origin &&
          (fields.EXCHANGES_EXPECTED_SUPABASE_HOST ?? host) === host &&
          (fields.ARTICLES_EXPECTED_SUPABASE_HOST ?? host) === host &&
          (fields.ARTICLES_ENABLED ?? "true") === "true" &&
          (fields.EXCHANGES_SITE_URL ?? site) === site &&
          (fields.NEXT_PUBLIC_SITE_URL ?? site) === site,
      )
    : env.EXCHANGES_EXPECTED_SUPABASE_HOST === host &&
      env.ARTICLES_EXPECTED_SUPABASE_HOST === host &&
      env.ARTICLES_ENABLED === "true" &&
      env.EXCHANGES_SITE_URL === site &&
      [site, "http://127.0.0.1:3011"].includes(
        env.NEXT_PUBLIC_SITE_URL ?? "",
      ) &&
      env.EXCHANGES_EMAIL_DAILY_BUDGET === "0";
  if (
    !matches ||
    web.NEXT_PUBLIC_SUPABASE_URL !== origin ||
    !credential(secret, "service_role") ||
    !credential(publicKey, "anon")
  )
    throw new Error(code("CONFIGURATION"));
  const objectPath = new RegExp(
    "^/storage/v1/object/(?:info/|list/|authenticated/)?" +
      bucket +
      "(?:/[a-f0-9]{64}/[\\w.-]+)?$",
  );
  return createClient(origin, privileged ? secret : publicKey, {
    auth: {
      persistSession: false,
      detectSessionInUrl: false,
      autoRefreshToken: false,
    },
    global: {
      fetch(input, init) {
        const target = new URL(input instanceof Request ? input.url : input);
        const path = target.pathname;
        const method =
          init?.method ?? (input instanceof Request ? input.method : "GET");
        const allowed = privileged
          ? (method === "GET" &&
              path === "/rest/v1/" + prefix + "publications") ||
            (method === "POST" &&
              (path === "/rest/v1/rpc/" + prefix + "publish" ||
                path === "/rest/v1/rpc/" + prefix + "withdraw" ||
                path === "/auth/v1/admin/users")) ||
            (["GET", "POST"].includes(method) &&
              ["/storage/v1/bucket", "/storage/v1/bucket/" + bucket].includes(
                path,
              )) ||
            (["GET", "POST", "HEAD"].includes(method) && objectPath.test(path))
          : method === "GET" && path === "/rest/v1/articles";
        if (
          !allowed ||
          target.origin !== origin ||
          target.username ||
          target.password
        ) {
          throw new Error(code("ENDPOINT"));
        }
        const timeout = AbortSignal.timeout(
          path.startsWith("/storage/") ? 120_000 : 20_000,
        );
        return fetch(input, {
          ...init,
          redirect: "error",
          cache: "no-store",
          signal: init?.signal
            ? AbortSignal.any([init.signal, timeout])
            : timeout,
        });
      },
    },
  });
}

export function clienteNoticiasTest(): SupabaseClient {
  return client(true);
}

export function prepararNoticiaTest(noticia: NoticiaTest): ArticleInput {
  const match = PROVINCES.find(
    (p) =>
      p.id === noticia.province ||
      p.name === noticia.province ||
      (p.id === "ciudad-autonoma-de-buenos-aires" &&
        noticia.province === "CABA") ||
      (p.id === "tierra-del-fuego" && noticia.province === "Tierra del Fuego"),
  );
  if (
    !match ||
    !KEY.test(noticia.key) ||
    !noticia.locality.trim() ||
    !noticia.summary.trim() ||
    noticia.paragraphs.length < 2 ||
    !/^https:\/\/(?:[a-z0-9][a-z0-9-]*\.)+(gob|gov)\.ar\/\S+$/u.test(
      noticia.sourceUrl,
    )
  )
    throw new Error(code("INVALID"));

  const locality = noticia.locality.trim();
  const found = searchPlaces({
    province: match.id,
    query: locality,
    limit: 1,
  })[0];
  if (
    !found ||
    found.name.localeCompare(locality, "es-AR", { sensitivity: "base" }) !== 0
  ) {
    throw new Error(code("PLACE"));
  }
  const input = articleInputSchema.safeParse({
    ...createEmptyArticle(),
    title: noticia.title,
    summary: noticia.summary,
    province: match.id,
    locality,
    expiresOn: noticia.expiresOn ?? "",
    blocks: noticia.paragraphs.map((text) => ({ type: "paragraph", text })),
    sources: [{ label: noticia.sourceName, url: noticia.sourceUrl }],
  });
  if (!input.success) throw new Error(code("INVALID"));
  if (input.data.expiresOn && input.data.expiresOn < currentDateInArgentina())
    throw new Error(code("EXPIRED"));
  return input.data;
}

const resultSchema = z.object({
  id: z.uuid(),
  version: z.literal(1),
  created: z.boolean(),
});

export async function publicarNoticiaTest(noticia: NoticiaTest) {
  const article = prepararNoticiaTest(noticia);
  const admin = clienteNoticiasTest();
  const publish = () =>
    admin.rpc(scope.prefix + "publish", {
      p_key: noticia.key,
      p_data: article,
    });
  let result = await publish();
  if (result.error?.message === code("IDENTITY")) {
    // Auth Admin no envía invitaciones. La RPC comprueba la identidad e impide usar
    // cuentas ajenas, interactivas o moderadoras, también si dos workers llegan juntos.
    const owner = await admin.auth.admin.createUser({
      id: scope.author,
      email: "noticias-" + scope.project + "@example.invalid",
      email_confirm: true,
      app_metadata: { [scope.prefix + "project"]: scope.project },
      ban_duration: "876000h",
    });
    if (owner.data.user && owner.data.user.id !== scope.author)
      throw new Error(code("IDENTITY"));
    result = await publish();
  }
  if (result.error) {
    const message = result.error.message;
    throw new Error(/^NEWS_[A-Z_]+$/.test(message) ? message : code("PUBLISH"));
  }
  const parsed = resultSchema.safeParse(result.data);
  if (!parsed.success) throw new Error(code("RESPONSE"));
  const { id, version } = parsed.data;
  const { data, error } = await client(false)
    .from("articles")
    .select("id,version,visible,data")
    .eq("id", id)
    .eq("version", version)
    .eq("visible", true)
    .single();
  if (
    error ||
    !data ||
    data.id !== id ||
    !data.visible ||
    data.version !== version ||
    !isDeepStrictEqual(data.data, article)
  )
    throw new Error(code("NOT_VISIBLE"));
  return { ...parsed.data, url: scope.site + "/articulos/" + id };
}

export async function retirarAgendaTest(
  row: Pick<EstadoNoticiaTest, "id" | "key" | "version" | "sourceUrl">,
  motivo: "cancelacion" | "reprogramacion",
) {
  if (
    !z.uuid().safeParse(row.id).success ||
    !KEY.test(row.key) ||
    row.version !== 1
  )
    throw new Error(code("TARGET"));
  const { data, error } = await clienteNoticiasTest().rpc(
    scope.prefix + "withdraw",
    {
      p_article: row.id,
      p_key: row.key,
      p_version: row.version,
      p_source: row.sourceUrl,
      p_reason: motivo,
    },
  );
  if (error)
    throw new Error(
      /^NEWS_[A-Z_]+$/.test(error.message) ? error.message : code("WITHDRAW"),
    );
  const result = z
    .object({
      id: z.uuid(),
      withdrawn: z.boolean(),
      withdrawnAt: z.iso.datetime({ offset: true }),
    })
    .safeParse(data);
  if (!result.success || result.data.id !== row.id)
    throw new Error(code("RESPONSE"));
  const read = await client(false)
    .from("articles")
    .select("id")
    .eq("id", row.id)
    .eq("visible", true);
  if (read.error || !read.data || read.data.length)
    throw new Error(code("WITHDRAW_VISIBILITY"));
  return result.data;
}

export async function consultarNoticiasTest(): Promise<EstadoNoticiaTest[]> {
  const admin = clienteNoticiasTest();
  const reader = client(false);
  const records: EstadoNoticiaTest[] = [];
  const page = 100;
  for (let offset = 0; ; offset += page) {
    const { data, error } = await admin
      .from(scope.prefix + "publications")
      .select(
        "key,article_id,version,province,locality,published_at,source_url",
      )
      .order("published_at")
      .order("key")
      .range(offset, offset + page - 1);
    if (error || !data) throw new Error(code("STATE"));
    if (!data.length) break;
    const visible = await reader
      .from("articles")
      .select("id,version,title:data->>title,expires_on:data->>expiresOn")
      .eq("visible", true)
      .in(
        "id",
        data.map((row) => row.article_id),
      );
    if (visible.error || !visible.data) throw new Error(code("VISIBILITY"));
    const versions = new Map(visible.data.map((row) => [row.id, row]));
    for (const row of data) {
      const article = versions.get(row.article_id);
      const active = article?.version === row.version;
      const agenda =
        active &&
        article?.expires_on &&
        article.title
          ?.toLowerCase()
          .startsWith((row.locality + " invita a la jornada").toLowerCase());
      records.push({
        key: row.key,
        id: row.article_id,
        version: row.version,
        province: row.province,
        locality: row.locality,
        visible: active,
        ...(active && article?.expires_on
          ? { expiresOn: article.expires_on }
          : {}),
        ...(agenda ? { agendaDate: article.expires_on } : {}),
        publishedAt: row.published_at,
        sourceUrl: row.source_url,
      });
    }
    if (data.length < page) break;
  }
  return records;
}
