import assert from "node:assert/strict";
import { test } from "node:test";
import {
  crawlerRules,
  publicMetadata,
  publicSitemap,
} from "../src/lib/indexing";

const production = {
  NODE_ENV: "production",
  RAILWAY_ENVIRONMENT_NAME: "production",
  NEXT_PUBLIC_SITE_URL: "https://autismo.ar",
};
const blocked = { robots: { index: false, follow: false } };

test("solo las entradas públicas y las guías tienen URL canónica en el mapa", () => {
  const paths = [
    "/",
    "/orientacion",
    "/proyecto",
    "/comunidad",
    "/directorio",
    "/articulos",
    "/recursos",
    "/recursos/primeros-pasos",
    "/recursos/escuela",
    "/recursos/cud",
    "/recursos/profesionales",
    "/recursos/comunicacion",
  ] as const;
  const entries = paths.map((path) => {
    const url = "https://autismo.ar" + path;
    assert.deepEqual(publicMetadata(path, {}, production), {
      robots: { index: true, follow: true },
      alternates: { canonical: url },
    });
    return { url };
  });
  assert.deepEqual(publicSitemap(production), entries);
  assert.deepEqual(crawlerRules(production), {
    rules: { userAgent: "*", allow: "/" },
    sitemap: "https://autismo.ar/sitemap.xml",
  });
});

test("no se indexan consultas ni páginas de resultados", () => {
  assert.deepEqual(
    publicMetadata("/directorio", { provincia: "salta" }, production),
    blocked,
  );
  assert.deepEqual(
    publicMetadata("/articulos", { pagina: "2" }, production),
    blocked,
  );
});

test("test, vistas previas, desarrollo y configuración incompleta quedan cerrados", () => {
  for (const env of [
    {},
    { ...production, NODE_ENV: "development" },
    { ...production, RAILWAY_ENVIRONMENT_NAME: "test" },
    { ...production, RAILWAY_ENVIRONMENT_NAME: undefined },
    { ...production, NEXT_PUBLIC_SITE_URL: undefined },
    { ...production, NEXT_PUBLIC_SITE_URL: "https://test.autismo.ar" },
    { ...production, NEXT_PUBLIC_SITE_URL: "https://autismo.ar.example" },
  ]) {
    assert.deepEqual(publicMetadata("/", {}, env), blocked);
    assert.deepEqual(publicSitemap(env), []);
    assert.deepEqual(crawlerRules(env), {
      rules: { userAgent: "*", disallow: "/" },
    });
  }
});
