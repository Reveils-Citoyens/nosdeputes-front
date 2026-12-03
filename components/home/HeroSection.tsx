import React from "react";
import Box from "@mui/material/Box";
import HeroFrame from "./HeroFrame";
import SearchBar from "./SearchBar";
import HeroHemicycle from "./hero/HeroHemicycle";
import { tempsFortsDeFixture } from "./hero/donnees";

/**
 * Desktop (md et plus) : l'hémicycle vivant. Mobile : l'ancienne hero, en
 * attendant une version validée.
 */
export default function HeroSection() {
  const donnees = tempsFortsDeFixture();
  return (
    <>
      <Box sx={{ display: { xs: "block", md: "none" } }}>
        <HeroFrame searchContent={<SearchBar />} />
      </Box>
      <Box component="section" aria-label="Accueil" sx={{ display: { xs: "none", md: "block" } }}>
        <HeroHemicycle donnees={donnees} recherche={<SearchBar variante="hero" />} />
      </Box>
    </>
  );
}
