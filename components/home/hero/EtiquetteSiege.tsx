import * as React from "react";
import Box from "@mui/material/Box";
import BadgeGroupe from "./BadgeGroupe";

type Props = {
  /** Centre du siège soulevé, en % du cadre de l'hémicycle (voir enPourcentage). */
  left: string;
  top: string;
  nom: string;
  abrev: string;
  couleur: string;
};

/** Étiquette « Nom [GROUPE] » au-dessus du siège trouvé par la recherche. */
export default function EtiquetteSiege({ left, top, nom, abrev, couleur }: Props) {
  return (
    <Box
      aria-hidden="true"
      sx={{
        position: "absolute",
        zIndex: 4,
        // Au-dessus du siège, en dégageant l'anneau de recherche (20 px de rayon).
        transform: "translate(-50%, calc(-100% - 24px))",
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
      style={{ left, top }}
    >
      <Box component="span" sx={{ color: "#FFFFFF", fontSize: 12, lineHeight: "16px", fontWeight: 600, whiteSpace: "nowrap" }}>
        {nom}
      </Box>
      <BadgeGroupe abrev={abrev} couleur={couleur} />
    </Box>
  );
}
