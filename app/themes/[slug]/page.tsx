import * as React from "react";
import Link from "@/components/navigation/NavigationLink";
import { notFound } from "next/navigation";
import {
  Box,
  Chip,
  Container,
  Stack,
  Typography,
} from "@mui/material";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { THEMES, isThemeSlug } from "@/data/themes";
import { THEME_GROUPS, THEME_TO_GROUP } from "@/data/themeGroups";
import { getDossiersByTheme } from "@/data/mongo/getDossiersByTheme";
import { CComptesSection } from "@/components/ccomptes/CComptesSection";
import DossierThemeList from "@/components/themes/DossierThemeList";
import { ControleDuTheme } from "@/components/themes/ControleDuTheme";
import { ThemeBanner } from "../themeIcons";
import AlerteButton from "@/components/AlerteButton";
import type { Metadata } from "next";
import { alternateRss } from "@/lib/rss";

export const revalidate = 3600;

// Pas de generateStaticParams : on NE pré-rend PAS au build. Le build du
// conteneur n'a pas accès à MongoDB, ce qui produisait des pages figées « 0
// dossier » servies au premier visiteur (puis corrigées au rechargement via la
// revalidation ISR en arrière-plan). Sans pré-rendu, chaque page est rendue à
// la demande au 1er accès en production (Mongo disponible) puis mise en cache
// ISR pendant `revalidate`. `dynamicParams` vaut true par défaut.

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!isThemeSlug(slug)) return {};
  const theme = THEMES[slug];
  return {
    title: `${theme.label} — Thèmes — Nos Députés`,
    description: theme.description,
    alternates: { types: alternateRss(`/themes/${slug}/rss.xml`, `${theme.label} — flux RSS`) },
  };
}

export default async function ThemeSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isThemeSlug(slug)) notFound();

  const theme = THEMES[slug];
  const groupSlug = THEME_TO_GROUP[slug];
  const groupLabel = THEME_GROUPS[groupSlug].label;
  const { items, total } = await getDossiersByTheme(slug, { limit: 10 });

  return (
    <Container maxWidth="md" sx={{ py: { xs: 4, md: 8 } }}>
      {/* Retour */}
      <Box sx={{ mb: 4 }}>
        <Link href={`/themes/domaine/${groupSlug}`} style={{ textDecoration: "none" }}>
          <Stack
            direction="row"
            alignItems="center"
            spacing={0.5}
            sx={{
              color: "text.secondary",
              fontSize: "0.85rem",
              "&:hover": { color: "primary.main" },
            }}
          >
            <ArrowBackIcon sx={{ fontSize: 16 }} />
            <Typography variant="body2">{groupLabel}</Typography>
          </Stack>
        </Link>
      </Box>

      {/* Hero */}
      <Stack spacing={1.5} sx={{ mb: 5 }}>
        <Typography
          variant="overline"
          sx={{ fontWeight: "bold", letterSpacing: "0.15em", color: "grey.600" }}
        >
          Thème
        </Typography>
        <ThemeBanner slug={slug} titleComponent="h1" />
        <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 580, lineHeight: 1.6 }}>
          {theme.description}
        </Typography>
        <Stack direction="row" alignItems="center" spacing={2}>
          <Typography variant="body2" color="text.secondary">
            {total.toLocaleString("fr-FR")} dossier{total > 1 ? "s" : ""} répertorié{total > 1 ? "s" : ""}
          </Typography>
          <AlerteButton
            subjectType="theme"
            subjectUid={slug}
            subjectLabel={theme.label}
            variant="button"
            fluxRss={`/themes/${slug}/rss.xml`}
          />
        </Stack>
      </Stack>

      <DossierThemeList initialItems={items} total={total} slug={slug} />

      <ControleDuTheme themes={slug} />

      <CComptesSection themes={slug} />
    </Container>
  );
}
