"use client";

import * as React from "react";
import Link from "next/link";
import { Box, IconButton, Stack, Typography } from "@mui/material";
import {
  Close as CloseIcon,
  ArrowForward as ArrowForwardIcon,
  School as SchoolIcon,
} from "@mui/icons-material";

const STORAGE_KEY = "comprendre-banner-dismissed";
/** Attribut posé sur <html> quand le bandeau a été fermé. */
const ATTRIBUT_MASQUE = "data-comprendre-masque";

/**
 * Masque le bandeau avant le premier affichage s'il a été fermé. Le bandeau
 * démarrait masqué puis apparaissait après l'hydratation, en poussant tout le
 * contenu de la page vers le bas. Il est désormais rendu dès le serveur, et ce
 * script, exécuté pendant la lecture du HTML, le cache aussitôt pour qui l'a
 * fermé : aucun déplacement ni dans un cas ni dans l'autre.
 */
const SCRIPT_MASQUE = `try{if(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})==="1")document.documentElement.setAttribute(${JSON.stringify(ATTRIBUT_MASQUE)},"")}catch(e){}`;

const ecouteurs = new Set<() => void>();
const abonner = (ecouteur: () => void) => {
  ecouteurs.add(ecouteur);
  return () => ecouteurs.delete(ecouteur);
};
const estFerme = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
};

export default function ComprendreBanner() {
  // Serveur et hydratation : visible (le script s'occupe de qui l'a fermé) ;
  // navigation côté client : l'état réel dès le premier rendu.
  const ferme = React.useSyncExternalStore(abonner, estFerme, () => false);

  const handleDismiss = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    try {
      window.localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // Stockage indisponible : le bandeau se ferme pour cette page seulement.
    }
    document.documentElement.setAttribute(ATTRIBUT_MASQUE, "");
    ecouteurs.forEach((ecouteur) => ecouteur());
  };

  if (ferme) return null;

  return (
    <>
    <script dangerouslySetInnerHTML={{ __html: SCRIPT_MASQUE }} />
    <Box
      sx={{
        [`html[${ATTRIBUT_MASQUE}] &`]: { display: "none" },
        maxWidth: "1400px",
        width: "100%",
        mx: "auto",
        px: { xs: 2, md: 4 },
        mt: 2,
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 2,
          p: { xs: 1.5, md: 2 },
          borderRadius: "12px",
          bgcolor: "#F5F8F7",
          border: "1px solid",
          borderColor: "#D9E5E2",
        }}
      >
        <SchoolIcon
          sx={{
            color: "#2C7A7B",
            fontSize: 22,
            flexShrink: 0,
            display: { xs: "none", sm: "block" },
          }}
        />
        <Stack
          direction={{ xs: "column", sm: "row" }}
          alignItems={{ xs: "flex-start", sm: "center" }}
          spacing={{ xs: 0.5, sm: 1 }}
          sx={{ flex: 1, minWidth: 0 }}
        >
          <Typography variant="body2" sx={{ color: "#1A1A1B" }}>
            Première fois sur une page de dossier ?
          </Typography>
          <Link
            href="/comprendre"
            style={{ textDecoration: "none", color: "inherit" }}
          >
            <Stack direction="row" alignItems="center" spacing={0.5}>
              <Typography
                variant="body2"
                fontWeight="bold"
                sx={{
                  color: "#2C7A7B",
                  textDecoration: "underline",
                  textUnderlineOffset: "3px",
                  "&:hover": { color: "#1F5F60" },
                }}
              >
                Comprendre comment une loi est adoptée
              </Typography>
              <ArrowForwardIcon sx={{ fontSize: 16, color: "#2C7A7B" }} />
            </Stack>
          </Link>
        </Stack>
        <IconButton
          onClick={handleDismiss}
          size="small"
          aria-label="Masquer ce message"
          sx={{
            color: "grey.500",
            flexShrink: 0,
            "&:hover": { color: "grey.800", bgcolor: "transparent" },
          }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>
    </Box>
    </>
  );
}
