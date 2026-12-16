import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { PuzzleMark } from "@/components/puzzle-mark";

export function EmptyState({
  title = "Acá hay lugar para el primer aporte",
  description = "Esta red está dando sus primeros pasos. La información que conocés puede ser útil para otra persona.",
  href = "/aportar",
  action = "Preparar un aporte",
  heading: Heading = "h2",
}: {
  title?: string;
  description?: string;
  href?: string;
  action?: string;
  heading?: "h1" | "h2";
}) {
  const Icon = href === "/" ? ArrowLeft : Plus;
  return (
    <div className="empty-state">
      <div className="empty-illustration">
        <PuzzleMark />
      </div>
      <span className="eyebrow">Lo construimos entre todos</span>
      <Heading>{title}</Heading>
      <p>{description}</p>
      <Link href={href} className="button">
        <Icon size={17} aria-hidden="true" />
        {action}
      </Link>
    </div>
  );
}
