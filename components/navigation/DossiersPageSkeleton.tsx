import * as React from "react";
import { Box, Container, Skeleton, Stack } from "@mui/material";
import TopLoadingBar from "@/components/TopLoadingBar";
import SkeletonStatus from "./SkeletonStatus";

/** Lignes montrées pendant le chargement : un écran environ. */
const LIGNES = 10;

/**
 * Lignes de dossiers en attente, aux dimensions de DossierRow
 * (components/folderHomePage/DossierList) : titre, ligne de détails, statut.
 * Rendu par le chargement de la route et par la liste en attente de ses
 * données, à la place d'un rond de chargement qui ne faisait pas la hauteur
 * de la liste.
 */
export function DossierLignesSkeleton({ nombre = LIGNES }: { nombre?: number }) {
  return (
    <Stack spacing={0.5}>
      {Array.from({ length: nombre }, (_, index) => (
        <Stack key={index} direction="row" alignItems="center" spacing={1.5} sx={{ p: 1.25 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Skeleton height={20} sx={{ width: `${60 + ((index * 13) % 35)}%` }} />
            {/* 20,29 px : la ligne réelle mesure 62,29 px ; arrondie à 62, la
                liste du squelette remontait d'un pixel toutes les trois lignes. */}
            <Skeleton height={20.29} sx={{ mt: 0.25, width: `${30 + ((index * 7) % 20)}%` }} />
            {/* Sur téléphone, les détails (type, amendements, scrutins) passent
                sur deux lignes : 81,25 px par dossier au lieu de 62,29. */}
            <Skeleton height={18.96} sx={{ display: { sm: "none" }, width: "35%" }} />
          </Box>
          <Skeleton variant="rounded" width={72} height={24} sx={{ borderRadius: 999, flexShrink: 0 }} />
        </Stack>
      ))}
    </Stack>
  );
}

export default function DossiersLoading() {
  return (
    <SkeletonStatus label="Chargement des dossiers">
      <TopLoadingBar />
      {/* Même conteneur et mêmes colonnes que app/dossiers/page.tsx. */}
      <Container sx={{ pt: 3, display: "flex", flexDirection: { xs: "column", md: "row" }, gap: 5 }}>
        <Stack spacing={3} useFlexGap flex={2} maxWidth={300}>
          {/* Carte « Filtrer » (components/FilterContainer) et ses cinq champs. */}
          <Box sx={{ bgcolor: "grey.100", borderRadius: "16px", px: 2, pt: 1.5, pb: 3 }}>
            <Skeleton width={60} height={24} sx={{ mb: 2 }} />
            <Stack spacing={2}>
              {[0, 1, 2, 3, 4].map((index) => (
                <Skeleton key={index} variant="rounded" height={40} sx={{ bgcolor: "white" }} />
              ))}
            </Stack>
          </Box>
        </Stack>
        <Stack spacing={3} flex={5} sx={{ minWidth: 0 }}>
          <Box>
            {/* « Tous les dossiers » */}
            <Skeleton width={170} height={32} sx={{ mb: 2 }} />
            <Skeleton variant="rounded" height={40} sx={{ borderRadius: 999, mb: 2 }} />
            {/* Pastilles des familles, aux largeurs des vraies : elles passent à
                la ligne aux mêmes endroits (trois lignes sur téléphone). */}
            <Stack direction="row" flexWrap="wrap" useFlexGap gap={1} sx={{ mb: 2 }}>
              {[77, 110, 248, 105].map((largeur) => (
                <Skeleton key={largeur} variant="rounded" width={largeur} height={40} sx={{ borderRadius: 999 }} />
              ))}
            </Stack>
            {/* Bandeau des travaux de contrôle les plus actifs
                (components/folderHomePage/ControleTravaux) : cartes de hauteur fixe. */}
            <Box
              sx={{
                mb: 2.5,
                display: "grid",
                gap: 1.25,
                gridTemplateColumns: { xs: "none", md: "repeat(3, minmax(0, 1fr))" },
                gridAutoFlow: { xs: "column", md: "row" },
                gridAutoColumns: { xs: "82%", md: "auto" },
                overflowX: { xs: "hidden", md: "visible" },
                pb: { xs: 0.5, md: 0 },
              }}
            >
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} variant="rounded" height={181.54} sx={{ borderRadius: "12px" }} />
              ))}
            </Box>
            <DossierLignesSkeleton />
          </Box>
        </Stack>
      </Container>
    </SkeletonStatus>
  );
}
