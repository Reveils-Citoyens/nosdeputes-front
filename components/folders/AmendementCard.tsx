"use client";
import * as React from "react";
import {
  Typography,
  Stack,
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Avatar,
  Box,
  Paper,
  Alert,
  Button,
  Skeleton,
  Tooltip,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import HowToVoteOutlinedIcon from "@mui/icons-material/HowToVoteOutlined";
import StatusChip from "@/components/StatusChip";
import { Amendement, Dossier } from "@prisma/client";
import ActeurCard from "./ActeurCard";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ScrutinCard } from "@/app/[legislature]/dossier/[id]/votes/ScrutinCard";
import { libelleScrutin, type ScrutinResume } from "@/data/liseuse/scrutinsAmendements";
import LienSource from "@/components/LienSource";
import { urlAmendement } from "@/lib/sourcesAN";

function getStatus(label: string | null) {
  switch (label) {
    case "Adopté":
      return "validated";
    case "Rejeté":
    case "Irrecevable":
    case "Tombé":
    case "Irrecevable 40":
      return "refused";
    case "Non soutenu":
    case "Retiré":
      return "dropped";
    default:
      return "review";
  }
}

function getAmendementTooltip(label: string | null): string {
  switch (label) {
    case "Adopté":
      return "L'amendement a été mis aux voix et adopté par l'assemblée.";
    case "Rejeté":
      return "L'amendement a été mis aux voix et rejeté par l'assemblée.";
    case "Irrecevable":
      return "L'amendement a été déclaré irrecevable avant examen, pour non-conformité aux règles de procédure.";
    case "Irrecevable 40":
      return "Irrecevable au titre de l'article 40 de la Constitution : l'amendement augmenterait les dépenses publiques ou réduirait les recettes.";
    case "Tombé":
      return "L'amendement est devenu sans objet suite à l'adoption ou au rejet d'un amendement incompatible.";
    case "Non soutenu":
      return "L'auteur n'était pas présent en séance pour défendre son amendement ; il n'a pas été mis aux voix.";
    case "Retiré":
      return "L'auteur a retiré son amendement avant qu'il soit mis aux voix.";
    default:
      return "L'amendement a été déposé et attend d'être examiné en séance.";
  }
}

export type AmendementCardData = Pick<Amendement,
  "uid" | "nombreCoSignataires" | "typeAuteur" | "sortAmendement" | "numeroLong" | "dateDepot" | "dateSort"
> & Partial<Pick<Amendement, "dispositif" | "exposeSommaire">> & { dossierRef?: Dossier | null };

type AmendementCardProps = {
  amendement: AmendementCardData;
  acteurUid: null | string;
  titre?: string;
  /** La liseuse transmet les métadonnées ; le texte est lu à l'ouverture. */
  loadContent?: boolean;
  /** Scrutin public de séance qui a tranché l'amendement, s'il y en a eu un. */
  scrutin?: ScrutinResume | null;
};

function GouvernementAvatar(props: { sx?: React.CSSProperties }) {
  return (
    <Box sx={{ display: "flex", minWidth: 0, p: 0.5, ...props.sx }}>
      <Avatar
        sx={{ height: 40, width: 40 }}
        alt="Gouvernement"
        src="/marianne.png"
      >
        Gouv
      </Avatar>
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          px: 1.3,
          minWidth: 0,
        }}
      >
        <Typography variant="body2" fontWeight="medium">
          Gouvernement
        </Typography>
      </Box>
    </Box>
  );
}
export default function AmendementCard(props: AmendementCardProps) {
  const { amendement, acteurUid, titre, loadContent = false, scrutin } = props;
  const [expanded, setExpanded] = React.useState(false);
  const content = useQuery({
    queryKey: ["amendement-content", amendement.uid],
    enabled: loadContent && expanded,
    staleTime: 60_000,
    queryFn: async ({ signal }): Promise<Pick<Amendement, "dispositif" | "exposeSommaire">> => {
      const response = await fetch(`/api/liseuse/amendements/${encodeURIComponent(amendement.uid)}`, { signal });
      if (!response.ok) throw new Error("Amendement unavailable");
      return await response.json();
    },
  });
  const dispositif = loadContent ? content.data?.dispositif : amendement.dispositif;
  const exposeSommaire = loadContent ? content.data?.exposeSommaire : amendement.exposeSommaire;
  const nbSignataires = 1 + amendement.nombreCoSignataires;

  const pannelId = `${amendement.uid}-pannel`;
  const headerId = `${amendement.uid}-header`;
  return (
    <Accordion
      expanded={expanded}
      onChange={(_event, value) => setExpanded(value)}
      elevation={0}
      disableGutters
      sx={{
        "&:before": { display: "none" },
        borderBottom: "1px solid",
        borderColor: "divider",
        "&:last-child": { borderBottom: "none" },
        "&.Mui-expanded": {
          bgcolor: "rgba(0, 0, 0, 0.01)",
        },
      }}
    >
      <AccordionSummary
        aria-controls={pannelId}
        id={headerId}
        expandIcon={<ExpandMoreIcon />}
        sx={{
          px: 2,
          minHeight: 60,
          cursor: "pointer",
          "& .MuiAccordionSummary-content": {
            alignItems: "center",
            gap: 1,
            cursor: "pointer",
            minWidth: 0,
            overflow: "hidden",
          },
        }}
      >
        {/* Sur une ligne étroite (téléphone, sort long comme « Irrecevable
            40 »), le sort passe sous l'auteur plutôt que de rogner son nom. */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            flexGrow: 1,
            minWidth: 0,
            justifyContent: "space-between",
            flexWrap: "wrap",
            columnGap: 1,
            rowGap: 0.75,
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 2,
              flex: 1,
              // Liseuse (sans titre) : pas plus étroit que le nom, si bien que
              // le sort passe à la ligne au lieu de le rogner. Avec un titre
              // d'amendement (fiche député), c'est le titre qui se coupe.
              ...(titre ? { minWidth: 0, overflow: "hidden" } : { minWidth: "auto" }),
            }}
          >
            {titre && (
              <Typography
                variant="subtitle2"
                noWrap
                sx={{ fontWeight: 700, minWidth: 0 }}
              >
                {titre}
              </Typography>
            )}
            {/* stopPropagation : le clic sur le nom/avatar navigue sans toggler l'accordion */}
            {/* Auteur : toute la place laissée par le sort de l'amendement. Le
                plafond de 150 px sur mobile faisait passer « Fabrice
                Barusseau » sur deux lignes ; un nom trop long est désormais
                coupé par des points de suspension, sur une seule ligne. */}
            <Box
              onClick={(e) => e.stopPropagation()}
              sx={{
                flex: "0 1 auto",
                minWidth: 0,
                "& .MuiStack-root": { minWidth: 0 },
                "& .MuiLink-root, & .MuiTypography-body2": {
                  display: "block",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                },
              }}
            >
              {amendement.typeAuteur === "Gouvernement" ? (
                <GouvernementAvatar />
              ) : acteurUid ? (
                <ActeurCard id={acteurUid} smallGroupColor link="name" />
              ) : !titre ? (
                // Contexte dossier (pas de titre prop) : pas d'acteur identifié = amendement gouvernemental
                <GouvernementAvatar />
              ) : null}
            </Box>
          </Box>

          {/* Sans marge à droite : le chevron de l'accordéon a déjà la sienne, et
              ces 8 px suffisaient à envoyer « Adopté » sous un nom moyen. */}
          <Box sx={{ flexShrink: 0, ml: "auto", display: "flex", alignItems: "center", gap: 0.75 }}>
            {scrutin && (
              <Tooltip title={`${libelleScrutin(scrutin)}. Détail par groupe en ouvrant l'amendement.`}>
                <HowToVoteOutlinedIcon
                  aria-label={libelleScrutin(scrutin)}
                  sx={{ fontSize: 18, color: "#00695c" }}
                />
              </Tooltip>
            )}
            <StatusChip
              size="small"
              label={amendement.sortAmendement}
              status={getStatus(amendement.sortAmendement)}
              tooltip={getAmendementTooltip(amendement.sortAmendement)}
            />
          </Box>
        </Box>
      </AccordionSummary>

      <AccordionDetails sx={{ px: 3, pt: 0, pb: 3 }}>
        <Stack spacing={3}>
          {loadContent && expanded && (content.isError ? (
            <Alert severity="warning" action={<Button onClick={() => void content.refetch()}>Réessayer</Button>}>
              Impossible de charger le texte de l’amendement.
            </Alert>
          ) : content.isPending ? (
            <Box role="status" aria-label="Chargement du texte de l’amendement">
              <Skeleton height={80} /><Skeleton height={80} />
            </Box>
          ) : null)}
          {amendement.dossierRef && (
            <Box>
              <Typography
                variant="overline"
                sx={{
                  color: "text.secondary",
                  fontWeight: "bold",
                  mb: 0.5,
                  display: "block",
                }}
              >
                Dossier :
              </Typography>
              <Link
                href={`/${amendement.dossierRef.legislature}/dossier/${amendement.dossierRef.uid}`}
                style={{ textDecoration: "none" }}
              >
                <Typography
                  variant="body2"
                  color="primary"
                  sx={{
                    fontWeight: 600,
                    "&:hover": { textDecoration: "underline" },
                  }}
                >
                  {amendement.dossierRef.titre}
                </Typography>
              </Link>
            </Box>
          )}

          {dispositif && (
            <Box>
              <Typography
                variant="overline"
                sx={{
                  color: "text.secondary",
                  fontWeight: "bold",
                  mb: 0.5,
                  display: "block",
                }}
              >
                Dispositif
              </Typography>
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  bgcolor: "grey.50",
                  borderLeft: "4px solid",
                  borderColor: "primary.light",
                  borderRadius: "0 4px 4px 0",
                }}
              >
                <Typography
                  component="div"
                  variant="body2"
                  sx={{ lineHeight: 1.7 }}
                  dangerouslySetInnerHTML={{ __html: dispositif }}
                />
              </Paper>
            </Box>
          )}

          {exposeSommaire && (
            <Box>
              <Typography
                variant="overline"
                sx={{
                  color: "text.secondary",
                  fontWeight: "bold",
                  mb: 0.5,
                  display: "block",
                }}
              >
                Exposé Sommaire
              </Typography>
              <Typography
                component="div"
                variant="body2"
                sx={{ lineHeight: 1.8, color: "text.primary" }}
                dangerouslySetInnerHTML={{ __html: exposeSommaire }}
              />
            </Box>
          )}

          {scrutin && (
            <Box>
              <Typography
                variant="overline"
                sx={{ color: "text.secondary", fontWeight: "bold", mb: 0.5, display: "block" }}
              >
                Scrutin public
              </Typography>
              <ScrutinCard
                compact
                typeVote={scrutin.libelleTypeVote}
                scrutin={{
                  uid: scrutin.uid,
                  numero: scrutin.numero,
                  titre: scrutin.titre,
                  dateScrutin: scrutin.dateScrutin ? new Date(scrutin.dateScrutin) : null,
                  code: scrutin.code,
                  pour: scrutin.pour,
                  contre: scrutin.contre,
                  abstentions: scrutin.abstentions,
                }}
              />
            </Box>
          )}

          <Box sx={{ pt: 1 }}>
            {/* Passe à la ligne dans les colonnes étroites (liseuse) au lieu
                de comprimer les valeurs. */}
            <Stack
              direction="row"
              justifyContent="space-between"
              flexWrap="wrap"
              useFlexGap
              columnGap={2}
              rowGap={1.5}
              sx={{ bgcolor: "grey.100", p: 1.5, borderRadius: 1 }}
            >
              <MetaItem label="Numéro" value={`N°${amendement.numeroLong}`} />
              <MetaItem
                label="Signataires"
                value={
                  amendement.typeAuteur === "Gouvernement"
                    ? "Gouvernement"
                    : `${nbSignataires} député${nbSignataires > 1 ? "s" : ""}`
                }
              />
              <MetaItem
                label="Dépôt"
                value={
                  amendement.dateDepot
                    ? new Date(amendement.dateDepot).toLocaleDateString("fr-FR")
                    : "-"
                }
              />
              {amendement.dateSort && (
                <MetaItem
                  label="Examen"
                  value={new Date(amendement.dateSort).toLocaleDateString("fr-FR")}
                />
              )}
              <MetaItem
                label="Source"
                value={
                  <LienSource
                    href={urlAmendement(amendement.uid)}
                    type="amendement"
                    sx={{ fontSize: "0.85rem", fontWeight: 600, color: "text.primary", whiteSpace: "normal" }}
                  >
                    Assemblée nationale
                  </LienSource>
                }
              />
            </Stack>
          </Box>
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}

function MetaItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Box>
      <Typography
        variant="caption"
        display="block"
        sx={{
          color: "text.secondary",
          textTransform: "uppercase",
          fontSize: "0.6rem",
          fontWeight: 800,
        }}
      >
        {label}
      </Typography>
      <Typography variant="body2" component="div" sx={{ fontWeight: 600, fontSize: "0.85rem" }}>
        {value}
      </Typography>
    </Box>
  );
}
