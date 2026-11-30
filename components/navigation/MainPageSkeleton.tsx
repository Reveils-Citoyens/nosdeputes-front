import React from "react";
import { Box, Container, Skeleton, Stack, Typography } from "@mui/material";
import TopLoadingBar from "@/components/TopLoadingBar";
import SkeletonStatus from "./SkeletonStatus";
import DeputesPageSkeleton from "./DeputesPageSkeleton";
import DossiersPageSkeleton from "./DossiersPageSkeleton";
import ComprendrePageSkeleton from "./ComprendrePageSkeleton";
import type { MainNavigationPath } from "./pageNavigationTarget";
import AboutContenu from "@/components/about/AboutContenu";
import { Masque } from "@/components/Masque";
import { THEME_GROUPS } from "@/data/themeGroups";

/** Domaines de la page : leur nombre et la phrase d'introduction sont statiques. */
const NOMBRE_DOMAINES = Object.keys(THEME_GROUPS).length;

/**
 * Chargement de /themes, aux dimensions de la page : en-tête au mot près
 * (texte masqué), puis un bloc par domaine — en-tête de 76 px et cartes de
 * 62 px. L'ordre des domaines suit le nombre de dossiers, inconnu ici ; chaque
 * domaine prend la taille du premier (4 thèmes : deux rangées sur ordinateur,
 * comme 7 domaines sur 9 ; nom sur deux lignes sur téléphone).
 */
export function ThemesPageSkeleton() {
  return <SkeletonStatus label="Chargement des thèmes">
    <TopLoadingBar />
    <Container maxWidth="md" sx={{ py: { xs: 4, md: 8 } }}>
      <Stack spacing={2} sx={{ mb: 6 }}>
        <Typography variant="overline" sx={{ fontWeight: "bold", letterSpacing: "0.15em", color: "grey.600" }}>Thèmes</Typography>
        <Typography component="h1" sx={{ fontSize: { xs: "1.75rem", md: "2.5rem" }, fontWeight: "bold", lineHeight: 1.2 }}>Explorer par grand domaine</Typography>
        <Masque actif>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 580, lineHeight: 1.6 }}>
            Les 33 thèmes parlementaires sont regroupés en {NOMBRE_DOMAINES} grands domaines
            calqués sur les portefeuilles ministériels.
          </Typography>
        </Masque>
      </Stack>
      <Stack spacing={5}>
        {Array.from({ length: NOMBRE_DOMAINES }, (_, groupe) => <Box key={groupe}>
          {/* En-tête de domaine : icône de 52 px, nom et compteur (76 px). */}
          <Stack direction="row" spacing={2} alignItems="center" sx={{ p: 1.5, mb: 2 }}>
            <Skeleton variant="rounded" width={52} height={52} sx={{ borderRadius: "12px", flexShrink: 0 }} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Skeleton width={`${35 + ((groupe * 11) % 25)}%`} height={24} />
              {/* Sur téléphone, la plupart des noms de domaine passent sur deux lignes. */}
              <Skeleton width="30%" height={24} sx={{ display: { sm: "none" } }} />
              <Box sx={{ height: 2 }} />
              <Skeleton width="22%" height={24} />
            </Box>
            <Skeleton variant="circular" width={20} height={20} sx={{ flexShrink: 0 }} />
          </Stack>
          {/* Cartes de thème (62 px) : quatre, comme le premier domaine (Justice,
              sécurité & institutions, celui qui compte le plus de dossiers). */}
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.5, ml: { xs: 0, sm: 4 } }}>
            {[0, 1, 2, 3].map(carte => <Skeleton key={carte} variant="rounded" height={62} sx={{ borderRadius: "10px" }} />)}
          </Box>
        </Box>)}
      </Stack>
    </Container>
  </SkeletonStatus>;
}

/**
 * Chargement de /about : la page est statique, on montre directement son
 * contenu. Mêmes dimensions que la page, donc aucun saut.
 */
export function AboutPageSkeleton() {
  return <SkeletonStatus label="Chargement de À propos">
    <TopLoadingBar />
    <AboutContenu />
  </SkeletonStatus>;
}

/** Shared by route fallbacks and optimistic client navigation. */
export default function MainPageSkeleton({ page }: { page: MainNavigationPath }) {
  switch (page) {
    case "/deputes": return <DeputesPageSkeleton />;
    case "/dossiers": return <DossiersPageSkeleton />;
    case "/themes": return <ThemesPageSkeleton />;
    case "/comprendre": return <ComprendrePageSkeleton />;
    case "/about": return <AboutPageSkeleton />;
  }
}
