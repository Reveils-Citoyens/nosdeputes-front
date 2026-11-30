"use client";
import * as React from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import InfoDialogIcon from "@/components/InfoDialog/InfoDialogIcon";
import WeeklyActivityChart, {
  HACHURE,
  SEGMENTS,
  type VarianteActivite,
} from "./WeeklyActivityChart";
import { dateLongue, type PeriodeMandat } from "@/lib/periodesMandat";
import {
  FENETRES,
  useAgregateWeeklyStats,
  type FenetreActivite,
} from "./useAgregateWeeklyStats";
import type { StatistiqueHebdomadaire } from "@/data/mongo/getStatistiquesHebdomadaires";
import { SelectFiltre } from "@/components/filtres/FiltresListe";

/**
 * Deux bandes plutôt qu'un menu déroulant par indicateur : voir les deux en même
 * temps est ce qui permet de comprendre un député actif en commission et discret
 * en séance.
 *
 * Tout le texte explicatif vit dans le (i), comme pour les cartes de
 * statistiques. Seule reste à l'écran la légende, qui n'est pas du commentaire
 * mais la clé de lecture : le gris ne veut pas dire la même chose dans les deux
 * bandes — une absence constatée en commission, une présence inconnue en séance.
 */
const BANDES: { variante: VarianteActivite; titre: string; info: string }[] = [
  {
    variante: "hemicycle",
    titre: "Séance publique",
    info: "activite_seance_publique",
  },
  {
    variante: "commission",
    titre: "Commissions",
    info: "activite_commission",
  },
];

const FENETRES_ORDONNEES = Object.keys(FENETRES) as FenetreActivite[];

export default function WeeklyActivitySectionClient(props: {
  acteurUid: string;
  statistiques: StatistiqueHebdomadaire[];
  periodes?: PeriodeMandat[];
  mandatAcheve?: boolean;
  motifFin?: "gouvernement";
}) {
  // Mandat achevé : les 12 derniers mois peuvent tomber entièrement après son
  // départ ; toute la législature montre son mandat en entier.
  const fenetreParDefaut: FenetreActivite = props.mandatAcheve ? "LEGISLATURE" : "LAST_YEAR";
  const [fenetre, setFenetre] = React.useState<FenetreActivite>(fenetreParDefaut);
  const { dataset } = useAgregateWeeklyStats(props, fenetre);
  const avecHorsMandat = dataset.some((semaine) => semaine.horsMandat);
  const finMandat = props.mandatAcheve ? props.periodes?.at(-1)?.fin : null;

  return (
    <Box sx={{ mt: 1 }}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ mb: 0.5 }}
      >
        <Typography variant="subtitle1" fontWeight="bold" component="h2">
          Activité hebdomadaire
        </Typography>
        <SelectFiltre
          valeur={fenetre}
          onChange={setFenetre}
          options={FENETRES_ORDONNEES.map((clef): [FenetreActivite, string] => [clef, FENETRES[clef].label])}
          ariaLabel="Période"
          valeurParDefaut={fenetreParDefaut}
        />
      </Stack>

      {finMandat ? (
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
          {props.motifFin === "gouvernement"
            ? `Mandat de député interrompu le ${dateLongue(finMandat)} par l’entrée au Gouvernement`
            : `Mandat achevé le ${dateLongue(finMandat)}`}
          {" "}: les semaines suivantes sont hachurées.
        </Typography>
      ) : null}

      <Stack spacing={1.5}>
        {BANDES.map((bande) => (
          <Box key={bande.variante}>
            {/* Titre et légende alignés sur la ligne de base du texte : centrés,
                la légende (plus petite) paraissait un ou deux pixels trop haut. */}
            <Stack
              direction="row"
              alignItems="baseline"
              flexWrap="wrap"
              sx={{ columnGap: 1.5, rowGap: 0.5 }}
            >
              <Stack direction="row" alignItems="center" spacing={0.25}>
                <Typography variant="body2" fontWeight={600}>
                  {bande.titre}
                </Typography>
                <InfoDialogIcon category="depute" item={bande.info} />
              </Stack>

              {SEGMENTS[bande.variante].map((segment) => (
                <ElementLegende key={segment.clef} fond={segment.couleur} libelle={segment.label} />
              ))}
              {avecHorsMandat ? (
                <ElementLegende
                  fond={`repeating-linear-gradient(45deg, ${HACHURE} 0 2px, transparent 2px 4px)`}
                  libelle="Hors mandat"
                />
              ) : null}
            </Stack>

            <WeeklyActivityChart dataset={dataset} variante={bande.variante} />
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

/**
 * Élément de légende : la pastille dans le texte (en ligne), pour que
 * l'élément ait la ligne de base de son libellé et s'aligne sur le titre.
 */
function ElementLegende({ fond, libelle }: { fond: string; libelle: string }) {
  return (
    <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
      <Box
        component="span"
        sx={{
          display: "inline-block",
          width: 10,
          height: 10,
          mr: 0.5,
          borderRadius: "2px",
          background: fond,
          // Centrée sur les minuscules du libellé.
          verticalAlign: "-1px",
        }}
      />
      {libelle}
    </Typography>
  );
}
