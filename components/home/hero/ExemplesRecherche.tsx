"use client";
import * as React from "react";
import Box from "@mui/material/Box";

export const RYTHME_EXEMPLES = {
  frappeMin: 110,
  frappeMax: 220,
  pause: 3600,
  effacement: 52,
  entreDeux: 760,
  clignotement: 530,
  fixe: 6000,
} as const;

type Props = {
  exemples: [string, string][];
  reduit: boolean;
  taille?: number;
};

type Phase = "frappe" | "pause" | "effacement";

/**
 * Exemples qui s'écrivent puis s'effacent dans la barre de recherche, à la
 * place du texte indicatif. Purement décoratif : aria-hidden, le champ garde
 * son aria-label.
 */
export default function ExemplesRecherche({ exemples, reduit, taille = 16 }: Props) {
  const [i, setI] = React.useState(0);
  // Rendu serveur et mouvement réduit : l'exemple complet, sans curseur.
  const [n, setN] = React.useState<number>(Number.MAX_SAFE_INTEGER);
  const [curseur, setCurseur] = React.useState(false);
  const phase = React.useRef<Phase>("pause");

  React.useEffect(() => {
    if (!exemples.length) return;
    if (reduit) {
      setN(Number.MAX_SAFE_INTEGER);
      setCurseur(false);
      const t = setInterval(() => setI((x) => (x + 1) % exemples.length), RYTHME_EXEMPLES.fixe);
      return () => clearInterval(t);
    }

    let vivant = true;
    let t: ReturnType<typeof setTimeout>;
    let idx = 0;
    let lettres = exemples[0][1].length;
    phase.current = "pause";
    setI(0);
    setN(lettres);
    setCurseur(true);

    const tic = () => {
      if (!vivant) return;
      const mot = exemples[idx][1];
      let attente: number;
      if (phase.current === "frappe") {
        if (lettres < mot.length) {
          lettres++;
          setN(lettres);
          setCurseur(true);
          attente = RYTHME_EXEMPLES.frappeMin + Math.random() * (RYTHME_EXEMPLES.frappeMax - RYTHME_EXEMPLES.frappeMin);
        } else {
          phase.current = "pause";
          attente = RYTHME_EXEMPLES.pause;
        }
      } else if (phase.current === "pause") {
        phase.current = "effacement";
        setCurseur(true);
        attente = 0;
      } else if (lettres > 0) {
        lettres--;
        setN(lettres);
        attente = RYTHME_EXEMPLES.effacement;
      } else {
        phase.current = "frappe";
        idx = (idx + 1) % exemples.length;
        setI(idx);
        attente = RYTHME_EXEMPLES.entreDeux;
      }
      t = setTimeout(tic, attente);
    };
    // Le premier exemple est déjà écrit (rendu serveur) : on commence par la pause.
    t = setTimeout(tic, RYTHME_EXEMPLES.pause);
    const clignote = setInterval(() => {
      if (phase.current === "pause") setCurseur((c) => !c);
    }, RYTHME_EXEMPLES.clignotement);
    return () => {
      vivant = false;
      clearTimeout(t);
      clearInterval(clignote);
    };
  }, [exemples, reduit]);

  const ex = exemples[i % Math.max(1, exemples.length)];
  if (!ex) return null;
  return (
    <Box
      aria-hidden="true"
      sx={{
        display: "flex",
        alignItems: "center",
        height: 24,
        whiteSpace: "nowrap",
        overflow: "hidden",
        color: "#71717A", // Gray/500
        fontSize: taille,
        lineHeight: "24px",
      }}
    >
      <span>{ex[0]}</span>
      <Box component="span" sx={{ ml: "6px", color: "#18181B" }}>
        {ex[1].slice(0, n)}
      </Box>
      <Box
        component="span"
        sx={{ display: "inline-block", width: 2, height: 20, ml: "2px", borderRadius: "1px", bgcolor: "#18181B" }}
        style={{ opacity: !reduit && curseur ? 1 : 0 }}
      />
    </Box>
  );
}
