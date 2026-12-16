import { test } from "node:test";
import assert from "node:assert/strict";
import { getPlaces } from "../src/features/locations/catalog";
import {
  offerStepHref,
  searchHref,
  selectedSearch,
} from "../src/features/services/search-href";

const selection = {
  service: "fonoaudiologia",
  province: "santa-fe",
  place: getPlaces(["georef:82084270"])[0],
};

test("la selección previa al ingreso actualiza los filtros y reinicia solo la página de una consulta modificada", () => {
  const current = "tipo=request&pagina=3&modality=virtual";
  const next = selectedSearch(current, {
    ...selection,
    changed: { modality: "", availability: "limited" },
  });
  assert.equal(
    next,
    "tipo=request&service=fonoaudiologia&province=santa-fe&place=georef%3A82084270&availability=limited",
  );
  assert.equal(
    selectedSearch(next + "&pagina=2", { ...selection, changed: {} }),
    next + "&pagina=2",
  );
});

test("el paso por el perfil recupera la oferta y el borrador sin copiar texto libre", () => {
  const fields =
    "service=fonoaudiologia&province=santa-fe&place=georef%3A82084270&solicitud=10000000-0000-4000-8000-000000000001";
  const profile = offerStepHref(
    "/busquedas/perfil",
    Object.fromEntries(
      new URLSearchParams(fields + "&tipo=offer&note=privado"),
    ),
  );
  assert.equal(profile, "/busquedas/perfil?" + fields);
  assert.equal(
    offerStepHref(
      "/busquedas/nueva",
      Object.fromEntries(new URLSearchParams(profile.split("?")[1])),
    ),
    "/busquedas/nueva?tipo=offer&" + fields,
  );
});

test("los atajos a solicitudes y publicación conservan el servicio y la zona elegidos", () => {
  for (const path of ["/busquedas", "/busquedas/nueva"] as const) {
    const href = searchHref(path, selection, {
      tipo: "request",
      edad: "Adultez",
    });
    assert.equal(
      href,
      `${path}?tipo=request&service=fonoaudiologia&province=santa-fe&place=georef%3A82084270`,
    );
  }
});

test("cambiar categoría o edad conserva los otros filtros, quitar ambas conserva la selección", () => {
  const base =
    "/directorio?service=fonoaudiologia&province=santa-fe&place=georef%3A82084270";
  assert.equal(
    searchHref("/directorio", selection, {
      categoria: "centros",
      edad: "Adultez",
    }),
    base + "&categoria=centros&edad=Adultez",
  );
  assert.equal(
    searchHref("/directorio", selection, { categoria: "centros" }),
    base + "&categoria=centros",
  );
  assert.equal(
    searchHref("/directorio", selection, { edad: "Adultez" }),
    base + "&edad=Adultez",
  );
  assert.equal(searchHref("/directorio", selection), base);
});

test("los atajos excluyen una localidad de otra provincia y los valores borrados", () => {
  const changed = { ...selection, province: "salta", service: "" };
  assert.equal(
    searchHref("/directorio", changed),
    "/directorio?province=salta",
  );
  assert.equal(
    searchHref("/directorio", { ...changed, province: "" }),
    "/directorio",
  );
  assert.equal(
    searchHref("/busquedas", { ...selection, place: null }),
    "/busquedas?service=fonoaudiologia&province=santa-fe",
  );
});
