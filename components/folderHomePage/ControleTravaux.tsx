"use client";

import * as React from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { OrganeControle } from "@/data/mongo/controleAN";
import DossierBadge from "@/components/folders/DossierBadge";
import { couleurControle, quandProchaine, statutControle } from "@/lib/controle";

export { statutControle };

/**
 * Travaux de contrôle sur la page /dossiers : commissions d'enquête et
 * missions d'information, classées par leur activité (réunions), à part des
 * textes de loi dont le classement repose sur les amendements et les scrutins.
 */


const lienControle = (uid: string) => `/controle/${uid}`;

function Pastille({ type, children }: { type: string; children: React.ReactNode }) {
  const { pastilleFond, pastilleTexte, pastilleContour } = couleurControle(type);
  return (
    <Box
      component="span"
      sx={{
        alignSelf: "flex-start",
        bgcolor: pastilleFond,
        color: pastilleTexte,
        boxShadow: pastilleContour,
        fontWeight: 600,
        fontSize: "0.68rem",
        borderRadius: "999px",
        px: 1,
        py: 0.25,
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </Box>
  );
}

/** Réunions par semaine sur cinq semaines, de la plus ancienne à la plus récente. */
function Histogramme({ valeurs, couleur }: { valeurs: number[]; couleur: string }) {
  return (
    <Stack
      direction="row"
      alignItems="flex-end"
      spacing="2px"
      role="img"
      aria-label={`Réunions par semaine, sur ${valeurs.length} semaines : ${valeurs.join(", ")}`}
      sx={{ height: 9, flexShrink: 0 }}
    >
      {/* Hauteur des capitales (9 px) : posé sur la ligne de base du texte
          voisin, l'histogramme se lit comme un mot de la ligne. */}
      {valeurs.map((v, i) => (
        <Box key={i} sx={{ width: 4, height: Math.max(2, Math.min(9, v * 2)), borderRadius: "1px", bgcolor: v ? couleur : "grey.300" }} />
      ))}
    </Stack>
  );
}

function prochaineOuRapport(o: OrganeControle): string | null {
  if (o.prochaine) return `Prochaine réunion ${quandProchaine(o.prochaine)}`;
  if (o.rapportEnCours) return "Rapport en cours d'examen, publication à venir";
  return null;
}

/**
 * Carte du bandeau. Ses blocs ont une hauteur fixe (titre sur trois lignes,
 * prochaine réunion sur une) : toutes les cartes ont la même hauteur, quelle
 * que soit la largeur, et le squelette de chargement peut la reproduire.
 */
function Carte({ organe }: { organe: OrganeControle }) {
  const { accent: couleur } = couleurControle(organe.type);
  // Date courte (« mer. 2 déc., 15 h ») : tient sur une ligne même étroite.
  const suite = organe.prochaine
    ? `Prochaine : ${quandProchaine(organe.prochaine, { court: true })}`
    : organe.rapportEnCours
      ? "Rapport en cours d'examen"
      : null;
  return (
    <Box
      component={Link}
      href={lienControle(organe.uid)}
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 1,
        p: 1.5,
        border: "1px solid",
        borderColor: "grey.200",
        borderRadius: "12px",
        bgcolor: "white",
        color: "inherit",
        textDecoration: "none",
        minWidth: 0,
        scrollSnapAlign: "start",
        transition: "border-color 0.15s",
        "&:hover": { borderColor: couleur },
      }}
    >
      <Pastille type={organe.type}>{organe.typeLibelle}</Pastille>
      <Typography
        variant="body2"
        fontWeight="bold"
        sx={{
          lineHeight: 1.35,
          height: "4.05em",
          // Un peu d'air sous le titre, même sur trois lignes : avec le seul
          // écart de la carte, l'histogramme collait à la dernière ligne.
          mb: 0.75,
          display: "-webkit-box",
          WebkitLineClamp: 3,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
        }}
      >
        {organe.objet}
      </Typography>
      <Stack direction="row" alignItems="baseline" spacing={0.75}>
        <Histogramme valeurs={organe.histogramme} couleur={couleur} />
        <Typography variant="caption" color="text.secondary">
          {organe.reunions30} réunion{organe.reunions30 > 1 ? "s" : ""} en 30 jours
        </Typography>
      </Stack>
      <Typography variant="caption" fontWeight={600} noWrap sx={{ color: couleur, display: "block", minHeight: "1.66em" }}>
        {suite ?? " "}
      </Typography>
    </Box>
  );
}

/**
 * Bandeau des trois travaux de contrôle les plus actifs, au-dessus des textes
 * de la vue par défaut. Sans titre : la pastille « Contrôle et enquêtes »,
 * juste au-dessus, en donne le contexte et mène à la liste complète.
 * Défile horizontalement sur téléphone.
 */
export function ControleBandeau({ organes }: { organes: OrganeControle[] }) {
  const actifs = organes.filter((o) => o.score > 0 && !o.rapportPublie);
  if (actifs.length === 0) return null;
  return (
    <Box
      component="section"
      aria-label="Commissions d'enquête et missions d'information les plus actives"
      sx={{
        mb: 2.5,
        display: "grid",
        gap: 1.25,
        gridTemplateColumns: { xs: "none", md: "repeat(3, minmax(0, 1fr))" },
        gridAutoFlow: { xs: "column", md: "row" },
        gridAutoColumns: { xs: "82%", md: "auto" },
        overflowX: { xs: "auto", md: "visible" },
        scrollSnapType: { xs: "x mandatory", md: "none" },
        pb: { xs: 0.5, md: 0 },
      }}
    >
      {actifs.slice(0, 3).map((o) => (
        <Carte key={o.uid} organe={o} />
      ))}
    </Box>
  );
}

/** Ligne de la liste « Contrôle et enquêtes », au format des lignes de dossiers. */
function Ligne({ organe }: { organe: OrganeControle }) {
  const { accent: couleur } = couleurControle(organe.type);
  const actif = organe.score > 0 && !organe.rapportPublie;
  const suite = prochaineOuRapport(organe);
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er ");
  const depot = organe.rapportPublie ? organe.rapports[0]?.dateDepot : null;
  const periode = depot
    ? `Rapport publié le ${date(depot)}`
    : organe.dateFin
      ? `Achevée le ${date(organe.dateFin)}`
      : organe.dateDebut
        ? `Créée le ${date(organe.dateDebut)}`
        : null;
  return (
    <Link href={lienControle(organe.uid)} style={{ textDecoration: "none", color: "inherit" }}>
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ p: 1.25, borderRadius: "10px", "&:hover": { bgcolor: "grey.50" } }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" fontWeight="bold" noWrap>
            {organe.libelle}
          </Typography>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mt: 0.25 }}>
            <Typography variant="caption" color="text.secondary">
              {organe.typeLibelle}
            </Typography>
            {actif ? (
              <Typography variant="caption" color="text.secondary">
                · {organe.reunions30} réunion{organe.reunions30 > 1 ? "s" : ""} en 30 jours
              </Typography>
            ) : periode ? (
              <Typography variant="caption" color="text.secondary">
                · {periode}
              </Typography>
            ) : null}
            {suite ? (
              <Typography variant="caption" fontWeight={600} sx={{ color: couleur }}>
                · {suite}
              </Typography>
            ) : null}
          </Stack>
        </Box>
        {/* Même pastille de statut que les dossiers de la liste. */}
        <DossierBadge badge={statutControle(organe)} />
      </Stack>
    </Link>
  );
}

/** Liste complète des travaux de contrôle (famille « Contrôle et enquêtes »). */
export function ControleListe({ organes }: { organes: OrganeControle[] }) {
  if (organes.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
        Aucune commission d&apos;enquête ni mission d&apos;information ne correspond.
      </Typography>
    );
  }
  return (
    <Stack spacing={0.5}>
      {organes.map((o) => (
        <Ligne key={o.uid} organe={o} />
      ))}
    </Stack>
  );
}
