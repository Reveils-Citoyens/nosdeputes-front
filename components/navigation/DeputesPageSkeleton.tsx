import * as React from "react";
import { Box, Container, Skeleton, Stack } from "@mui/material";
import TopLoadingBar from "@/components/TopLoadingBar";
import SkeletonStatus from "./SkeletonStatus";

/** Nombre de lignes de la liste par groupe (12 groupes et les membres du Gouvernement). */
const LIGNES_GROUPES = 13;

/** Carte grise de la barre latérale (FilterContainer, carte « Groupes politiques »). */
const carte = { bgcolor: "grey.100", borderRadius: "16px", px: 2, pt: 1.5 } as const;

/**
 * Les deux colonnes de /deputes, aux dimensions de la page : barre latérale
 * (filtre, carte des groupes) et liste repliée par groupe. Rendu par le
 * chargement de la route et par l'attente des données dans la page : les deux
 * étapes, et la page elle-même, ont la même géométrie.
 */
export function DeputesSkeletonColonnes() {
  return (
    <>
      {/* Barre latérale */}
      <Stack spacing={3} useFlexGap flex={2}>
        {/* « Filtrer », les menus département et groupe (components/FilterContainer). */}
        <Box sx={{ ...carte, pb: 3 }}>
          <Skeleton width={60} height={24} sx={{ mb: 2 }} />
          {/* Menus petits (40 px), comme ceux de /dossiers. */}
          <Stack spacing={2}>
            <Skeleton variant="rounded" height={40} sx={{ bgcolor: "white" }} />
            <Skeleton variant="rounded" height={40} sx={{ bgcolor: "white" }} />
          </Stack>
        </Box>
        {/* « Groupes politiques » (app/deputes/DeputesFilter). */}
        <Box sx={{ ...carte, pb: 2, display: "grid", gap: 1 }}>
          <Skeleton width="60%" height={24} />
          <Box sx={{ height: 43 }}>
            <Skeleton width="100%" height={21} />
            <Skeleton width="55%" height={21} />
          </Box>
          <Skeleton variant="rounded" height={36} sx={{ borderRadius: 2 }} />
          <Skeleton width="50%" height={24} sx={{ mt: 0.5 }} />
        </Box>
      </Stack>

      {/* Liste (app/deputes/DeputesView) */}
      <Stack spacing={3} flex={5} sx={{ minWidth: 0 }}>
        <Box>
          <Skeleton width={180} height={34} />
          {/* Sous-titre : une ligne sur ordinateur, deux sur téléphone. */}
          <Box sx={{ height: { xs: 48, sm: 24 } }}>
            <Skeleton width="70%" height={24} />
          </Box>
          {/* Barre de recherche et classement : même grille que
              components/filtres/FiltresListe (BarreFiltres), la pastille sous
              la recherche sur téléphone. */}
          <Box
            sx={{
              mt: 2,
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) auto" },
              gap: 1.25,
              alignItems: "center",
            }}
          >
            <Skeleton variant="rounded" height={40} sx={{ borderRadius: 999 }} />
            <Skeleton variant="rounded" width={173} height={40} sx={{ borderRadius: 999 }} />
          </Box>
          <Box sx={{ mt: 2 }}>
            {Array.from({ length: LIGNES_GROUPES }, (_, index) => (
              // Ligne repliée d'un groupe : 48 px, 72 sur téléphone où le nom
              // passe sur deux lignes.
              <Stack
                key={index}
                direction="row"
                alignItems="center"
                spacing={1.5}
                sx={{ height: { xs: 72, sm: 48 }, px: 1.5 }}
              >
                <Skeleton variant="circular" width={10} height={10} sx={{ flexShrink: 0 }} />
                <Skeleton height={22} sx={{ width: `${45 + ((index * 17) % 30)}%` }} />
                <Skeleton variant="circular" width={18} height={18} sx={{ ml: "auto !important", flexShrink: 0 }} />
              </Stack>
            ))}
          </Box>
        </Box>
      </Stack>
    </>
  );
}

export default function DeputesLoading() {
  return (
    <SkeletonStatus label="Chargement des députés">
      <TopLoadingBar />
      {/* Même conteneur que app/deputes/page.tsx. */}
      <Container sx={{ pt: 3, display: "flex", flexDirection: { xs: "column", md: "row" }, gap: 5 }}>
        <DeputesSkeletonColonnes />
      </Container>
    </SkeletonStatus>
  );
}
