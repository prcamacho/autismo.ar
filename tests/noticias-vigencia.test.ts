import { test } from "node:test";
import assert from "node:assert/strict";
import { baja } from "../scripts/noticias/vigencia";
const revisar = (s: string) =>
  baja(
    "Villa Azul. Jornada de comunicación. " + s,
    "Villa Azul invita a la jornada de comunicación",
    "Villa Azul",
  );
test("Vigencia. Sólo se retira la jornada por un aviso expreso en la misma sede", () => {
  assert.equal(revisar("Se suspende la jornada."), "cancelacion");
  assert.equal(revisar("La jornada queda reprogramada."), "reprogramacion");
  assert.equal(revisar("No se suspende por lluvia."), undefined);
  assert.equal(revisar("Se suspende la jornada en caso de lluvia."), undefined);
  assert.equal(revisar("Sin novedades."), undefined);
  assert.equal(
    baja(
      "Se suspende la jornada de música de Villa Azul",
      "Villa Azul invita a la jornada de comunicación",
      "Villa Azul",
    ),
    undefined,
  );
});
