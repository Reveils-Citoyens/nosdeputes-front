import * as React from "react";
import Box from "@mui/material/Box";
import BadgeGroupe from "./BadgeGroupe";

type Props = {
  /** `left` CSS (voir gauche() dans geometrie.ts) et haut du siège à l'écran. */
  gauche: string;
  y: number;
  nom: string;
  abrev: string;
  couleur: string;
};

/** Étiquette « Nom [GROUPE] » au-dessus du siège trouvé par la recherche. */
export default function EtiquetteSiege({ gauche, y, nom, abrev, couleur }: Props) {
  return (
    <Box
      aria-hidden="true"
      sx={{
        position: "absolute",
        zIndex: 4,
        transform: "translate(-50%, -100%)",
        display: "flex",
        alignItems: "center",
        gap: "6px",
        pl: "8px",
        pr: "2px",
        py: "2px",
        borderRadius: 9999,
        bgcolor: "#18181B",
        pointerEvents: "none",
      }}
      style={{ left: gauche, top: Math.round(y) }}
    >
      <Box component="span" sx={{ color: "#FFFFFF", fontSize: 12, lineHeight: "16px", fontWeight: 600, whiteSpace: "nowrap" }}>
        {nom}
      </Box>
      <BadgeGroupe abrev={abrev} couleur={couleur} />
    </Box>
  );
}
