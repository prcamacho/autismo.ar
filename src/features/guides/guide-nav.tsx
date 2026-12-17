import Link from "next/link";
import {
  ArrowRight,
  ChevronRight,
  Compass,
  GraduationCap,
  FileCheck2,
  CalendarDays,
  MessagesSquare,
} from "lucide-react";
import { guides } from "./guides";
import { guidePath, guideTopics, type GuideSlug } from "./topics";
import styles from "./guides.module.css";

const icons = {
  "primeros-pasos": Compass,
  escuela: GraduationCap,
  cud: FileCheck2,
  profesionales: CalendarDays,
  comunicacion: MessagesSquare,
};

export function GuideIcon({ slug }: { slug: GuideSlug }) {
  const Icon = icons[slug];
  return (
    <span className={styles.icon} data-topic={slug}>
      <Icon size={23} aria-hidden="true" />
    </span>
  );
}

export function GuideNav({
  current,
  expanded = false,
}: {
  current?: GuideSlug;
  expanded?: boolean;
}) {
  return (
    <nav
      aria-label="Guías prácticas"
      className={styles.nav}
      data-format={expanded ? "library" : current ? "sidebar" : "compact"}
    >
      {guides.map(({ slug, title, summary }) => (
        <Link
          key={slug}
          href={guidePath(slug)}
          aria-current={current === slug ? "page" : undefined}
          className={styles.item}
        >
          <GuideIcon slug={slug} />
          {expanded ? (
            <div>
              <h2>{title}</h2>
              <p>{summary}</p>
            </div>
          ) : (
            <span>{guideTopics[slug]}</span>
          )}
          <ChevronRight className={styles.arrow} size={18} aria-hidden="true" />
        </Link>
      ))}
    </nav>
  );
}

export function GuideShortcuts() {
  return (
    <section className={styles.shortcuts} aria-labelledby="guias">
      <div className={styles.sectionTitle}>
        <h2 id="guias">Guías prácticas</h2>
        <Link href="/recursos" className="text-link">
          Ver todas <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <GuideNav />
    </section>
  );
}
