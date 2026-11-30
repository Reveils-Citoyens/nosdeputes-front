"use client";

import * as React from "react";

import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import { MinusIcon } from "@/icons/MinusIcon";
import { PlusIcon } from "@/icons/PlusIcon";

/**
 * Bloc « Filtrer » des pages /deputes, /dossiers et /recherche : une carte,
 * repliable sur mobile seulement.
 *
 * Le choix se fait en CSS (points de rupture) et non avec `useMediaQuery` :
 * celui-ci répond « pas ordinateur » au rendu serveur, si bien que la page
 * s'affichait d'abord avec l'accordéon mobile puis basculait sur la carte à
 * l'hydratation, en décalant tout ce qui suit.
 *
 * `disableCollapse` : jamais repliable (true) ou repliable partout (false) ;
 * par défaut, repliable sur mobile seulement.
 */
export const FilterContainer = ({
  children,
  disableCollapse,
}: React.PropsWithChildren<{ disableCollapse?: boolean }>) => {
  const [ouvert, setOuvert] = React.useState(true);

  // Bouton et repli : visibles selon la largeur, ou forcés par la prop.
  const repliable = disableCollapse === undefined ? { xs: true, md: false } : { xs: !disableCollapse, md: !disableCollapse };
  const masque = (actif: boolean) => (actif ? "none" : "block");

  return (
    <Paper
      sx={{
        px: 2,
        pt: 1.5,
        pb: { xs: ouvert || !repliable.xs ? 3 : 1.5, md: ouvert || !repliable.md ? 3 : 1.5 },
        bgcolor: "grey.100",
        borderRadius: "16px",
      }}
      elevation={0}
    >
      <Stack
        direction="row"
        alignItems="center"
        sx={{ mb: { xs: ouvert || !repliable.xs ? 2 : 0, md: ouvert || !repliable.md ? 2 : 0 }, minHeight: 24 }}
      >
        <Typography sx={{ fontSize: "16px" }} fontWeight="bold">
          Filtrer
        </Typography>
        <IconButton
          size="small"
          onClick={() => setOuvert((o) => !o)}
          aria-expanded={ouvert}
          aria-controls="filtres-contenu"
          aria-label={ouvert ? "Replier les filtres" : "Déplier les filtres"}
          sx={{
            ml: "auto",
            my: -0.5,
            display: { xs: repliable.xs ? "inline-flex" : "none", md: repliable.md ? "inline-flex" : "none" },
          }}
        >
          {ouvert ? <MinusIcon sx={{ fontSize: "10px" }} /> : <PlusIcon sx={{ fontSize: "10px" }} />}
        </IconButton>
      </Stack>
      <Box
        id="filtres-contenu"
        sx={{
          display: {
            xs: masque(repliable.xs && !ouvert),
            md: masque(repliable.md && !ouvert),
          },
        }}
      >
        <Stack direction="column" spacing={2} sx={{ [".MuiInputBase-root"]: { bgcolor: "#fff" } }}>
          {children}
        </Stack>
      </Box>
    </Paper>
  );
};
