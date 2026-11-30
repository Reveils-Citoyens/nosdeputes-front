import * as React from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import Link from "@/components/navigation/NavigationLink";
import { getOrganesControle } from "@/data/mongo/controleAN";
import { ControleBandeau } from "@/components/folderHomePage/ControleTravaux";

/**
 * Accueil : les commissions d'enquête et missions d'information les plus
 * actives, au-dessus de l'agenda de la semaine. Mêmes cartes que le bandeau de
 * /dossiers ; même en-tête que « Les dossiers les plus actifs ». Rien
 * d'affiché si aucune n'est en cours.
 */
export default async function ControleSection() {
  const organes = await getOrganesControle();
  if (!organes.some((o) => o.score > 0 && !o.rapportPublie)) return null;

  return (
    <Box sx={{ maxWidth: 1088, mx: { xs: 1, md: 4, lg: "auto" }, mt: 6 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
        <Typography variant="subtitle1" component="h2" fontWeight="bold">
          Commissions d&apos;enquête et missions en cours
        </Typography>
        {/* Lien sur une ligne : c'est le titre qui passe à la ligne. */}
        <Button
          variant="text"
          component={Link}
          href="/dossiers?famille=controle"
          endIcon={<ArrowForwardIcon />}
          sx={{ flexShrink: 0, whiteSpace: "nowrap", ml: 1 }}
        >
          {/* Libellé court sur téléphone : le titre y tient sur deux lignes. */}
          <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
            Contrôle et enquêtes
          </Box>
          <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
            Tout voir
          </Box>
        </Button>
      </Box>
      <ControleBandeau organes={organes} />
    </Box>
  );
}
