import * as React from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import ScheduleOutlinedIcon from "@mui/icons-material/ScheduleOutlined";
import { CardLayout } from "@/components/folders/CardLayout";
import type { MissionReunion } from "@/data/mongo/getMissionReunions";
import type { Video } from "@/data/getVideoReunion";
import BoutonVideoReunion from "@/components/BoutonVideoReunion";
import LienSource from "@/components/LienSource";
import DossierBadge from "@/components/folders/DossierBadge";
import { urlCompteRendu } from "@/lib/sourcesAN";

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/**
 * Pourquoi une réunion passée n'a ni vidéo ni compte rendu : à huis clos, il
 * n'y en aura pas (son contenu n'est connu que par le rapport) ; publique, le
 * compte rendu paraît avec plusieurs semaines de retard. Sans cette mention,
 * l'absence de bouton passait pour un manque du site.
 */
function absenceExpliquee(r: MissionReunion, aUneVideo: boolean): { icone: React.ReactNode; texte: string } | null {
  const passee = !!r.date && Date.parse(r.date) < Date.now();
  if (!passee || r.compteRenduRefUid) return null;
  if (r.ouvertePresse === false && !aUneVideo) {
    return { icone: <LockOutlinedIcon sx={{ fontSize: 14 }} />, texte: "À huis clos : ni vidéo ni compte rendu" };
  }
  return { icone: <ScheduleOutlinedIcon sx={{ fontSize: 14 }} />, texte: "Compte rendu à paraître" };
}

/** « À venir » ou « Aujourd'hui » à côté de la date (jour de Paris). */
function statutDate(iso: string | null): "a_venir" | "aujourdhui" | null {
  if (!iso) return null;
  const jour = (d: Date) => d.toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  if (jour(date) === jour(new Date())) return "aujourdhui";
  return date.getTime() > Date.now() ? "a_venir" : null;
}

export function MissionReunionsCard({
  reunions,
  linkBase,
  videos = {},
}: {
  reunions: MissionReunion[];
  /** Base d'URL des liens compte rendu (ex. tab dossier "/L/dossier/ID/comptes-rendus"). */
  linkBase: string;
  /**
   * Vidéos par uid de réunion. Toutes n'en ont pas : environ huit auditions de
   * commission d'enquête sur dix sont filmées, et l'archive du diffuseur ne
   * conserve qu'un an. Une réunion absente de cet objet n'affiche pas de bouton.
   */
  videos?: Record<string, Video>;
}) {
  return (
    <CardLayout title={`Réunions et auditions (${reunions.length})`}>
      <Stack divider={<Box sx={{ borderTop: "1px solid", borderColor: "grey.100" }} />} spacing={2}>
        {reunions.map((r) => {
          const dateLabel = formatDate(r.date);
          const absence = absenceExpliquee(r, !!videos[r.uid]);
          const quand = statutDate(r.date);
          // « Salle à déterminer » n'a de sens qu'avant la réunion : passée, la
          // salle ne sera plus renseignée, on ne l'affiche pas.
          const passee = !!r.date && Date.parse(r.date) < Date.now();
          const lieu = passee && r.lieu && /à\s+déterminer/i.test(r.lieu) ? null : r.lieu;
          return (
            <Box key={r.uid}>
              <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: r.odj.length ? 1 : 0 }}>
                <EventOutlinedIcon sx={{ fontSize: 18, color: "primary.main" }} />
                <Typography variant="body2" fontWeight="bold">
                  {dateLabel ?? "Date à préciser"}
                </Typography>
                {quand ? <DossierBadge badge={quand} /> : null}
              </Stack>

              {r.odj.length > 0 && (
                <Stack spacing={0.5} sx={{ pl: 3.25 }}>
                  {r.odj.map((ligne, i) => (
                    <Typography key={i} variant="body2" color="text.secondary" sx={{ lineHeight: 1.55 }}>
                      {/* Première lettre en capitale : l'Assemblée les écrit en minuscule. */}
                      {ligne.charAt(0).toUpperCase() + ligne.slice(1)}
                    </Typography>
                  ))}
                </Stack>
              )}

              {lieu && (
                <Stack direction="row" alignItems="center" spacing={0.75} sx={{ pl: 3.25, mt: 0.75 }}>
                  <PlaceOutlinedIcon sx={{ fontSize: 14, color: "grey.500" }} />
                  <Typography variant="caption" color="text.secondary">
                    {lieu}
                  </Typography>
                </Stack>
              )}

              {/* Vidéo, compte rendu et, à défaut, la raison de son absence : sur
                  une seule ligne. */}
              {(r.compteRenduRefUid || videos[r.uid] || absence) && (
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1.5}
                  flexWrap="wrap"
                  useFlexGap
                  sx={{ pl: 3.25, mt: 1 }}
                >
                  {videos[r.uid] && (
                    <BoutonVideoReunion
                      video={videos[r.uid]}
                      legende={
                        dateLabel ? `Réunion du ${dateLabel}` : "Réunion"
                      }
                      taille="liste"
                    />
                  )}
                  {r.compteRenduRefUid && (
                    <Typography
                      component={Link}
                      href={`${linkBase}/${r.compteRenduRefUid}`}
                      data-umami-event="compte-rendu-ouvert"
                      data-umami-event-source="dossier"
                      variant="caption"
                      sx={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 0.5,
                        color: "primary.main",
                        fontWeight: 600,
                        textDecoration: "none",
                        "&:hover": { textDecoration: "underline" },
                      }}
                    >
                      <DescriptionOutlinedIcon sx={{ fontSize: 15 }} />
                      Lire le compte rendu
                    </Typography>
                  )}
                  <LienSource href={urlCompteRendu(r.compteRenduRefUid)} type="compte-rendu-commission">
                    Compte rendu officiel
                  </LienSource>
                  {absence ? (
                    <Stack direction="row" alignItems="center" spacing={0.5} sx={{ color: "text.secondary" }}>
                      {absence.icone}
                      <Typography variant="caption">{absence.texte}</Typography>
                    </Stack>
                  ) : null}
                </Stack>
              )}
            </Box>
          );
        })}
      </Stack>
    </CardLayout>
  );
}
