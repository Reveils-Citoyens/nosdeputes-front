"use client";
import * as React from "react";
import Box from "@mui/material/Box";

type Props = {
  nbSeances: number;
  /** Lien « Comment c'est choisi ? » seul (téléphone : la légende est dans la carte). */
  seulementLien?: boolean;
};

const ENCRE = "#18181B"; // Gray/900
const GRIS = "#71717A"; // Gray/500

export default function LegendeTempsForts({ nbSeances, seulementLien = false }: Props) {
  const [ouvert, setOuvert] = React.useState(false);
  const racine = React.useRef<HTMLDivElement>(null);
  const bouton = React.useRef<HTMLButtonElement>(null);
  const idPanneau = "hero-temps-forts-methode";

  React.useEffect(() => {
    if (!ouvert) return;
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOuvert(false);
        bouton.current?.focus();
      }
    };
    const surClic = (e: MouseEvent) => {
      if (racine.current && !racine.current.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener("keydown", surTouche);
    document.addEventListener("mousedown", surClic);
    return () => {
      document.removeEventListener("keydown", surTouche);
      document.removeEventListener("mousedown", surClic);
    };
  }, [ouvert]);

  return (
    <Box
      ref={racine}
      sx={{
        position: "relative",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "center",
        gap: "8px 4px",
        fontSize: 14,
        lineHeight: "16px",
        color: GRIS,
      }}
    >
      {!seulementLien && <span>Résumé des temps forts des {nbSeances} dernières séances.</span>}
      <Box
        component="button"
        type="button"
        ref={bouton}
        aria-expanded={ouvert}
        aria-controls={idPanneau}
        onClick={() => setOuvert((o) => !o)}
        sx={{
          border: 0,
          bgcolor: "transparent",
          p: 0,
          fontFamily: "inherit",
          fontSize: "inherit",
          lineHeight: "inherit",
          color: "inherit",
          textDecoration: "underline",
          textUnderlineOffset: "3px",
          cursor: "pointer",
          "&:focus-visible": { outline: `2px solid ${ENCRE}`, outlineOffset: 2, borderRadius: "2px" },
        }}
      >
        Comment c&apos;est choisi ?
      </Box>
      {ouvert && (
        <Box
          id={idPanneau}
          role="dialog"
          aria-label="Comment sont choisis ces temps forts"
          sx={{
            position: "absolute",
            bottom: 28,
            left: "50%",
            // Centré sur le lien ; sur téléphone, la largeur de l'écran moins 16 px de chaque côté.
            width: "min(420px, calc(100vw - 32px))",
            transform: "translateX(-50%)",
            zIndex: 7,
            boxSizing: "border-box",
            p: "16px 20px",
            bgcolor: "#FFFFFF",
            borderRadius: "16px",
            border: "1px solid #E5E7EB",
            boxShadow: "0 16px 40px rgba(17,24,39,0.14)",
            textAlign: "left",
            fontSize: 13,
            lineHeight: "20px",
            color: "#374151",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          <Box sx={{ fontSize: 14, fontWeight: 700, color: ENCRE }}>Comment sont choisis ces temps forts</Box>
          <div>
            Les {nbSeances} dernières séances plénières dont le compte rendu est publié sont rejouées en
            accéléré. Les extraits sont choisis automatiquement.
          </div>
          <div>
            <Box component="span" sx={{ fontWeight: 600, color: ENCRE }}>Citations</Box> : sélection
            d&apos;interventions de députés, hors présidence de séance et formules de procédure, qui ont suscité le plus de
            réactions notées au compte rendu.
          </div>
          <div>
            <Box component="span" sx={{ fontWeight: 600, color: ENCRE }}>Votes</Box> : sélection parmi
            les scrutins solennels, les votes les plus serrés et les scrutins à plus forte participation.
          </div>
          <Box
            component="button"
            type="button"
            onClick={() => {
              setOuvert(false);
              bouton.current?.focus();
            }}
            sx={{
              alignSelf: "flex-start",
              mt: "4px",
              p: "8px 14px",
              borderRadius: 999,
              border: "1px solid #E5E7EB",
              bgcolor: "#FFFFFF",
              fontFamily: "inherit",
              fontSize: 13,
              fontWeight: 600,
              color: ENCRE,
              cursor: "pointer",
            }}
          >
            Fermer
          </Box>
        </Box>
      )}
    </Box>
  );
}
