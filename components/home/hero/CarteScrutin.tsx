"use client";
import * as React from "react";
import Box from "@mui/material/Box";
import Link from "@/components/navigation/NavigationLink";
import { COULEURS_VOTE } from "./ScenePoints";
import type { PhaseVote } from "./etat";
import type { ScrutinTempsFort, TypeScrutinTempsFort } from "./types";

export const LARGEUR_CARTE = 330;
export const HAUTEUR_CARTE = 112;

const ETIQUETTES: Record<TypeScrutinTempsFort, string> = {
  solennel: "Scrutin solennel",
  serre: "Vote serré",
  participation: "Forte participation",
};

const TRANSFORMS: Record<PhaseVote, string> = {
  pre: "translateY(8px)",
  in: "none",
  release: "translateY(-4px)",
};

type Props = {
  scrutin: ScrutinTempsFort;
  phase: PhaseVote;
  gauche: string;
  y: number;
  reduit: boolean;
};

export default function CarteScrutin({ scrutin: v, phase, gauche, y, reduit }: Props) {
  const visible = phase === "in";
  const votants = Math.max(1, v.pour + v.contre + v.abstention);
  const pct = (n: number) => `${((n / votants) * 100).toFixed(1)}%`;
  return (
    <Box
      component={Link}
      href={v.url}
      aria-label={`Voir le scrutin : ${v.titre}`}
      tabIndex={visible ? 0 : -1}
      sx={{
        position: "absolute",
        zIndex: 2,
        width: LARGEUR_CARTE,
        boxSizing: "border-box",
        p: "14px 16px",
        bgcolor: "#FFFFFF",
        borderRadius: "16px",
        boxShadow: "0 1px 2px rgba(17,24,39,0.06), 0 12px 32px rgba(17,24,39,0.12)",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        textDecoration: "none",
        color: "#111827",
        "&:focus-visible": { outline: "2px solid #111827", outlineOffset: 2 },
      }}
      style={{
        left: gauche,
        top: y,
        opacity: visible ? 1 : 0,
        transform: reduit ? "none" : TRANSFORMS[phase],
        pointerEvents: visible ? "auto" : "none",
        transition: reduit
          ? "opacity 200ms linear"
          : "opacity 380ms cubic-bezier(.2,.8,.2,1), transform 420ms cubic-bezier(.2,.8,.2,1)",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "baseline", gap: "8px", minWidth: 0 }}>
        <Box
          component="span"
          sx={{
            flex: "none",
            fontSize: 11,
            lineHeight: "16px",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "#5B3FA8",
          }}
        >
          {ETIQUETTES[v.type]}
        </Box>
        <Box
          component="span"
          sx={{
            minWidth: 0,
            fontSize: 13,
            lineHeight: "18px",
            fontWeight: 600,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {v.titre}
        </Box>
      </Box>
      <Box aria-hidden="true" sx={{ display: "flex", height: 6, borderRadius: "3px", overflow: "hidden", bgcolor: "#F3F4F6" }}>
        <div style={{ background: COULEURS_VOTE[0], width: pct(v.pour) }} />
        <div style={{ background: COULEURS_VOTE[1], width: pct(v.contre) }} />
        <div style={{ background: COULEURS_VOTE[2], width: pct(v.abstention) }} />
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
        <Box component="span" sx={{ fontSize: 12, lineHeight: "16px", color: "#374151" }}>
          {v.pour} pour · {v.contre} contre · {v.abstention} abst.
        </Box>
        <Box
          component="span"
          sx={{ fontSize: 12, lineHeight: "16px", fontWeight: 700 }}
          style={{ color: v.adopte ? "#2F855A" : "#C53030" }}
        >
          {v.adopte ? "Adopté" : "Rejeté"}
        </Box>
      </Box>
      <Box sx={{ fontSize: 11, lineHeight: "15px", color: "#6B7280" }}>
        {v.nonVotants} non-votants, pas forcément absents
      </Box>
    </Box>
  );
}
