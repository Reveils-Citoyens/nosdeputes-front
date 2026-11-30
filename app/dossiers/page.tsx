import React from "react";
import type { Metadata } from "next";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";

import { FilterContainer } from "@/components/FilterContainer";

import { Filter } from "@/components/folderHomePage/Filter";

import DossierList from "@/components/folderHomePage/DossierList";
import { getOrganesControle } from "@/data/mongo/controleAN";
import { getCommissionsPermanentes } from "@/data/mongo/commissionsDossiers";
import { SITE_URL } from "@/lib/site";
import { ALTERNATE_FLUX_GENERAL } from "@/lib/rss";
import { openGraphPage } from "@/lib/metadata";

export const metadata: Metadata = {
  title: "Dossiers législatifs de l'Assemblée nationale — NosDéputés.fr",
  description:
    "Suivez les dossiers législatifs de l'Assemblée nationale : projets et propositions de loi, résolutions, commissions d'enquête. Filtrez par thème et suivez l'avancée de chaque texte.",
  alternates: { canonical: `${SITE_URL}/dossiers`, types: ALTERNATE_FLUX_GENERAL },
  openGraph: openGraphPage({
    title: "Dossiers législatifs de l'Assemblée nationale",
    description:
      "Projets et propositions de loi, résolutions et commissions d'enquête : suivez l'avancée de chaque texte.",
    url: `${SITE_URL}/dossiers`,
  }),
};

export default async function Dossiers() {
  // Commissions d'enquête et missions d'information, classées par leurs
  // réunions : bandeau « En ce moment » et famille « Contrôle et enquêtes ».
  const [controle, commissions] = await Promise.all([getOrganesControle(), getCommissionsPermanentes()]);

  return (
    <Container
      sx={{
        pt: 3,
        display: "flex",
        flexDirection: {
          xs: "column",
          md: "row",
        },
        gap: 5,
      }}
    >
      <Stack spacing={3} useFlexGap flex={2} maxWidth={300}>
        <React.Suspense>
          <FilterContainer>
            <Filter commissions={commissions} />
          </FilterContainer>
        </React.Suspense>
      </Stack>
      <Stack spacing={3} flex={5} sx={{ minWidth: 0 }}>
        <React.Suspense>
          <DossierList controle={controle} />
        </React.Suspense>
      </Stack>
    </Container>
  );
}
