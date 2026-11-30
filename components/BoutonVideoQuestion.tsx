"use client";
import * as React from "react";
import Box from "@mui/material/Box";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";

/**
 * Bouton « Vidéo » d'une question orale, dans l'en-tête replié de sa carte.
 *
 * - Sa place est réservée dès l'affichage (bouton invisible pendant la
 *   recherche ou sans vidéo) : son arrivée ne décale ni le titre ni la ligne.
 * - L'en-tête d'une carte est déjà un <button> : un bouton imbriqué serait du
 *   HTML invalide. D'où un <span role="button">, activable au clavier.
 * - Le clic ne déplie pas la carte.
 */
export default function BoutonVideoQuestion({
  disponible,
  libelle,
  onLire,
}: {
  disponible: boolean;
  /** Intitulé de la question, pour le nom accessible. */
  libelle: string;
  onLire: () => void;
}) {
  return (
    <Box
      component="span"
      role={disponible ? "button" : undefined}
      aria-hidden={!disponible}
      tabIndex={disponible ? 0 : -1}
      aria-label={disponible ? `Voir la vidéo de la question « ${libelle} »` : undefined}
      onClick={(event: React.MouseEvent) => {
        event.stopPropagation();
        if (disponible) onLire();
      }}
      onKeyDown={(event: React.KeyboardEvent) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        if (disponible) onLire();
      }}
      onFocus={(event: React.FocusEvent) => event.stopPropagation()}
      sx={{
        visibility: disponible ? "visible" : "hidden",
        display: "inline-flex",
        alignItems: "center",
        gap: 0.25,
        height: 24,
        pl: 0.5,
        pr: 1,
        border: "1px solid",
        borderColor: "grey.900",
        borderRadius: 999,
        bgcolor: "grey.900",
        color: "white",
        fontSize: "0.75rem",
        fontWeight: 600,
        lineHeight: 1,
        whiteSpace: "nowrap",
        flexShrink: 0,
        cursor: "pointer",
        "&:hover": { bgcolor: "grey.800" },
        "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
      }}
    >
      <PlayArrowRoundedIcon sx={{ fontSize: 16 }} aria-hidden />
      Vidéo
    </Box>
  );
}
