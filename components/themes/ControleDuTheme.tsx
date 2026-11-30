import * as React from "react";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { getOrganesControle } from "@/data/mongo/controleAN";
import { organesDesThemes } from "@/data/themesControle";
// La liste est un composant client ; le statut se calcule ici, côté serveur.
import { ControleListe } from "@/components/folderHomePage/ControleTravaux";
import { statutControle } from "@/lib/controle";

/**
 * Commissions d'enquête et missions d'information d'un thème (ou des thèmes
 * d'un domaine), sous les dossiers : mêmes lignes que la liste « Contrôle et
 * enquêtes » de /dossiers, les travaux en cours d'abord.
 */
export async function ControleDuTheme({ themes }: { themes: string | readonly string[] }) {
  const liste = typeof themes === "string" ? [themes] : themes;
  // Déjà triées : actives (par activité), puis des plus récentes aux plus anciennes.
  const organes = organesDesThemes(await getOrganesControle(), liste);
  if (organes.length === 0) return null;
  const enCours = organes.filter((o) => statutControle(o) === "en_cours").length;

  return (
    <Box sx={{ mt: 6 }}>
      <Divider sx={{ mb: 4 }} />
      <Stack spacing={2}>
        <Box>
          <Typography
            variant="overline"
            sx={{ fontWeight: "bold", letterSpacing: "0.08em", color: "grey.700", display: "block", mb: 0.5 }}
          >
            Commissions d&apos;enquête et missions d&apos;information
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {organes.length === 1
              ? "Une instance de contrôle de l'Assemblée sur ce sujet"
              : `${organes.length} instances de contrôle de l'Assemblée sur ce sujet`}
            {enCours > 0 ? `, dont ${enCours} en cours.` : "."}
          </Typography>
        </Box>
        <ControleListe organes={organes} />
      </Stack>
    </Box>
  );
}
