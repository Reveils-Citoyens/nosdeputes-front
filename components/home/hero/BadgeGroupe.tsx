import * as React from "react";
import Box from "@mui/material/Box";

/** Graphie des sigles dans le badge (maquette Figma « Badge groupe 17e »). */
const GRAPHIE: Record<string, string> = { ECOS: "EcoS", DEM: "Dem" };

export function sigleGroupe(abrev: string): string {
  return GRAPHIE[abrev.toUpperCase()] ?? abrev;
}

/** Badge d'un groupe politique : sigle blanc sur la couleur du groupe. */
export default function BadgeGroupe({ abrev, couleur }: { abrev: string; couleur: string }) {
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        flex: "none",
        px: "8px",
        py: "2px",
        borderRadius: 999,
        color: "#FFFFFF",
        fontSize: 10,
        lineHeight: "16px",
        fontWeight: 700,
        letterSpacing: "0.1px",
        whiteSpace: "nowrap",
      }}
      style={{ background: couleur }}
    >
      {sigleGroupe(abrev)}
    </Box>
  );
}
