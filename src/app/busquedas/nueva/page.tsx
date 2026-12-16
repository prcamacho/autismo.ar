import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import {
  getExchangeContext,
  getOwnProfile,
} from "@/features/exchanges/repository";
import {
  ExchangeNotice,
  ExchangePage,
  privateMetadata,
} from "@/features/exchanges/components/shared";
import { ParticipationNotice } from "@/features/exchanges/components/participation-notice";
import { ListingForm } from "@/features/exchanges/components/listing-form";
import { ProfileForm } from "@/features/exchanges/components/profile-form";
import { getProvinceName } from "@/lib/geography";
import { offerStepHref } from "@/features/services/search-href";
import styles from "@/features/exchanges/exchanges.module.css";
import {
  getServiceCatalog,
  getCatalogRequests,
} from "@/features/services/repository";
import { getPlaces } from "@/features/locations/catalog";
import { listingSchema, uuidSchema } from "@/features/exchanges/validation";
import type { ListingData } from "@/features/exchanges/model";

export const metadata: Metadata = {
  ...privateMetadata,
  title: "Nueva publicación",
};
export default async function NewListingPage({
  searchParams,
}: {
  searchParams: Promise<{
    tipo?: string;
    solicitud?: string;
    service?: string;
    province?: string;
    place?: string;
  }>;
}) {
  const params = await searchParams;
  const kind = params.tipo === "offer" ? "offer" : "request";
  const [context, profile, catalog] = await Promise.all([
    getExchangeContext(),
    kind === "offer" ? getOwnProfile() : Promise.resolve(null),
    getServiceCatalog(),
  ]);
  const draft: Partial<ListingData> = {};
  const province =
    typeof params.province === "string" && getProvinceName(params.province)
      ? params.province
      : undefined;
  if (province && typeof params.place === "string" && !params.solicitud) {
    try {
      const place = getPlaces([params.place])[0];
      if (place?.province === province) draft.locationIds = [place.id];
    } catch {
      // An obsolete link must not silently select a different locality.
    }
  }
  if (params.service && catalog.data.some((s) => s.id === params.service))
    draft.service = params.service;
  if (params.solicitud && uuidSchema.safeParse(params.solicitud).success) {
    const requests = await getCatalogRequests({ id: params.solicitud });
    const request = requests.data[0];
    if (
      request?.status === "accepted" &&
      request.service_id &&
      request.draft &&
      request.draft.kind === kind
    ) {
      for (const [key, schema] of Object.entries(listingSchema.shape)) {
        const parsed = schema.safeParse(request.draft[key]);
        if (parsed.success) Object.assign(draft, { [key]: parsed.data });
      }
      draft.service = request.service_id;
      draft.role = catalog.data.find((s) => s.id === request.service_id)?.name;
    }
  }
  let initialPlaces: ReturnType<typeof getPlaces> = [];
  try {
    initialPlaces = getPlaces(draft.locationIds ?? []);
  } catch {
    draft.locationIds = [];
  }
  const canOffer =
    kind !== "offer" ||
    Boolean(profile?.data?.is_public && profile.data?.status === "approved");
  const preview = context.status === "unconfigured";
  const needsProfile =
    context.account && !canOffer && profile?.status === "ready";
  return (
    <ExchangePage
      navAfter
      title={
        kind === "offer"
          ? "Compartí tu disponibilidad."
          : "Publicá qué apoyo necesitás."
      }
      description={
        kind === "offer"
          ? "Primero se revisa tu perfil público. Después podés publicar en qué zonas y horarios ofrecés atención."
          : "Indicá el servicio, la zona y los horarios que necesitás. Vos decidís qué solicitudes de contacto aceptar."
      }
    >
      <div className={styles.narrow}>
        <div className={styles.stack}>
          <ParticipationNotice context={context} />
          <ExchangeNotice status={catalog.status} />
          {needsProfile &&
            (profile.data?.is_public && profile.data.status === "pending" ? (
              <div className={styles.notice} role="status">
                <strong>Tu perfil está en revisión</strong>
                <p>
                  Cuando se apruebe, volvé a esta página para publicar tu
                  disponibilidad.
                </p>
                <Link
                  href={offerStepHref("/busquedas/perfil", params)}
                  className="text-link"
                >
                  Ver mi perfil profesional →
                </Link>
              </div>
            ) : (
              <div className={styles.card}>
                {profile.data?.review_note && (
                  <p className={styles.notice}>
                    Motivo de la revisión · {profile.data.review_note}
                  </p>
                )}
                <ProfileForm
                  key={context.viewer?.id}
                  profile={profile.data}
                  disabled={false}
                  photosAvailable={context.photosAvailable}
                  forOffer
                />
              </div>
            ))}
          {profile?.status === "unavailable" && context.status === "ready" && (
            <ExchangeNotice status={profile.status} />
          )}
          {(preview ||
            (context.account && canOffer && catalog.status === "ready")) && (
            <div className={styles.card}>
              <ListingForm
                key={`${kind}:${context.viewer?.id ?? "preview"}:${params.solicitud ?? ""}:${params.service ?? ""}:${province ?? ""}:${params.place ?? ""}`}
                kind={kind}
                services={catalog.data}
                draft={draft}
                initialPlaces={initialPlaces}
                initialProvince={province}
                nonce={randomUUID()}
                disabled={preview}
              />
            </div>
          )}
        </div>
      </div>
    </ExchangePage>
  );
}
