import type { Metadata } from "next";
import { PageIntro } from "@/components/page-intro";
import { GuideNav } from "@/features/guides/guide-nav";
import { publicMetadata } from "@/lib/indexing";
import styles from "@/features/guides/guides.module.css";

export const metadata: Metadata = {
  ...publicMetadata("/recursos"),
  title: "Guías prácticas sobre autismo en Argentina",
  description:
    "Primeros pasos, inclusión escolar, Certificado Único de Discapacidad, turnos y comunicación cotidiana. Guías con fuentes oficiales para consultar sin cuenta.",
};

export default function ResourcesPage() {
  return (
    <>
      <PageIntro
        eyebrow="Biblioteca"
        title="Guías prácticas"
        description="Elegí un tema. En cada guía vas a encontrar pasos concretos, un ejemplo y enlaces a las fuentes oficiales. Podés leerlas sin crear una cuenta."
      />
      <div className={`container section-small ${styles.library}`}>
        <GuideNav expanded />
        <p className={styles.note}>
          La información general puede cambiar según la provincia y la situación
          de cada persona. Confirmá los requisitos actuales con el organismo
          correspondiente.
        </p>
      </div>
    </>
  );
}
