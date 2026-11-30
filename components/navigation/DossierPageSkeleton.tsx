import * as React from "react";
import { Box, Paper, Skeleton, Stack } from "@mui/material";
import TopLoadingBar from "@/components/TopLoadingBar";
import ComprendreBanner from "@/components/folders/ComprendreBanner";
import SkeletonStatus from "./SkeletonStatus";
import { DossierPreviewSkeleton } from "./DossierTabSkeleton";

/**
 * Chargement d'une page dossier, à la géométrie de la page
 * (app/[legislature]/dossier/[id]/layout.tsx) :
 *  - en-tête (components/folders/HeroSection) : 272 px au moins, la carte
 *    blanche posée en bas sur ordinateur, fond sombre sur téléphone. Un titre
 *    d'une ou deux lignes y tient sans l'agrandir ; au-delà (rare), l'en-tête
 *    grandit, ce qu'aucun squelette ne peut prévoir ;
 *  - bandeau « Comprendre », le même composant ;
 *  - barre d'onglets de 42 px ;
 *  - aperçu : le squelette de l'onglet, qui prend ensuite le relais.
 */
export default function DossierLoading() {
  return (
    <SkeletonStatus label="Chargement du dossier législatif">
      <TopLoadingBar />

      <Box
        sx={{
          minHeight: "272px",
          display: "flex",
          alignItems: { xs: "flex-start", md: "flex-end" },
          justifyContent: { xs: "flex-start", md: "center" },
          bgcolor: { xs: "grey.900", md: "transparent" },
        }}
      >
        <Paper
          elevation={0}
          sx={{ py: 4, px: 3, width: "680px", borderRadius: 4, bgcolor: { xs: "transparent", md: "#fff" } }}
        >
          <Stack sx={{ alignItems: { xs: "flex-start", md: "center" } }}>
            {/* Type de procédure (21 px) et titre (32 px), espacés de 16 px. */}
            <Stack spacing={2} sx={{ alignItems: { xs: "flex-start", md: "center" }, width: "100%" }}>
              <Skeleton width={170} height={21} sx={{ bgcolor: { xs: "rgba(255,255,255,0.15)", md: undefined } }} />
              <Skeleton
                width="75%"
                sx={{ height: { xs: 31, md: 32 }, bgcolor: { xs: "rgba(255,255,255,0.15)", md: undefined } }}
              />
            </Stack>
            {/* Statut et actions (31 px), puis thèmes (32 px). */}
            <Box sx={{ mt: 3, width: "100%" }}>
              <Stack direction="row" spacing={1} sx={{ justifyContent: { xs: "flex-start", md: "center" } }}>
                {[90, 80, 170].map((largeur) => (
                  <Skeleton
                    key={largeur}
                    variant="rounded"
                    width={largeur}
                    height={31}
                    sx={{ borderRadius: 999, bgcolor: { xs: "rgba(255,255,255,0.15)", md: undefined } }}
                  />
                ))}
              </Stack>
              <Stack direction="row" spacing={1} sx={{ mt: 1.5, justifyContent: { xs: "flex-start", md: "center" } }}>
                {[130, 150].map((largeur) => (
                  <Skeleton
                    key={largeur}
                    variant="rounded"
                    width={largeur}
                    height={32}
                    sx={{ borderRadius: 999, bgcolor: { xs: "rgba(255,255,255,0.15)", md: undefined } }}
                  />
                ))}
              </Stack>
            </Box>
          </Stack>
        </Paper>
      </Box>

      <ComprendreBanner />

      {/* Onglets (app/[legislature]/dossier/[id]/Tabs.tsx) : 42 px, centrés, filet en bas. */}
      <Box
        sx={{
          height: 42,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 4,
          borderBottom: 1,
          borderColor: "divider",
          overflow: "hidden",
        }}
      >
        {[60, 90, 70, 60, 50].map((largeur, index) => (
          <Skeleton key={index} width={largeur} height={20} sx={{ flexShrink: 0 }} />
        ))}
      </Box>

      <DossierPreviewSkeleton />
    </SkeletonStatus>
  );
}
