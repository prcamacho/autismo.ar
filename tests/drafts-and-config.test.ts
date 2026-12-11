import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDraft } from "../src/features/community/draft";
import { parseSupabaseSettings } from "../src/lib/supabase/config";

const previousDraft = {
  format: "autismo.ar/proposal-v1",
  resourceId: "",
  baseVersion: 0,
  resource: {
    name: "Recurso sintético",
    description: "Descripción sintética de un recurso para pruebas.",
    categoryIds: ["educacion"],
    scope: "national",
    serviceIds: [],
    placeId: "",
    province: "",
    locality: "",
    website: "",
    phone: "",
    hours: "",
    coverage: "",
    ageGroups: [],
  },
  sourceUrl: "https://example.org",
  note: "Fuente sintética para pruebas",
  consent: true,
};

test("previous v1 drafts only load for their original resource and version", () => {
  const contents = JSON.stringify(previousDraft);
  const loaded = parseDraft(contents, "", 0);
  assert.deepEqual(loaded.resource, previousDraft.resource);
  assert.equal(loaded.resourceId, "");
  assert.equal(loaded.baseVersion, 0);
  const resourceId = "10000000-0000-4000-8000-000000000001";
  const correction = JSON.stringify({
    ...previousDraft,
    resourceId,
    baseVersion: 3,
  });
  assert.equal(parseDraft(correction, resourceId, 3).resourceId, resourceId);
  assert.throws(
    () => parseDraft(contents, resourceId, 3),
    /otra ficha o versión/,
  );
  assert.throws(
    () => parseDraft(correction, resourceId, 4),
    /otra ficha o versión/,
  );
  assert.throws(
    () => parseDraft(correction, "10000000-0000-4000-8000-000000000002", 3),
    /otra ficha o versión/,
  );
});

test("draft import rejects invalid, oversized and unsupported files", () => {
  const contents = JSON.stringify(previousDraft);
  assert.throws(() => parseDraft("{", "", 0), /No pudimos leer/);
  assert.throws(() => parseDraft("x".repeat(30001), "", 0), /demasiado grande/);
  assert.throws(
    () => parseDraft(contents.replace("proposal-v1", "proposal-v2"), "", 0),
    /No pudimos leer/,
  );
  assert.throws(
    () =>
      parseDraft(JSON.stringify({ ...previousDraft, consent: false }), "", 0),
    /No pudimos leer/,
  );
});

test("configuration distinguishes absent, incomplete and malformed settings", () => {
  assert.equal(parseSupabaseSettings().status, "unconfigured");
  assert.equal(parseSupabaseSettings(" ", " ").status, "unconfigured");
  for (const [url, key] of [
    ["invalid-url", "key"],
    ["https://example.test", ""],
    ["", "key"],
    ["ftp://example.test", "key"],
    ["https://user:secret@example.test", "key"],
  ]) {
    assert.deepEqual(parseSupabaseSettings(url, key), {
      status: "unavailable",
      config: null,
    });
  }
  assert.equal(
    parseSupabaseSettings("https://example.test", "public-test-key").status,
    "ready",
  );
});
