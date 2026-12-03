import React from "react";
import Box from "@mui/material/Box";
import HeroFrame from "./HeroFrame";
import SearchBar from "./SearchBar";
import HeroHemicycle from "./hero/HeroHemicycle";
import { tempsFortsDeFixture } from "./hero/donnees";
import type { TempsForts } from "./hero/types";
import { getTempsForts } from "@/data/tempsForts/getTempsForts";

/** Au-delà, on n'attend pas le premier calcul (le cache continue de se remplir). */
const DELAI_MS = 5000;

async function tempsForts(): Promise<TempsForts | null> {
  try {
    const delai = new Promise<null>((resolve) => setTimeout(() => resolve(null), DELAI_MS));
    const timeline = await Promise.race([getTempsForts(), delai]);
    if (timeline) return timeline;
  } catch (erreur) {
    console.warn("HeroSection: temps forts indisponibles", erreur);
  }
  // La fixture (noms et citations fictifs) ne sert qu'en développement.
  return process.env.NODE_ENV === "production" ? null : tempsFortsDeFixture();
}

/**
 * Desktop (md et plus) : l'hémicycle vivant. Mobile, ou sans temps forts en
 * production : l'ancienne hero.
 */
export default async function HeroSection() {
  const donnees = await tempsForts();
  if (!donnees) return <HeroFrame searchContent={<SearchBar />} />;
  return (
    <>
      <Box sx={{ display: { xs: "block", md: "none" } }}>
        <HeroFrame searchContent={<SearchBar />} />
      </Box>
      <Box component="section" aria-label="Accueil" sx={{ display: { xs: "none", md: "block" } }}>
        <HeroHemicycle donnees={donnees} />
      </Box>
    </>
  );
}
