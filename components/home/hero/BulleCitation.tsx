"use client";
import * as React from "react";
import Box from "@mui/material/Box";
import Link from "@/components/navigation/NavigationLink";
import type { Rect } from "./geometrie";
import type { PhaseBulle } from "./etat";

export const LARGEUR_BULLE = 300;

type Props = {
  rect: Rect;
  /** `left` CSS de la bulle (voir gauche() dans geometrie.ts). */
  gauche: string;
  phase: PhaseBulle;
  couleur: string;
  initiales: string;
  nom: string;
  groupe: string;
  quand: string;
  texte: string;
  didascalie: string | null;
  url: string;
  reduit: boolean;
};

const TRANSFORMS: Record<PhaseBulle, string> = {
  pre: "translateY(8px) scale(0.97)",
  in: "none",
  out: "translateY(-6px) scale(0.98)",
};

export default function BulleCitation(p: Props) {
  const visible = p.phase === "in";
  return (
    <Box
      component={Link}
      href={p.url}
      aria-label={`Lire l'intervention de ${p.nom} dans le compte rendu`}
      tabIndex={visible ? 0 : -1}
      sx={{
        position: "absolute",
        zIndex: 4,
        width: LARGEUR_BULLE,
        boxSizing: "border-box",
        p: "12px 16px 14px",
        bgcolor: "#FFFFFF",
        borderRadius: "16px",
        boxShadow: "0 1px 2px rgba(17,24,39,0.06), 0 8px 24px rgba(17,24,39,0.12)",
        textDecoration: "none",
        color: "#111827",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        "&:focus-visible": { outline: "2px solid #111827", outlineOffset: 2 },
      }}
      style={{
        left: p.gauche,
        top: p.rect.y,
        opacity: visible ? 1 : 0,
        transform: p.reduit ? "none" : TRANSFORMS[p.phase],
        pointerEvents: visible ? "auto" : "none",
        transition: p.reduit
          ? "opacity 200ms linear"
          : "opacity 380ms cubic-bezier(.2,.8,.2,1), transform 420ms cubic-bezier(.2,.8,.2,1)",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <Box
          aria-hidden="true"
          sx={{
            flex: "none",
            width: 24,
            height: 24,
            borderRadius: "12px",
            color: "#FFFFFF",
            fontSize: 10,
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          style={{ background: p.couleur }}
        >
          {p.initiales}
        </Box>
        <Box sx={{ minWidth: 0, fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {p.nom}
        </Box>
        <Box
          sx={{ flex: "none", fontSize: 11, fontWeight: 700, color: "#FFFFFF", px: "8px", py: "2px", borderRadius: 999, whiteSpace: "nowrap" }}
          style={{ background: p.couleur }}
        >
          {p.groupe}
        </Box>
        <Box sx={{ flex: "none", ml: "auto", fontSize: 11, color: "#6B7280", whiteSpace: "nowrap" }}>{p.quand}</Box>
      </Box>
      <Box sx={{ fontSize: 15, lineHeight: "21px" }}>« {p.texte} »</Box>
      {p.didascalie && (
        <Box sx={{ fontSize: 12, lineHeight: "16px", fontStyle: "italic", color: "#6B7280" }}>
          {p.didascalie}
        </Box>
      )}
    </Box>
  );
}

/** Trait du siège à la bulle. */
export function TraitBulle({
  gauche,
  y,
  longueur,
  angle,
  couleur,
  visible,
}: {
  gauche: string;
  y: number;
  longueur: number;
  angle: number;
  couleur: string;
  visible: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        zIndex: 3,
        left: gauche,
        top: `${(y - 1).toFixed(1)}px`,
        width: `${longueur.toFixed(1)}px`,
        height: 2,
        borderRadius: 1,
        transformOrigin: "0 50%",
        transform: `rotate(${angle.toFixed(2)}deg)`,
        background: couleur,
        opacity: visible ? 0.55 : 0,
        pointerEvents: "none",
        transition: "opacity 380ms ease",
      }}
    />
  );
}
