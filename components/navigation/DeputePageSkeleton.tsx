import * as React from "react";
import { Box, Container, Skeleton, Stack } from "@mui/material";
import TopLoadingBar from "@/components/TopLoadingBar";
import SkeletonStatus from "./SkeletonStatus";
import { DeputeActivitySkeleton } from "./DeputeTabSkeleton";

function SidebarCardSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <Box
      sx={{
        p: 2,
        bgcolor: "grey.100",
        borderRadius: "16px",
      }}
    >
      <Skeleton variant="text" width={140} sx={{ fontSize: "1rem", mb: 1.5 }} />
      <Stack spacing={1}>
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} variant="text" width={`${60 + ((i * 13) % 35)}%`} />
        ))}
      </Stack>
    </Box>
  );
}

/**
 * Fiche d'identité (InfoPersonelles) : titre, puis cinq rubriques aux hauteurs
 * réelles (libellé, valeur ; la pastille du groupe est plus haute). Sur
 * téléphone elle précède les onglets : plus courte, elle les faisait remonter.
 */
const RUBRIQUES = [43, 52, 37, 43, 37];

function IdentiteSkeleton() {
  return (
    <Box sx={{ p: 2, bgcolor: "grey.100", borderRadius: "16px" }}>
      <Skeleton variant="text" width={140} height={27} sx={{ mb: 2 }} />
      <Stack spacing={2}>
        {RUBRIQUES.map((hauteur, i) => (
          <Box key={i} sx={{ height: hauteur }}>
            <Skeleton variant="text" width={110} height={18} />
            <Skeleton
              variant={i === 1 ? "rounded" : "text"}
              width={i === 1 ? "100%" : `${55 + ((i * 17) % 35)}%`}
              height={i === 1 ? 29 : 21}
              sx={i === 1 ? { borderRadius: 999, mt: 0.5 } : undefined}
            />
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

/**
 * Onglets (app/depute/[slug]/Tabs) : une seule rangée de 42 px soulignée,
 * défilante sur téléphone. Largeurs des sept onglets réels.
 */
const ONGLETS = [104, 96, 138, 77, 171, 175, 80];

function OngletsSkeleton() {
  return (
    <Box sx={{ display: "flex", height: 42, borderBottom: 1, borderColor: "divider", overflow: "hidden" }}>
      {ONGLETS.map((largeur, i) => (
        <Box key={i} sx={{ flexShrink: 0, width: largeur, px: 2, display: "flex", alignItems: "center" }}>
          <Skeleton variant="text" width="100%" height={16} />
        </Box>
      ))}
    </Box>
  );
}

export default function DeputePageSkeleton() {
  return (
    <SkeletonStatus label="Chargement de la fiche du député">
      <TopLoadingBar />
      <Box
        sx={{
          maxWidth: "1400px",
          width: "100%",
          mx: "auto",
          my: 5,
          px: { xs: 2, md: 4 },
        }}
      >
        {/* Header : avatar + nom + actions */}
        <Stack
          direction={{ xs: "column", md: "row" }}
          alignItems={{ xs: "flex-start", md: "center" }}
          justifyContent="space-between"
          spacing={{ xs: 3, md: 0 }}
          sx={{ mb: 4 }}
        >
          <Stack direction="row" alignItems="center" spacing={2}>
            <Skeleton
              variant="circular"
              width={90}
              height={90}
              sx={{ display: { xs: "none", md: "block" } }}
            />
            <Skeleton variant="circular" width={70} height={70} sx={{ display: { xs: "block", md: "none" } }} />
            <Box sx={{ minWidth: 0 }}>
              <Skeleton variant="text" width={260} sx={{ maxWidth: "100%", fontSize: "1.7rem" }} />
              <Skeleton variant="text" width={200} sx={{ maxWidth: "100%", fontSize: "0.9rem" }} />
            </Box>
          </Stack>
          {/* Actions d'un député type : fiche officielle et deux réseaux,
              « Contacter », « Député de ma circo », alerte. Sur téléphone,
              deux rangées comme la vraie. */}
          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
            <Skeleton variant="circular" width={44} height={44} />
            <Skeleton variant="circular" width={44} height={44} />
            <Skeleton variant="circular" width={44} height={44} />
            <Skeleton variant="rounded" width={142} height={43} sx={{ borderRadius: 999 }} />
            <Skeleton variant="rounded" width={219} height={45} sx={{ borderRadius: 999 }} />
            <Skeleton variant="circular" width={44} height={44} />
          </Stack>
        </Stack>

        <Container
          disableGutters
          maxWidth={false}
          sx={{
            pt: 1,
            display: "flex",
            flexDirection: { xs: "column", md: "row" },
            gap: 4,
          }}
        >
          {/* Même ordre que la fiche (layout) : sur téléphone, la fiche
              d'identité, puis les onglets, puis le reste de la colonne. */}
          <Box sx={{ display: { xs: "block", md: "none" }, width: "100%" }}>
            <IdentiteSkeleton />
          </Box>

          {/* Onglets + contenu */}
          <Stack spacing={3} flex={5} sx={{ minWidth: 0, order: { xs: 1, md: 0 } }}>
            <OngletsSkeleton />
            <DeputeActivitySkeleton />
          </Stack>

          {/* Colonne latérale (ordinateur) / suite des infos (téléphone) */}
          <Stack spacing={3} flex={2} sx={{ minWidth: 0, width: "100%", order: { xs: 2, md: -1 } }}>
            <Box sx={{ display: { xs: "none", md: "block" } }}>
              <IdentiteSkeleton />
            </Box>
            <SidebarCardSkeleton rows={3} />
            <SidebarCardSkeleton rows={4} />
          </Stack>
        </Container>
      </Box>
    </SkeletonStatus>
  );
}
