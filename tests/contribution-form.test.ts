import assert from "node:assert/strict";
import { test } from "node:test";
import {
  proposalFromForm,
  proposalInputSchema,
} from "../src/features/resources/validation";
import { parseDraft } from "../src/features/community/draft";

function contribution() {
  const form = new FormData();
  form.set("name", "Recurso de prueba");
  form.set("categoryIds", "educacion");
  form.set("description", "Descripción sintética de una guía de inscripción.");
  form.set("scope", "national");
  form.set("sourceUrl", "https://example.org/guia");
  form.set("note", "Comprobación de prueba.");
  form.set("consent", "on");
  return form;
}

test("un aporte nacional puede enviarse sin datos opcionales", () => {
  const form = contribution();
  const proposal = proposalInputSchema.parse(proposalFromForm(form));
  assert.equal(proposal.resourceId, "");
  assert.equal(proposal.baseVersion, 0);
  assert.deepEqual(proposal.resource.serviceIds, []);
  assert.deepEqual(proposal.resource.ageGroups, []);
  assert.equal(proposal.resource.website, "");

  for (const field of [
    "categoryIds",
    "description",
    "sourceUrl",
    "note",
    "consent",
  ]) {
    const incomplete = contribution();
    incomplete.delete(field);
    assert.equal(
      proposalInputSchema.safeParse(proposalFromForm(incomplete)).success,
      false,
      field,
    );
  }
});

test("una corrección conserva identificadores, opciones múltiples y datos de contacto al leer un borrador", () => {
  const form = contribution();
  const id = "10000000-0000-4000-8000-000000000001";
  form.set("resourceId", id);
  form.set("baseVersion", "3");
  form.set("scope", "local");
  form.set("province", "salta");
  form.set("locality", "Salta");
  form.set("placeId", "localidad-de-prueba");
  form.set("website", "https://example.org/");
  form.set("coverage", "Sistema público");
  form.append("categoryIds", "centros");
  form.append("serviceIds", "servicio-a");
  form.append("serviceIds", "servicio-b");
  form.append("ageGroups", "Infancia");
  form.append("ageGroups", "Adolescencia");
  const proposal = proposalFromForm(form);
  const draft = parseDraft(
    JSON.stringify({ ...proposal, format: "autismo.ar/proposal-v1" }),
    id,
    3,
  );
  assert.equal(draft.resource.placeId, "localidad-de-prueba");
  assert.deepEqual(draft.resource.categoryIds, ["educacion", "centros"]);
  assert.deepEqual(draft.resource.serviceIds, ["servicio-a", "servicio-b"]);
  assert.deepEqual(draft.resource.ageGroups, ["Infancia", "Adolescencia"]);
  assert.equal(draft.resource.website, "https://example.org/");
  assert.equal(draft.resource.coverage, "Sistema público");
});
