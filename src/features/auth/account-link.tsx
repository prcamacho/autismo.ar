"use client";

import { Suspense, useContext, type ComponentProps } from "react";
import { SelectionContext } from "@/features/services/search-selection";
import { selectedSearch } from "@/features/services/search-href";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { returnPath } from "./return-path";

type Props = Omit<ComponentProps<typeof Link>, "href">;

function WithDestination(props: Props) {
  const pathname = usePathname();
  const params = useSearchParams();
  const selection = useContext(SelectionContext);
  const query =
    selection && (pathname === "/busquedas" || pathname === "/directorio")
      ? selectedSearch(params.toString(), selection)
      : params.toString();
  const volver = returnPath(`${pathname}?${query}`);
  return (
    <Link
      {...props}
      href={
        volver === "/cuenta"
          ? "/cuenta"
          : { pathname: "/cuenta", query: { volver } }
      }
    />
  );
}

export function AccountLink(props: Props) {
  return (
    <Suspense fallback={<Link {...props} href="/cuenta" />}>
      <WithDestination {...props} />
    </Suspense>
  );
}
