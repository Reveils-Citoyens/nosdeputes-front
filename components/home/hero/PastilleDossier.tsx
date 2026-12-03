"use client";
import * as React from "react";
import Box from "@mui/material/Box";
import Link from "@/components/navigation/NavigationLink";
import IconeDossier from "./IconeDossier";
import type { DossierTempsFort } from "./types";

type Props = {
  dossier: DossierTempsFort;
  /** `left` CSS du rond (voir gauche() dans geometrie.ts) et centre vertical. */
  gauche: string;
  y: number;
  /** Côté vers lequel la capsule s'ouvre. */
  cote: "gauche" | "droite";
  actif: boolean;
  sourdine: boolean;
  derive: { dx: number; dy: number };
  reduit: boolean;
};

export function largeurCapsule(court: string): number {
  return Math.min(320, Math.round(68 + Math.max(court.length * 7.9, 92)));
}

/**
 * Pastille d'icône ; celle du dossier en discussion s'ouvre en capsule
 * « En discussion · titre court ». La capsule apparaît en fondu et glisse depuis
 * le rond : seuls opacity et transform sont animés, pas la largeur.
 */
export default function PastilleDossier({ dossier, gauche, y, cote, actif, sourdine, derive, reduit }: Props) {
  const versDroite = cote === "gauche";
  const largeur = largeurCapsule(dossier.court);
  const opacite = sourdine ? (actif ? 1 : 0.12) : actif ? 1 : 0.72;
  return (
    <Box
      component={Link}
      href={dossier.url}
      aria-label={`Ouvrir le dossier : ${dossier.titre}`}
      sx={{
        position: "absolute",
        zIndex: 2,
        width: 48,
        height: 48,
        textDecoration: "none",
        color: "#111827",
        borderRadius: "24px",
        "&:focus-visible": { outline: "2px solid #111827", outlineOffset: 2 },
      }}
      style={{
        left: gauche,
        top: y - 24,
        opacity: opacite,
        transform: `translate(${derive.dx}px, ${derive.dy}px)`,
        transition: reduit ? "none" : "opacity 400ms ease, transform 2400ms ease-in-out",
      }}
    >
      {/* Capsule ouverte, derrière le rond. */}
      <Box
        aria-hidden="true"
        sx={{
          position: "absolute",
          top: 0,
          height: 48,
          boxSizing: "border-box",
          borderRadius: "24px",
          bgcolor: "#FFFFFF",
          border: "1px solid #111827",
          boxShadow: "0 2px 8px rgba(17,24,39,0.06)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          whiteSpace: "nowrap",
          overflow: "hidden",
        }}
        style={{
          width: largeur,
          left: versDroite ? 0 : undefined,
          right: versDroite ? undefined : 0,
          paddingLeft: versDroite ? 47 : 16,
          paddingRight: versDroite ? 16 : 47,
          textAlign: versDroite ? "left" : "right",
          opacity: actif ? 1 : 0,
          transform: actif ? "none" : `translateX(${versDroite ? -12 : 12}px) scale(0.96)`,
          transformOrigin: versDroite ? "24px 50%" : `${largeur - 24}px 50%`,
          transition: reduit ? "none" : "opacity 320ms ease, transform 520ms cubic-bezier(.2,.8,.2,1)",
        }}
      >
        <Box component="span" sx={{ fontSize: 11, lineHeight: "14px", color: "#6B7280" }}>
          {sourdine ? "Dossier" : "En discussion"}
        </Box>
        <Box component="span" sx={{ fontSize: 14, lineHeight: "18px", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis" }}>
          {dossier.court}
        </Box>
      </Box>
      {/* Rond de l'icône. Ouvert, il se fond dans la capsule. */}
      <Box
        sx={{
          position: "absolute",
          inset: 0,
          boxSizing: "border-box",
          borderRadius: "24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
        style={{
          background: actif ? "transparent" : "#FFFFFF",
          border: actif ? "1px solid transparent" : "1px solid #E5E7EB",
          boxShadow: actif ? "none" : "0 2px 8px rgba(17,24,39,0.06)",
        }}
      >
        <IconeDossier icone={dossier.icone} />
      </Box>
    </Box>
  );
}
