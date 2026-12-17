"use client";

import Link from "next/link";
import {
  unstable_isUnrecognizedActionError,
  usePathname,
} from "next/navigation";
import { ActionRecovery } from "@/components/action-recovery";
import styles from "../exchanges.module.css";

export function ExchangeLoading() {
  return (
    <div className={`container ${styles.loading}`} role="status">
      <p>Cargando búsquedas y contacto…</p>
    </div>
  );
}
export function ExchangeError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const pathname = usePathname();
  if (unstable_isUnrecognizedActionError(error))
    return (
      <div className="container section-small">
        <div className={styles.card}>
          <h1>Esta página quedó desactualizada</h1>
          <ActionRecovery
            listing={pathname.startsWith("/busquedas/")}
            formVisible={false}
          />
        </div>
      </div>
    );
  return (
    <div className="container section-small">
      <div className={styles.card}>
        <h1>No pudimos completar esta pantalla.</h1>
        <p>
          Volvé a intentar. Si estabas guardando información, comprobá su estado
          antes de repetir el envío.
        </p>
        <div className={styles.actions}>
          <button type="button" className="button" onClick={retry}>
            Reintentar
          </button>
          <Link href="/busquedas" className="text-link">
            Volver a las publicaciones →
          </Link>
        </div>
      </div>
    </div>
  );
}
