import * as React from "react";
import TopLoadingBar from "@/components/TopLoadingBar";
import ComprendreVue from "@/app/comprendre/ComprendreVue";
import SkeletonStatus from "./SkeletonStatus";

/**
 * Chargement de /comprendre : la page elle-même, textes masqués (cf.
 * ComprendreVue). Mêmes dimensions que le contenu, donc pas de saut.
 */
export default function ComprendreLoading() {
  return (
    <SkeletonStatus label="Chargement de Comprendre">
      <TopLoadingBar />
      <ComprendreVue chargement />
    </SkeletonStatus>
  );
}
