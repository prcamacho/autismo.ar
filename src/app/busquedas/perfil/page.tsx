import type { Metadata } from "next";
import Link from "next/link";
import { offerStepHref } from "@/features/services/search-href";
import {
  getExchangeContext,
  getOwnProfile,
} from "@/features/exchanges/repository";
import {
  ExchangeNotice,
  ExchangePage,
  Status,
  privateMetadata,
} from "@/features/exchanges/components/shared";
import { ParticipationNotice } from "@/features/exchanges/components/participation-notice";
import { ProfileForm } from "@/features/exchanges/components/profile-form";
import styles from "@/features/exchanges/exchanges.module.css";

export const metadata: Metadata = {
  ...privateMetadata,
  title: "Mi perfil profesional",
};
export default async function OwnProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [context, profile, params] = await Promise.all([
    getExchangeContext(),
    getOwnProfile(),
    searchParams,
  ]);
  return (
    <ExchangePage
      navAfter
      title="Tu perfil profesional."
      description="Presentá tu formación y experiencia una sola vez. Después elegís la disponibilidad y las zonas de cada publicación."
      current="/busquedas/perfil"
    >
      <div className={styles.narrow}>
        <div className={styles.stack}>
          <ParticipationNotice context={context} />
          {profile.status === "unavailable" && context.status === "ready" && (
            <ExchangeNotice status={profile.status} />
          )}
          {profile.data && (
            <div className={styles.card}>
              <Status value={profile.data.status} />
              {profile.data.review_note && (
                <p className={styles.prose}>{profile.data.review_note}</p>
              )}
              <p className={styles.meta}>
                {profile.data.is_public && profile.data.status === "approved"
                  ? "Tu perfil ya es público. Podés publicar tu disponibilidad."
                  : profile.data.is_public
                    ? "Elegiste un perfil público cuando se apruebe."
                    : "Tu perfil no es público."}
              </p>
              {profile.data.status === "approved" && profile.data.is_public && (
                <div className={styles.actions}>
                  <Link
                    href={offerStepHref("/busquedas/nueva", params)}
                    className="button"
                  >
                    Publicar disponibilidad
                  </Link>
                  <Link
                    href={`/profesionales/${profile.data.id}`}
                    className="text-link"
                  >
                    Ver mi perfil público →
                  </Link>
                </div>
              )}
            </div>
          )}
          {(context.account || context.status === "unconfigured") &&
            profile.status !== "unavailable" && (
              <div className={styles.card}>
                <ProfileForm
                  key={context.viewer?.id ?? "preview"}
                  profile={profile.data}
                  disabled={!context.account}
                  photosAvailable={context.photosAvailable}
                />
              </div>
            )}
        </div>
      </div>
    </ExchangePage>
  );
}
