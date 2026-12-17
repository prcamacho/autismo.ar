import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronRight,
  LockKeyhole,
  MessageCircleMore,
  ShieldCheck,
} from "lucide-react";
import { PageIntro } from "@/components/page-intro";
import { PROVINCES, type ProvinceId } from "@/lib/geography";
import { whatsappHref } from "@/features/whatsapp/href";
import {
  invitationWindowMinutes,
  signInHref,
} from "@/features/whatsapp/invitations";
import { getInvitationAccess, groupCodes } from "@/features/whatsapp/server";
import styles from "./groups.module.css";

export const metadata: Metadata = {
  title: "Grupos de WhatsApp por provincia",
  description:
    "Encontrá el grupo de tu provincia o de CABA para compartir experiencias y recursos sobre autismo. El acceso requiere un correo verificado.",
};

function provinceLabel(id: ProvinceId, name: string) {
  if (id === "buenos-aires") return "Buenos Aires (provincia)";
  if (id === "ciudad-autonoma-de-buenos-aires")
    return "Ciudad Autónoma de Buenos Aires (CABA)";
  return name;
}

export default async function GroupsPage({
  searchParams,
}: {
  searchParams: Promise<{
    province?: string | string[];
    aviso?: string | string[];
  }>;
}) {
  const { province, aviso } = await searchParams;
  const access = await getInvitationAccess();
  const verified = access.state === "verified";
  const guest = access.state === "guest";
  const available = new Set(groupCodes().keys());
  const selected = PROVINCES.find(({ id }) => id === province);
  const groups = selected
    ? [selected, ...PROVINCES.filter(({ id }) => id !== selected.id)]
    : PROVINCES;

  return (
    <>
      <PageIntro
        eyebrow="Grupos de WhatsApp"
        title="Grupos de WhatsApp por provincia"
        description={
          guest && available.size > 0
            ? "Elegí tu provincia o CABA e iniciá sesión con el código que recibís por correo. Al volver, vas a poder abrir la invitación."
            : "Elegí tu provincia o CABA para compartir experiencias y conocer recursos de tu zona."
        }
      />
      <div className={`container section-small ${styles.body}`}>
        <div className={styles.privacy} id="privacidad">
          <ShieldCheck size={24} aria-hidden="true" />
          <p>
            <strong>Antes de unirte</strong> · En WhatsApp, otros integrantes
            podrían ver tu número y datos de tu perfil. Evitá compartir
            información médica, domicilios o datos que identifiquen a menores.
          </p>
        </div>
        {access.state === "unavailable" ? (
          <p className={styles.notice} role="alert">
            No pudimos comprobar el acceso a tu cuenta.{" "}
            <a href={whatsappHref(selected?.id)}>Volver a intentar</a>
          </p>
        ) : access.state === "unverified" ? (
          <p className={styles.notice}>
            Para abrir una invitación necesitás verificar tu correo.{" "}
            <Link href="/cuenta">Ir a mi cuenta</Link>
          </p>
        ) : available.size === 0 ? (
          <p className={styles.notice}>
            Por el momento no hay invitaciones disponibles.
          </p>
        ) : null}
        <ul className={styles.groups} aria-label="Grupos por jurisdicción">
          {groups.map(({ id, name }) => {
            const active = selected?.id === id;
            const label = provinceLabel(id, name);
            const canOpen = verified && available.has(id);
            const canSignIn = guest && available.has(id);
            const Icon = canOpen ? ArrowUpRight : ChevronRight;
            const content = (
              <>
                <span className={styles.icon}>
                  <MessageCircleMore size={23} aria-hidden="true" />
                </span>
                <span className={styles.text}>
                  <strong>{label}</strong>
                  <span className={styles.action}>
                    {canSignIn ? (
                      <>
                        <LockKeyhole size={14} aria-hidden="true" /> Iniciar
                        sesión
                      </>
                    ) : canOpen ? (
                      "Unirme al grupo"
                    ) : (
                      "Invitación no disponible"
                    )}
                  </span>
                </span>
                {(canSignIn || canOpen) && (
                  <Icon size={19} aria-hidden="true" />
                )}
              </>
            );
            return (
              <li
                key={id}
                id={id}
                data-selected={active || undefined}
                className={styles.group}
              >
                {canSignIn ? (
                  <Link
                    href={signInHref(id)}
                    prefetch={false}
                    className={styles.item}
                  >
                    {content}
                  </Link>
                ) : canOpen ? (
                  <form action="/api/whatsapp" method="post">
                    <button
                      className={styles.item}
                      type="submit"
                      name="province"
                      value={id}
                      aria-describedby="privacidad"
                    >
                      {content}
                    </button>
                  </form>
                ) : (
                  <div className={styles.item}>{content}</div>
                )}
                {active && verified && aviso === "limite" && (
                  <p role="alert" className={styles.notice}>
                    Abriste varias invitaciones. Volvé a intentar en{" "}
                    {invitationWindowMinutes} minutos.
                  </p>
                )}
                {active && verified && aviso === "enlace" && (
                  <p role="alert" className={styles.notice}>
                    No se pudo abrir la invitación. Volvé a intentar más tarde.
                  </p>
                )}
                {active && verified && aviso === "cuenta" && (
                  <p role="alert" className={styles.notice}>
                    No se pudo comprobar la sesión. Volvé a intentar.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
