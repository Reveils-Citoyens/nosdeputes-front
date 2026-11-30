import { notFound, redirect } from "next/navigation";
import React from "react";
import type { Metadata } from "next";

import { HeroSection } from "@/components/folders/HeroSection";
import ComprendreBanner from "@/components/folders/ComprendreBanner";
import MonDeputeSurDossier from "@/components/folders/MonDeputeSurDossier";
import Tabs from "./Tabs";

import { getCurrentStatus } from "./dataFunctions";
import { getDossier } from "@/data/getDossier";
import { dossierSettings } from "./dossierSettings";
import { getAmendementCount, getScrutinCount } from "@/data/getDossierCounts";
import { getDossierEnrichment } from "@/data/mongo/getDossierEnrichment";
import { isThemeSlug } from "@/data/themes";
import { SITE_URL } from "@/lib/site";
import { FAMILLES_DOSSIERS } from "@/lib/famillesDossiers";
import { organeDuDossier } from "@/data/mongo/controleAN";
import { openGraphPage } from "@/lib/metadata";
import { alternateRss } from "@/lib/rss";
import { TabNavigationProvider, TabNavigationContent } from "@/components/navigation/TabNavigation";
import TabRouteSkeleton from "@/components/navigation/TabRouteSkeleton";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ legislature: string; id: string }>;
}): Promise<Metadata> {
  const { legislature, id } = await params;
  const dossier = await getDossier(id);

  if (dossier == null) {
    return { title: "Dossier introuvable — NosDéputés.fr" };
  }

  const titre = dossier.titre?.trim() || "Dossier législatif";
  const procedure = dossier.libelleProcedure?.trim();
  const url = `${SITE_URL}/${legislature}/dossier/${id}`;

  const description = `${procedure ? `${procedure} — ` : ""}${titre}. Suivez ce dossier législatif à l'Assemblée nationale : avancée du texte, amendements, votes et travaux en commission.`;

  return {
    title: `${titre} — Dossier législatif — NosDéputés.fr`,
    description,
    alternates: {
      canonical: url,
      types: alternateRss(`/${legislature}/dossier/${id}/rss.xml`, `${titre} — flux RSS`),
    },
    // Image : ./opengraph-image.tsx (titre, étape, procédure).
    openGraph: openGraphPage(
      {
        type: "article",
        title: titre,
        description,
        url,
      },
      { imageDediee: true },
    ),
  };
}

export default async function Dossier({
  children,
  params,
}: React.PropsWithChildren<{
  params: Promise<{ legislature: string; id: string }>;
}>) {
  const { legislature, id } = await params;
  const dossier = await getDossier(id);

  if (dossier == null) {
    notFound();
  }
  const { libelleProcedure, titre, theme, actesLegislatifs, codeProcedure } =
    dossier;

  // Commission d'enquête, mission d'information : le dossier ne contient
  // guère que le rapport. La page de l'organe le donne, avec les réunions et
  // la composition.
  if (codeProcedure && FAMILLES_DOSSIERS.controle.includes(codeProcedure)) {
    const organe = await organeDuDossier(id);
    if (organe) redirect(`/controle/${organe}`);
  }

  const {
    tableDebats = true,
    tableAmendements = true,
    tableVotes = true,
  } = (codeProcedure ? dossierSettings[codeProcedure] : {}) ?? {};
  const status = getCurrentStatus(actesLegislatifs);

  // Comptes légers pour activer/désactiver les tabs sans données
  const [amendementCount, scrutinCount, enrichment] = await Promise.all([
    tableAmendements ? getAmendementCount(id) : Promise.resolve(0),
    tableVotes ? getScrutinCount(id) : Promise.resolve(0),
    getDossierEnrichment(id),
  ]);

  const themesSenat = (enrichment?.themes_senat ?? [])
    .filter(isThemeSlug)
    .slice(0, 3);

  // Missions d'information (10) et commissions d'enquête (9) : layout dédié —
  // uniquement Aperçu + Comptes-rendus, sans les autres onglets ni panneau latéral.
  const isMissionOuCE = ["9", "10"].includes(String(codeProcedure));

  return (
    <React.Fragment>
      <HeroSection
        libelleProcedure={libelleProcedure ?? ""}
        titre={titre}
        theme={theme}
        status={status}
        dossierUid={id}
        themesSenat={themesSenat}
        fluxRss={`/${legislature}/dossier/${id}/rss.xml`}
      />
      {!isMissionOuCE && tableVotes && <MonDeputeSurDossier dossierUid={id} />}
      <ComprendreBanner />
      <TabNavigationProvider fallback={<TabRouteSkeleton kind="dossier" previewFullWidth={isMissionOuCE} />}>
        {/* Render the links without waiting for every CR. Tabs already resolves
            debate availability in its shared client query; the destination
            layout still validates availability when a link is followed. */}
        <Tabs
          legislature={legislature}
          dossierUid={id}
          showApercu
          showDebats={!isMissionOuCE && tableDebats}
          showAmendements={!isMissionOuCE && tableAmendements}
          showVotes={!isMissionOuCE && tableVotes}
          showComptesRendus={isMissionOuCE}
          hasAmendements={amendementCount > 0}
          hasVotes={scrutinCount > 0}
        />
        <TabNavigationContent>{children}</TabNavigationContent>
      </TabNavigationProvider>
    </React.Fragment>
  );
}
