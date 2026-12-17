import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { AccountLink } from "@/features/auth/account-link";
import { getPlaces } from "@/features/locations/catalog";
import {
  getExchangeContext,
  getListing,
} from "@/features/exchanges/repository";
import {
  EmptyPanel,
  ExchangeNotice,
  ExchangePage,
  Status,
  privateMetadata,
} from "@/features/exchanges/components/shared";
import { ListingForm } from "@/features/exchanges/components/listing-form";
import { ListingStateForm } from "@/features/exchanges/components/management-forms";
import { listingActions } from "@/features/exchanges/listing-management";
import styles from "@/features/exchanges/exchanges.module.css";
import { getServiceCatalog } from "@/features/services/repository";

export const metadata: Metadata = {
  ...privateMetadata,
  title: "Administrar publicación",
};
export default async function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [context, result, catalog] = await Promise.all([
    getExchangeContext(),
    getListing(id),
    getServiceCatalog(),
  ]);
  const listing = result.data;
  const actions = listing ? listingActions(listing.status) : [];
  return (
    <ExchangePage
      title="Administrar publicación."
      description="Revisá el estado del aviso y actualizá los datos que hayan cambiado."
    >
      <div className={styles.narrow}>
        <div className={styles.stack}>
          <ExchangeNotice status={result.status} />
          <ExchangeNotice status={catalog.status} />
          {listing?.owner ? (
            <>
              <div className={styles.card}>
                <Status value={listing.status} />
                {listing.review_note && (
                  <p className={styles.prose}>{listing.review_note}</p>
                )}
                <Link href={`/busquedas/${id}`} className="text-link">
                  Ver publicación →
                </Link>
              </div>
              <div className={styles.card}>
                <ListingForm
                  key={listing.id}
                  kind={listing.kind}
                  listing={listing}
                  services={catalog.data}
                  nonce={randomUUID()}
                  initialPlaces={getPlaces(listing.data.locationIds)}
                  disabled={
                    context.status !== "ready" ||
                    catalog.status !== "ready" ||
                    !context.account
                  }
                />
              </div>
              <div className={styles.card}>
                <h2>{actions.length ? "Vigencia" : "Retirar el aviso"}</h2>
                {actions.length ? (
                  <p className={styles.meta}>
                    {listing.kind === "request"
                      ? "Renová tu búsqueda si todavía necesitás apoyo. Si ya lo encontraste, podés cerrarla."
                      : "Renovar confirma que tus datos siguen vigentes. Cerrá el aviso cuando ya no ofrezcas disponibilidad."}
                  </p>
                ) : (
                  <p className={styles.meta}>
                    {listing.status === "closed"
                      ? "El aviso está cerrado. Podés eliminarlo de tus publicaciones."
                      : "El aviso todavía no está publicado. Si querés retirarlo, elegí «Eliminar esta publicación»."}
                  </p>
                )}
                {actions.map((state) => (
                  <ListingStateForm
                    key={state}
                    id={id}
                    state={state}
                    isRequest={listing.kind === "request"}
                  />
                ))}
                <details className={styles.disclosure}>
                  <summary>Eliminar esta publicación</summary>
                  <ListingStateForm id={id} state="delete" />
                </details>
              </div>
            </>
          ) : (
            result.status === "ready" && (
              <EmptyPanel title="No podés editar esta publicación">
                <p>Ingresá con la cuenta que la creó.</p>
                <AccountLink className="text-link">
                  Ir a mi cuenta →
                </AccountLink>
              </EmptyPanel>
            )
          )}
        </div>
      </div>
    </ExchangePage>
  );
}
