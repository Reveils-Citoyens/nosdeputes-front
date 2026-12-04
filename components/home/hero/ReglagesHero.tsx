"use client";
import * as React from "react";
import Box from "@mui/material/Box";

export const BALAYAGE_PAR_DEFAUT = 2000;
const CLE = "hero.balayage";

/**
 * Durée du balayage, réglable à l'œil en développement (curseur en bas à
 * droite) ; en production, toujours la valeur par défaut.
 */
export function useBalayage(): [number, (ms: number) => void] {
  const [ms, setMs] = React.useState(BALAYAGE_PAR_DEFAUT);
  React.useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    try {
      const v = Number(window.localStorage.getItem(CLE));
      if (v >= 100) setMs(v);
    } catch {
      // Stockage indisponible : on garde la valeur par défaut.
    }
  }, []);
  const regler = React.useCallback((v: number) => {
    setMs(v);
    try {
      window.localStorage.setItem(CLE, String(v));
    } catch {
      // Sans stockage, le réglage vaut pour la session.
    }
  }, []);
  return [ms, regler];
}

/** Curseur de réglage, affiché seulement en développement. */
export default function ReglagesHero({ balayage, onBalayage }: { balayage: number; onBalayage: (ms: number) => void }) {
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
      }}
    >
      <Box component="label" htmlFor="reglage-balayage" sx={{ display: "flex", justifyContent: "space-between", fontWeight: 600, mb: "6px" }}>
        <span>Balayage</span>
        <span>{balayage} ms</span>
      </Box>
      <input
        id="reglage-balayage"
        type="range"
        min={300}
        max={4000}
        step={100}
        value={balayage}
        onChange={(e) => onBalayage(Number(e.target.value))}
        style={{ width: "100%" }}
      />
      <Box sx={{ mt: "4px", color: "#52525B" }}>Réglage de développement, absent en production.</Box>
    </Box>
  );
}
