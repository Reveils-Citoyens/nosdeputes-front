"use client";

import { DeputesSkeletonColonnes } from "@/components/navigation/DeputesPageSkeleton";

/**
 * Attente des données dans la page (Suspense de app/deputes/page.tsx) : les
 * mêmes colonnes que le chargement de la route, pour enchaîner sans saut.
 */
export default function DeputesSkeleton() {
  return <DeputesSkeletonColonnes />;
}
