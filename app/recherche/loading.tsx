"use client";

import { useSearchParams } from "next/navigation";
import SearchPageSkeleton from "@/components/navigation/SearchPageSkeleton";

/** Chargement de /recherche : la requête est connue (dans l'adresse), on l'affiche déjà. */
export default function Loading() {
  const query = useSearchParams().get("q")?.trim() ?? "";
  return <SearchPageSkeleton query={query} />;
}
