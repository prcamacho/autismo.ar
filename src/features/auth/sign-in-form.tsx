"use client";

import { useEffect, useRef, useState } from "react";
import { ActionForm } from "@/components/action-form";
import { requestCode, verifyCode } from "./actions";
import styles from "@/components/ui.module.css";

export function SignInForm({ destination }: { destination: string }) {
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"initial" | "sent" | "manual" | "retry">(
    "initial",
  );
  const address = useRef<HTMLInputElement>(null);
  const token = useRef<HTMLInputElement>(null);
  const verifying = step === "sent" || step === "manual";
  useEffect(() => {
    if (step === "initial") return;
    if (step === "retry" || !address.current?.value) address.current?.focus();
    else token.current?.focus();
  }, [step]);

  return (
    <ActionForm
      key={step}
      action={verifying ? verifyCode : requestCode}
      onSuccess={verifying ? undefined : () => setStep("sent")}
      label={verifying ? "Ingresar a mi cuenta" : "Recibir un código"}
      secondary={
        <button
          type="button"
          className="button button-secondary"
          onClick={() => setStep(verifying ? "retry" : "manual")}
        >
          {verifying
            ? "Cambiar correo o pedir otro código"
            : "Ya tengo el código"}
        </button>
      }
    >
      <input type="hidden" name="volver" value={destination} />
      <div className="form-field">
        <label htmlFor="email">Tu correo electrónico</label>
        <input
          ref={address}
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          maxLength={254}
          required
          readOnly={step === "sent"}
          aria-describedby="email-help"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <p id="email-help" className={styles.meta}>
          {step === "sent"
            ? "Revisá tu correo e ingresá el código. También puede estar en spam."
            : "Tu correo no se muestra en tus publicaciones."}
        </p>
      </div>
      {verifying ? (
        <div className="form-field">
          <label htmlFor="token">Código del correo</label>
          <input
            ref={token}
            id="token"
            name="token"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6,10}"
            minLength={6}
            maxLength={10}
            required
            aria-describedby="email-help"
          />
        </div>
      ) : (
        <div className={styles.hidden} aria-hidden="true">
          <label htmlFor="website">Dejá este campo vacío</label>
          <input name="website" id="website" tabIndex={-1} autoComplete="off" />
        </div>
      )}
    </ActionForm>
  );
}
