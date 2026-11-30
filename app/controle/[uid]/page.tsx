import * as React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import Button from "@mui/material/Button";
import Link from "@/components/navigation/NavigationLink";
import Composition from "./Composition";
import { getActeur, type ReturnedActeur } from "@/data/getActeur";
import { CardLayout } from "@/components/folders/CardLayout";
import { MissionReunionsCard } from "@/components/folders/MissionReunionsCard";
import { getOrganeControle, type MembreControle, type RapportControle } from "@/data/mongo/controleAN";
import { getReunionsByOrgane } from "@/data/mongo/getMissionReunions";
import { getVideosDesReunions } from "@/data/getVideoReunion";
import { infoDialogContents } from "@/components/contents";
import { couleurControle, quandProchaine, statutControle } from "@/lib/controle";
import { SITE_URL } from "@/lib/site";
import { urlTexte } from "@/lib/sourcesAN";

/**
 * Page d'une commission d'enquête ou d'une mission d'information. La plupart
 * n'ont pas de dossier à l'Assemblée tant que leur rapport n'est pas déposé :
 * seulement un organe, sa composition et ses réunions. C'est ce que cette page
 * montre, avec les comptes rendus et les vidéos des auditions.
 */

// Réunions et composition : lues à chaque visite (avec le cache des données).
export const dynamic = "force-dynamic";


const dateLongue = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er ")
    : null;

/** Fonctions dans l'ordre d'affichage, et leur forme au masculin pluriel. */
const FONCTIONS: { cle: string; motif: RegExp; pluriel: string }[] = [
  { cle: "president", motif: /^pr[ée]sident/i, pluriel: "Présidents" },
  { cle: "rapporteur", motif: /^rapporteu/i, pluriel: "Rapporteurs" },
  { cle: "vice", motif: /^vice-pr[ée]sident/i, pluriel: "Vice-présidents" },
  { cle: "secretaire", motif: /^secr[ée]taire/i, pluriel: "Secrétaires" },
];

/**
 * Membres regroupés par fonction, avec un intitulé accordé : « Rapporteure »,
 * « Rapporteures » si elles sont toutes deux des femmes, « Rapporteurs »
 * sinon. Une fonction inconnue forme sa propre rubrique, en fin de liste.
 */
function grouperParFonction(membres: MembreControle[]) {
  const groupes: { cle: string; intitule: string; membres: MembreControle[] }[] = [];
  const parCle = new Map<string, MembreControle[]>();
  for (const m of membres) {
    const cle = FONCTIONS.find((f) => f.motif.test(m.qualite))?.cle ?? m.qualite;
    parCle.set(cle, [...(parCle.get(cle) ?? []), m]);
  }
  const ordre = [...FONCTIONS.map((f) => f.cle), ...[...parCle.keys()].filter((c) => !FONCTIONS.some((f) => f.cle === c))];
  for (const cle of ordre) {
    const liste = parCle.get(cle);
    if (!liste) continue;
    const libelles = [...new Set(liste.map((m) => m.qualite))];
    const intitule =
      liste.length === 1
        ? liste[0].qualite
        : libelles.length === 1
          ? `${libelles[0]}s`
          : FONCTIONS.find((f) => f.cle === cle)?.pluriel ?? libelles[0];
    groupes.push({ cle, intitule: intitule.charAt(0).toUpperCase() + intitule.slice(1).toLowerCase(), membres: liste });
  }
  return groupes;
}

/**
 * Encart d'un rapport déposé : nature, numéro, date, lien vers le PDF.
 * L'intitulé officiel (« Rapport d'information déposé en application de
 * l'article 145 du règlement… ») redirait le titre de la page : on s'en passe.
 */
function Rapport({ rapport, couleur }: { rapport: RapportControle; couleur: string }) {
  const nature = rapport.uid.startsWith("RAPP") ? "Rapport d'enquête" : "Rapport d'information";
  const numero = rapport.uid.match(/B(\d+)/)?.[1];
  // Le PDF directement : le dossier d'un rapport n'a souvent que ce document.
  const lecture = urlTexte(rapport.uid, { pdf: true });
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      spacing={{ xs: 1.5, sm: 2 }}
      alignItems={{ xs: "stretch", sm: "center" }}
      sx={{ border: "1px solid", borderColor: "grey.200", borderRadius: "12px", bgcolor: "white", p: 2 }}
    >
      <Stack direction="row" spacing={1.5} alignItems="flex-start" sx={{ minWidth: 0, flex: 1 }}>
        <DescriptionOutlinedIcon sx={{ color: couleur, fontSize: 22, mt: 0.125 }} />
        <Stack spacing={0.25} sx={{ minWidth: 0 }}>
          <Typography variant="body2" fontWeight="bold">
            {nature}
            {numero ? ` n°\u00a0${numero}` : null}
          </Typography>
          {rapport.dateDepot ? (
            <Typography variant="caption" color="text.secondary">
              Déposé le {dateLongue(rapport.dateDepot)}
            </Typography>
          ) : null}
        </Stack>
      </Stack>
      {/* Bouton plein, neutre : l'aboutissement des travaux, à lire. */}
      {lecture ? (
        <Button
          component="a"
          href={lecture}
          target="_blank"
          rel="noopener noreferrer"
          variant="contained"
          disableElevation
          endIcon={<OpenInNewIcon sx={{ fontSize: "1rem !important" }} />}
          sx={{
            flexShrink: 0,
            bgcolor: "grey.900",
            color: "white",
            borderRadius: "999px",
            textTransform: "none",
            fontWeight: 600,
            px: 2.25,
            "&:hover": { bgcolor: "grey.800" },
          }}
        >
          Lire le rapport (PDF)
        </Button>
      ) : null}
    </Stack>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ uid: string }> }): Promise<Metadata> {
  const { uid } = await params;
  const fiche = await getOrganeControle(uid);
  if (!fiche) return { title: "Contrôle et enquêtes — NosDéputés.fr" };
  return {
    title: `${fiche.organe.libelle} — NosDéputés.fr`,
    description: `${fiche.organe.typeLibelle} de l'Assemblée nationale : composition, auditions, comptes rendus et vidéos.`,
    alternates: { canonical: `${SITE_URL}/controle/${uid}` },
  };
}

export default async function PageControle({ params }: { params: Promise<{ uid: string }> }) {
  const { uid } = await params;
  const fiche = await getOrganeControle(uid);
  if (!fiche) notFound();
  const { organe, membres } = fiche;

  // Des plus récentes (et à venir) aux plus anciennes : sur des travaux en
  // cours, c'est l'actualité qu'on cherche d'abord.
  const reunions = [...(await getReunionsByOrgane(uid))].reverse();
  const videos = await getVideosDesReunions(reunions.map((r) => r.uid));
  // Toutes les réunions tenues à huis clos : ni vidéo ni compte rendu à attendre.
  const passees = reunions.filter((r) => r.date && Date.parse(r.date) < Date.now());
  const huisClos = passees.length > 0 && passees.every((r) => r.ouvertePresse === false && !r.compteRenduRefUid);
  // Même statut que la pastille de la liste « Contrôle et enquêtes ».
  const statut = statutControle(organe);
  const actif = statut === "en_cours";
  const depot = organe.rapportPublie ? organe.rapports[0]?.dateDepot ?? null : null;
  const { accent: couleur, pastilleFond, pastilleTexte, pastilleContour } = couleurControle(organe.type);
  const explication = infoDialogContents.organe[organe.type === "CNPE" ? "CNPE" : "MISINFO"]?.dialog;
  const simplesMembres = membres.filter((m) => /^membre/i.test(m.qualite));
  const groupesFonctions = grouperParFonction(membres.filter((m) => !/^membre/i.test(m.qualite)));
  // Même carte que les rapporteurs des dossiers : photo, nom, groupe politique.
  const acteurs = Object.fromEntries(
    (await Promise.all(membres.map(async (m) => [m.acteurUid, await getActeur(m.acteurUid)] as const))).filter(
      (e): e is readonly [string, ReturnedActeur] => e[1] !== null
    )
  );

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
      <Typography
        component={Link}
        href="/dossiers?famille=controle"
        variant="body2"
        color="text.secondary"
        sx={{ textDecoration: "none", "&:hover": { textDecoration: "underline" } }}
      >
        ← Contrôle et enquêtes
      </Typography>

      {/* En-tête */}
      <Stack spacing={1.5} sx={{ mt: 2, mb: 4, maxWidth: "80ch" }}>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Box
            component="span"
            sx={{ bgcolor: pastilleFond, color: pastilleTexte, boxShadow: pastilleContour, fontWeight: 600, fontSize: "0.75rem", borderRadius: "999px", px: 1.25, py: 0.4 }}
          >
            {organe.typeLibelle}
          </Box>
          <Box
            component="span"
            sx={{
              bgcolor: actif ? "#E8F5E9" : "grey.100",
              color: actif ? "#2E7D32" : "text.secondary",
              fontWeight: 600,
              fontSize: "0.75rem",
              borderRadius: "999px",
              px: 1.25,
              py: 0.4,
            }}
          >
            {organe.dateFin
              ? `Achevée le ${dateLongue(organe.dateFin)}`
              : depot
                ? `Rapport publié le ${dateLongue(depot)}`
                : actif
                  ? "Travaux en cours"
                  : "En pause"}
          </Box>
        </Stack>
        <Typography component="h1" sx={{ fontSize: { xs: "1.5rem", md: "2rem" }, fontWeight: "bold", lineHeight: 1.25 }}>
          {organe.libelle}
        </Typography>
        <Typography variant="body1" color="text.secondary">
          {[
            organe.dateDebut ? `Créée le ${dateLongue(organe.dateDebut)}` : null,
            organe.reunions30 > 0 ? `${organe.reunions30} réunion${organe.reunions30 > 1 ? "s" : ""} ces 30 derniers jours` : null,
            organe.prochaine ? `prochaine réunion ${quandProchaine(organe.prochaine)}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Typography>
        {huisClos ? (
          <Typography variant="body2" color="text.secondary" sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
            <LockOutlinedIcon sx={{ fontSize: 16 }} />
            {organe.type === "CNPE"
              ? `Les réunions de cette commission d'enquête se sont tenues à huis clos : ${organe.rapports.length ? "leurs conclusions figurent dans son rapport." : "leurs conclusions seront publiées dans son rapport."}`
              : `Les auditions de cette mission se ${organe.rapports.length ? "sont tenues" : "tiennent"} à huis clos, sans vidéo ni compte rendu : ${organe.rapports.length ? "leurs conclusions figurent dans son rapport." : "leurs conclusions seront publiées dans son rapport."}`}
          </Typography>
        ) : null}
        {organe.rapportEnCours ? (
          <Typography variant="body2" fontWeight={600} sx={{ color: couleur }}>
            Le rapport est en cours d&apos;examen : sa publication est proche.
          </Typography>
        ) : null}
        {/* Dossier d'une autre nature seulement : celui de l'organe renvoie ici. */}
        {organe.rapports.length === 0 && organe.dossierUid && !organe.dossiersRediriges.includes(organe.dossierUid) ? (
          <Typography
            component={Link}
            href={`/17/dossier/${organe.dossierUid}`}
            variant="body2"
            fontWeight={600}
            sx={{ color: "text.primary", alignSelf: "flex-start" }}
          >
            Voir le dossier →
          </Typography>
        ) : null}
      </Stack>

      {/* Rapport : l'aboutissement des travaux, en tête de page une fois déposé. */}
      {organe.rapports.length > 0 ? (
        <Stack spacing={1.25} sx={{ mb: 4, maxWidth: "80ch" }}>
          {organe.rapports.map((rapport) => (
            <Rapport key={rapport.uid} rapport={rapport} couleur={couleur} />
          ))}
        </Stack>
      ) : null}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 2fr) minmax(0, 1fr)" },
          gap: 3,
          alignItems: "start",
        }}
      >
        {/* Réunions et auditions */}
        <Box sx={{ minWidth: 0 }}>
          {reunions.length > 0 ? (
            <MissionReunionsCard reunions={reunions} linkBase={`/controle/${uid}/comptes-rendus`} videos={videos} />
          ) : (
            <CardLayout title="Réunions et auditions">
              <Typography variant="body2" color="text.secondary">
                Aucune réunion enregistrée pour le moment.
              </Typography>
            </CardLayout>
          )}
        </Box>

        {/* Composition et explication */}
        <Stack spacing={3} sx={{ minWidth: 0 }}>
          <CardLayout title={`Composition (${membres.length})`}>
            {membres.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Composition non disponible.
              </Typography>
            ) : (
              // Une rubrique par fonction, comme la carte « Rapporteurs » des
              // dossiers ; l'intitulé suit le genre donné par l'Assemblée.
              <Composition
                groupes={groupesFonctions.map((g) => ({ cle: g.cle, intitule: g.intitule, acteurUids: g.membres.map((m) => m.acteurUid) }))}
                membres={simplesMembres.map((m) => m.acteurUid)}
                acteurs={acteurs}
              />
            )}
          </CardLayout>
          {explication ? (
            <Box sx={{ bgcolor: "grey.100", borderRadius: "16px", p: 2 }}>
              <Typography variant="subtitle2" fontWeight="bold" sx={{ mb: 0.75 }}>
                {organe.type === "CNPE" ? "Qu'est-ce qu'une commission d'enquête ?" : "Qu'est-ce qu'une mission d'information ?"}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6, whiteSpace: "pre-line" }}>
                {explication}
              </Typography>
            </Box>
          ) : null}
        </Stack>
      </Box>
    </Container>
  );
}
