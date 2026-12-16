import type { ConversationSummary } from "@/features/exchanges/db-contract";
import styles from "@/features/exchanges/exchanges.module.css";

export function ConversationStatus({
  conversation,
}: {
  conversation: ConversationSummary;
}) {
  // A block applies to both directions and takes precedence over a prior response.
  const state = conversation.blocked ? "blocked" : conversation.status;
  const labels = {
    pending: conversation.is_sender
      ? "Pendiente de respuesta"
      : "Pendiente de tu respuesta",
    accepted: "Solicitud aceptada",
    rejected: "Solicitud rechazada",
    blocked: "Contacto bloqueado",
  };
  return (
    <span className={styles.tag} data-status={state}>
      {labels[state]}
    </span>
  );
}
