import * as React from "react";
import { Skeleton } from "@mui/material";

/** Texte masqué par un bloc gris de sa taille pendant le chargement. */
export function Masque({
  actif,
  centre,
  children,
}: {
  actif?: boolean;
  /** Bloc centré sur ordinateur, comme le texte qu'il masque. */
  centre?: boolean;
  children: React.ReactNode;
}) {
  if (!actif) return <>{children}</>;
  return (
    <Skeleton
      variant="rounded"
      // alignSelf plutôt qu'une marge automatique : l'espacement d'une Stack
      // remet les marges de ses enfants à zéro.
      sx={{ borderRadius: 1, alignSelf: centre ? { md: "center" } : undefined }}
    >
      {children}
    </Skeleton>
  );
}
