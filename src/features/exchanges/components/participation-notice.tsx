import type { getExchangeContext } from "../repository";
import { ExchangeNotice, SignInNotice } from "./shared";
import { EnrollmentForm } from "./profile-form";
import styles from "../exchanges.module.css";

export function DeletionPending() {
  return (
    <div role="status" className={styles.notice}>
      <strong>Eliminación de cuenta solicitada</strong>
      <p>
        Retiramos tus avisos. La eliminación de tu cuenta y del resto de tus
        contenidos sigue pendiente. No hace falta volver a solicitarla.
      </p>
    </div>
  );
}

export function ParticipationNotice({
  context,
}: {
  context: Awaited<ReturnType<typeof getExchangeContext>>;
}) {
  if (context.status !== "ready")
    return <ExchangeNotice status={context.status} />;
  if (!context.viewer) return <SignInNotice />;
  if (context.deletionPending) return <DeletionPending />;
  if (!context.account)
    return (
      <div className={styles.card}>
        <EnrollmentForm
          notificationsAvailable={context.notificationsAvailable}
        />
      </div>
    );
  return null;
}
