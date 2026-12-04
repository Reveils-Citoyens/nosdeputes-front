"use client";
import * as React from "react";
import Box from "@mui/material/Box";

export type Reglages = {
  /** Durée du balayage gauche → droite, en ms. */
  balayage: number;
  /** Part du balayage pour la cascade dans chaque tranche, de 0 à 1. */
  cascade: number;
};

export const REGLAGES_PAR_DEFAUT: Reglages = { balayage: 2000, cascade: 0.45 };
// Clé versionnée : un ancien réglage mémorisé ne masque pas les nouvelles valeurs par défaut.
const CLE = "hero.reglages.v2";

/**
 * Réglages du balayage, ajustables à l'œil en développement (curseurs en bas
 * à droite) ; en production, toujours les valeurs par défaut.
 */
export function useReglages(): [Reglages, (r: Reglages) => void] {
  const [reglages, setReglages] = React.useState(REGLAGES_PAR_DEFAUT);
  React.useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    try {
      const v = JSON.parse(window.localStorage.getItem(CLE) ?? "null");
      if (v && v.balayage >= 100 && v.cascade >= 0 && v.cascade <= 1) setReglages(v);
    } catch {
      // Stockage indisponible ou valeur illisible : valeurs par défaut.
    }
  }, []);
  const regler = React.useCallback((r: Reglages) => {
    setReglages(r);
    try {
      window.localStorage.setItem(CLE, JSON.stringify(r));
    } catch {
      // Sans stockage, le réglage vaut pour la session.
    }
  }, []);
  return [reglages, regler];
}

/** Curseurs de réglage, affichés seulement en développement. */
export default function ReglagesHero({ reglages, onChange }: { reglages: Reglages; onChange: (r: Reglages) => void }) {
  if (process.env.NODE_ENV !== "development") return null;
  return (
    <Box
      sx={{
        position: "fixed",
        right: 16,
        bottom: 16,
        zIndex: 1300,
        width: 260,
        p: "12px 14px",
        bgcolor: "#FFFFFF",
        border: "1px solid #D4D4D8",
        borderRadius: "12px",
        boxShadow: "0 8px 24px rgba(26,32,44,0.12)",
        fontSize: 12,
        lineHeight: "16px",
        color: "#18181B",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      <Curseur
        id="reglage-balayage"
        libelle="Balayage"
        valeur={`${reglages.balayage} ms`}
        min={300}
        max={4000}
        step={100}
        value={reglages.balayage}
        onChange={(v) => onChange({ ...reglages, balayage: v })}
      />
      <Curseur
        id="reglage-cascade"
        libelle="Cascade dans la tranche"
        valeur={`${Math.round(reglages.cascade * 100)} %`}
        min={0}
        max={60}
        step={5}
        value={Math.round(reglages.cascade * 100)}
        onChange={(v) => onChange({ ...reglages, cascade: v / 100 })}
      />
      <Box sx={{ color: "#52525B" }}>Réglages de développement, absents en production.</Box>
    </Box>
  );
}

function Curseur(p: {
  id: string;
  libelle: string;
  valeur: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <Box component="label" htmlFor={p.id} sx={{ display: "flex", justifyContent: "space-between", fontWeight: 600, mb: "6px" }}>
        <span>{p.libelle}</span>
        <span>{p.valeur}</span>
      </Box>
      <input
        id={p.id}
        type="range"
        min={p.min}
        max={p.max}
        step={p.step}
        value={p.value}
        onChange={(e) => p.onChange(Number(e.target.value))}
        style={{ width: "100%" }}
      />
    </div>
  );
}
