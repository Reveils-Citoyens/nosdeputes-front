"use client";

import { useSearchParams } from "next/navigation";
import SearchPageSkeleton from "@/components/navigation/SearchPageSkeleton";

/** Squelette de /recherche avec la requête de l'adresse. */
export default function SqueletteAvecRequete() {
  const query = useSearchParams().get("q")?.trim() ?? "";
  return <SearchPageSkeleton query={query} />;
}
