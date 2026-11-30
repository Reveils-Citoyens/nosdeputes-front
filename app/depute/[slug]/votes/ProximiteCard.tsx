"use client";

import * as React from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Collapse from "@mui/material/Collapse";
import CardContent from "@mui/material/CardContent";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import InfoDialogIcon from "@/components/InfoDialog/InfoDialogIcon";
import { GLOSSAIRE } from "@/data/glossaire";
import type { MetriqueActeur, PeriodeStatistique } from "@/data/mongo/getStatistiquesMetriques";
import {
  classerProximites,
  formaterTaux,
  ordreHemicycle,
  type Perimetre,
  type ProximiteGroupe,
} from "@/lib/proximite";

const LIBELLES_PERIODE: Partial<Record<PeriodeStatistique, string>> = {
  LEGISLATURE: "Toute la législature",
  LAST_YEAR: "12 derniers mois",
  LAST_SIX_MONTHS: "6 derniers mois",
  MANDAT: "Durée du mandat",
};

const GRIS = "#78909C";

/** Ligne d'un groupe : pastille, barre à la couleur du groupe, taux. */
function LigneGroupe({
  groupe,
  perimetre,
  nom,
  libelle,
  propre,
}: {
  groupe: ProximiteGroupe & { taux: number };
  perimetre: Perimetre;
  nom: string;
  /** Nom complet du groupe : les sigles ne disent rien à la plupart des lecteurs. */
  libelle?: string;
  propre?: boolean;
}) {
  const [accords, base] = groupe[perimetre] ?? [0, 0];
  const couleur = groupe.couleur ?? GRIS;
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "72px minmax(0, 1fr) 48px",
        gap: 1.25,
        alignItems: "center",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {/* Infobulle collée à la pastille : le nom du groupe. */}
      <Tooltip title={libelle ? `${groupe.groupe} — ${libelle}` : groupe.groupe} placement="top" arrow>
        <Box
          component="span"
          tabIndex={0}
          sx={{
            bgcolor: couleur,
            color: "#fff",
            fontWeight: 600,
            fontSize: "0.7rem",
            borderRadius: "999px",
            px: 1,
            py: 0.25,
            textAlign: "center",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            cursor: "help",
            "&:focus-visible": { outline: "2px solid", outlineColor: "text.primary", outlineOffset: 2 },
          }}
        >
          {groupe.groupe}
        </Box>
      </Tooltip>
      {/* Le détail suit le curseur : la barre est longue, une infobulle
          centrée apparaîtrait loin de l'endroit survolé. */}
      <Tooltip
        followCursor
        title={`${nom} a voté comme la ligne du groupe ${libelle ? `${groupe.groupe} (${libelle})` : groupe.groupe} lors de ${accords.toLocaleString("fr-FR")} des ${base.toLocaleString("fr-FR")} scrutins où ce groupe avait une ligne.`}
      >
        <Box
          tabIndex={0}
          sx={{
            position: "relative",
            height: 12,
            borderRadius: 1,
            bgcolor: "#E4E4E7",
            cursor: "help",
            // Son groupe, repère de la lecture : entouré.
            outline: propre ? "2px solid #1A1A1B" : "none",
            outlineOffset: 1,
            "&:focus-visible": { outline: "2px solid", outlineColor: "text.primary", outlineOffset: 2 },
          }}
        >
          <Box
            sx={{
              position: "absolute",
              inset: "0 auto 0 0",
              width: `${groupe.taux}%`,
              bgcolor: couleur,
              borderRadius: 1,
            }}
          />
        </Box>
      </Tooltip>
      <Typography variant="body2" fontWeight={600} sx={{ textAlign: "right" }}>
        {formaterTaux(groupe.taux)}
      </Typography>
    </Box>
  );
}

/** Sigle d'un groupe en pastille, dans la phrase de résumé. */
function Pastille({ groupe, libelle }: { groupe: ProximiteGroupe; libelle?: string }) {
  return (
    <Tooltip title={libelle ? `${groupe.groupe} — ${libelle}` : groupe.groupe} placement="top" arrow>
      <Box
        component="span"
        sx={{
          display: "inline-block",
          bgcolor: groupe.couleur ?? GRIS,
          color: "#fff",
          fontWeight: 600,
          fontSize: "0.68rem",
          lineHeight: 1,
          borderRadius: "999px",
          px: 1,
          py: 0.5,
          verticalAlign: "1px",
          cursor: "help",
        }}
      >
        {groupe.groupe}
      </Box>
    </Tooltip>
  );
}

/**
 * Les groupes de la gauche à la droite de l'hémicycle, une barre chacun, de
 * hauteur proportionnelle à la proximité : le profil du député se lit sans
 * déplier le détail.
 */
function Spectre({ groupes }: { groupes: (ProximiteGroupe & { taux: number })[] }) {
  const ordonnes = [...groupes].sort((a, b) => ordreHemicycle(a.groupe, b.groupe));
  return (
    <Box
      role="img"
      aria-label={`Proximité avec chaque groupe, de la gauche à la droite : ${ordonnes
        .map((g) => `${g.groupe} ${formaterTaux(g.taux)}`)
        .join(", ")}`}
      sx={{ display: "flex", alignItems: "flex-end", gap: "3px", height: 34, flexShrink: 0 }}
    >
      {ordonnes.map((g) => (
        <Tooltip key={g.groupe} title={`${g.groupe} : ${formaterTaux(g.taux)}`} placement="top" arrow>
          <Box
            sx={{
              width: 7,
              height: Math.max(3, Math.round((34 * g.taux) / 100)),
              bgcolor: g.couleur ?? GRIS,
              borderRadius: "2px",
            }}
          />
        </Tooltip>
      ))}
    </Box>
  );
}

/**
 * Proximité de vote du député avec chaque groupe (onglet Votes) : la part des
 * scrutins où il a voté comme la ligne de ce groupe. Utile surtout pour les
 * groupes de coalition (LIOT, GDR), dont l'écart à la ligne dit peu de chose.
 *
 * Repliée par défaut en un bandeau d'une ligne (résumé et profil gauche-droite),
 * pour laisser la place à la liste des votes ; le bouton déplie les barres de
 * chaque groupe, son propre groupe en tête comme repère. Dépliée d'emblée si
 * l'adresse porte l'ancre #proximite.
 */
export default function ProximiteCard({
  metriques,
  nom,
  libelles = {},
}: {
  metriques: MetriqueActeur[];
  nom: string;
  /** Nom complet des groupes, par sigle. */
  libelles?: Record<string, string>;
}) {
  const periodes = (["LAST_YEAR", "LAST_SIX_MONTHS", "LEGISLATURE", "MANDAT"] as PeriodeStatistique[]).filter((p) =>
    metriques.some((m) => m.periode === p && m.groupes?.length)
  );
  const [periode, setPeriode] = React.useState<PeriodeStatistique | undefined>(periodes[0]);
  const [perimetre, setPerimetre] = React.useState<Perimetre>("tous");
  const [ouvert, setOuvert] = React.useState(false);

  React.useEffect(() => {
    if (window.location.hash === "#proximite") setOuvert(true);
  }, []);

  // Pas encore calculé (avant le premier import nocturne) : rien à montrer.
  if (!periode) return null;

  const metrique = metriques.find((m) => m.periode === periode);
  const { propre, autres } = classerProximites(metrique?.groupes ?? [], perimetre, metrique?.groupeAbrev);
  const premier = autres[0];
  const dernier = autres[autres.length - 1];

  const tous = propre ? [propre, ...autres] : autres;

  return (
    <Card
      id="proximite"
      variant="outlined"
      sx={{ borderRadius: 3, borderColor: "#e0e0e0", boxShadow: "none", mb: 3, scrollMarginTop: 120 }}
    >
      <CardContent sx={{ display: "grid", gap: 1.5, py: 1.5, "&:last-child": { pb: 1.5 } }}>
        <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap gap={1.75}>
          {tous.length ? <Spectre groupes={tous} /> : null}
          <Box sx={{ flex: "1 1 260px", minWidth: 0 }}>
            <Stack direction="row" alignItems="center" spacing={0.25}>
              <Typography variant="caption" component="h2" fontWeight={600} color="text.secondary">
                Proximité de vote avec les groupes · {LIBELLES_PERIODE[periode]}
                {perimetre === "solennels" ? ", scrutins solennels" : ""}
              </Typography>
              <InfoDialogIcon category="depute" item="proximite_groupes" sx={{ p: 0.25, fontSize: "0.85rem" }} />
            </Stack>
            {premier ? (
              <Typography variant="body2">
                Hors de son groupe, {nom} vote le plus souvent comme{" "}
                <Pastille groupe={premier} libelle={libelles[premier.groupe]} /> <strong>{formaterTaux(premier.taux)}</strong>,
                le moins souvent comme <Pastille groupe={dernier} libelle={libelles[dernier.groupe]} />{" "}
                <strong>{formaterTaux(dernier.taux)}</strong>.
              </Typography>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Trop peu de scrutins sur la période pour comparer ses votes à ceux des groupes.
              </Typography>
            )}
          </Box>
          {tous.length ? (
            <Button
              variant="outlined"
              color="inherit"
              size="small"
              onClick={() => setOuvert((o) => !o)}
              aria-expanded={ouvert}
              aria-controls="proximite-detail"
              endIcon={
                <ExpandMoreIcon sx={{ transition: "transform .2s", transform: ouvert ? "rotate(180deg)" : "none" }} />
              }
              sx={{
                borderRadius: "999px",
                borderColor: "#e0e0e0",
                textTransform: "none",
                fontWeight: 600,
                whiteSpace: "nowrap",
                width: { xs: "100%", sm: "auto" },
              }}
            >
              {ouvert ? "Replier" : `Voir les ${tous.length} groupes`}
            </Button>
          ) : null}
        </Stack>

        <Collapse in={ouvert} unmountOnExit>
          <Box id="proximite-detail" sx={{ display: "grid", gap: 1.5, borderTop: "1px solid #e0e0e0", pt: 1.5 }}>
            {/* Réglages du détail : sans objet tant qu'il est replié. */}
            <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap gap={1}>
              <ToggleButtonGroup
                size="small"
                exclusive
                value={perimetre}
                onChange={(_e, valeur: Perimetre | null) => valeur && setPerimetre(valeur)}
                aria-label="Scrutins pris en compte"
                sx={{ "& .MuiToggleButton-root": { textTransform: "none", py: 0.25, px: 1.25, fontSize: "0.8rem" } }}
              >
                <ToggleButton value="tous">Tous les scrutins publics</ToggleButton>
                <ToggleButton value="solennels">
                  {/* Dans le bouton : un ToggleButtonGroup n'accepte que des ToggleButton pour enfants. */}
                  <Tooltip title={GLOSSAIRE["scrutin-public-solennel"].definitionCourte} placement="top" arrow>
                    <span>Scrutins solennels</span>
                  </Tooltip>
                </ToggleButton>
              </ToggleButtonGroup>
              {periodes.length > 1 ? (
                <Select
                  size="small"
                  value={periode}
                  onChange={(e) => setPeriode(e.target.value as PeriodeStatistique)}
                  aria-label="Période"
                  sx={{ fontSize: "0.8rem", borderRadius: "50px", "& .MuiSelect-select": { py: 0.5 } }}
                >
                  {periodes.map((p) => (
                    <MenuItem key={p} value={p}>
                      {LIBELLES_PERIODE[p]}
                    </MenuItem>
                  ))}
                </Select>
              ) : null}
            </Stack>

            <Box sx={{ display: "grid", gap: 0.75 }}>
              {/* Son groupe en tête, entouré : le repère de la lecture. */}
              {propre ? (
                <Box sx={{ mb: 0.5 }}>
                  <LigneGroupe groupe={propre} perimetre={perimetre} nom={nom} libelle={libelles[propre.groupe]} propre />
                </Box>
              ) : null}
              {autres.map((g) => (
                <LigneGroupe key={g.groupe} groupe={g} perimetre={perimetre} nom={nom} libelle={libelles[g.groupe]} />
              ))}
            </Box>
          </Box>
        </Collapse>
      </CardContent>
    </Card>
  );
}
