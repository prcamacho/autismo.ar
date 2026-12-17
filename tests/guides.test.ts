import assert from "node:assert/strict";
import { test } from "node:test";
import { guides } from "../src/features/guides/guides";
import { guideForCategory, guideTopics } from "../src/features/guides/topics";

test("la biblioteca, sus enlaces y cada paso tienen contenido y fuentes oficiales", () => {
  assert.deepEqual(
    guides.map((entry) => entry.slug),
    Object.keys(guideTopics),
  );
  for (const guide of guides) {
    assert.ok(guide.steps.length >= 3);
    assert.ok(guide.title && guide.summary && guide.example && guide.note);
    for (const step of guide.steps) {
      assert.ok(step.title && step.text && step.sources.length);
      for (const { label, url } of step.sources) {
        const source = new URL(url);
        assert.equal(source.protocol, "https:");
        assert.ok(
          label &&
            [
              "www.argentina.gob.ar",
              "www.salta.gob.ar",
              "aonorte.gob.ar",
              "www.who.int",
              "aulaabierta.arasaac.org",
            ].includes(source.hostname),
          url,
        );
      }
    }
  }
});

test("las categorías sin una guía específica llevan a la biblioteca general", () => {
  assert.equal(guideForCategory("educacion"), "escuela");
  assert.equal(guideForCategory("derechos"), "cud");
  assert.equal(guideForCategory("centros"), "profesionales");
  assert.equal(guideForCategory("profesionales"), "profesionales");
  assert.equal(guideForCategory("transporte"), undefined);
  assert.equal(guideForCategory("desconocida"), undefined);
});
