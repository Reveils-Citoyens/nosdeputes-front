"use client";

import * as React from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CheckIcon from "@mui/icons-material/Check";

/**
 * Barre de filtres des listes de la fiche député (votes, amendements,
 * questions) : recherche à gauche, filtres en pastilles de même hauteur à
 * droite, puis une ligne qui dit ce qui est affiché. Un filtre qui s'écarte
 * du réglage par défaut passe en noir.
 */

/** Hauteur commune du champ de recherche et des filtres. */
export const HAUTEUR_FILTRE = 40;
const NOIR = "#1A1A1B";
const BORDURE = "#c4c4c4";

/** Ordre des listes : le plus récent d'abord par défaut. */
export type Ordre = "recent" | "ancien";
export const OPTIONS_ORDRE: [Ordre, string][] = [
  // Courts et sans accord : valent pour les votes comme pour les questions.
  ["recent", "Du plus récent"],
  ["ancien", "Du plus ancien"],
];

/** Recherche et filtres ; sur téléphone, les filtres passent sous la recherche et à la ligne. */
export function BarreFiltres({ recherche, children }: { recherche: React.ReactNode; children: React.ReactNode }) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) auto" },
        gap: 1.25,
        alignItems: "center",
      }}
    >
      {recherche}
      <Stack direction="row" alignItems="center" gap={1} sx={{ flexWrap: "wrap" }}>
        {children}
      </Stack>
    </Box>
  );
}

/** Filtre à bascule : noir avec une coche quand il est actif. */
export function PastilleFiltre({
  actif,
  onChange,
  children,
}: {
  actif: boolean;
  onChange: (actif: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      variant="outlined"
      aria-pressed={actif}
      onClick={() => onChange(!actif)}
      startIcon={actif ? <CheckIcon sx={{ fontSize: "1rem !important" }} /> : undefined}
      sx={{
        height: HAUTEUR_FILTRE,
        flexShrink: 0,
        borderRadius: "999px",
        px: 1.75,
        textTransform: "none",
        fontWeight: 500,
        fontSize: "0.85rem",
        whiteSpace: "nowrap",
        color: actif ? "#fff" : "text.primary",
        bgcolor: actif ? NOIR : "white",
        borderColor: actif ? NOIR : BORDURE,
        "& .MuiButton-startIcon": { mr: 0.5 },
        "&:hover": {
          bgcolor: actif ? "#333" : "grey.50",
          borderColor: actif ? "#333" : "grey.600",
        },
      }}
    >
      {children}
    </Button>
  );
}

/**
 * Chevron du menu, tracé au trait : l'icône MUI, pleine, paraissait plus
 * grasse que le texte. MUI lui passe la classe qui le place et le retourne
 * à l'ouverture.
 */
function Chevron({ className }: { className?: string }) {
  return (
    <svg className={className} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <path
        d="M2.5 4.5 6 8l3.5-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Menu en pastille. Noir quand sa valeur s'écarte de `valeurParDefaut` :
 * on voit d'un coup d'œil quels filtres restreignent la liste.
 */
export function SelectFiltre<V extends string>({
  valeur,
  onChange,
  options,
  ariaLabel,
  valeurParDefaut = "" as V,
}: {
  valeur: V;
  onChange: (valeur: V) => void;
  options: [V, string][];
  ariaLabel: string;
  valeurParDefaut?: V;
}) {
  const actif = valeur !== valeurParDefaut;
  return (
    <Select
      value={valeur}
      onChange={(event) => onChange(event.target.value as V)}
      displayEmpty
      size="small"
      IconComponent={Chevron}
      inputProps={{ "aria-label": ariaLabel }}
      sx={{
        height: HAUTEUR_FILTRE,
        flexShrink: 0,
        borderRadius: "999px",
        fontSize: "0.85rem",
        color: actif ? "#fff" : "text.primary",
        bgcolor: actif ? NOIR : "white",
        "& .MuiOutlinedInput-notchedOutline": { borderColor: actif ? NOIR : BORDURE },
        // Le SVG fait 12 px : centré verticalement, à la place de l'icône de 24 px.
        "& .MuiSelect-icon": { color: "inherit", right: 14, top: "calc(50% - 6px)" },
        "& .MuiSelect-select": { pl: 1.75 },
      }}
    >
      {options.map(([v, libelle]) => (
        <MenuItem key={v || "tous"} value={v}>
          {libelle}
        </MenuItem>
      ))}
    </Select>
  );
}

/**
 * « 12 questions · sans réponse, plus anciennes d'abord » et, quand les
 * filtres s'écartent des réglages par défaut, « Effacer les filtres ».
 */
export function LigneResultat({
  total,
  unite,
  resume,
  aide,
  onEffacer,
}: {
  total?: number;
  /** Singulier et pluriel : ["vote", "votes"]. */
  unite: [string, string];
  resume: (string | false | null | undefined)[];
  /** Icône d'aide en fin de ligne (infobulle), sans ajouter de ligne. */
  aide?: React.ReactNode;
  /** Absent quand les filtres sont aux réglages par défaut. */
  onEffacer?: () => void;
}) {
  const texte = resume.filter(Boolean).join(", ");
  return (
    <Stack
      direction="row"
      alignItems="baseline"
      flexWrap="wrap"
      useFlexGap
      columnGap={1.5}
      rowGap={0.5}
      aria-live="polite"
      sx={{ mt: 2, minHeight: 21 }}
    >
      {/* Total absent des réponses de repli de l'API : pas de compte plutôt qu'une erreur. */}
      {typeof total === "number" ? (
        <Typography variant="body2" color="text.secondary">
          <Box component="strong" sx={{ color: "text.primary" }}>
            {total.toLocaleString("fr-FR")} {total > 1 ? unite[1] : unite[0]}
          </Box>
          {texte ? ` · ${texte}` : null}
          {aide}
        </Typography>
      ) : null}
      {onEffacer ? (
        <Typography
          component="button"
          type="button"
          variant="body2"
          onClick={onEffacer}
          sx={{
            border: 0,
            p: 0,
            bgcolor: "transparent",
            color: "text.secondary",
            textDecoration: "underline",
            textUnderlineOffset: 2,
            cursor: "pointer",
            "&:hover": { color: "text.primary" },
          }}
        >
          Effacer les filtres
        </Typography>
      ) : null}
    </Stack>
  );
}
