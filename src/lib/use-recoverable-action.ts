"use client";

import { unstable_isUnrecognizedActionError } from "next/navigation";
import { useActionState } from "react";
import type { ActionResult } from "./result";

type FormAction = (
  previous: ActionResult,
  form: FormData,
) => Promise<ActionResult>;
type FormResult = ActionResult & { outdated?: true };

export async function submitWithRecovery(
  action: FormAction,
  previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  // A second submit may have been queued before the first response arrived.
  if (previous.outdated) return previous;
  try {
    return await action(previous, form);
  } catch (error) {
    // Leave redirects and other errors to Next. Never retain the payload or
    // expose the action ID in feedback, and never replay a write.
    if (!unstable_isUnrecognizedActionError(error)) throw error;
    return { outdated: true };
  }
}

export function useRecoverableAction(action: FormAction) {
  // Keep the native Server Action for pre-hydration submissions. Only the
  // hydrated onSubmit handler can catch a deployment mismatch in the browser.
  const [nativeState, formAction, nativePending] = useActionState(action, {});
  const [result, dispatch, pending] = useActionState<
    FormResult | null,
    FormData
  >(
    (previous, form) =>
      submitWithRecovery(action, previous ?? nativeState, form),
    null,
  );
  const state: FormResult = result ?? nativeState;
  return { state, formAction, dispatch, pending: pending || nativePending };
}
