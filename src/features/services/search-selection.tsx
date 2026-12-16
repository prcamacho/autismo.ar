"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import Link from "next/link";
import type { Place } from "@/features/locations/model";
import {
  searchHref,
  type SearchDestination,
  type SearchQuery,
  type SearchSelection,
} from "./search-href";

export const SelectionContext = createContext<
  | (SearchSelection & {
      setService: (service: string) => void;
      setProvince: (province: string) => void;
      setPlace: (place: Place | null) => void;
      changed: Record<string, string>;
      updateFilter: (
        name: "tipo" | "modality" | "availability",
        value: string,
      ) => void;
    })
  | null
>(null);

export function useSearchSelection() {
  const selection = useContext(SelectionContext);
  if (!selection) throw new Error("Falta SearchSelectionProvider.");
  return selection;
}

export function SearchSelectionProvider({
  initialService = "",
  initialProvince = "",
  initialPlace = null,
  children,
}: {
  initialService?: string;
  initialProvince?: string;
  initialPlace?: Place | null;
  children: ReactNode;
}) {
  const [service, setService] = useState(initialService);
  const [province, setProvince] = useState(initialProvince);
  const [place, setPlace] = useState(initialPlace);
  const [changed, setChanged] = useState<Record<string, string>>({});
  return (
    <SelectionContext.Provider
      value={{
        service,
        setService,
        province,
        setProvince,
        place,
        setPlace,
        changed,
        updateFilter: (key, value) =>
          setChanged((previous) => ({ ...previous, [key]: value })),
      }}
    >
      {children}
    </SelectionContext.Provider>
  );
}

export function SearchLink({
  pathname,
  query,
  ...props
}: {
  pathname: SearchDestination;
  query?: SearchQuery;
  className?: string;
  "aria-current"?: "page";
  children: ReactNode;
}) {
  const selection = useSearchSelection();
  return (
    <Link
      {...props}
      href={searchHref(pathname, selection, query)}
      prefetch={false}
    />
  );
}
