"use client";

import * as React from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { ActeurCardWithData } from "@/components/folders/ActeurCard/ActeurCard";
import type { ReturnedActeur } from "@/data/getActeur";

export type GroupeFonction = { cle: string; intitule: string; acteurUids: string[] };

/**
 * Composition d'une commission d'enquête ou d'une mission d'information : une
 * rubrique par fonction (présidence, rapporteurs…), avec la même carte que les
 * rapporteurs des dossiers (photo, nom, groupe politique), puis les membres.
 * Composant client : la carte contient un gestionnaire de clic.
 */
export default function Composition({
  groupes,
  membres,
  acteurs,
}: {
  groupes: GroupeFonction[];
  /** Simples membres, sans fonction. */
  membres: string[];
  acteurs: Record<string, ReturnedActeur>;
}) {
  const carte = (uid: string) => <ActeurCardWithData key={uid} acteur={acteurs[uid] ?? null} link="name" />;
  return (
    // Remontée contre le titre de la carte : CardLayout laisse 32 px entre
    // l'en-tête et le contenu, trop pour une liste qui commence par un intertitre.
    <Stack spacing={2} sx={{ mt: -1.5 }}>
      {groupes.map((g) => (
        <Box key={g.cle}>
          <Typography variant="body2" fontWeight="light" color="grey.600" sx={{ mb: 0.5 }}>
            {g.intitule}
          </Typography>
          {g.acteurUids.map(carte)}
        </Box>
      ))}
      {membres.length > 0 ? (
        // Une rubrique comme les autres, toujours visible.
        <Box>
          <Typography variant="body2" fontWeight="light" color="grey.600" sx={{ mb: 0.5 }}>
            Membre{membres.length > 1 ? "s" : ""} ({membres.length})
          </Typography>
          {membres.map(carte)}
        </Box>
      ) : null}
    </Stack>
  );
}
