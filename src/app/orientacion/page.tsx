import type { Metadata } from "next";
import { publicMetadata } from "@/lib/indexing";
import Link from "next/link";
import { PageIntro } from "@/components/page-intro";
import { OrientationExplorer } from "@/features/orientation/orientation-explorer";
import { GuideShortcuts } from "@/features/guides/guide-nav";
export const metadata: Metadata = {
  ...publicMetadata("/orientacion"),
  title: "Por dónde empezar",
  description:
    "Buscá fichas del directorio según tu necesidad y ubicación: atención, educación, trámites, traslados y comunidad.",
};
export default function OrientationPage() {
  return (
    <>
      <PageIntro
        eyebrow="Por dónde empezar"
        title="¿Por dónde empiezo?"
        description="Leé una guía o buscá servicios y redes de apoyo por zona. Para consultar esta información no necesitás una cuenta."
      />
      <div className="container">
        <GuideShortcuts />
      </div>
      <section
        className="container section-small"
        aria-label="Recursos por zona"
      >
        <OrientationExplorer />
        <div className="notice">
          <p>
            Si conocés un recurso que todavía no figura, podés{" "}
            <Link href="/aportar" className="text-link">
              aportar información
            </Link>{" "}
            con una fuente consultable.
          </p>
        </div>
      </section>
    </>
  );
}
