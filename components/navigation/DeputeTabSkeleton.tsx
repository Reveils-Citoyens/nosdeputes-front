import React from "react";
import { Box, Container, Skeleton, Stack } from "@mui/material";
import SkeletonStatus from "./SkeletonStatus";

function TitleRow() {
  return (
    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2} sx={{ mb: 1 }}>
      <Skeleton width="45%" height={32} />
      <Skeleton variant="rounded" width={180} height={36} sx={{ flexShrink: 0, maxWidth: "40%", borderRadius: 5 }} />
    </Stack>
  );
}

/**
 * Barre de filtres des listes (components/filtres/FiltresListe) : recherche,
 * pastilles de 40 px, puis la ligne de résultat. Largeurs des pastilles de
 * chaque onglet, dans l'ordre où elles s'affichent.
 */
const PASTILLES: Record<"votes" | "amendements" | "qag", number[]> = {
  votes: [150, 112, 160, 100], // positions, Solennels, Contre son groupe, Filtres
  amendements: [135, 135], // sort, ordre
  qag: [175, 135], // réponse, ordre
};

function Filters({ variant }: { variant: "votes" | "amendements" | "qag" }) {
  return (
    // Même écart avant la liste que dans les onglets : 12 px pour les votes,
    // 16 px pour les amendements et les questions.
    <Box sx={{ mb: variant === "votes" ? 1.5 : 2 }}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) auto" },
          gap: 1.25,
          alignItems: "center",
        }}
      >
        <Skeleton variant="rounded" height={40} sx={{ borderRadius: 999 }} />
        <Stack direction="row" gap={1} sx={{ flexWrap: "wrap" }}>
          {PASTILLES[variant].map((largeur, index) => (
            <Skeleton key={index} variant="rounded" width={largeur} height={40} sx={{ borderRadius: 999 }} />
          ))}
        </Stack>
      </Box>
      {/* Ligne de résultat : « 73 votes · scrutins solennels ». */}
      <Skeleton width={170} height={21} sx={{ mt: 2 }} />
    </Box>
  );
}

/** Hauteurs (en %) des barres du profil gauche-droite du bandeau de proximité. */
const SPECTRE = [30, 35, 32, 45, 60, 65, 70, 72, 78, 85, 92];

/** Bandeau replié « Proximité de vote avec les groupes » (votes/ProximiteCard). */
function ProximiteBandeau() {
  return (
    <Box sx={{ border: 1, borderColor: "grey.200", borderRadius: 3, px: 2, py: 1.5, mb: 3 }}>
      <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap gap={1.75}>
        <Stack direction="row" alignItems="flex-end" sx={{ gap: "3px", height: 34, flexShrink: 0 }}>
          {SPECTRE.map((hauteur, index) => (
            <Skeleton key={index} variant="rounded" width={7} height={`${hauteur}%`} sx={{ borderRadius: "2px" }} />
          ))}
        </Stack>
        {/* Autant de lignes que le vrai bandeau : son titre et sa phrase se
            coupent selon la largeur de la colonne (2 + 3 lignes jusqu'à lg,
            1 + 2 au-delà). Une ligne de moins décalait toute la liste. */}
        <Box sx={{ flex: "1 1 260px", minWidth: 0 }}>
          <Skeleton width="55%" height={19} />
          <Skeleton width="30%" height={19} sx={{ display: { lg: "none" } }} />
          <Skeleton width="95%" height={21.3} />
          <Skeleton width="85%" height={21.3} />
          <Skeleton width="40%" height={21.3} sx={{ display: { lg: "none" } }} />
        </Box>
        <Skeleton
          variant="rounded"
          height={29}
          sx={{ borderRadius: 999, width: { xs: "100%", sm: 150 }, flexShrink: 0 }}
        />
      </Stack>
    </Box>
  );
}

function PaginationPlaceholder() {
  return <Stack direction="row" justifyContent="center" spacing={1} sx={{ my: 2 }}>
    {[0, 1, 2, 3, 4].map(index => <Skeleton key={index} variant="circular" width={32} height={32} />)}
  </Stack>;
}

export function DeputeActivitySkeleton() {
  return (
    <SkeletonStatus label="Chargement de l’activité du député">
      <Box sx={{ mt: 1 }}>
        <TitleRow />
        {[0, 1].map(index => (
          <Box key={index} sx={{ mb: 1.5 }}>
            <Stack direction="row" spacing={2} sx={{ mb: 1 }}>
              <Skeleton width={140} /><Skeleton width={110} /><Skeleton width={120} />
            </Stack>
            {/* Le bloc entier fait la hauteur de l'activité hebdomadaire :
                448 px, 494 sur téléphone où les légendes passent à la ligne. */}
            <Skeleton variant="rounded" sx={{ height: { xs: 187, sm: 164 } }} />
          </Box>
        ))}
        {/* Statistiques : titre, ligne « Calculé le… », puis huit cartes de
            190 px dans la même grille que les vraies. */}
        <Box sx={{ mt: 5 }}>
          <TitleRow />
          <Skeleton width="60%" height={19} sx={{ mt: -0.5 }} />
          {/* Sur téléphone, la ligne « Calculé le… » tient sur deux. */}
          <Skeleton width="35%" height={20} sx={{ display: { xs: "block", sm: "none" } }} />
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 2, mt: 2 }}>
            {[0, 1, 2, 3, 4, 5, 6, 7].map(index => (
              <Box key={index} sx={{ bgcolor: "grey.100", borderRadius: 2, p: 2, height: 190 }}>
                <Skeleton width="40%" height={30} /><Skeleton width="85%" height={36} />
                <Skeleton variant="rounded" height={48} sx={{ my: 1 }} /><Skeleton width="75%" />
              </Box>
            ))}
          </Box>
        </Box>
        <Skeleton width="65%" height={36} sx={{ mt: 4, mb: 2 }} />
        {[0, 1, 2].map(index => <Skeleton key={index} variant="rounded" height={100} sx={{ mb: 2 }} />)}
      </Box>
    </SkeletonStatus>
  );
}

export function DeputeTravauxSkeleton({ contentOnly = false }: { contentOnly?: boolean }) {
  const sections = (
    <Stack spacing={3}>
      {[0, 1, 2, 3].map(index => (
        <Box key={index} sx={{ border: 1, borderColor: "grey.200", borderRadius: "16px", p: { xs: 2, md: 3 } }}>
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }}>
            <Skeleton variant="rounded" width={24} height={24} />
            <Skeleton width="45%" height={32} /><Skeleton variant="rounded" width={26} height={22} />
          </Stack>
          {[0, 1, 2].map(row => (
            <Stack key={row} direction="row" justifyContent="space-between" spacing={2} sx={{ p: 1.25 }}>
              <Skeleton width="75%" height={24} /><Skeleton width={70} height={24} />
            </Stack>
          ))}
        </Box>
      ))}
    </Stack>
  );
  return (
    <SkeletonStatus label="Chargement des travaux législatifs du député">
      {contentOnly ? sections : (
        <Container sx={{ pt: 3, pb: 6 }}>
          {sections}
        </Container>
      )}
    </SkeletonStatus>
  );
}

export function DeputeListSkeleton({ variant, showFilters = true }: {
  variant: "votes" | "amendements" | "qag";
  showFilters?: boolean;
}) {
  const label = { votes: "votes", amendements: "amendements", qag: "questions" }[variant];
  return (
    <SkeletonStatus label={`Chargement des ${label} du député`}>
      {/* Page entière (chargement de l'onglet) : pour les votes, le bandeau de
          proximité précède la liste. Rechargement de la liste seule : sans. */}
      {showFilters && variant === "votes" && <ProximiteBandeau />}
      {showFilters && <Filters variant={variant} />}
      {/* Lignes d'amendements et de questions jointives, comme les vraies. */}
      <Stack spacing={variant === "votes" ? 2 : 0}>
        {[0, 1, 2, 3].map(index => variant === "votes" ? (
          // Carte de vote (votes/DeputeVoteCard) : en-tête, titre, puis une
          // rangée position · résultat · « Détail par groupe ».
          <Box key={index} sx={{ border: 1, borderColor: "grey.200", borderRadius: "12px", p: 2 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2}>
              <Skeleton width="45%" height={22} /><Skeleton variant="rounded" width={80} height={24} sx={{ borderRadius: 999 }} />
            </Stack>
            <Skeleton width="90%" height={26} sx={{ mt: 0.5 }} /><Skeleton width="60%" height={26} />
            <Stack direction={{ xs: "column", md: "row" }} spacing={{ xs: 1.5, md: 2.5 }} alignItems={{ md: "center" }} sx={{ mt: 1.5 }}>
              <Skeleton variant="rounded" width={125} height={34} sx={{ borderRadius: 2, flexShrink: 0 }} />
              <Box sx={{ flex: 1, width: "100%" }}><Skeleton width="40%" height={18} /><Skeleton variant="rounded" height={6} /><Skeleton width="30%" height={18} /></Box>
              <Skeleton width={120} height={24} sx={{ flexShrink: 0 }} />
            </Stack>
          </Box>
        ) : (
          // Hauteur d'une ligne repliée (titre sur une ligne) : 55 px pour une
          // question, 61 px pour un amendement. Au-delà, la liste sautait d'autant
          // de pixels par ligne à l'arrivée du contenu.
          <Stack key={index} direction="row" alignItems="center" spacing={2} sx={{ minHeight: variant === "amendements" ? 61 : 55, px: 2, borderBottom: 1, borderColor: "divider" }}>
            <Box sx={{ flex: 1, minWidth: 0 }}><Skeleton width="70%" height={24} /></Box>
            <Skeleton variant="rounded" width={75} height={24} /><Skeleton variant="circular" width={18} height={18} />
          </Stack>
        ))}
      </Stack>
      {/* Sous la liste pour tous les onglets, comme la vraie pagination. */}
      <PaginationPlaceholder />
    </SkeletonStatus>
  );
}

export function DeputeDetailSkeleton() {
  return (
    <SkeletonStatus label="Chargement du détail quotidien du député">
      <Box sx={{ pb: 4 }}>
        <Skeleton width="65%" height={40} /><Skeleton width="95%" sx={{ mt: 1, mb: 3 }} />
        <Stack direction="row" justifyContent="space-between" spacing={2} sx={{ mb: 2 }}>
          <Skeleton width="45%" /><Skeleton variant="rounded" width={200} height={36} />
        </Stack>
        <Box sx={{ overflowX: "auto" }}>
          <Box sx={{ minWidth: 640 }}>
            {Array.from({ length: 9 }, (_, index) => (
              <Box key={index} sx={{ display: "grid", gridTemplateColumns: "2fr repeat(6, 1fr)", gap: 2, py: 1, borderBottom: 1, borderColor: "divider" }}>
                {Array.from({ length: 7 }, (_, column) => <Skeleton key={column} height={24} width={column === 0 ? "80%" : "65%"} />)}
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
    </SkeletonStatus>
  );
}

export default function DeputeTabSkeleton({ segment }: { segment: string }) {
  switch (segment) {
    case "travaux": return <DeputeTravauxSkeleton />;
    case "votes": case "amendements": case "qag": return <DeputeListSkeleton variant={segment} />;
    case "questions-ecrites": case "questions-orales": return <DeputeListSkeleton variant="qag" />;
    case "activite": return <DeputeDetailSkeleton />;
    default: return <DeputeActivitySkeleton />;
  }
}
