import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getPlaces,
  listDepartments,
  searchPlaces,
} from "../src/features/locations/catalog";
import { PROVINCES } from "../src/lib/geography";
import {
  placeDisplayName,
  placeOptionLabel,
} from "../src/features/locations/labels";
import data from "../src/features/locations/catalog-data.json";

test("Salta distingue localidad y entidad sin modificar IDs ni nombres guardados", () => {
  const ids = ["georef:66028050", "georef:6602805003"];
  const matches = searchPlaces({ province: "salta", query: "Salta" });
  assert.deepEqual(
    matches.map((place) => place.id),
    ids,
  );
  assert.deepEqual(
    matches.map((place) => place.name),
    ["Salta", "Salta"],
  );
  assert.deepEqual(matches.map(placeOptionLabel), [
    "Salta (localidad censal) · Capital",
    "Salta (entidad) · Capital",
  ]);
  assert.equal(placeDisplayName(getPlaces([ids[1]])[0]), "Salta (entidad)");
  assert.equal(
    placeDisplayName(
      searchPlaces({ province: "salta", query: "Salta", limit: 1 })[0],
    ),
    "Salta (localidad censal)",
  );
});

test("las opciones de cada provincia se distinguen incluso cuando comparten departamento", () => {
  const places = getPlaces(data.places.map(([id]) => id));
  const labels = new Set<string>();
  for (const place of places) {
    const label = placeOptionLabel(place);
    const key = `${place.province}/${label}`;
    assert.ok(!labels.has(key), key);
    labels.add(key);
    if (place.kind === "neighborhood") assert.equal(label, place.name);
  }
  assert.equal(
    placeOptionLabel(getPlaces(["georef:82084270"])[0]),
    "Rosario · Rosario",
  );
});

test("el catálogo cubre las 24 jurisdicciones con identificadores existentes", () => {
  for (const province of PROVINCES) {
    assert.ok(listDepartments(province.id).length, province.name);
    assert.ok(searchPlaces({ province: province.id }).length, province.name);
  }
  assert.equal(listDepartments("buenos-aires").length, 135);
  assert.equal(listDepartments("ciudad-autonoma-de-buenos-aires").length, 15);
  const barrios = searchPlaces({
    province: "ciudad-autonoma-de-buenos-aires",
    limit: 100,
  });
  assert.equal(barrios.length, 48);
  assert.ok(barrios.every((barrio) => barrio.kind === "neighborhood"));
  assert.ok(barrios.some((barrio) => barrio.name === "Caballito"));
});

test("partidos y localidades mantienen su relación y búsqueda sin tildes", () => {
  const moron = listDepartments("buenos-aires").find(
    (d) => d.name === "Morón",
  )!;
  assert.ok(moron);
  const matches = searchPlaces({
    province: "buenos-aires",
    departmentId: moron.id,
    query: "moron",
  });
  assert.ok(matches.some((place) => place.name === "Morón"));
  assert.ok(matches.every((place) => place.departmentId === moron.id));
  assert.deepEqual(
    searchPlaces({ province: "salta", departmentId: moron.id }),
    [],
  );
  assert.deepEqual(searchPlaces({ province: "provincia-inexistente" }), []);
});

test("la localidad exacta aparece aunque el departamento tenga el mismo nombre", () => {
  const [place] = searchPlaces({
    province: "santa-fe",
    query: "rosario",
    limit: 1,
  });
  assert.equal(place?.name, "Rosario");
  assert.equal(place?.department, "Rosario");
});

test("los homónimos conservan IDs distintos y los resultados están acotados", () => {
  const matches = PROVINCES.flatMap((province) =>
    searchPlaces({ province: province.id, query: "San Martín", limit: 100 }),
  );
  assert.ok(matches.length > 1);
  assert.equal(new Set(matches.map((place) => place.id)).size, matches.length);
  assert.ok(new Set(matches.map((place) => place.province)).size > 1);
  assert.equal(
    searchPlaces({ province: "buenos-aires", limit: 100_000 }).length,
    100,
  );
  assert.equal(searchPlaces({ province: "buenos-aires" }).length, 50);
});

test("resolver selecciones quita duplicados y rechaza ubicaciones inventadas", () => {
  const places = searchPlaces({ province: "buenos-aires", limit: 2 });
  assert.deepEqual(getPlaces([places[1].id, places[0].id, places[1].id]), [
    places[1],
    places[0],
  ]);
  assert.throws(
    () => getPlaces([places[0].id, "georef:inventado"]),
    /catálogo/,
  );
  assert.deepEqual(getPlaces([]), []);
  assert.ok(Object.isFrozen(places[0]));
});
