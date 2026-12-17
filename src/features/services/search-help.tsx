import Link from "next/link";
import { ArrowRight, BookOpen, MapPin } from "lucide-react";
import { guideForCategory, guidePath, guideTopics } from "../guides/topics";
import styles from "./search-form.module.css";

export function SearchHelp({
  title,
  description,
  category,
  broaderHref,
  provinceLabel,
  listingsHref,
  contributionHref,
}: {
  title: string;
  description: string;
  category: string;
  broaderHref?: string;
  provinceLabel?: string;
  listingsHref?: string;
  contributionHref?: string;
}) {
  const slug = guideForCategory(category);
  return (
    <section className={styles.help} aria-labelledby="sin-resultados">
      <div>
        <h2 id="sin-resultados">{title}</h2>
        <p>{description}</p>
        <div className={styles.suggestions}>
          {broaderHref && (
            <Link href={broaderHref + "#resultados"} className="text-link">
              <MapPin size={17} aria-hidden="true" />
              {provinceLabel
                ? `Ampliar la búsqueda a ${provinceLabel}`
                : "Buscar en todo el país"}
            </Link>
          )}
          {listingsHref && (
            <Link href={listingsHref} className="text-link">
              Ver avisos de profesionales{" "}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          )}
          {contributionHref && (
            <Link href={contributionHref} className="text-link">
              Sumar un recurso
            </Link>
          )}
        </div>
      </div>
      <Link
        className={styles.recommendation}
        href={slug ? guidePath(slug) : "/recursos"}
      >
        <BookOpen size={23} aria-hidden="true" />
        <span>
          {slug ? "Guía práctica" : "Biblioteca"}
          <strong>
            {slug ? guideTopics[slug] : "Ver las guías prácticas"}
          </strong>
        </span>
        <ArrowRight size={19} aria-hidden="true" />
      </Link>
    </section>
  );
}
