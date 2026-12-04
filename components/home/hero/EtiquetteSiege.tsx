"use client";
import * as React from "react";
import Box from "@mui/material/Box";
import BadgeGroupe from "./BadgeGroupe";

export type CibleEtiquette = {
  /** Centre du siège, en % du cadre de l'hémicycle (voir enPourcentage). */
  left: string;
  top: string;
  nom: string;
  abrev: string;
  couleur: string;
};

/** Commande de l'étiquette : la cible (null : elle s'efface). */
export type EtiquetteHandle = { afficher: (cible: CibleEtiquette | null) => void };

const GLISSEMENT = "transform 140ms cubic-bezier(.2,.8,.2,1)";
const FONDU = "opacity 120ms ease-out";

/**
 * Étiquette « Nom [GROUPE] » au-dessus du siège survolé. Elle reste montée :
 * d'un député à l'autre, elle glisse jusqu'au nouveau siège ; elle apparaît
 * et disparaît en fondu, sur place.
 *
 * Piloté par afficher() : la hero ne re-rend pas à chaque siège survolé.
 *
 * Le calque d'ancrage fait la taille du cadre : un translate en % de sa
 * propre taille vaut donc un % du cadre. Seul le transform est animé.
 */
const EtiquetteSiege = React.forwardRef<EtiquetteHandle, { reduit: boolean }>(function EtiquetteSiege({ reduit }, ref) {
  // État local : un survol ne re-rend que l'étiquette, pas la hero.
  const [cible, setCible] = React.useState<CibleEtiquette | null>(null);
  React.useImperativeHandle(ref, () => ({ afficher: setCible }), []);
  // Dernière cible : l'étiquette s'efface avec son contenu, sans sauter.
  const derniere = React.useRef<CibleEtiquette | null>(null);
  if (cible) derniere.current = cible;
  // Glisse seulement si elle était déjà visible : une apparition se fait sur place.
  const visible = React.useRef(false);
  const glisse = visible.current && cible !== null && !reduit;
  React.useEffect(() => {
    visible.current = cible !== null;
  });

  const c = cible ?? derniere.current;
  if (!c) return null;
  return (
    <Box
      aria-hidden="true"
      sx={{ position: "absolute", inset: 0, zIndex: 4, pointerEvents: "none" }}
      style={{
        transform: `translate(${c.left}, ${c.top})`,
        opacity: cible ? 1 : 0,
        transition: glisse ? `${GLISSEMENT}, ${FONDU}` : FONDU,
      }}
    >
      <Box
        sx={{
          position: "absolute",
          left: 0,
          top: 0,
          // Au-dessus du siège, en dégageant le point survolé (8 px de rayon).
          transform: "translate(-50%, calc(-100% - 14px))",
          display: "flex",
          alignItems: "center",
          gap: "6px",
          pl: "8px",
          pr: "2px",
          py: "2px",
          borderRadius: 9999,
          bgcolor: "#18181B",
        }}
      >
        <Box component="span" sx={{ color: "#FFFFFF", fontSize: 12, lineHeight: "16px", fontWeight: 600, whiteSpace: "nowrap" }}>
          {c.nom}
        </Box>
        <BadgeGroupe abrev={c.abrev} couleur={c.couleur} />
      </Box>
    </Box>
  );
});

export default EtiquetteSiege;
