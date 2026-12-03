"use client";
import * as React from "react";
import Box from "@mui/material/Box";

type Props = { seance: string; nbSeances: number };

// Texte sur la pastille grise : presque-noir en opacité, jamais un gris.
const ENCRE = "#111827";
const ENCRE_SECONDAIRE = "rgba(17,24,39,0.72)";

export default function LegendeTempsForts({ seance, nbSeances }: Props) {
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
      sx={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", gap: "12px" }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          height: 32,
          pl: "12px",
          pr: "14px",
          borderRadius: 999,
          bgcolor: "#F3F4F6",
          color: ENCRE_SECONDAIRE,
          whiteSpace: "nowrap",
          fontSize: 13,
        }}
      >
        <Box
          component="span"
          aria-hidden="true"
          sx={{
            flex: "none",
            width: 8,
            height: 8,
            borderRadius: "4px",
            bgcolor: "#7B5CC0",
            boxShadow: "0 0 0 3px rgba(123,92,192,0.2)",
          }}
        />
        <span>Temps forts des {nbSeances} dernières séances ·</span>
        <Box component="span" sx={{ fontWeight: 600, color: ENCRE }}>
          {seance}
        </Box>
      </Box>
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
          p: "6px 0",
          fontFamily: "inherit",
          fontSize: 13,
          color: "#374151",
          textDecoration: "underline",
          textUnderlineOffset: "3px",
          cursor: "pointer",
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
            bottom: 44,
            left: "50%",
            width: 420,
            ml: "-210px",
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
            accéléré. La sélection est automatique, aucune n&apos;est faite à la main.
          </div>
          <div>
            <Box component="span" sx={{ fontWeight: 600, color: ENCRE }}>Citations</Box> : interventions
            de députés, hors présidence de séance et formules de procédure, qui ont suscité le plus de
            réactions notées au compte rendu.
          </div>
          <div>
            <Box component="span" sx={{ fontWeight: 600, color: ENCRE }}>Votes</Box> : scrutins
            solennels, votes les plus serrés et scrutins à plus forte participation.
          </div>
          <Box sx={{ color: "#6B7280" }}>
            Source : comptes rendus et scrutins publics de l&apos;Assemblée nationale.
          </Box>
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
