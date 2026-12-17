import { test } from "node:test";
import assert from "node:assert/strict";
import { returnPath } from "../src/features/auth/return-path";
import { PROVINCES } from "../src/lib/geography";

test("el ingreso retoma los filtros por ID y descarta los textos escritos", () => {
  const query =
    "/busquedas?tipo=request&service=fonoaudiologia&province=santa-fe&place=georef%3A82084270&modality=virtual&availability=limited&pagina=2";
  assert.equal(
    returnPath(
      query +
        "&service-texto=fono&place-texto=Rosario&token=123456&email=a%40b.com",
    ),
    query,
  );
  assert.equal(
    returnPath("/busquedas/nueva?tipo=offer&service=psicologia"),
    "/busquedas/nueva?tipo=offer&service=psicologia",
  );
  assert.equal(
    returnPath("/directorio?edad=Adultez&categoria=profesionales"),
    "/directorio?categoria=profesionales&edad=Adultez",
  );
  const listing = "/busquedas/10000000-0000-4000-8000-000000000001";
  assert.equal(returnPath(listing), listing);
  assert.equal(returnPath(listing + "/editar"), listing + "/editar");
  assert.equal(returnPath("/busquedas/privado/editar"), "/cuenta");
  assert.equal(returnPath("/articulos/nuevo"), "/articulos/nuevo");
  assert.equal(
    returnPath("/aportar?provincia=salta&version=2"),
    "/aportar?provincia=salta&version=2",
  );
});

test("el ingreso vuelve al grupo elegido y reconstruye el ancla solo desde un ID válido", () => {
  assert.equal(returnPath("/whatsapp"), "/whatsapp");
  for (const { id } of PROVINCES) {
    const path = `/whatsapp?province=${id}`;
    const destination = `${path}#${id}`;
    assert.equal(returnPath(path), destination);
    assert.equal(returnPath(destination), destination);
    assert.equal(
      returnPath(`${path}&service=consulta&place=123&token=123456#otro`),
      destination,
    );
  }
  for (const query of [
    "province=salta&province=jujuy",
    "province=inexistente",
    "province=salta%23otra",
    "province=%2F%2Fexample.org",
    "volver=https://example.org",
  ]) {
    assert.equal(returnPath(`/whatsapp?${query}`), "/whatsapp");
  }
});

test("solo se vuelve a páginas internas conocidas", () => {
  for (const value of [
    null,
    [],
    "/cuenta",
    "/api/ubicaciones",
    "/api/whatsapp?province=salta",
    "/whatsapp/../cuenta",
    "//whatsapp?province=salta",
    "/busquedas/../../",
    "//example.org",
    "/\\example.org",
    "https://example.org",
    "/%2fexample.org",
    "/mensajes/not-an-id",
    "/busquedas?" + "a".repeat(2500),
  ]) {
    assert.equal(returnPath(value), "/cuenta");
  }
  assert.equal(
    returnPath(
      "/busquedas?tipo=offer&service=%0a%2f%2fexample.org&volver=hola",
    ),
    "/busquedas?tipo=offer",
  );
});
