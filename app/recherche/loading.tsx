import * as React from "react";
import SearchPageSkeleton from "@/components/navigation/SearchPageSkeleton";
import SqueletteAvecRequete from "./SqueletteAvecRequete";

/**
 * Chargement de /recherche : la requête est dans l'adresse, on l'affiche déjà.
 *
 * Sa lecture (useSearchParams) doit être dans une frontière Suspense : sans
 * elle, le build échoue au pré-rendu de /recherche (« useSearchParams()
 * should be wrapped in a suspense boundary »). En attendant, le même
 * squelette sans la requête, aux mêmes dimensions.
 */
export default function Loading() {
  return (
    <React.Suspense fallback={<SearchPageSkeleton />}>
      <SqueletteAvecRequete />
    </React.Suspense>
  );
}
