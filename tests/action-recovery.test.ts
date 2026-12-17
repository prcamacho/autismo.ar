import assert from "node:assert/strict";
import { test } from "node:test";
// The public Next guard requires instanceof. Use the installed framework's
// actual error in this fixture, without relying on its message or name.
import { UnrecognizedActionError } from "next/dist/client/components/unrecognized-action-error";
import { redirect } from "next/navigation";
import { submitWithRecovery } from "../src/lib/use-recoverable-action";

test("an obsolete action preserves the submission and blocks a queued second write", async () => {
  const form = new FormData();
  form.set("nonce", "same-attempt");
  form.set("description", "Datos del formulario");
  form.append("days", "lunes");
  form.append("days", "jueves");
  const original = Array.from(form.entries());
  let attempts = 0;
  async function obsolete(): Promise<never> {
    attempts++;
    throw new UnrecognizedActionError("obsolete action ID");
  }

  const state = await submitWithRecovery(
    obsolete,
    { ok: true, id: "previous" },
    form,
  );
  assert.deepEqual(state, { outdated: true });
  assert.deepEqual(Array.from(form.entries()), original);
  assert.equal(await submitWithRecovery(obsolete, state, form), state);
  assert.equal(attempts, 1);
});

test("validation and manual correction keep the same action arguments and result", async () => {
  const form = new FormData();
  form.set("nonce", "same-attempt");
  const invalid = { message: "Elegí al menos un día." };
  const previous = await submitWithRecovery(async () => invalid, {}, form);
  assert.equal(previous, invalid);
  form.append("days", "lunes");
  const saved = { ok: true, id: "saved", message: "Publicación guardada." };
  const result = await submitWithRecovery(
    async (state, payload) => {
      assert.equal(state, invalid);
      assert.equal(payload, form);
      assert.equal(payload.get("nonce"), "same-attempt");
      return saved;
    },
    previous,
    form,
  );
  assert.equal(result, saved);
});

test("redirects and unrelated failures still reach Next", async () => {
  await assert.rejects(
    submitWithRecovery(async () => redirect("/cuenta"), {}, new FormData()),
    /NEXT_REDIRECT/,
  );
  const unrelated = new Error("Server Action was not found on the server.");
  unrelated.name = "UnrecognizedActionError";
  await assert.rejects(
    submitWithRecovery(
      async () => {
        throw unrelated;
      },
      {},
      new FormData(),
    ),
    (error) => error === unrelated,
  );
});
