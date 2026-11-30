import React from "react";
import type { Metadata } from "next";
import HeroSection from "@/components/home/HeroSection";
import DossierSection from "@/components/home/Dossiers";
import ThemesSection from "@/components/home/Themes";
import AgendaSection from "@/components/home/Agenda";
import ComprendreSection from "@/components/home/ComprendreSection";
import ControleSection from "@/components/home/ControleSection";
import { SITE_URL } from "@/lib/site";
import { ALTERNATE_FLUX_GENERAL } from "@/lib/rss";

// Titre/description hérités du layout racine (déjà adaptés à l'accueil) ; on
// fixe ici la canonical pour consolider l'indexation sur le domaine de prod.
export const metadata: Metadata = {
  alternates: { canonical: SITE_URL, types: ALTERNATE_FLUX_GENERAL },
};

// Rendu au runtime, pas au build : la home lit l'agenda de la semaine courante
// (getAgendaSemaine → MongoDB), une donnée vivante indisponible au moment du
// build du conteneur. Évite aussi un agenda figé à la date du build.
export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <div>
      <HeroSection />
      <ThemesSection />
      <DossierSection />
      <ComprendreSection />
      {/* Même attente pour les deux : la section de contrôle n'arrive pas
          après l'agenda en le poussant vers le bas. */}
      <React.Suspense>
        <ControleSection />
        <AgendaSection />
      </React.Suspense>
    </div>
  );
}
